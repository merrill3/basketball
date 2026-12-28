import type { BufferGeometry } from 'three';
import { Color, Group, Mesh, TorusGeometry, Vector3 } from 'three';
import { HOOP } from '../../config.ts';
import type { GameEvent } from '../../sim/types.ts';
import { box, lump, merge, paint, place, solid, tube } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import { board } from './board.ts';
import { AROUND } from './net-cloth.ts';
import { bend, pipe, rod } from './pipes.ts';
import { Spring } from './spring.ts';

/** The arm that carries the board, exactly where the ball meets it in the game. */
const ARM = { y: HOOP.armHeight, radius: HOOP.armRadius, bend: 0.45 };

/** The metal of the ring is drawn a little thicker than it is, to stay clear from far away. */
const RING_METAL = 0.0125;

/** Swings per second, and how fast they die out. */
const DIP = { beats: 3.6, loss: 0.17 };
const TREMBLE = { beats: 13, loss: 0.09 };
const SHUDDER = { beats: 7.5, loss: 0.12 };

/** How hard a dunk pulls down the ring, and the board with it, in radians per second. */
const DUNK_PULL = 7.4;
const DUNK_TILT = 0.9;
/** How hard the ball shakes ring and board, per meter per second. The most is reached at a fast ball. */
const RIM_SHAKE = 0.62;
const BOARD_SHAKE = 0.3;
const HARDEST = 7;

/** From the middle of the ring to the middle of its metal. */
const RING_RADIUS = HOOP.rimRadius + HOOP.rimTube;

/** Rust that has been there for years: closer to the metal than to fresh rust. */
const OLD_RUST = new Color(PALETTE.rust).lerp(new Color(PALETTE.metalDark), 0.55);
/** The cord has taken on the color of the ring. White loops would break the ring into dashes from far away. */
const TIE = new Color(PALETTE.net).lerp(new Color(PALETTE.rim), 0.62);

/** The part of the hoop that moves: board, bracket and ring. The pole stands still. */
export class Hoop {
  readonly group = new Group();
  /** Tips where the bracket meets the board. Everything hung on the ring follows it. */
  readonly ring = new Group();

  private readonly dip = new Spring(DIP.beats, DIP.loss);
  private readonly nod = new Spring(TREMBLE.beats, TREMBLE.loss);
  private readonly roll = new Spring(TREMBLE.beats * 1.13, TREMBLE.loss);
  private readonly tilt = new Spring(SHUDDER.beats, SHUDDER.loss);
  private readonly twist = new Spring(SHUDDER.beats * 0.82, SHUDDER.loss);
  private readonly springs = [this.dip, this.nod, this.roll, this.tilt, this.twist];

  constructor() {
    // The board turns around the end of the arm.
    this.group.position.set(0, ARM.y, HOOP.boardFaceZ - HOOP.boardThickness);
    const face = board();
    face.position.set(0, HOOP.rimHeight - ARM.y, HOOP.boardThickness);
    this.ring.position.copy(face.position);
    const metal = new Mesh(ringMetal(), solid);
    metal.castShadow = true;
    metal.receiveShadow = true;
    this.ring.add(metal);
    this.group.add(face, this.ring);
    this.group.updateMatrixWorld();
  }

  /** True while the ring is not quite at rest. */
  get moving(): boolean {
    for (const s of this.springs) if (s.value !== 0) return true;
    return false;
  }

  /** `dt` is game time. */
  update(events: readonly GameEvent[], dt: number): void {
    for (const e of events) {
      if (e.type === 'shot' && e.shot.kind === 'dunk' && !e.shot.blocked) {
        this.dip.speed += DUNK_PULL;
        this.tilt.speed += DUNK_TILT;
      } else if (e.type === 'bounce' && (e.surface === 'rim' || e.surface === 'board')) {
        const hit = Math.min(e.speed, HARDEST);
        if (e.surface === 'rim') {
          // Pushed down where the ball came down, so the near side dips first.
          this.nod.speed += hit * RIM_SHAKE * (0.45 + Math.max(0, e.z) * 2.4);
          this.roll.speed -= hit * RIM_SHAKE * e.x * 3.4;
          this.tilt.speed += hit * BOARD_SHAKE * 0.25;
        } else {
          this.tilt.speed -= hit * BOARD_SHAKE;
          this.twist.speed -= hit * BOARD_SHAKE * e.x * 1.2;
        }
      }
    }
    for (const s of this.springs) s.step(dt);
    this.ring.rotation.set(this.dip.value + this.nod.value, 0, this.roll.value);
    this.group.rotation.set(this.tilt.value, this.twist.value, 0);
    this.group.updateMatrixWorld();
  }
}

/** The ring, its bracket and the ties of the net. The origin is where the bracket meets the board. */
function ringMetal(): BufferGeometry {
  const reach = -HOOP.boardFaceZ;
  const parts = [
    paint(
      place(new TorusGeometry(RING_RADIUS, RING_METAL, 6, 30), { rx: Math.PI / 2, z: reach }),
      PALETTE.rim,
      0.1,
    ),
    box(0.2, 0.15, 0.012, PALETTE.rim, { y: -0.05, z: 0.006 }, 0.08),
  ];
  // The bracket gets flatter toward the ring.
  const bracket = box(0.14, 0.09, reach - RING_RADIUS, PALETTE.rim, { y: -0.045, z: (reach - RING_RADIUS) / 2 }, 0.1);
  const corners = bracket.getAttribute('position');
  for (let i = 0; i < corners.count; i++) {
    if (corners.getZ(i) > 0.05 && corners.getY(i) < -0.05) corners.setY(i, -0.03);
  }
  parts.push(bracket);
  // The cord goes around the metal once at every tie.
  for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2;
    const at = { x: Math.sin(a) * RING_RADIUS, z: reach + Math.cos(a) * RING_RADIUS, ry: a, rz: Math.PI / 2 };
    parts.push(tube(RING_METAL + 0.0045, RING_METAL + 0.0045, 0.016, 6, TIE, at, 0.06));
  }
  for (const side of [-1, 1]) {
    parts.push(rod([side * 0.075, -0.115, 0.012], [side * 0.165, -0.012, reach - 0.165], 0.007, 4, PALETTE.rim, 0.1));
    for (const y of [-0.105, 0.008]) parts.push(lump(0.011, 0, PALETTE.metalDark, { x: side * 0.085, y, z: 0.014, sz: 0.7 }));
  }
  return merge(parts);
}

/** The pole and its arm: one bent steel pipe on a lump of concrete. */
export function pole(): BufferGeometry {
  const z = HOOP.poleZ;
  const r = HOOP.poleRadius;
  const elbow = bend(
    new Vector3(0, ARM.y - ARM.bend, z),
    new Vector3(0, ARM.y, z),
    new Vector3(0, ARM.y, z + ARM.bend),
    6,
  );
  const boardBack = HOOP.boardFaceZ - HOOP.boardThickness;
  const parts = [
    pipe([new Vector3(0, 0, z), new Vector3(0, 1.32, z)], r, 8, PALETTE.metal, 0.07),
    pipe([new Vector3(0, 1.32, z), ...elbow, new Vector3(0, ARM.y, boardBack - 0.03)], ARM.radius, 8, PALETTE.metal, 0.07),
    // Where the lower and the upper pipe were welded together.
    tube(ARM.radius, r + 0.012, 0.05, 8, OLD_RUST, { y: 1.33, z }, 0.1),
    tube(0.3, 0.38, 0.07, 9, PALETTE.concrete, { y: 0.03, z, ry: 0.3 }, 0.08),
    // The frame behind the board.
    box(0.34, 0.3, 0.02, PALETTE.metalDark, { y: ARM.y, z: boardBack - 0.022 }),
  ];
  for (const sx of [-1, 1]) {
    for (const end of [HOOP.boardTop - 0.14, HOOP.boardBottom + 0.1]) {
      parts.push(rod([0, ARM.y, -1.02], [sx * 0.72, end, boardBack - 0.02], 0.018, 4, PALETTE.metalDark));
    }
  }
  return merge(parts.concat(notice(z + r)));
}

/** Somebody has something to sell: a sheet of paper on the pole, with phone numbers to tear off. Two are gone. */
function notice(z: number): BufferGeometry[] {
  const at = { x: 0.004, y: 1.62, z, rz: -0.05 };
  const sheet = (width: number, height: number, x: number, y: number): BufferGeometry =>
    place(box(width, height, 0.004, PALETTE.lines, { x, y }, 0.05), at);
  const parts = [sheet(0.105, 0.11, 0, 0)];
  for (const i of [0, 1, 3, 4, 6]) parts.push(sheet(0.0125, 0.045, -0.0465 + i * 0.0155, -0.0775));
  return parts.concat(place(box(0.075, 0.012, 0.005, PALETTE.seam, { y: 0.03 }), at));
}

import { Group, Mesh, PlaneGeometry } from 'three';
import type { MeshLambertMaterial } from 'three';
import type { GameView } from '../view.ts';
import type { ChalkPen, Point } from './chalk-pen.ts';
import { CHALK, ChalkSheet, YELLOW } from './chalk-sheet.ts';
import { floorPaint } from './floor-paint.ts';
import type { Bend } from './bends.ts';
import { AHEAD, BODY, pointOn, snakeOf } from './bends.ts';

const LIFT = 0.013;
/** Pixels per meter. */
const DENSE = 190;
/** Units per meter while drawing. */
const M = 100;
/** Ground around a piece for lines that go astray, in meters. */
const AROUND = 0.35;
/** After the last try: seconds until it gets its head. */
const WAKES = 1.3;
/** The tail ends in a point: so much of the first bend is thinner than the rest. */
const TAPERS = 0.1;
const DARK = '#2a2719';
const RED = '#a03a22';

const flat = new PlaneGeometry(1, 1);
flat.rotateX(-Math.PI / 2);

/** One piece of the snake, on a sheet of its own, so that nothing that lies there is drawn again. */
class Piece {
  readonly mesh: Mesh<PlaneGeometry, MeshLambertMaterial>;
  private readonly sheet = document.createElement('canvas');
  private readonly texture;
  private readonly seed: number;

  constructor(seed: number) {
    this.seed = seed;
    const { texture, material } = floorPaint(this.sheet);
    this.texture = texture;
    this.mesh = new Mesh(flat, material);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
  }

  /** Paper of this many meters around a place on the court. The drawing counts in meters from the hoop. */
  draw(x: number, z: number, wide: number, long: number, paint: (on: (color: string, draw: (p: ChalkPen) => void) => void) => void): void {
    const before = [this.sheet.width, this.sheet.height];
    const sheet = new ChalkSheet(this.sheet, wide * M, long * M, DENSE / M, this.seed);
    paint((color, draw) => sheet.sketch((wide / 2 - x) * M, (long / 2 - z) * M, 1, color, draw));
    // The graphics card keeps the size of the first picture.
    if (this.sheet.width !== before[0] || this.sheet.height !== before[1]) this.texture.dispose();
    this.texture.needsUpdate = true;
    this.mesh.position.set(x, LIFT, z);
    this.mesh.scale.set(wide, 1, long);
    this.mesh.visible = true;
  }
}

const inUnits = ({ x, z }: { x: number; z: number }): Point => [x * M, z * M];

/** The way along a bend. A little more of it at both ends leaves no line across the body where the next one begins. */
const way = (bend: Bend, from: number, to: number): Point[] => Array.from({ length: 19 }, (_, i) => inUnits(pointOn(bend, from + ((to - from) * i) / 18)));

function drawBend(piece: Piece, bend: Bend, isTail: boolean): void {
  const wide = 2 * (bend.out + BODY + AROUND);
  piece.draw(0, bend.z - AHEAD / 2, wide, AHEAD + 2 * (BODY + AROUND), (on) => {
    if (bend.good) on(YELLOW, (p) => {
      const steps = 15;
      for (let i = isTail ? 2 : 0; i < steps; i++) {
        const [a, b] = [pointOn(bend, i / steps), pointOn(bend, (i + 0.5) / steps)];
        const long = Math.hypot(b.x - a.x, b.z - a.z);
        const [nx, nz] = [(-(b.z - a.z) / long) * 0.1, ((b.x - a.x) / long) * 0.1];
        p.stroke([inUnits({ x: a.x - nx, z: a.z - nz }), inUnits({ x: b.x + nx, z: b.z + nz })], 9, { sharp: true });
      }
    });
    on(CHALK, (p) => {
      const from = isTail ? TAPERS : 0;
      p.stroke(way(bend, from, 1), 2 * BODY * M * 1.12, { sharp: true });
      p.bare(true);
      p.stroke(way(bend, from - 0.12, 1.12), 2 * BODY * M * 0.72, { sharp: true });
      // The round ends of the chalk would show as curls where the next bend begins.
      for (const [along, side] of [[from, 1], [1, -1]] as const) {
        const { z } = pointOn(bend, along);
        p.fill([[-23, z * M], [23, z * M], [23, z * M + side * 26], [-23, z * M + side * 26]], true);
      }
      p.bare(false);
      if (!isTail) return;
      for (const side of [-1, 1]) {
        p.stroke(Array.from({ length: 9 }, (_, i) => {
          const { x, z } = pointOn(bend, -0.35 + ((TAPERS + 0.35) * i) / 8);
          return inUnits({ x: x + (side * BODY * 0.8 * i) / 8, z });
        }), 6, { sharp: true });
      }
    });
  });
}

function drawHead(piece: Piece, { x, z }: { x: number; z: number }): void {
  piece.draw(x, z - 0.2, 1.3, 1.9, (on) => {
    const at = (dx: number, dz: number): Point => inUnits({ x: x + dx, z: z + dz });
    on(YELLOW, (p) => p.dot(...at(0, 0), 27, 37));
    on(CHALK, (p) => p.ring(...at(0, 0), 31, 41, 10));
    on(DARK, (p) => {
      for (const side of [-1, 1]) p.dot(...at(side * 0.13, -0.14), 6, 8);
    });
    on(RED, (p) => {
      p.stroke([at(0, -0.44), at(0.02, -0.64), at(-0.1, -0.8)], 7, { sharp: true });
      p.stroke([at(0.02, -0.64), at(0.13, -0.78)], 7, { sharp: true });
    });
  });
}

/** The tries of Dribbling practice: every one is a bend that stays on the court. After the last one the snake gets its head. */
export class Snake {
  readonly group = new Group();
  private readonly pieces: Piece[] = [];
  private readonly head = new Piece(90);
  private tries = 0;
  private overFor = 0;

  constructor() {
    this.group.add(this.head.mesh);
  }

  /** `dt` is game time. */
  update({ round, phase }: Pick<GameView, 'round' | 'phase'>, dt: number): void {
    const on = round?.part === 'dribbling';
    this.group.visible = on;
    if (!on) {
      this.clear();
      return;
    }
    if (round.tries.length < this.tries) this.clear();
    const { bends, head } = snakeOf(round.tries);
    for (; this.tries < bends.length; this.tries++) drawBend(this.pieceAt(this.tries), bends[this.tries], this.tries === 0);
    if (phase !== 'over') return;
    const before = this.overFor;
    this.overFor += dt;
    if (before < WAKES && this.overFor >= WAKES) drawHead(this.head, head);
  }

  private pieceAt(i: number): Piece {
    const before = this.pieces[i];
    if (before) return before;
    const made = new Piece(31 + i * 7);
    this.pieces.push(made);
    this.group.add(made.mesh);
    return made;
  }

  private clear(): void {
    if (this.tries === 0 && this.overFor === 0) return;
    this.tries = this.overFor = 0;
    for (const { mesh } of [...this.pieces, this.head]) mesh.visible = false;
  }
}

import type { BufferGeometry } from 'three';
import { Group, Mesh } from 'three';
import type { MeshLambertMaterial } from 'three';
import { GAMES } from '../../config.ts';
import { rulesOf } from '../../sim/rules.ts';
import { clamp } from '../../sim/vec.ts';
import { ease } from '../camera.ts';
import { CHALK, ChalkSheet, YELLOW } from './chalk-sheet.ts';
import { floorPaint } from './floor-paint.ts';

/** One box of the row on the ground, in meters: from side to side, and toward the camera. They touch, as on a hopscotch. */
export const GAME_BOX = { wide: 0.86, deep: 0.84 };
/** Everything but your game is this clear. */
const OTHERS = 0.72;
/** Next to the words of the page the row fades away: its last clear meter, and where nothing is left, from the middle. */
const FADES = { from: 1, to: 1.95 };
/** Seconds in which the row catches up with a thumb, and in which it comes to rest. */
const FOLLOWS = 0.06;
const RESTS = 0.35;
/** Pixels per unit of the drawing, which has 100 to a meter. */
const DENSE = 2.6;
/** Letters on the ground are longer than wide, as on a road, so that they look right from where you stand. */
const TALL = 1.45;

interface Box {
  mesh: Mesh;
  /** The same box as your game, and as any other. */
  yours: MeshLambertMaterial;
  other: MeshLambertMaterial;
}

/** The kinds of game as a row of boxes in front of a neighbor: a square for points, a ring for minutes. The yellow one is your game. */
export class GameRow {
  readonly group = new Group();
  /** The game in the middle. Between two games while the row moves. */
  private at = 0;
  private to = 0;
  private held = false;
  private boxes: Box[] = [];
  private readonly shape: BufferGeometry;

  /** `shape` is a flat square of one meter, `z` the middle of the row. */
  constructor(shape: BufferGeometry, z: number) {
    this.shape = shape;
    this.group.position.set(0, 0.014, z);
  }

  /** A thumb has it here, or it was let go and rests there. */
  slide(to: number, held: boolean): void {
    this.to = to;
    this.held = held;
  }

  /** Where it is going to rest, at once. */
  settle(): void {
    this.at = this.to;
  }

  /** Moves on, and returns how many meters it went to the right. */
  update(dt: number, fades: boolean): number {
    // Only now is the handwriting there for sure.
    if (!this.boxes.length) this.boxes = GAMES.map(({ name }, i) => this.box(name, i));
    const before = this.at;
    this.at = ease(before, this.to, this.held ? FOLLOWS : RESTS, dt);
    const nearest = clamp(Math.round(this.at), 0, this.boxes.length - 1);
    this.boxes.forEach(({ mesh, yours, other }, i) => {
      const x = (i - this.at) * GAME_BOX.wide;
      const clear = fades ? clamp((FADES.to - x) / (FADES.to - FADES.from), 0, 1) : 1;
      mesh.position.x = x;
      mesh.material = i === nearest ? yours : other;
      mesh.material.opacity = clear * (i === nearest ? 1 : OTHERS);
      mesh.visible = clear > 0;
    });
    return (before - this.at) * GAME_BOX.wide;
  }

  private box(name: (typeof GAMES)[number]['name'], i: number): Box {
    const yours = draw(name, i, YELLOW, 5.6);
    const other = draw(name, i, CHALK, 4);
    const mesh = new Mesh(this.shape, other);
    mesh.scale.set(GAME_BOX.wide, 1, GAME_BOX.deep);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    this.group.add(mesh);
    return { mesh, yours, other };
  }
}

function draw(name: (typeof GAMES)[number]['name'], i: number, color: string, line: number): MeshLambertMaterial {
  const { target, seconds } = rulesOf(name);
  const w = GAME_BOX.wide * 100;
  const h = GAME_BOX.deep * 100;
  const canvas = document.createElement('canvas');
  const sheet = new ChalkSheet(canvas, w, h, DENSE, 30 + i);
  const letters = { align: 'center', color, weight: 900, tall: TALL } as const;
  if (seconds === null) {
    sheet.box(3, 4, w - 6, h - 8, line, { color, rubs: 0.25 });
    sheet.word(String(target), w / 2, h / 2 + 20, 40, { ...letters, most: w - 20 });
  } else {
    const ring = Array.from({ length: 34 }, (_, k): [number, number] => {
      const turn = (k / 33) * Math.PI * 2;
      return [w / 2 + Math.cos(turn) * (w / 2 - 4), h / 2 + Math.sin(turn) * (h / 2 - 4)];
    });
    sheet.line(ring, line, { color, rubs: 0.25 });
    sheet.word(String(seconds / 60), w / 2, h / 2 + 10, 32, { ...letters, most: w - 30 });
    sheet.word('min', w / 2, h / 2 + 29, 11.5, letters);
  }
  const { material } = floorPaint(canvas);
  material.color.set('#ffffff');
  // The ground is darker around it, as for the box of the neighbor.
  material.emissive.set('#5a5040');
  return material;
}

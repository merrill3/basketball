import type { BufferGeometry } from 'three';
import { Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three';
import type { Place } from '../lowpoly.ts';
import { box, lump, paint, tube } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';

/** Top of the yard's bare ground, where the crowd stands. */
export const GROUND = -0.05;
/** Heights that people sit at, above the ground. */
export const SEAT = { bench: 0.46, stool: 0.45, wall: 0.58, spool: 0.7 };

const PAINT = 0x575a45;
const BOARD = 0x6f5a41;
const IRON = 0x34302d;
const BLOCK = 0x6d645a;
const TIRE = 0x272321;
const TILE = 0xa89d88;

type Point = readonly [x: number, y: number, z: number];

/** Moves finished parts to their place in the yard. Everything is built facing -z. */
export function put(parts: BufferGeometry[], x: number, z: number, turn: number, y = GROUND): BufferGeometry[] {
  const m = new Matrix4().makeRotationY(turn).setPosition(x, y, z);
  return parts.map((g) => g.applyMatrix4(m));
}

/** A thin round bar between two points. */
export function rod(from: Point, to: Point, radius: number, color: number, sides = 4): BufferGeometry {
  const a = new Vector3(...from);
  const b = new Vector3(...to);
  const along = b.clone().sub(a);
  const g = tube(radius, radius, along.length(), sides, color);
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.normalize());
  return g.applyMatrix4(new Matrix4().compose(a.add(b).multiplyScalar(0.5), turn, new Vector3(1, 1, 1)));
}

/** A park bench: painted slats, one of them replaced, on iron legs. */
export function bench(width: number): BufferGeometry[] {
  const slat = (color: number, at: Place): BufferGeometry => box(width, 0.034, 0.105, color, at, 0.06);
  const parts = [
    slat(PAINT, { y: 0.443, z: -0.13, rx: 0.03 }),
    slat(PAINT, { y: 0.436, z: 0, rx: 0.03 }),
    slat(BOARD, { y: 0.43, z: 0.13, rx: 0.03, x: 0.03 }),
    slat(PAINT, { y: 0.62, z: 0.235, rx: 1.42 }),
    slat(PAINT, { y: 0.77, z: 0.262, rx: 1.42, x: -0.02 }),
  ];
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.22);
    parts.push(
      rod([x, 0, -0.2], [x, 0.43, -0.13], 0.022, IRON),
      rod([x, 0, 0.25], [x, 0.44, 0.16], 0.022, IRON),
      rod([x, 0.4, 0.17], [x, 0.85, 0.29], 0.02, IRON),
      rod([x, 0.41, -0.17], [x, 0.41, 0.2], 0.018, IRON),
    );
  }
  return parts;
}

/** A kitchen stool that somebody carried down. */
export function stool(color: number): BufferGeometry[] {
  const parts = [box(0.35, 0.035, 0.35, color, { y: 0.433 }, 0.05), box(0.29, 0.05, 0.29, BOARD, { y: 0.39 }, 0.05)];
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) parts.push(rod([x * 0.17, 0, z * 0.17], [x * 0.13, 0.4, z * 0.13], 0.018, BOARD));
  }
  return parts;
}

/** What is left of a wall, two rows of blocks under a few slabs. */
export function lowWall(length: number): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  const count = Math.round(length / 0.62);
  const step = length / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * step - length / 2;
    const shade = [BLOCK, 0x746a5e, 0x655c53][i % 3]!;
    parts.push(box(step - 0.02, 0.25, 0.3, shade, { x, y: 0.125 }, 0.05));
    if (i + 1 < count) parts.push(box(step - 0.02, 0.24, 0.29, 0x6a6157, { x: x + step / 2, y: 0.375, z: 0.01 }, 0.05));
  }
  for (const side of [-1, 1]) {
    parts.push(
      box(length / 2 - 0.01, 0.075, 0.38, 0x7d7366, { x: (side * length) / 4, y: 0.535, rz: side * 0.008 }, 0.04),
    );
  }
  return parts;
}

/** An empty cable drum, the yard's table, with a game of dominoes on it. */
export function spoolTable(): BufferGeometry[] {
  const parts = [
    tube(0.4, 0.4, 0.05, 10, BOARD, { y: 0.675 }, 0.07),
    tube(0.2, 0.2, 0.6, 8, 0x5b4a37, { y: 0.35 }, 0.06),
    tube(0.4, 0.4, 0.05, 10, 0x635039, { y: 0.03 }, 0.07),
  ];
  const tiles: readonly (readonly [number, number, number])[] = [
    [-0.14, -0.02, 0],
    [-0.06, -0.02, 0],
    [0.01, -0.045, 1.57],
    [0.01, 0.035, 1.57],
    [0.2, 0.16, 0.5],
  ];
  for (const [x, z, ry] of tiles) parts.push(box(0.07, 0.014, 0.036, TILE, { x, z, ry, y: 0.707 }));
  return parts;
}

/** A city bicycle, front wheel toward -z, standing over the pedals. */
export function bicycle(color: number): BufferGeometry[] {
  const crank: Point = [0, 0.29, 0];
  const rear: Point = [0, 0.33, 0.44];
  const front: Point = [0, 0.33, -0.63];
  const neck: Point = [0, 0.84, -0.42];
  const saddle: Point = [0, 0.8, 0.15];
  const parts = [
    rod(crank, saddle, 0.018, color),
    rod(saddle, [0, 0.8, -0.41], 0.018, color),
    rod(crank, [0, 0.7, -0.45], 0.02, color),
    rod(crank, rear, 0.012, color, 3),
    rod(saddle, rear, 0.011, color, 3),
    rod(neck, front, 0.014, color),
    rod(saddle, [0, 0.9, 0.18], 0.013, PALETTE.metal, 3),
    rod(neck, [0, 1.0, -0.4], 0.013, PALETTE.metal, 3),
    rod([-0.27, 1.02, -0.33], [0.27, 1.02, -0.33], 0.014, PALETTE.metal, 3),
    rod([0, 1.0, -0.4], [0, 1.02, -0.33], 0.014, PALETTE.metal, 3),
    box(0.12, 0.05, 0.25, IRON, { y: 0.925, z: 0.2, rx: 0.06 }),
    // Fenders catch a little light over the wheels.
    box(0.05, 0.015, 0.3, color, { y: 0.7, z: 0.5, rx: -0.2 }),
    tube(0.075, 0.075, 0.02, 7, PALETTE.metal, { y: 0.29, rz: Math.PI / 2, x: 0.03 }),
    rod([0.05, 0.29, 0], [0.12, 0.2, -0.13], 0.012, IRON, 3),
    rod([-0.05, 0.29, 0], [-0.12, 0.38, 0.13], 0.012, IRON, 3),
  ];
  for (const [, y, z] of [rear, front]) {
    const wheel = paint(new TorusGeometry(0.315, 0.019, 3, 16), TIRE);
    wheel.applyMatrix4(new Matrix4().makeRotationY(Math.PI / 2).setPosition(0, y, z));
    parts.push(wheel);
    for (const a of [0.3, 1.35, 2.4]) {
      const [s, c] = [Math.sin(a) * 0.3, Math.cos(a) * 0.3];
      parts.push(rod([0, y - c, z - s], [0, y + c, z + s], 0.004, PALETTE.metal, 3));
    }
  }
  return parts;
}

/** A toolbox somebody put down on the way home. */
export const toolbox = (): BufferGeometry[] => [
  box(0.42, 0.18, 0.2, 0x5b4038, { y: 0.09 }, 0.05),
  box(0.42, 0.05, 0.21, 0x4a352f, { y: 0.195 }, 0.05),
  rod([-0.1, 0.22, 0], [-0.08, 0.28, 0], 0.01, IRON, 3),
  rod([0.1, 0.22, 0], [0.08, 0.28, 0], 0.01, IRON, 3),
  rod([-0.09, 0.28, 0], [0.09, 0.28, 0], 0.012, IRON, 3),
];

/** A canvas bag on the ground with a leek and a loaf looking out. */
export const shoppingBag = (color: number): BufferGeometry[] => [
  tube(0.15, 0.17, 0.34, 6, color, { y: 0.17, sz: 0.62 }, 0.05),
  tube(0.035, 0.035, 0.34, 5, 0x9a7a4e, { x: 0.05, y: 0.4, rz: -0.25 }),
  tube(0.016, 0.022, 0.26, 4, 0x9da087, { x: -0.06, y: 0.38, rz: 0.2 }),
  lump(0.075, 0, 0x5e6b48, { x: -0.1, y: 0.53, sy: 1.5, sz: 0.5, rz: 0.3 }),
];

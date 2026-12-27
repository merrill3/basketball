import type { BufferGeometry } from 'three';
import { HOOP } from '../../config.ts';
import { FENCE } from '../../sim/court.ts';
import { Rng } from '../../sim/rng.ts';
import { box, cone, tube } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';

/** Curb stones: length, width, and how far they stand out of the ground. */
const STONE = { length: 1.34, width: 0.14, height: 0.09 };
/** How far toward the camera the curb runs. */
const CURB_END = 19.8;

/** Concrete stones all around the asphalt, each a little out of line. */
export function curb(): BufferGeometry[] {
  const rng = new Rng(31);
  const stones: BufferGeometry[] = [];
  const row = (x0: number, z0: number, x1: number, z1: number): void => {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.round(length / STONE.length);
    const turn = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i < count; i++) {
      const at = (i + 0.5) / count;
      stones.push(
        box(length / count - 0.025, 0.2, STONE.width, rng.chance(0.2) ? PALETTE.concreteDark : PALETTE.concrete, {
          x: x0 + (x1 - x0) * at + rng.range(-0.008, 0.008),
          y: STONE.height - 0.1 + rng.range(-0.018, 0.008),
          z: z0 + (z1 - z0) * at + rng.range(-0.008, 0.008),
          ry: turn + rng.range(-0.012, 0.012),
          rz: rng.range(-0.008, 0.008),
        }, 0.05),
      );
    }
  };
  const x = FENCE.x + STONE.width / 2;
  const z = FENCE.minZ - STONE.width / 2;
  row(-x, z, x, z);
  row(-x, z, -x, CURB_END);
  row(x, z, x, CURB_END);
  return stones;
}

/** Grass that found a gap: along the curb, in the corners, around the pole and where a crack begins. */
export function weeds(): BufferGeometry[] {
  const rng = new Rng(47);
  const blades: BufferGeometry[] = [];
  const tuft = (x: number, z: number, size: number): void => {
    const count = 3 + Math.floor(rng.next() * 4);
    for (let i = 0; i < count; i++) {
      const a = rng.next() * Math.PI * 2;
      const height = size * rng.range(0.55, 1.15);
      const lean = rng.range(0.15, 0.6);
      blades.push(
        cone(size * 0.09, height, 3, rng.chance(0.3) ? PALETTE.dirt : PALETTE.grass, {
          x: x + Math.cos(a) * size * 0.16 + Math.sin(a) * lean * height * 0.4,
          y: height * 0.42,
          z: z + Math.sin(a) * size * 0.16 + Math.cos(a) * lean * height * 0.4,
          rx: lean,
          ry: a,
        }, 0.12),
      );
    }
  };
  const back = FENCE.minZ + 0.07;
  for (let i = 0; i < 17; i++) tuft(rng.range(-FENCE.x, FENCE.x), back + rng.next() * 0.05, rng.range(0.14, 0.34));
  for (const side of [-1, 1]) {
    const x = side * (FENCE.x - 0.08);
    for (let i = 0; i < 9; i++) tuft(x, rng.range(FENCE.minZ, 9), rng.range(0.13, 0.3));
    for (let i = 0; i < 4; i++) tuft(x - side * rng.next() * 0.35, FENCE.minZ + 0.1 + rng.next() * 0.4, rng.range(0.25, 0.46));
  }
  for (const [x, z, size] of [
    [0.31, HOOP.poleZ + 0.18, 0.24],
    [-0.3, HOOP.poleZ - 0.1, 0.18],
    [5.3, -2.7, 0.2],
    [5.1, -2.0, 0.14],
    [-1.7, -3.1, 0.16],
    [8.6, 3.2, 0.2],
    [-8.9, 5.8, 0.18],
    [-8.4, 1.35, 0.15],
  ]) {
    tuft(x, z, size);
  }
  return blades;
}

/** The iron lid over the pipes, next to the court. */
export const manhole = (): BufferGeometry[] => [
  tube(0.4, 0.4, 0.02, 12, PALETTE.concreteDark, { x: 8.55, y: 0.004, z: -0.4 }, 0.05),
  tube(0.32, 0.32, 0.02, 12, PALETTE.metalDark, { x: 8.55, y: 0.012, z: -0.4 }, 0.08),
  ...[-0.16, 0, 0.16].map((o) => box(0.4 - Math.abs(o) * 0.8, 0.02, 0.05, PALETTE.metal, { x: 8.55, y: 0.018, z: -0.4 + o })),
];

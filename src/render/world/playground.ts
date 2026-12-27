import type { BufferGeometry } from 'three';
import { TorusGeometry } from 'three';
import type { Rng } from '../../sim/rng.ts';
import { box, cone, lump, merge, paint, place, tube } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import { loosen } from './breeze.ts';
import type { Point } from './shapes.ts';
import { bar, facets } from './shapes.ts';

/** Paint from the shed: whatever was left that spring. */
const PAINT = [0xb9ac93, 0x74808a, 0xb08a45, 0x9a5b42, 0x6f7d5c];

/** Half a globe of bent pipes, the kind every yard has. */
export function climbingFrame(x: number, z: number, radius: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const ribs = 8;
  const steps = 5;
  const on = (a: number, k: number): Point => {
    const e = (k / steps) * (Math.PI / 2);
    return [x + Math.cos(a) * Math.cos(e) * radius, Math.sin(e) * radius * 1.08, z + Math.sin(a) * Math.cos(e) * radius];
  };
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2 + 0.2;
    const next = ((i + 1) / ribs) * Math.PI * 2 + 0.2;
    for (let k = 0; k < steps; k++) {
      parts.push(bar(on(a, k), on(a, k + 1), 0.045, 4, PAINT[i % PAINT.length]));
      if (k > 0 && k < steps) parts.push(bar(on(a, k), on(next, k), 0.04, 4, PAINT[(k + 2) % PAINT.length]));
    }
  }
  return merge(parts);
}

/** Swings on an A-frame. The frame stands still, the seats do not. */
export function swings(x: number, z: number): { frame: BufferGeometry; seats: BufferGeometry } {
  const h = 2.3;
  const w = 1.9;
  const frame: BufferGeometry[] = [bar([x - w, h, z], [x + w, h, z], 0.05, 5, PAINT[1])];
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) frame.push(bar([x + s * w, h, z], [x + s * (w + 0.12), 0, z + f * 0.8], 0.05, 5, PAINT[2]));
  }
  const seats: BufferGeometry[] = [];
  for (const [i, s] of [-0.85, 0.85].entries()) {
    const parts = [box(0.62, 0.05, 0.26, PALETTE.wood, { x: x + s, y: 0.55, z })];
    for (const e of [-0.27, 0.27]) parts.push(bar([x + s + e, 0.55, z], [x + s + e, h, z], 0.018, 3, PALETTE.metal));
    seats.push(loosen(merge(parts), (_x, y) => 0.16 * Math.max(0, 1 - y / h), 1.3 + i * 0.9, 1.7));
  }
  return { frame: merge(frame), seats: merge(seats) };
}

/** Old tires, half dug in and painted, around a bed of marigolds and asters. */
export function flowerBed(rng: Rng, x: number, z: number, rx: number, rz: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const count = 13;
  const soil: Point[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const px = x + Math.cos(a) * rx;
    const pz = z + Math.sin(a) * rz;
    soil.push([x + Math.cos(-a) * rx, 0.1, z + Math.sin(-a) * rz]);
    const tangent = Math.atan2(-(Math.cos(a) * rz), -Math.sin(a) * rx);
    parts.push(paint(place(new TorusGeometry(0.31, 0.115, 5, 9, Math.PI), { x: px, y: -0.07, z: pz, ry: tangent }), PAINT[(i * 2) % PAINT.length], 0.1));
  }
  parts.push(facets([soil], 0x43352a, 0.1));
  const blossoms = [0xc98f35, 0xd9cdb4, 0xa85a3a, 0xb98a94];
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = Math.sqrt(rng.next()) * 0.78;
    const px = x + Math.cos(a) * rx * d;
    const pz = z + Math.sin(a) * rz * d;
    const h = rng.range(0.22, 0.5);
    parts.push(cone(0.1, h, 4, PALETTE.leaf, { x: px, y: 0.1 + h / 2, z: pz, ry: a }), lump(rng.range(0.06, 0.1), 0, blossoms[i % blossoms.length], { x: px, y: 0.12 + h, z: pz, ry: a }));
  }
  return merge(parts);
}

/** The frame for beating carpets, with one left out to air. */
export function carpetFrame(x: number, z: number, turn: number): { frame: BufferGeometry; carpet: BufferGeometry } {
  const w = 1.35;
  const h = 2;
  const frame = [
    bar([-w, 0, 0], [-w, h, 0], 0.055, 5, PAINT[1]),
    bar([w, 0, 0], [w, h, 0], 0.055, 5, PAINT[1]),
    bar([-w - 0.1, h, 0], [w + 0.1, h, 0], 0.055, 5, PAINT[1]),
    bar([-w, 1.15, 0], [w, 1.15, 0], 0.035, 4, PAINT[1]),
  ];
  // The pattern is laid on in layers, a finger apart.
  const cloth: BufferGeometry[] = [];
  const half = 0.98;
  const top = h + 0.07;
  const low = 0.52;
  const layer = (l: number, b: number, r: number, t: number, color: number, k: number): void => {
    const o = 0.08 + k * 0.012;
    cloth.push(facets([[[l, b, o], [r, b, o], [r, t, o], [l, t, o]]], color));
  };
  layer(-half, low, half, top, 0x7a3426, 0);
  layer(-half + 0.09, low + 0.09, half - 0.09, top - 0.06, 0xb5935a, 1);
  layer(-half + 0.15, low + 0.15, half - 0.15, top - 0.12, 0x5a2a22, 2);
  layer(-half + 0.27, low + 0.27, half - 0.27, top - 0.24, 0x8c4530, 3);
  const cy = (low + top) / 2;
  const gem = (s: number, tall: number, color: number, k: number): void => {
    const o = 0.08 + k * 0.012;
    cloth.push(facets([[[-s, cy, o], [0, cy - tall, o], [s, cy, o], [0, cy + tall, o]]], color));
  };
  gem(0.56, 0.44, 0xb5935a, 4);
  gem(0.44, 0.34, 0x3f3a3a, 5);
  gem(0.22, 0.17, 0xc7b795, 6);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) {
      const px = s * 0.62;
      const py = cy + e * 0.4;
      cloth.push(facets([[[px - 0.09, py, 0.14], [px, py - 0.09, 0.14], [px + 0.09, py, 0.14], [px, py + 0.09, 0.14]]], 0xb5935a));
    }
  }
  // The back half hangs lower, and the fold lies over the bar.
  cloth.push(facets([[[half, top, 0.08], [half, top, -0.08], [-half, top, -0.08], [-half, top, 0.08]]], 0x7a3426));
  cloth.push(facets([[[half, 0.3, -0.08], [-half, 0.3, -0.08], [-half, top, -0.08], [half, top, -0.08]]], 0x5e3a2c));
  for (let i = 0; i < 14; i++) {
    const px = -half + 0.05 + (i * (half * 2 - 0.1)) / 13;
    layer(px - 0.025, low - 0.09, px + 0.025, low, 0xc7b795, 0);
  }
  const put = { x, z, ry: turn };
  return {
    frame: place(merge(frame), put),
    carpet: loosen(place(merge(cloth), put), (_x, y) => 0.025 * Math.max(0, 2 - y), 2.2, 1.4),
  };
}

/** A bench of two concrete feet and three boards. */
export function bench(x: number, z: number, turn: number): BufferGeometry {
  const parts = [-0.7, 0.7].map((s) => box(0.16, 0.42, 0.42, PALETTE.concrete, { x: s, y: 0.21 }));
  for (let i = 0; i < 3; i++) parts.push(box(1.9, 0.05, 0.12, 0x8d6a42, { y: 0.45, z: -0.15 + i * 0.15 }, 0.1));
  parts.push(tube(0.1, 0.13, 0.5, 6, PALETTE.rust, { x: 1.35, y: 0.25 }));
  return place(merge(parts), { x, z, ry: turn });
}

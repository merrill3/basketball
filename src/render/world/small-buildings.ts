import type { BufferGeometry } from 'three';
import type { Rng } from '../../sim/rng.ts';
import { box, merge } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import type { Faces } from './faces.ts';
import { shade, shine } from './faces.ts';
import { lightPool } from './ground.ts';
import type { Lamps } from './lamps.ts';
import { facets } from './shapes.ts';

/** Faded paint of the garages, dark and close to each other: they stand behind the hoop from some angles. */
const GARAGE_PAINT = [0x6a5a45, 0x5f6b58, 0x7a4c38, 0x5c6468, 0x6b6250, 0x72553c];

export interface GarageRow {
  /** The left end and the fronts. */
  x: number;
  z: number;
  count: number;
  width: number;
  /** Height of each ridge. */
  tops: number[];
}

/** How much higher a ridge is than the edge of its roof. */
const RISE = 0.34;

/** Height of the roofs above a spot along the row. */
export function roofAt(row: GarageRow, x: number): number {
  const at = (x - row.x) / row.width - 0.5;
  const i = Math.min(row.count - 1, Math.max(0, Math.round(at)));
  return row.tops[i] - RISE * Math.min(1, Math.abs(at - i) * 2);
}

/** A row of sheet-metal garages. Bought one at a time, so no two sit quite level. */
export function buildGarages(rng: Rng, x: number, z: number, count: number): { row: GarageRow; shape: BufferGeometry } {
  const width = 3.05;
  const depth = 5.2;
  const parts: BufferGeometry[] = [];
  const tops: number[] = [];
  for (let i = 0; i < count; i++) {
    const cx = x + (i + 0.5) * width;
    const h = 2.12 + rng.range(-0.08, 0.1);
    const front = z + rng.range(-0.16, 0.16);
    const w = width / 2 - 0.05;
    const color = GARAGE_PAINT[(i * 2 + 1) % GARAGE_PAINT.length];
    tops.push(h + RISE + 0.03);
    parts.push(
      facets(
        [
          [[cx - w, 0, front], [cx + w, 0, front], [cx + w, h, front], [cx, h + RISE, front], [cx - w, h, front]],
          [[cx + w, 0, front], [cx + w, 0, front - depth], [cx + w, h, front - depth], [cx + w, h, front]],
          [[cx - w, 0, front - depth], [cx - w, 0, front], [cx - w, h, front], [cx - w, h, front - depth]],
        ],
        color,
        0.03,
      ),
    );
    // The roof sheets overhang a little.
    const e = 0.12;
    const slope = (s: number, tint: number): BufferGeometry => {
      const a: [number, number, number] = [cx + s * (w + e), h - 0.06, front + e];
      const b: [number, number, number] = [cx + s * (w + e), h - 0.06, front - depth];
      const c: [number, number, number] = [cx, h + RISE + 0.03, front - depth];
      const d: [number, number, number] = [cx, h + RISE + 0.03, front + e];
      return facets([s > 0 ? [a, b, c, d] : [b, a, d, c]], tint);
    };
    parts.push(slope(1, 0x7c6f62), slope(-1, 0x6a5d52));
    // Double doors: frame, two leaves with ribs, a bar and a patch of rust.
    const dw = 1.22;
    const dh = h - 0.14;
    parts.push(box(dw * 2 + 0.16, dh + 0.08, 0.05, shade(color, 0.72), { x: cx, y: (dh + 0.08) / 2, z: front + 0.03 }));
    for (const s of [-1, 1]) {
      parts.push(box(dw - 0.04, dh, 0.05, shade(color, rng.range(1.05, 1.22)), { x: cx + (s * dw) / 2, y: dh / 2 + 0.03, z: front + 0.07 }));
      for (let k = 0; k < 2; k++) parts.push(box(0.05, dh - 0.2, 0.04, shade(color, 0.86), { x: cx + s * (0.36 + k * 0.42), y: dh / 2 + 0.03, z: front + 0.11 }));
    }
    parts.push(box(0.5, 0.07, 0.06, PALETTE.metalDark, { x: cx, y: 1.06, z: front + 0.13 }));
    if (rng.chance(0.6)) {
      const s = rng.chance(0.5) ? 1 : -1;
      parts.push(facets([[[cx + s * 0.25 - 0.2, 0.03, front + 0.12], [cx + s * 0.8 + 0.2, 0.03, front + 0.12], [cx + s * 0.7 + 0.1, 0.42, front + 0.12], [cx + s * 0.4, 0.26, front + 0.12]]], shade(PALETTE.rust, 0.8)));
    }
  }
  return { row: { x, z, count, width, tops }, shape: merge(parts) };
}

/** The transformer booth: a brick box that hums. */
export function buildBooth(x: number, z: number): BufferGeometry {
  const parts = [
    box(4.2, 2.9, 3.4, 0x9a8468, { x, y: 1.45, z }, 0.03),
    box(4.3, 0.35, 3.5, 0x6d6258, { x, y: 0.17, z }),
    box(4.8, 0.22, 4, PALETTE.concreteDark, { x, y: 3.01, z }),
    // Double door in two grays, and vents above and beside it.
    box(1.7, 2.1, 0.08, 0x4e5654, { x: x - 0.8, y: 1.15, z: z + 1.72 }),
    box(0.78, 1.96, 0.06, 0x68736f, { x: x - 1.21, y: 1.13, z: z + 1.78 }),
    box(0.78, 1.96, 0.06, 0x606b68, { x: x - 0.39, y: 1.13, z: z + 1.78 }),
    box(0.95, 0.7, 0.08, 0x3c3835, { x: x + 1.15, y: 2.1, z: z + 1.72 }),
    facets([[[x - 1.42, 1.62, z + 1.83], [x - 1, 1.62, z + 1.83], [x - 1.21, 1.98, z + 1.83]]], 0xb58f3e),
  ];
  for (let i = 0; i < 4; i++) parts.push(box(0.95, 0.06, 0.1, 0x8a8276, { x: x + 1.15, y: 1.82 + i * 0.18, z: z + 1.78, rx: 0.5 }));
  return merge(parts);
}

/** A kiosk that sells bread, water and ice cream. The brightest thing at the edge of the yard, and it is small. */
export function buildKiosk(f: Faces, lamps: Lamps, x: number, z: number, turn: number): void {
  const lamp = lamps.add(0xf0bd77);
  lamps.set(lamp, 0.66);
  const w = 1.5;
  const d = 2.1;
  const body = 0x6d7c74;
  const pane = (r0: number, r1: number, u0: number, u1: number): void => {
    f.rect(r0, u0, r1, u1, 0.02, 0x3a332c, shine(lamp, 0.82, 1.08));
  };
  const front = (wide: number): void => {
    f.rect(-wide, 0, wide, 0.98, 0, body, { lamp, share: [0, 0, 0.12, 0.12] });
    f.rect(-wide, 0.2, wide, 0.3, 0.03, shade(body, 0.75));
    f.rect(-wide, 2.16, wide, 2.6, 0, body, shine(lamp, 0.35, 0.12));
    pane(-wide, wide, 0.98, 2.16);
    for (const r of [-wide + 0.05, -wide / 3, wide / 3, wide - 0.05]) f.rect(r - 0.05, 0.98, r + 0.05, 2.16, 0.06, 0xb4aa98, shine(lamp, 0.25));
  };
  f.wall(x, 0, z, turn);
  front(w);
  // Goods on the shelves, seen against the light, and the hatch with its counter.
  const goods = shine(lamp, 0.42);
  for (let i = 0; i < 11; i++) {
    const r = -w + 0.16 + i * 0.265;
    if (i > 4 && i < 7) continue;
    const h = 0.16 + ((i * 7) % 5) * 0.035;
    f.rect(r, 1.02, r + 0.16, 1.02 + h, 0.04, 0x4a3a2c, goods);
    f.rect(r + 0.04, 1.52, r + 0.2, 1.52 + h * 0.8, 0.04, 0x4a3a2c, goods);
  }
  f.rect(-w, 1.48, -0.5, 1.52, 0.05, 0x4a3a2c, goods);
  f.rect(0.5, 1.48, w, 1.52, 0.05, 0x4a3a2c, goods);
  f.block(-0.55, 0.92, 0, 0.55, 1, 0.34, 0xb9ac93, shine(lamp, 0.6));
  // The awning, in stripes.
  for (let i = 0; i < 7; i++) {
    const a = -w - 0.1 + (i * (2 * w + 0.2)) / 7;
    const b = a + (2 * w + 0.2) / 7;
    const cloth = i % 2 ? 0xc3b59b : 0x8d5a42;
    f.quad([a, 2.14, 0.95], [b, 2.14, 0.95], [b, 2.5, 0.02], [a, 2.5, 0.02], cloth, shine(lamp, 0.3, 0.1));
    f.rect(a, 1.98, b, 2.14, 0.95, cloth, shine(lamp, 0.22));
  }
  const side = (dir: number): void => {
    const s = Math.sin(turn);
    const c = Math.cos(turn);
    f.wall(x + dir * w * c - (d / 2) * s, 0, z - dir * w * s - (d / 2) * c, turn + (dir * Math.PI) / 2);
    front(d / 2);
  };
  side(-1);
  side(1);
  f.wall(x, 0, z, turn);
  f.block(-w - 0.16, 2.6, -d - 0.1, w + 0.16, 2.78, 0.2, 0x5d5a55);
  f.block(-0.9, 2.78, -0.5, 0.9, 3.16, -0.3, 0x8d5a42, shine(lamp, 0.12));
  lightPool(f, lamp, 0, 4.2, 4.8, 0.66);
  // Crates by the wall.
  f.block(w + 0.15, 0, -0.9, w + 0.75, 0.34, -0.3, 0x8a643f, shine(lamp, 0.12));
  f.block(w + 0.18, 0.34, -0.86, w + 0.72, 0.66, -0.32, 0x6f7d5c, shine(lamp, 0.12));
}

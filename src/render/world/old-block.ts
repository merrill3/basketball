import { Color } from 'three';
import type { Rng } from '../../sim/rng.ts';
import type { ExtraSpot } from '../crowd/extras.ts';
import { PALETTE } from '../palette.ts';
import type { Faces, Shine } from './faces.ts';
import { shade, shine } from './faces.ts';
import { lightPool } from './ground.ts';
import type { Homes } from './homes.ts';
import type { Lamps } from './lamps.ts';
import { NO_LAMP } from './lamps.ts';
import { mural } from './mural.ts';
import type { Point } from './shapes.ts';

const FLOOR = 2.9;
const BASE = 1.3;
const FLOORS = 5;
const BAY = 3.1;
const DEPTH = 12;
const TOP = BASE + FLOORS * FLOOR;
/** How bright a window is when someone is home. Dim, so nobody mistakes it for a point. */
const DIM: [number, number] = [0.3, 0.6];
const TINTS = [PALETTE.windowHome, 0xd08f55, 0xb99a72, 0xc47f4c];

interface OldBlock {
  /** The front stands at this x and looks toward the yard. */
  x: number;
  /** End nearest to the camera. The block runs away from there. */
  near: number;
  bays: number;
  wall: number;
  trim: number;
  /** Bays with balconies, and bays with an entrance and its stairs. */
  balconies: readonly number[];
  stairs: readonly number[];
  roof: 'flat' | 'pitched';
  /** The end wall has no windows but a painting. */
  painted?: boolean;
}

function oldWindow(f: Faces, rng: Rng, m: number, u: number, w: number, h: number, wall: Color, trim: number, lamp: number): void {
  const a = m - w / 2;
  const b = m + w / 2;
  const near: Shine = shine(lamp, 0.16);
  f.rect(a - 0.14, u - 0.14, b + 0.14, u + h + 0.14, 0.05, trim, near);
  f.rect(a, u, b, u + h, 0.09, PALETTE.windowDark, shine(lamp, 0.85, 1));
  if (rng.chance(0.4)) {
    const cloth = shade(PALETTE.windowDark, 1.6);
    f.quad([a, u, 0.12], [a + w * 0.16, u, 0.12], [a + w * 0.3, u + h, 0.12], [a, u + h, 0.12], cloth, shine(lamp, 0.62));
    f.quad([b - w * 0.16, u, 0.12], [b, u, 0.12], [b, u + h, 0.12], [b - w * 0.3, u + h, 0.12], cloth, shine(lamp, 0.62));
  }
  const bar = shade(trim, 1.08);
  f.rect(m - 0.05, u, m + 0.05, u + h, 0.15, bar, shine(lamp, 0.25));
  f.rect(a, u + h * 0.68, b, u + h * 0.68 + 0.08, 0.15, bar, shine(lamp, 0.25));
  f.block(a - 0.18, u - 0.24, 0, b + 0.18, u - 0.14, 0.22, shade(wall, 1.1), near);
}

const PANELS = [0x8fb0ac, 0xc4ae7c, 0xb98a68, 0x93a777, 0xd2c4a4, 0xb46f52, 0x7f9cb0, 0xcf9f6a];

/** A balcony with a sheet-metal front and whatever does not fit in the flat. Says whether it is open, with room for a washing line. */
function balcony(f: Faces, rng: Rng, m: number, floor: number, lamp: number): boolean {
  const w = 1.42;
  const out = 1.05;
  const panel = shade(PANELS[Math.floor(rng.next() * PANELS.length)], rng.range(0.9, 1.08));
  f.block(m - w, floor - 0.16, 0, m + w, floor, out, shade(PALETTE.concrete, 0.95));
  if (rng.chance(0.35)) {
    // Closed in with glass.
    f.block(m - w, floor, 0, m + w, floor + 1.02, out, panel, shine(lamp, 0.08));
    f.block(m - w, floor + 1.02, 0, m + w, floor + 2.44, out - 0.04, PALETTE.windowDark, shine(lamp, 0.8));
    for (let i = 0; i <= 4; i++) {
      const x = m - w + 0.05 + ((2 * w - 0.1) * i) / 4;
      f.rect(x - 0.05, floor + 1.02, x + 0.05, floor + 2.44, out + 0.03, 0xb5a994, shine(lamp, 0.2));
    }
    f.block(m - w - 0.08, floor + 2.44, 0, m + w + 0.08, floor + 2.56, out + 0.1, PALETTE.metal);
    return false;
  }
  f.rect(m - w, floor + 0.14, m + w, floor + 0.98, out, panel);
  f.quad([m + w, floor + 0.14, out], [m + w, floor + 0.14, 0], [m + w, floor + 0.98, 0], [m + w, floor + 0.98, out], shade(panel, 0.9));
  f.quad([m - w, floor + 0.14, 0], [m - w, floor + 0.14, out], [m - w, floor + 0.98, out], [m - w, floor + 0.98, 0], shade(panel, 0.9));
  f.block(m - w - 0.04, floor + 0.98, 0, m + w + 0.04, floor + 1.06, out + 0.06, PALETTE.metal);
  const stuff = rng.next();
  if (stuff < 0.3) f.block(m - w + 0.15, floor + 1.06, 0.45, m - w + 1.3, floor + 1.32, 0.9, 0x6b5a48);
  else if (stuff < 0.5) f.block(m + w - 0.7, floor, 0.1, m + w - 0.1, floor + 1.8, 0.6, 0x7a6a58);
  return true;
}

/** A stairwell: half-height windows that never line up with the flats, and a door with a lamp and a bench. */
function stairs(f: Faces, m: number, wall: Color, trim: number, porch: number): void {
  for (let k = 0; k < FLOORS - 1; k++) {
    const u = BASE + k * FLOOR + 2.1;
    f.rect(m - 0.75, u - 0.1, m + 0.75, u + 1.35, 0.05, trim);
    f.rect(m - 0.62, u, m + 0.62, u + 1.25, 0.09, PALETTE.windowSky, shine(porch, 0.28));
    f.rect(m - 0.04, u, m + 0.04, u + 1.25, 0.14, trim);
  }
  const light = (low: number, high: number): Shine => ({ lamp: porch, share: [low, low, high, high] });
  f.rect(m - 1.5, 0, m + 1.5, 2.7, 0.04, wall, light(0.3, 0.62));
  f.rect(m - 0.7, 0.2, m + 0.7, 2.4, 0.1, 0x5e4a3a, light(0.12, 0.4));
  f.rect(m - 0.03, 0.2, m + 0.03, 2.4, 0.15, 0x33291f);
  f.block(m - 1.5, 2.7, 0, m + 1.5, 2.92, 1.9, shade(PALETTE.concrete, 1.05), shine(porch, 0.55));
  f.block(m - 0.16, 2.45, 0.1, m + 0.16, 2.62, 0.3, PALETTE.metal, shine(porch, 1.2));
  lightPool(f, porch, m, 2.9, 4.4, 0.62);
  for (const side of [-1, 1]) {
    f.block(m + side * 2.4 - 0.25, 0, 0.5, m + side * 2.4 + 0.25, 0.42, 2.2, PALETTE.concreteDark, shine(porch, 0.12));
    f.block(m + side * 2.4 - 0.3, 0.42, 0.45, m + side * 2.4 + 0.3, 0.52, 2.25, 0x7d5c3c, shine(porch, 0.25));
  }
}

function roof(f: Faces, rng: Rng, length: number, kind: OldBlock['roof'], trim: number): void {
  if (kind === 'flat') {
    f.block(-0.3, TOP, -DEPTH, length + 0.3, TOP + 0.5, 0.45, shade(PALETTE.concreteDark, 0.9));
    for (let r = 4; r < length; r += rng.range(6, 11)) {
      f.block(r, TOP + 0.5, -4.5, r + 1.1, TOP + 1.7, -3.6, PALETTE.concreteDark);
      f.block(r - 0.1, TOP + 1.7, -4.6, r + 1.2, TOP + 1.85, -3.5, PALETTE.metal);
    }
    return;
  }
  const slate = 0x5e5650;
  const rise = 3.4;
  const eave = 0.6;
  f.block(-0.35, TOP, -DEPTH, length + 0.35, TOP + 0.35, 0.42, trim);
  const ridge = -DEPTH / 2;
  const low = TOP + 0.35;
  // Broad strips of slate, no two quite the same gray.
  const strips = Math.ceil(length / 3.1);
  for (let i = 0; i < strips; i++) {
    const a = i === 0 ? -eave : (i / strips) * length;
    const b = i === strips - 1 ? length + eave : ((i + 1) / strips) * length;
    const ta = i === 0 ? 4.4 : Math.max(4.4, a);
    const tb = i === strips - 1 ? length - 4.4 : Math.min(length - 4.4, b);
    if (tb <= ta) {
      const t = i < strips / 2 ? 4.4 : length - 4.4;
      const k = (v: number): number => Math.max(0, Math.min(1, i < strips / 2 ? (v + eave) / (t + eave) : (length + eave - v) / (length + eave - t)));
      f.quad([a, low, eave], [b, low, eave], [b, low + rise * k(b), eave + (ridge - eave) * k(b)], [a, low + rise * k(a), eave + (ridge - eave) * k(a)], shade(slate, rng.range(0.88, 1.1)));
      // The corner up to the end of the ridge.
      const v = i < strips / 2 ? b : a;
      const inner: Point = [v, low + rise * k(v), eave + (ridge - eave) * k(v)];
      const top: Point = [t, low + rise, ridge];
      if (i < strips / 2) f.tri([v, low, eave], top, inner, shade(slate, 0.95));
      else f.tri([v, low, eave], inner, top, shade(slate, 0.95));
      continue;
    }
    f.quad([a, low, eave], [b, low, eave], [tb, low + rise, ridge], [ta, low + rise, ridge], shade(slate, rng.range(0.88, 1.1)));
  }
  f.quad([-eave, low, -DEPTH - eave], [-eave, low, eave], [4.4, low + rise, ridge], [4.4, low + rise, ridge], shade(slate, 0.85));
  for (let r = 6; r < length - 5; r += rng.range(7, 10)) {
    f.block(r, low + 0.6, ridge + 1.4, r + 0.9, low + rise + 1.1, ridge + 2.3, PALETTE.brick);
    f.block(r - 0.1, low + rise + 1.1, ridge + 1.3, r + 1, low + rise + 1.28, ridge + 2.4, PALETTE.metal);
  }
}

interface BuiltBlock {
  homes: Homes;
  /** Both ends of every washing line on the balconies. */
  lines: [Point, Point][];
  /** Open balconies without washing, where somebody can lean on the rail and watch. */
  viewpoints: ExtraSpot[];
}

/** A long five-floor block at the side of the yard, older and lower than the two that keep score. */
export function buildOldBlock(f: Faces, lamps: Lamps, rng: Rng, b: OldBlock): BuiltBlock {
  const homes: Homes = { lamps: [], bright: [] };
  const lines: BuiltBlock['lines'] = [];
  const viewpoints: ExtraSpot[] = [];
  const length = b.bays * BAY;
  const left = b.x < 0;
  // Bay 0 is always the one nearest to the camera, on both sides of the yard.
  const face = (): Faces => f.wall(b.x, 0, b.near, left ? Math.PI / 2 : -Math.PI / 2, left ? 1 : -1);
  face();
  for (let i = 0; i < b.bays; i++) {
    const r = i * BAY;
    const m = r + BAY / 2;
    const stairwell = b.stairs.includes(i);
    for (let k = 0; k < FLOORS; k++) {
      const floor = BASE + k * FLOOR;
      const wall = shade(b.wall, rng.range(0.94, 1.05) * (0.9 + k * 0.03));
      if (stairwell) {
        f.rect(r, floor, r + BAY, floor + FLOOR, 0, wall);
        continue;
      }
      const lamp = lamps.add(TINTS[Math.floor(rng.next() * TINTS.length)]);
      homes.lamps.push(lamp);
      homes.bright.push(rng.range(...DIM));
      f.rect(r, floor, r + BAY, floor + FLOOR, 0, wall, shine(lamp, 0.08));
      const wide = b.balconies.includes(i);
      oldWindow(f, rng, m, floor + (wide ? 0.3 : 0.9), wide ? 1.9 : 1.5, wide ? 2.1 : 1.55, wall, b.trim, lamp);
      if (wide && k > 0 && balcony(f, rng, m, floor, lamp)) {
        const out = (meters: number): number => b.x + (left ? meters : -meters);
        if (rng.chance(0.6)) lines.push([[out(1.12), floor + 2.3, b.near - m - 1.35], [out(1.12), floor + 2.3, b.near - m + 1.35]]);
        // A little off the middle, between the box on the rail and the cupboard that some balconies have.
        else viewpoints.push({ x: out(0.65), y: floor, z: b.near - m - 0.3, facing: left ? -Math.PI / 2 : Math.PI / 2, pose: 'leaning' });
      }
    }
    f.rect(r, 0, r + BAY, BASE, 0.06, shade(PALETTE.concreteDark, rng.range(0.74, 0.86)));
  }
  for (const i of b.stairs) {
    const porch = lamps.add(0xe0a660);
    lamps.atDusk(porch, 0.85);
    stairs(f, (i + 0.5) * BAY, shade(b.wall, 0.95), b.trim, porch);
  }
  roof(f, rng, length, b.roof, b.trim);

  // The end wall that looks at the camera.
  f.wall(b.x + (left ? -DEPTH / 2 : DEPTH / 2), 0, b.near, 0);
  f.rect(-DEPTH / 2, 0, DEPTH / 2, TOP, 0, shade(b.wall, 0.95));
  if (b.painted) mural(f, b.wall, DEPTH / 2, TOP);
  else for (let k = 0; k < FLOORS; k++) oldWindow(f, rng, 0, BASE + k * FLOOR + 0.9, 1.5, 1.55, new Color(b.wall), b.trim, NO_LAMP);
  return { homes, lines, viewpoints };
}

import type { Color } from 'three';
import type { Rng } from '../../sim/rng.ts';
import { PALETTE } from '../palette.ts';
import type { Faces, Shine } from './faces.ts';
import { shade, shine } from './faces.ts';

/** Openings, measured from the floor of each flat. All light ends on the same two lines, so a lit floor reads as one band. */
export const SILL = 0.86;
export const HEAD = 2.42;
const WINDOW_WIDTH = 2.06;
/** How far the glass sits behind the wall. */
export const REVEAL = 0.24;
const BALCONY = { width: 3.06, depth: 1.15 };
/** Thickness of anything laid on a wall that stands 140 m away. Thinner layers would fight for the same pixels. */
export const LAYER = 0.05;

/** What people clad their balconies with, and the frames they chose. */
const CLADDING = [0x9c9182, 0x7f8a86, 0xa68a62, 0x7a8068, 0x94786a, 0xb8ad9a, 0x8a6f52, 0x6f7880];
const FRAMES = [0xb3a996, 0xaba08f, 0x7a5f43, 0x8d8376, 0xbab09c];

export interface Bay {
  /** Left and right edge along the front, and the height of the floor. */
  left: number;
  right: number;
  floor: number;
  /** Top of this storey. */
  top: number;
  lamp: number;
  /** The lamp of the storey underneath, which lights the bottom of a balcony. */
  below: number;
  wall: Color;
  /** Paint for the balcony when the whole storey is one color. */
  clad?: Color;
  /** A neighbor appears in this window on the title screen, this far right of the middle. Nothing hangs in their way. */
  stand?: number;
}

/** The wall around an opening. It catches the light of its own window, most of all at the edge of the glass. */
function surround(f: Faces, bay: Bay, a: number, b: number, c: number, d: number): void {
  const { left: r0, right: r1, floor: u0, top: u1, wall, lamp } = bay;
  const NEAR = 0.36;
  const FAR = 0.08;
  const light = (s0: number, s1: number, s2: number, s3: number): Shine => ({ lamp, share: [s0, s1, s2, s3] });
  f.quad([r0, u0, 0], [r1, u0, 0], [c, b, 0], [a, b, 0], wall, light(FAR, FAR, NEAR, NEAR));
  f.quad([a, d, 0], [c, d, 0], [r1, u1, 0], [r0, u1, 0], wall, light(NEAR, NEAR, FAR, FAR));
  f.quad([r0, u0, 0], [a, b, 0], [a, d, 0], [r0, u1, 0], wall, light(FAR, NEAR, NEAR, FAR));
  f.quad([c, b, 0], [r1, u0, 0], [r1, u1, 0], [c, d, 0], wall, light(NEAR, FAR, FAR, NEAR));
}

/** Glass from `a` to `b`, with a pale slant where it mirrors the sky while the light is off. */
function glass(f: Faces, rng: Rng, a: number, u0: number, b: number, u1: number, out: number, lamp: number): void {
  const bright = rng.range(0.94, 1.03);
  const low = bright * 0.88;
  const high = bright * 1.05;
  f.rect(a, u0, b, u1, out, PALETTE.windowDark, shine(lamp, low, high));
  const w = b - a;
  const at = a + w * rng.range(0.05, 0.4);
  f.quad([at, u0, out + LAYER], [at + w * 0.2, u0, out + LAYER], [at + w * 0.52, u1, out + LAYER], [at + w * 0.32, u1, out + LAYER], shade(PALETTE.windowDark, 1.45), shine(lamp, low, high));
}

/** Whatever hangs or stands behind a window. */
function belongings(f: Faces, rng: Rng, a: number, u0: number, b: number, u1: number, out: number, lamp: number): void {
  const w = b - a;
  const h = u1 - u0;
  const cloth = shade(PALETTE.windowDark, 1.9);
  const veil = shine(lamp, 0.66, 0.74);
  const kind = rng.next();
  if (kind < 0.36) {
    f.quad([a, u0, out], [a + w * 0.13, u0, out], [a + w * 0.26, u1, out], [a, u1, out], cloth, veil);
    f.quad([b - w * 0.13, u0, out], [b, u0, out], [b, u1, out], [b - w * 0.26, u1, out], cloth, veil);
  } else if (kind < 0.5) {
    f.rect(a, u1 - h * rng.range(0.25, 0.48), b, u1, out, cloth, veil);
  } else if (kind < 0.64) {
    const at = a + w * rng.range(0.2, 0.7);
    f.quad([at, u0, out], [at + 0.22, u0, out], [at + 0.42, u0 + 0.62, out], [at - 0.2, u0 + 0.5, out], PALETTE.leafDark, shine(lamp, 0.3));
  }
}

export function windowBay(f: Faces, rng: Rng, bay: Bay): void {
  const { lamp, wall, floor } = bay;
  const m = (bay.left + bay.right) / 2;
  const a = m - WINDOW_WIDTH / 2;
  const b = m + WINDOW_WIDTH / 2;
  const u0 = floor + SILL;
  const u1 = floor + HEAD;
  surround(f, bay, a, u0, b, u1);
  const cheek = shade(wall, 0.8);
  const warm = shine(lamp, 0.55);
  f.quad([a, u0, 0], [a, u0, -REVEAL], [a, u1, -REVEAL], [a, u1, 0], cheek, warm);
  f.quad([b, u0, -REVEAL], [b, u0, 0], [b, u1, 0], [b, u1, -REVEAL], cheek, warm);
  f.quad([a, u1, -REVEAL], [b, u1, -REVEAL], [b, u1, 0], [a, u1, 0], cheek, warm);
  f.block(a - 0.08, u0 - 0.1, -REVEAL, b + 0.08, u0, 0.14, shade(PALETTE.concrete, 1.12), shine(lamp, 0.42));

  glass(f, rng, a, u0, b, u1, -REVEAL, lamp);
  if (bay.stand === undefined) belongings(f, rng, a, u0, b, u1, -REVEAL + LAYER * 1.4, lamp);
  const frame = FRAMES[Math.floor(rng.next() * FRAMES.length)];
  const edge = shine(lamp, 0.36);
  const o = -REVEAL + LAYER * 2.6;
  const w = b - a;
  const bar = 0.075;
  const post = (r: number): void => void f.rect(r - bar, u0, r + bar, u1, o, frame, edge);
  f.rect(a, u0, b, u0 + bar, o, frame, edge);
  f.rect(a, u1 - bar, b, u1, o, frame, edge);
  post(a + bar);
  post(b - bar);
  const kind = rng.next();
  if (bay.stand !== undefined) {
    post(a + w * (bay.stand > 0 ? 0.28 : 0.72));
  } else if (kind < 0.45) {
    // The old kind, with a small pane for airing.
    post(a + w * 0.36);
    f.rect(a, u1 - 0.52, a + w * 0.36, u1 - 0.4, o, frame, edge);
  } else if (kind < 0.75) {
    post(m);
  } else {
    post(a + w * 0.72);
  }
  if (rng.chance(0.2)) {
    // The outside half of an air conditioner.
    const at = rng.range(a, b - 0.9);
    f.block(at, floor + 0.12, 0, at + 0.86, floor + 0.62, 0.34, 0xa39a89, shine(lamp, 0.1));
    f.rect(at + 0.14, floor + 0.2, at + 0.56, floor + 0.54, 0.34 + LAYER, 0x5f5850);
  }
}

/** A balcony that its owners closed in, each in their own way. */
export function balconyBay(f: Faces, rng: Rng, bay: Bay): void {
  const { lamp, floor } = bay;
  const m = (bay.left + bay.right) / 2;
  const a = m - BALCONY.width / 2;
  const b = m + BALCONY.width / 2;
  const d = BALCONY.depth;
  f.rect(bay.left, floor, bay.right, bay.top, 0, shade(bay.wall, 0.86), shine(lamp, 0.12));
  f.block(a - 0.06, floor - 0.14, 0, b + 0.06, floor + 0.06, d + 0.06, shade(PALETTE.concrete, 1.05), shine(bay.below, 0.32));

  const clad = bay.clad ?? shade(CLADDING[Math.floor(rng.next() * CLADDING.length)], rng.range(0.88, 1.02));
  const rail = floor + SILL + 0.06;
  f.block(a, floor + 0.06, 0, b, rail, d, clad, shine(lamp, 0.06, 0.24));
  const kind = rng.next();
  if (kind < 0.35) {
    for (let r = a + 0.38; r < b - 0.2; r += 0.38) f.rect(r, floor + 0.1, r + 0.06, rail, d + LAYER, shade(clad, 0.76));
  } else if (kind < 0.6) {
    f.rect(a, floor + 0.3, b, floor + 0.44, d + LAYER, shade(clad, 0.8));
  }
  const frame = FRAMES[Math.floor(rng.next() * FRAMES.length)];
  f.block(a - 0.04, rail - 0.04, 0, b + 0.04, rail + LAYER, d + 0.08, frame, shine(lamp, 0.34));

  const u0 = rail + LAYER;
  const u1 = floor + HEAD + 0.08;
  const edge = shine(lamp, 0.36);
  f.block(a - 0.05, u1, 0, b + 0.05, u1 + 0.14, d + 0.07, shade(frame, 0.9), edge);
  glass(f, rng, a, u0, b, u1, d - 0.12, lamp);
  const flank = shine(lamp, 0.9, 1);
  f.quad([b - 0.02, u0, d - 0.12], [b - 0.02, u0, 0], [b - 0.02, u1, 0], [b - 0.02, u1, d - 0.12], PALETTE.windowDark, flank);
  f.quad([a + 0.02, u0, 0], [a + 0.02, u0, d - 0.12], [a + 0.02, u1, d - 0.12], [a + 0.02, u1, 0], PALETTE.windowDark, flank);
  if (rng.chance(0.4)) {
    // Washing drying behind the glass.
    let r = a + rng.range(0.3, 0.9);
    const line = u1 - 0.12;
    while (r < b - 0.7) {
      const w = rng.range(0.28, 0.55);
      f.rect(r, line - rng.range(0.5, 0.95), r + w, line, d - 0.03, shade(PALETTE.windowDark, 1.9), shine(lamp, 0.55));
      r += w + rng.range(0.08, 0.3);
      if (rng.chance(0.2)) break;
    }
  }
  const panes = rng.chance(0.18) ? 5 : 3 + Math.floor(rng.next() * 2);
  for (let i = 0; i <= panes; i++) {
    const r = a + 0.05 + ((b - a - 0.1) * i) / panes;
    f.rect(r - 0.05, u0, r + 0.05, u1, d + 0.03, frame, edge);
  }
  if (rng.chance(0.25)) f.rect(a, u0 + 0.9, b, u0 + 0.99, d + 0.03, frame, edge);
}

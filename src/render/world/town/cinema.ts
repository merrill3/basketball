import type { Shapes } from './build.ts';
import { KIND } from './build.ts';
import { frame } from './plan.ts';
import { s, TURN } from './words.ts';

/** How far up the long street it stands. */
const TOP = 462;
/** The picture on it: the wall around it, and its colors. Three rings make the sun, palest outside. */
const SIDE = 4;
const WALL = 0x8f8674;
const GROUND = 0x4d8792;
const SUN: readonly (readonly [number, number])[] = [[8, 0x86b3ae], [6.4, 0xf3ecc9], [4.4, 0xf1d76a]];
const HILLS = [0x7a5a73, 0x35605a];

/**
 * The cinema at the top of the long street: glass below, and above it one wall with a picture in colored stone, the sun over the hills.
 * Lamps keep it lit until the last film is over. Nothing in it has the color of the ball, and the wall around it shows that it is a picture.
 */
export function cinema(x: Shapes, hill: (x: number, z: number) => number): void {
  x.part = 'extra';
  const WIDE = 44;
  const GLASS = 3.6;
  const TALL = 14.4;
  const at = hill(...s(0, TOP)) + 1.4;
  const q = (r: number, y: number, out = 0): readonly [number, number, number] => { const [a, b] = frame(s(0, TOP), TURN)(r, -out); return [a, at + y, b]; };
  const w = WIDE / 2;
  x.box(s(0, TOP - 4), at - 1.4, TURN, WIDE + 6, 9, 1.4, 0xcabda6, 0xd8cbb2, 0xb3a68f, -4);
  x.box(s(0, TOP + 11), at, TURN, WIDE, 20, GLASS + TALL, 0x8f8674, 0x9a938a, 0x857c6b, -4);
  x.quad(q(-w + 2, 0, 0.6), q(w - 2, 0, 0.6), q(w - 2, GLASS, 0.6), q(-w + 2, GLASS, 0.6), 0xb9ad98, 1, 35.2, 0, 2.6, 5, KIND.shops);
  const plate = (r0: number, y0: number, r1: number, y1: number, out: number, color: number, kind: number): void => x.quad(q(r0, y0, out), q(r1, y0, out), q(r1, y1, out), q(r0, y1, out), color, 1, 0, 0, 0, 0, kind);
  plate(-w, GLASS, w, GLASS + TALL, 1, WALL, KIND.lit);
  const [L, B, T] = [w - SIDE, GLASS + 1.7, GLASS + TALL - 2];
  plate(-L, B, L, T, 2, GROUND, KIND.lit);
  // The sun stands left of the middle, half behind the hills.
  const disc = (r: number, y: number, size: number, out: number, color: number): void => {
    for (let i = 0; i < 12; i++) {
      const p = (k: number): readonly [number, number, number] => { const a = (k / 12) * Math.PI; return q(r + Math.cos(a) * size, y + Math.sin(a) * size, out); };
      x.tri(q(r, y, out), p(i), p(i + 1), color, 1, undefined, 0, KIND.lit);
    }
  };
  SUN.forEach(([size, color], i) => disc(-4.5, B + 2.4, size, 3 + i, color));
  const ridge = (out: number, color: number, tops: readonly (readonly [number, number])[]): void => {
    for (let i = 0; i + 1 < tops.length; i++) { const [[r0, y0], [r1, y1]] = [tops[i], tops[i + 1]]; x.quad(q(r0, B, out), q(r1, B, out), q(r1, B + y1, out), q(r0, B + y0, out), color, 1, 0, 0, 0, 0, KIND.lit); }
  };
  ridge(6, HILLS[0], [[-L, 3.4], [-12, 2.5], [-4, 3.6], [6, 4.9], [12, 3.5], [L, 5]]);
  ridge(7, HILLS[1], [[-L, 1.6], [-9, 2.6], [1, 1.5], [10, 2.2], [L, 1.3]]);
}

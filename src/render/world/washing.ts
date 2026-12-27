import type { BufferGeometry } from 'three';
import type { Rng } from '../../sim/rng.ts';
import { merge } from '../lowpoly.ts';
import { loosen } from './breeze.ts';
import type { Point } from './shapes.ts';
import { bar, facets } from './shapes.ts';

/** Washed often and dried in the sun: nothing on the line is bright any more. */
const CLOTH = [0xb9ac93, 0x8f8f86, 0x9a6a50, 0x75808a, 0xa8916a, 0x7a8068, 0xc4b9a2];
/** How far the hem of a cloth swings for every meter it hangs down. */
const SWING = 0.13;

/** What hangs on a line: half its width at the top, in the middle and at the hem, and its length. */
const CUTS = [
  { top: 0.3, waist: 0.3, hem: 0.31, long: 0.95 },
  { top: 0.36, waist: 0.21, hem: 0.22, long: 0.66 },
  { top: 0.17, waist: 0.19, hem: 0.16, long: 0.86 },
  { top: 0.22, waist: 0.22, hem: 0.22, long: 0.44 },
  { top: 0.12, waist: 0.17, hem: 0.27, long: 0.78 },
];

/** A washing line between two points, with whatever this family wore last week. */
export function washing(rng: Rng, from: Point, to: Point): BufferGeometry {
  const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const ux = (to[0] - from[0]) / length;
  const uz = (to[2] - from[2]) / length;
  const spot = (along: number, down: number): Point => [
    from[0] + ux * along,
    from[1] + ((to[1] - from[1]) * along) / length - down,
    from[2] + uz * along,
  ];
  const parts = [loosen(bar(from, to, 0.012, 3, 0x9d968a), () => 0, 0, 1)];
  let at = rng.range(0.1, 0.4);
  while (at < length - 0.4) {
    const cut = CUTS[Math.floor(rng.next() * CUTS.length)];
    const m = at + cut.top;
    if (m + cut.top > length) break;
    const long = cut.long * rng.range(0.85, 1.1);
    const waist = long * 0.45;
    // Two halves, so the cloth can bend in the wind.
    const shape = facets(
      [
        [spot(m - cut.waist, waist), spot(m + cut.waist, waist), spot(m + cut.top, 0), spot(m - cut.top, 0)],
        [spot(m - cut.hem, long), spot(m + cut.hem, long), spot(m + cut.waist, waist), spot(m - cut.waist, waist)],
      ],
      CLOTH[Math.floor(rng.next() * CLOTH.length)],
      0.06,
    );
    const line = from[1];
    parts.push(loosen(shape, (_x, y) => SWING * Math.max(0, line - y), at * 1.7 + from[2], rng.range(1.5, 2.1)));
    at = m + cut.top + rng.range(0.05, 0.3);
  }
  return merge(parts);
}

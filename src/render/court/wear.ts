import { COURT } from '../../config.ts';
import type { Field } from './facets.ts';
import { hills } from './facets.ts';

/** Around this much wear the paint is gone. */
export const BARE = 0.53;

/** Paint this far outside the lines, before it frays. */
const OVERSPILL = 0.16;

/**
 * Where feet have been: spot x, z, how wide the traffic spreads, and how much
 * of it there was. Under the hoop, at the free-throw line, where every play
 * starts, and at everyone's favorite places on the wings.
 */
const TRAFFIC: readonly [number, number, number, number][] = [
  [0.15, 0.75, 1.05, 0.98],
  [-0.1, 4.15, 0.72, 0.62],
  [0.1, 7.35, 0.85, 0.7],
  [4.7, 4.9, 0.75, 0.52],
  [-4.55, 5.25, 0.6, 0.5],
  [6.05, 0.35, 0.6, 0.45],
  [-5.75, 1.1, 0.5, 0.4],
  [-2.35, 2.3, 0.5, 0.36],
  [2.5, 1.9, 0.45, 0.3],
];

const broad = hills(3, 1.25);
const fine = hills(8, 0.46);

/** 0 is sound paint, 1 is asphalt. */
export const wear: Field = (x, z) => {
  let w = 0;
  for (const [cx, cz, size, amount] of TRAFFIC) {
    const d2 = ((x - cx) ** 2 + (z - cz) ** 2) / (2 * size * size);
    if (d2 < 9) w += amount * Math.exp(-d2);
  }
  // The straight way from the top to the hoop.
  if (z > 0 && z < 7.6) w += 0.26 * Math.exp((-x * x) / 0.5);
  const noise = broad(x, z) * 0.17 + fine(x, z) * 0.13;
  const outside = Math.max(
    Math.abs(x) - COURT.halfWidth,
    COURT.baselineZ - z,
    z - COURT.topZ,
  );
  const edge = BARE + (outside - OVERSPILL) * 1.5;
  return Math.max(w + noise, edge + noise * 0.75);
};

/** Places where the asphalt was opened and closed again. Corners go around counterclockwise. */
export const PATCHES: readonly { corners: [number, number][]; shade: number }[] = [
  // The trench from the winter the hot water pipe burst.
  { corners: [[2.35, 11.7], [2.75, 10.95], [9.55, 6.35], [9.55, 7.35], [3.15, 11.75]], shade: 0.8 },
  { corners: [[-6.55, 3.15], [-5.05, 2.85], [-4.75, 4.0], [-5.0, 4.2], [-6.3, 4.35]], shade: 0.86 },
  { corners: [[1.75, -3.62], [3.7, -3.62], [3.65, -2.35], [1.9, -2.25]], shade: 0.88 },
  { corners: [[-9.55, -1.1], [-8.35, -1.3], [-8.2, 0.35], [-9.55, 0.5]], shade: 1.14 },
];

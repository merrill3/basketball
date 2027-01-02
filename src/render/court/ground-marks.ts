import type { Mesh } from 'three';
import { Color } from 'three';
import { Rng } from '../../sim/rng.ts';
import { PALETTE } from '../palette.ts';
import { COURTS } from './courts.ts';
import type { StripPoint } from './strips.ts';
import { Strips } from './strips.ts';
import { PATCHES } from './wear.ts';

/** Where the cracks run: start x, z, direction in degrees (0 is to the right, 90 toward the camera), length, width. */
const CRACKS: readonly [number, number, number, number, number][] = [
  [-9.5, 5.6, 22, 5.4, 0.017],
  [5.35, -3.6, 104, 5.6, 0.015],
  [9.5, 3.5, 200, 3.6, 0.016],
  [-1.5, -3.6, 118, 3.3, 0.012],
  [1.3, 12.6, 246, 4.4, 0.015],
  [-9.5, 1.2, 8, 2.3, 0.013],
];

/** Everything thin that time, tar and children left on the ground. */
export function groundMarks(): Mesh {
  const strips = new Strips();
  const dark = new Color(COURTS.olive.bare).multiplyScalar(0.38);
  const rng = new Rng(5);
  for (const [x, z, degrees, length, half] of CRACKS) {
    crack(strips, rng, x, z, (degrees * Math.PI) / 180, length, half, dark, 2);
  }
  for (const { corners } of PATCHES) {
    // Tar poured along the cut, never quite even.
    strips.add(corners.map(([x, z]): StripPoint => [x, z, rng.range(0.02, 0.034)]), dark, 0.7, true);
  }
  hopscotch(strips, rng, -8.42, 4.9);
  return strips.build();
}

/** A line that wanders, gets thinner, and sometimes splits. */
function crack(
  strips: Strips,
  rng: Rng,
  x: number,
  z: number,
  heading: number,
  length: number,
  half: number,
  color: Color,
  splits: number,
): void {
  const points: StripPoint[] = [[x, z, half]];
  let gone = 0;
  let turn = heading;
  while (gone < length) {
    const step = rng.range(0.16, 0.42);
    // It swings from side to side but keeps its direction.
    turn = heading + (turn > heading ? -1 : 1) * rng.range(0.1, 0.75);
    x += Math.cos(turn) * step;
    z += Math.sin(turn) * step;
    gone += step;
    const left = Math.max(0, 1 - gone / length);
    points.push([x, z, half * (0.25 + 0.75 * left) * rng.range(0.6, 1.25)]);
    if (splits > 0 && gone > length * 0.3 && rng.chance(0.28)) {
      splits--;
      crack(strips, rng, x, z, turn + rng.range(0.5, 1) * (rng.chance(0.5) ? 1 : -1), length * 0.28, half * 0.6, color, 0);
    }
  }
  points[points.length - 1][2] = 0.001;
  strips.add(points, color, 0.85);
}

/** Squares for hopping, chalked by the smaller neighbors. The first one is nearest to the camera. */
function hopscotch(strips: Strips, rng: Rng, x: number, z: number): void {
  const size = 0.44;
  const wobble = (): number => rng.range(-0.025, 0.025);
  const chalk = (points: [number, number][], closed = false): void =>
    strips.add(points.map(([px, pz]): StripPoint => [px + wobble(), pz + wobble(), rng.range(0.012, 0.02)]), PALETTE.lines, 0.55, closed);
  const square = (cx: number, cz: number): void =>
    chalk([[cx - size / 2, cz], [cx + size / 2, cz], [cx + size / 2, cz - size], [cx - size / 2, cz - size]], true);
  let row = z;
  for (const pair of [false, false, false, true, false, true]) {
    if (pair) {
      square(x - size / 2, row);
      square(x + size / 2, row);
    } else {
      square(x, row);
    }
    row -= size + 0.02;
  }
  const dome: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    dome.push([x - Math.cos(a) * size, row - Math.sin(a) * size * 0.9]);
  }
  chalk(dome, true);
}

import { Vector3 } from 'three';
import { smooth } from '../../../sim/vec.ts';
import { darker } from './face.ts';
import { lay } from './fine.ts';
import type { Corner, Sculpt } from './sculpt.ts';

const FRONT = new Vector3(0, 0, -1);

/** The eyes of one person, in meters on a head of the usual size. */
export interface Eyes {
  /** Middle of the eyes, half their width, how far they open, how much higher the outer corner is. */
  y: number;
  x: number;
  half: number;
  open: number;
  tilt: number;
  iris: number;
  /** Thickness of the upper lid with its lashes. */
  lash: number;
  /** Half the width of the iris. Without it, it goes with how far the eye opens. */
  ball?: number;
  /** How far the skin over the eye hangs down on the lid, most of all outside: 0 not at all, 0.6 a lot. */
  hood?: number;
  /** Color on the lid. */
  shadow?: number;
}

/** Largest piece of what is painted on a face, in meters. */
const PIECE = { wide: 0.0065, high: 0.0042 };
type Strip = readonly (readonly [x: number, low: number, high: number])[];
export type Paint = (points: Strip, off: number, paint: number) => void;

/** Paints strips that lie on one half of a face, from the nose outward: x, lower and upper edge. */
export function strips(sculpt: Sculpt, surface: readonly Corner[][], s: 1 | -1): Paint {
  return (points, off, paint) => {
    const on = (x: number, y: number): Corner => lay(surface, s * x, y, off, FRONT);
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]];
      // Small enough pieces that the face does not bulge through.
      const across = Math.ceil((b[0] - a[0]) / PIECE.wide);
      const up = Math.max(1, Math.ceil(Math.max(a[2] - a[1], b[2] - b[1]) / PIECE.high));
      const at = (u: number, v: number): Corner => {
        const [x, low, high] = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u);
        return on(x, low + (high - low) * v);
      };
      for (let u = 0; u < across; u++) {
        for (let v = 0; v < up; v++) {
          sculpt.patch([at(u / across, v / up), at((u + 1) / across, v / up), at((u + 1) / across, (v + 1) / up), at(u / across, (v + 1) / up)], paint, FRONT);
        }
      }
    }
  };
}

/** White, iris, pupil, a spot of light, lids and lashes. */
export function eye(strip: Paint, eyes: Eyes, skin: number, s: 1 | -1): void {
  const hood = eyes.hood ?? 0;
  /** Along an eye, -1 at the nose, 1 outside: its lower and its upper edge. */
  const lids = (u: number): [x: number, low: number, high: number] => {
    const middle = eyes.y + (eyes.tilt * u) / 2;
    const arch = Math.max(0, 1 - Math.abs(u) ** 2.3);
    // Highest a little toward the nose, lowest a little outside.
    const low = middle - eyes.open * 0.78 * Math.max(0, 1 - Math.abs(u) ** 2) * (1 + 0.15 * u);
    const high = middle + eyes.open * 1.12 * arch * (1 - 0.12 * u);
    return [eyes.x + u * eyes.half, low, Math.max(low, high - hood * eyes.open * arch * (0.25 + 0.75 * smooth((u + 0.5) / 1.2)))];
  };
  const along = [-1, -0.72, -0.4, 0, 0.4, 0.72, 1];
  strip(along.map((u) => lids(u)), 0.0012, 0xd8cbbb);
  const round = (r: number): Strip =>
    [-1, -0.7, 0, 0.7, 1].map((k) => {
      const [, low, high] = lids(((k * r) / eyes.half) * 1);
      const reach = r * Math.sqrt(1 - k * k * 0.86);
      const middle = eyes.y + eyes.open * 0.16;
      return [eyes.x + k * r, Math.max(low, middle - reach), Math.min(high, middle + reach)];
    });
  const ball = eyes.ball ?? eyes.open * 0.9;
  strip(round(ball), 0.002, eyes.iris);
  strip(round(ball * (0.46 / 0.9)), 0.003, 0x17100e);
  // One spot of light, on the same side in both eyes.
  const glint = -s * 0.0021;
  strip([[eyes.x + glint - 0.0012, eyes.y + 0.0018, eyes.y + 0.0042], [eyes.x + glint + 0.0012, eyes.y + 0.0018, eyes.y + 0.0042]], 0.004, 0xf3ead9);
  // The upper lid with its lashes runs on past the corner. A soft crease above it, and hardly anything below.
  const lash = eyes.lash;
  strip([
    ...along.map((u): [number, number, number] => {
      const [x, , high] = lids(u);
      return [x, high - 0.0006, high + lash * (0.45 + 0.55 * smooth((u + 1) / 1.5))];
    }),
    [eyes.x + eyes.half * 1.2, eyes.y + eyes.tilt * 0.85 + lash * 0.5, eyes.y + eyes.tilt * 0.85 + lash * 0.95],
  ], 0.0026, 0x261814);
  if (eyes.shadow !== undefined) {
    strip([-0.75, -0.3, 0.2, 0.7, 1.05].map((u): [number, number, number] => {
      const [x, , high] = lids(u);
      return [x, high + lash * 0.6, high + lash + 0.0042 * Math.max(0.1, 1 - (u - 0.15) ** 2)];
    }), 0.0009, eyes.shadow);
  }
  strip([-0.7, -0.2, 0.3, 0.85].map((u): [number, number, number] => {
    const [x, , high] = lids(u);
    return [x, high + lash + 0.0022, high + lash + 0.0034];
  }), 0.0012, darker(skin, 0.7));
  strip([-0.4, 0.2, 0.7, 1].map((u): [number, number, number] => {
    const [x, low] = lids(u);
    return [x, low - 0.0011, low + 0.0001];
  }), 0.0016, darker(skin, 0.62));
}

import { PALETTE } from '../../palette.ts';
import type { Coiffure } from './coiffure.ts';
import type { Face } from './face.ts';
import { heads } from './face.ts';
import type { Outfit } from './outfits.ts';
import { woman } from './woman.ts';

/** A long oval with calm eyes and a small, straight nose. */
const portrait: Face = {
  head: heads([
    [1.676, 0.018, 0.082, 0.01], [1.682, 0.0305, 0.0895, 0.025], [1.695, 0.0435, 0.0935, 0.044], [1.713, 0.0555, 0.0945, 0.06],
    [1.737, 0.067, 0.0945, 0.078], [1.76, 0.0735, 0.0945, 0.092],
  ]),
  bones: [
    [0.047, 1.757, -0.075, 0.004, 0.022, 0.017, 0.03],
    [0, 1.689, -0.092, 0.003, 0.013, 0.009, 0.025],
  ],
  eyes: { y: 1.7845, x: 0.0325, half: 0.0162, open: 0.008, tilt: 0.002, iris: 0x5d7a63, lash: 0.0024 },
  brows: { rise: [0.0185, 0.0242, 0.0188], thick: 0.0019, color: 0x7d5832 },
  nose: { y: 1.753, out: 0.0155, half: 0.0105, up: 0.0025, root: 0.0025 },
  mouth: { y: 1.7235, half: 0.0245, upper: 0.0052, lower: 0.0072, smile: 0.0026, color: 0xb85f50 },
  blush: 0.7,
  soft: 0.9,
};

/** Tied high for running, with a lock that got away on each side. */
const lock = (s: 1 | -1): Coiffure['locks'][number] =>
  ({ width: 0.004, path: [[36 * s, 1.882, 0.006], [50 * s, 1.845, 0.01], [60 * s, 1.8, 0.013], [62 * s, 1.768, 0.01], [58 * s, 1.74, 0.009]] });
const coiffure: Coiffure = {
  line: [[0, 1.873], [16, 1.871], [32, 1.866], [46, 1.849], [58, 1.822], [68, 1.794], [75, 1.782], [84, 1.79], [96, 1.806], [112, 1.782], [130, 1.752], [155, 1.728], [180, 1.722]],
  side: 0.009,
  top: 0.019,
  tail: 1,
  locks: [lock(1), lock(-1)],
};

const sock = { color: PALETTE.lines, top: 0.145 };

/** A trained runner: strong thighs and seat, slim calves, a sports bra, running shorts and low shoes. */
export const ZLATA = {
  portrait,
  coiffure,
  figure: woman({ hips: 0.204, waist: 0.119, ribs: 0.147, seat: 1.02, bust: 2.2, thigh: 1.04, calf: 1, cut: 0.7 }, {
    bra: { low: 1.315, neck: 1.468, side: 1.455, strap: 0.094 },
    shorts: { waist: 1.1, hem: 0.805, ease: 0.004, flare: 0.006, rise: 0.032 },
    soft: 0.8,
  }),
  narrow: 0.004,
  socks: [sock, sock],
  shoes: { upper: 0x2f3438, sole: PALETTE.lines, accent: PALETTE.foe, low: true },
} satisfies Partial<Outfit>;

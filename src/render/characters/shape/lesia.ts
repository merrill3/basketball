import { PALETTE } from '../../palette.ts';
import type { Coiffure } from './coiffure.ts';
import type { Face } from './face.ts';
import { heads } from './face.ts';
import type { Outfit } from './outfits.ts';
import { woman } from './woman.ts';

/** A heart: wide cheekbones over a small chin, dark straight brows, large brown eyes and full lips. */
const portrait: Face = {
  head: heads([
    [1.675, 0.0145, 0.082, 0.009], [1.681, 0.0265, 0.09, 0.023], [1.694, 0.0385, 0.0935, 0.043], [1.713, 0.053, 0.0945, 0.06],
    [1.737, 0.0685, 0.0945, 0.078], [1.762, 0.0775, 0.0945, 0.092],
  ]),
  bones: [
    [0.051, 1.762, -0.072, 0.0045, 0.021, 0.014, 0.03],
    [0, 1.687, -0.092, 0.0035, 0.011, 0.009, 0.025],
  ],
  eyes: { y: 1.785, x: 0.0335, half: 0.0168, open: 0.0088, tilt: 0.0032, iris: 0x7a4f2b, lash: 0.0028 },
  brows: { rise: [0.0182, 0.0226, 0.0186], thick: 0.0025, color: 0x3d261a },
  nose: { y: 1.7535, out: 0.015, half: 0.0102, up: 0.0032, root: 0.002 },
  mouth: { y: 1.7225, half: 0.0232, upper: 0.0064, lower: 0.0084, smile: 0.0022, color: 0xb9655a },
  blush: 0.65,
  soft: 0.9,
};

/** Drawn back loosely into the braid, with a parting in the middle and strands that fall beside the face. */
const curtain = (s: 1 | -1): Coiffure['locks'] => [
  { width: 0.0075, path: [[3 * s, 1.884, 0.011], [19 * s, 1.866, 0.017], [36 * s, 1.835, 0.016], [50 * s, 1.798, 0.012], [57 * s, 1.765, 0.011], [56 * s, 1.735, 0.01]] },
  { width: 0.0055, path: [[9 * s, 1.885, 0.011], [27 * s, 1.862, 0.016], [43 * s, 1.828, 0.015], [54 * s, 1.8, 0.012]] },
];
const coiffure: Coiffure = {
  line: [[0, 1.878], [14, 1.874], [30, 1.863], [44, 1.845], [57, 1.82], [68, 1.794], [75, 1.782], [84, 1.79], [96, 1.8], [112, 1.778], [130, 1.752], [155, 1.734], [180, 1.73]],
  side: 0.011,
  top: 0.015,
  tail: 1,
  braid: true,
  locks: [...curtain(1), ...curtain(-1)],
};

const sock = { color: 0xc9bda6, top: 0.17 };

/** A lean shooter: long lines and strong legs, the jersey tucked into the shorts so that it is never in the way. */
export const LESIA = {
  limbs: 1,
  portrait,
  coiffure,
  figure: woman({ hips: 0.2, waist: 0.113, ribs: 0.143, seat: 0.98, bust: 3.4, shoulders: 0.948, thigh: 1.02, calf: 1, cut: 0.6 }, {
    bra: { low: 1.083, neck: 1.548, side: 1.455, strap: 0.094 },
    jersey: { loose: 0.003, trim: PALETTE.lines },
    shorts: { waist: 1.105, hem: 0.775, ease: 0.006, flare: 0.015, rise: 0.018 },
    soft: 0.8,
  }),
  narrow: 0.007,
  socks: [sock, sock],
  shoes: { upper: 0xb9ad99, sole: 0x3c3633, accent: PALETTE.foe, low: true },
} satisfies Partial<Outfit>;

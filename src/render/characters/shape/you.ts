import { PALETTE } from '../../palette.ts';
import type { Crop } from './crop.ts';
import type { Face } from './face.ts';
import { heads } from './face.ts';
import { jawed, man } from './man.ts';
import type { Outfit } from './outfits.ts';

/** Open and friendly: a soft square jaw, brown eyes and the start of a smile. */
const portrait: Face = {
  head: heads([
    [1.669, 0.02, 0.083, 0.01], [1.676, 0.035, 0.091, 0.026], [1.69, 0.0495, 0.0955, 0.046], [1.71, 0.0605, 0.0965, 0.062],
    [1.737, 0.0695, 0.096, 0.079], [1.76, 0.0745, 0.095, 0.092],
  ]),
  bones: jawed(1, 0.8, 0.9, 1, 0.7),
  eyes: { y: 1.7845, x: 0.0328, half: 0.0158, open: 0.0074, tilt: 0.001, iris: 0x6b4a2e, lash: 0.0019 },
  brows: { rise: [0.0145, 0.0185, 0.0142], thick: 0.0029, color: 0x2b2220 },
  nose: { y: 1.752, out: 0.0185, half: 0.0122, up: 0.001, root: 0.0045 },
  mouth: { y: 1.7205, half: 0.027, upper: 0.0042, lower: 0.0064, smile: 0.0032, color: 0xa8604f },
  blush: 0.55, soft: 0.75, carve: 1.2,
};

/** Combed back over the band. */
const crop: Crop = {
  line: [[0, 1.866], [20, 1.866], [40, 1.858], [55, 1.84], [66, 1.8], [74, 1.783], [84, 1.79], [96, 1.8], [112, 1.775], [130, 1.752], [155, 1.735], [180, 1.73]],
  side: 0.008,
  top: 0.02,
  quiff: 0.018,
  lean: 0.5,
};

/** You: a fit all-rounder, broad in the back, which is the side the camera sees, and strong everywhere without being the strongest. */
export const YOU: Pick<Outfit, 'figure' | 'portrait' | 'crop'> = {
  portrait,
  crop,
  figure: man(
    { back: 0.203, waist: 0.146, hips: 0.172, chest: 1.15, seat: 1.02, cap: 1.04, arm: 1.07, forearm: 1.03, thigh: 1, calf: 1, neck: 1.02, cut: 0.8 },
    {
      bra: { low: 0.965, neck: 1.52, side: 1.4, strap: 0.09 },
      jersey: { loose: 0.006, trim: PALETTE.lines, armholes: true, hangs: true },
      shorts: { waist: 1.05, hem: 0.645, ease: 0.003, flare: 0.036 },
      soft: 0.6,
    },
  ),
};

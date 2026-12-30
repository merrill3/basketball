import { PALETTE } from '../../palette.ts';
import type { Crop } from './crop.ts';
import type { Face } from './face.ts';
import { heads } from './face.ts';
import { jawed, man } from './man.ts';
import type { Outfit } from './outfits.ts';

/** The charmer: a grin, a small beard on the chin, and light on the face, so that it can be read at dusk. */
const portrait: Face = {
  head: heads([
    [1.669, 0.021, 0.084, 0.01], [1.676, 0.036, 0.092, 0.026], [1.69, 0.05, 0.0965, 0.046], [1.71, 0.0615, 0.0975, 0.062],
    [1.737, 0.071, 0.0965, 0.079], [1.762, 0.0765, 0.095, 0.092],
  ]),
  bones: [...jawed(1, 0.9, 1, 1.4, 0.6), [0.037, 1.727, -0.09, -0.002, 0.005, 0.009, 0.02]],
  eyes: { y: 1.7845, x: 0.0335, half: 0.0166, open: 0.0072, tilt: 0.0016, iris: 0x54331d, lash: 0.0022 },
  brows: { rise: [0.0145, 0.0205, 0.0148], thick: 0.0029, color: 0x120d0c },
  nose: { y: 1.7525, out: 0.0168, half: 0.0155, up: 0.0008, root: 0.003 },
  mouth: { y: 1.72, half: 0.0295, upper: 0.0056, lower: 0.0082, smile: 0.0052, color: 0x8a4a40 },
  blush: 0.35, soft: 0.75, carve: 2.4, lit: 0.55, beard: { color: 0x1c1614, full: 0.7, chin: true },
};

/** Level on top, and shaved finer and finer toward the ears. */
const crop: Crop = {
  line: [[0, 1.862], [18, 1.862], [34, 1.86], [46, 1.856], [52, 1.836], [66, 1.812], [74, 1.785], [84, 1.79], [96, 1.8], [112, 1.775], [130, 1.752], [155, 1.735], [180, 1.73]],
  side: 0.007,
  top: 0.01,
  quiff: 0,
  level: 0.046,
  fade: 0.05,
};

/** Marko, the smallest man and the strongest: a gymnast's shoulders, arms and back over a narrow waist, and legs that are light enough to fly. */
export const MARKO: Pick<Outfit, 'figure' | 'portrait' | 'crop'> = {
  portrait,
  crop,
  figure: man(
    { back: 0.216, waist: 0.142, hips: 0.171, chest: 1.7, seat: 1, cap: 1.11, arm: 1.18, forearm: 1.09, thigh: 0.97, calf: 1, neck: 1.08, cut: 1 },
    {
      bra: { low: 1.03, neck: 1.5, side: 1.4, strap: 0.09 },
      jersey: { loose: 0.006, trim: PALETTE.lines, armholes: true },
      shorts: { waist: 1.06, hem: 0.645, ease: 0.003, flare: 0.032 },
      soft: 0.6,
    },
  ),
};

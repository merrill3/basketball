import { PALETTE } from '../../palette.ts';
import { man } from './man.ts';
import type { Outfit } from './outfits.ts';

/** You: a fit all-rounder, broad in the back, which is the side the camera sees, and strong everywhere without being the strongest. */
export const YOU: Pick<Outfit, 'figure'> = {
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

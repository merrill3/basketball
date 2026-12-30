import { PALETTE } from '../../palette.ts';
import { man } from './man.ts';
import type { Outfit } from './outfits.ts';

/** Marko, the smallest man and the strongest: a gymnast's shoulders, arms and back over a narrow waist, and legs that are light enough to fly. */
export const MARKO: Pick<Outfit, 'figure'> = {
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

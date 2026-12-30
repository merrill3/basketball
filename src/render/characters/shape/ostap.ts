import { PALETTE } from '../../palette.ts';
import { man } from './man.ts';
import type { Outfit } from './outfits.ts';

/** Ostap, a wardrobe: a weightlifter, thick from the neck to the thighs, with a strong belly and no narrow place. The tank hangs over it. */
export const OSTAP: Pick<Outfit, 'figure'> = {
  figure: man(
    { back: 0.224, waist: 0.187, hips: 0.187, chest: 1.5, seat: 1.05, cap: 1.03, arm: 1.07, forearm: 1.02, thigh: 1.02, calf: 0.95, neck: 1.14, belly: 0.022, cut: 0.2 },
    {
      bra: { low: 0.945, neck: 1.5, side: 1.4, strap: 0.09 },
      jersey: { loose: 0.008, trim: PALETTE.foeDark, armholes: true, hangs: true },
      shorts: { waist: 1.05, hem: 0.62, ease: 0.006, flare: 0.05 },
      soft: 0.6,
    },
  ),
};

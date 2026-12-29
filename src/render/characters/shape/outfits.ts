import type { Difficulty } from '../../../config.ts';
import { PALETTE } from '../../palette.ts';

/** You, or the neighbor of that difficulty. */
export type Look = 'you' | Difficulty;

export interface Sock {
  color: number;
  /** Where it ends, in meters above the ground. */
  top: number;
  /** Rings around the cuff in a second color. */
  stripes?: { color: number; count: number };
}

export interface Outfit {
  /** Rounded, with muscles, folds and a finer face. Without it the figure is cut from flat faces. */
  fine?: boolean;
  /** Thickness compared to the average body. Length never changes: everyone reaches equally far. */
  limbs: number;
  trunk: number;
  /** How far the belly sticks out. */
  belly: number;
  neck: number;
  /** Width of the jaw and size of the eyes. */
  jaw: number;
  eyes: number;

  skin: number;
  hair: number;
  hairstyle: 'crop' | 'mop' | 'braid' | 'shaved';

  shirt: number;
  shirtDark: number;
  /** Edges of the collar, arm holes and number. */
  trim: number;
  cut: 'jersey' | 'tee' | 'tank';
  number?: string;
  /** Cloth on the arms, left then right, from this far below the shoulder to the wrist. Below 0 it covers the shoulder. */
  sleeves: [Sleeve | null, Sleeve | null];

  shorts: number;
  shortsStripe: number;
  socks: [Sock, Sock];
  shoes: { upper: number; sole: number; accent: number };

  headband?: number;
  kneePads?: number;
  tapedFingers?: number;
}

export interface Sleeve {
  color: number;
  from: number;
}

const CHALK = PALETTE.lines;
const UMBER = 0x3f3029;

/** The four players. The jersey colors come from the palette and stay the first thing you see. */
export const OUTFITS: Record<Look, Outfit> = {
  you: {
    fine: true,
    limbs: 1.04,
    trunk: 1,
    belly: 1,
    neck: 1,
    jaw: 1,
    eyes: 1,
    skin: 0xd3a68a,
    hair: 0x2b2220,
    hairstyle: 'crop',
    shirt: PALETTE.you,
    shirtDark: PALETTE.youDark,
    trim: CHALK,
    cut: 'jersey',
    number: '11',
    sleeves: [null, null],
    shorts: 0x4b382d,
    shortsStripe: PALETTE.you,
    socks: [
      { color: CHALK, top: 0.33 },
      { color: CHALK, top: 0.33 },
    ],
    shoes: { upper: 0x5a4030, sole: CHALK, accent: PALETTE.you },
    headband: CHALK,
  },

  // Tymko: all arms and legs, in a shirt from an older cousin.
  easy: {
    limbs: 0.84,
    trunk: 0.9,
    belly: 1,
    neck: 0.84,
    jaw: 0.88,
    eyes: 1.25,
    skin: 0xe2bb9f,
    hair: 0x7a4c2a,
    hairstyle: 'mop',
    shirt: PALETTE.foe,
    shirtDark: PALETTE.foeDark,
    trim: 0xc9b79a,
    cut: 'tee',
    sleeves: [null, null],
    shorts: 0x4d5648,
    shortsStripe: 0x4d5648,
    socks: [
      { color: 0xd9ccb2, top: 0.46, stripes: { color: PALETTE.foe, count: 2 } },
      { color: PALETTE.slate, top: 0.4 },
    ],
    shoes: { upper: 0x3b3431, sole: 0xd9ccb2, accent: 0xd9ccb2 },
  },

  // Lesia: ready for anything, down to the knee pads.
  medium: {
    limbs: 0.95,
    trunk: 0.94,
    belly: 1,
    neck: 0.84,
    jaw: 0.9,
    eyes: 1.15,
    skin: 0xd9ad92,
    hair: 0x4a2d1e,
    hairstyle: 'braid',
    shirt: PALETTE.foe,
    shirtDark: PALETTE.foeDark,
    trim: CHALK,
    cut: 'jersey',
    sleeves: [
      { color: 0x6a625c, from: -0.05 },
      { color: 0x6a625c, from: -0.05 },
    ],
    shorts: 0x37302e,
    shortsStripe: PALETTE.foe,
    socks: [
      { color: 0xc9bda6, top: 0.24 },
      { color: 0xc9bda6, top: 0.24 },
    ],
    shoes: { upper: 0xb9ad99, sole: 0x3c3633, accent: PALETTE.foe },
    kneePads: 0x2f2a2b,
  },

  // Ostap: a wall with a beard.
  hard: {
    limbs: 1.24,
    trunk: 1.15,
    belly: 1.22,
    neck: 1.24,
    jaw: 1.14,
    eyes: 0.9,
    skin: 0xc7977c,
    hair: 0x3a2921,
    hairstyle: 'shaved',
    shirt: PALETTE.foe,
    shirtDark: PALETTE.foeDark,
    trim: PALETTE.foeDark,
    cut: 'tank',
    sleeves: [null, { color: UMBER, from: 0.15 }],
    shorts: UMBER,
    shortsStripe: 0x6d5a4b,
    socks: [
      { color: 0x6d655d, top: 0.21 },
      { color: 0x6d655d, top: 0.21 },
    ],
    shoes: { upper: 0x2f2a2b, sole: 0x8c7a66, accent: PALETTE.foe },
    tapedFingers: CHALK,
  },
};

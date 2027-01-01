import type { Rival } from '../../../config.ts';
import { PALETTE } from '../../palette.ts';
import type { Eyes } from './eye.ts';
import type { Face } from './face.ts';
import type { Figure } from './figure.ts';
import type { Coiffure } from './coiffure.ts';
import type { Crop } from './crop.ts';
import { IHOR } from './ihor.ts';
import { LESIA } from './lesia.ts';
import { MARKO } from './marko.ts';
import { OSTAP } from './ostap.ts';
import { YOU } from './you.ts';
import { ZLATA } from './zlata.ts';

/** You, or whoever stands across from you. */
export type Look = 'you' | Rival;

export interface Sock {
  color: number;
  /** Where it ends, in meters above the ground. */
  top: number;
  /** Rings around the cuff in a second color. */
  stripes?: { color: number; count: number };
  /** How far the cloth stands off the leg, in meters. */
  loose?: number;
}

export interface Outfit {
  /** Rounded, with muscles, folds and a finer face. Without it the figure is cut from flat faces. */
  fine?: boolean;
  /**
   * Thickness compared to the average body. The height is not in here: the whole figure is drawn larger or smaller.
   * Somebody of this weight and this height should be about the root of (kilograms / 88 / (height / 1.92 m)³) thick.
   */
  limbs: number;
  trunk: number;
  /** How far the belly sticks out. */
  belly: number;
  neck: number;
  /** How far the muscles stand out. */
  muscle: number;
  /** Moves the shoulders in, in meters. The joints stay where they are. */
  narrow?: number;
  bust?: boolean;
  /** Width of the jaw and size of the eyes. */
  jaw: number;
  eyes: number;
  /** Their own eyes, on the face that has no `portrait`. One eye may differ from the other. */
  gaze?: Partial<Eyes> & Pick<Eyes, 'iris'> & { left?: Partial<Eyes>; right?: Partial<Eyes> };
  /** How much higher the right brow sits, in meters: somebody who means to impress. */
  cocked?: number;
  /** An old scar through the left brow. */
  split?: boolean;
  /** Thickness of the brows and fullness of the lips. */
  brows: number;
  lips: number;
  nose: number;
  /** Soft bags under the eyes, 1 after a long day. */
  tired?: number;
  /** How far the corners of the mouth go up, 1 is a friendly look. */
  smile?: number;
  /** A round, soft face with smile lines and high brows, 1 is the roundest. */
  soft?: number;

  /** A shop window mannequin: no face, no muscles, and joints in this color. */
  dummy?: number;
  skin: number;
  hair: number;
  hairstyle: 'none' | 'crop' | 'mop' | 'braid' | 'tail' | 'flat' | 'ring' | 'knot' | 'shaved' | 'bob';
  /** Reading glasses pushed up into the hair: the color of the frame. */
  glasses?: number;
  /** Full, over the upper lip, in the color of the hair. */
  mustache?: boolean;

  /** A body of their own under the clothes, a face and hair to match. Without them everybody's common ones are used. */
  figure?: Figure;
  portrait?: Face;
  coiffure?: Coiffure;
  crop?: Crop;

  shirt: number;
  shirtDark: number;
  /** Edges of the collar, arm holes and number. */
  trim: number;
  /** A sports bra leaves the stomach bare. The shorts get a waistband with it. */
  cut: 'jersey' | 'tee' | 'tank' | 'bra';
  number?: string;
  /** Cloth on the arms, left then right, from this far below the shoulder to the wrist. Below 0 it covers the shoulder. */
  sleeves: [Sleeve | null, Sleeve | null];
  /** An open road vest over the shirt: its cloth, and the pale strips that shine in a headlight. */
  vest?: { color: number; strip: number };
  /** Work gloves with short cuffs: the leather, and the cuffs. */
  gloves?: { color: number; cuff: number };

  shorts: number;
  /** Width of their legs, 1 is baggy. */
  shortsCut?: number;
  /** How much further down they reach than usual, in meters. */
  shortsLong?: number;
  shortsStripe: number;
  socks: [Sock, Sock];
  /** `low` ones end below the ankle. */
  shoes: { upper: number; sole: number; accent: number; low?: boolean };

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
/** The practice bot: its shell, and what shows in the joints. */
const SHELL = 0xe9e2d6;
const JOINTS = 0x4a4442;

/** The players. The jersey colors come from the palette and stay the first thing you see. */
export const OUTFITS: Record<Look, Outfit> = {
  you: {
    fine: true,
    limbs: 1.04,
    trunk: 1,
    belly: 1,
    neck: 1,
    muscle: 1,
    jaw: 1,
    eyes: 1,
    brows: 1,
    lips: 1,
    nose: 1,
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
    ...YOU,
  },

  // The practice bot: a dummy from a shop window, pale all over, in a borrowed shirt.
  bot: {
    fine: true,
    dummy: JOINTS,
    limbs: 1,
    trunk: 1,
    belly: 1,
    neck: 1,
    muscle: 0,
    jaw: 1,
    eyes: 0,
    brows: 1,
    lips: 1,
    nose: 1,
    skin: SHELL,
    hair: SHELL,
    hairstyle: 'none',
    shirt: PALETTE.foe,
    shirtDark: PALETTE.foeDark,
    trim: JOINTS,
    cut: 'tank',
    sleeves: [null, null],
    shorts: SHELL,
    shortsStripe: SHELL,
    socks: [
      { color: SHELL, top: 0.16 },
      { color: SHELL, top: 0.16 },
    ],
    shoes: { upper: SHELL, sole: JOINTS, accent: SHELL },
  },

  // Tymko: all arms and legs, in a shirt from an older cousin.
  tymko: {
    fine: true,
    limbs: 0.88,
    trunk: 0.9,
    belly: 1,
    neck: 0.92,
    muscle: 0.55,
    jaw: 0.88,
    eyes: 1.25,
    // Wide open, curious, and one brow already up.
    gaze: { iris: 0x6f8a52, open: 0.0078, ball: 0.0064, tilt: 0.001, lash: 0.0014 },
    cocked: 0.0032,
    brows: 0.9,
    lips: 0.95,
    nose: 0.95,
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

  // Vasyl: the old club jersey, thin on top, and a sweatband on the hand that matters.
  vasyl: {
    fine: true,
    limbs: 1.04,
    trunk: 1.07,
    belly: 1.27,
    neck: 1.06,
    muscle: 0.8,
    jaw: 1.06,
    eyes: 0.88,
    // Pale, under lids that have come down over the years. The right one is half shut: it has taken aim at a lot of hoops.
    gaze: { iris: 0x7d9bab, open: 0.0066, ball: 0.006, tilt: -0.002, hood: 0.42, lash: 0.0016, right: { open: 0.0055, hood: 0.5 } },
    brows: 1.6,
    lips: 0.8,
    nose: 1.3,
    skin: 0xcb9478,
    hair: 0xb5aea3,
    hairstyle: 'ring',
    mustache: true,
    shirt: PALETTE.foe,
    shirtDark: PALETTE.foeDark,
    trim: CHALK,
    cut: 'tank',
    number: '4',
    sleeves: [{ color: CHALK, from: 0.475 }, null],
    shorts: PALETTE.foeDark,
    shortsCut: 0.82,
    shortsStripe: CHALK,
    socks: [
      { color: CHALK, top: 0.3 },
      { color: CHALK, top: 0.3 },
    ],
    shoes: { upper: 0xb9ad99, sole: 0x6d5a4b, accent: 0x6d5a4b },
  },
  // Marko: small and all legs, in tights, with the hair standing up as high as it goes.
  marko: {
    fine: true,
    limbs: 1.06,
    trunk: 1,
    belly: 0.96,
    neck: 1.02,
    muscle: 1.15,
    jaw: 0.96,
    eyes: 1.05,
    brows: 1.1,
    lips: 1.3,
    nose: 1.12,
    skin: 0x7a5036,
    hair: 0x1c1614,
    hairstyle: 'flat',
    shirt: PALETTE.foe,
    shirtDark: PALETTE.foeDark,
    trim: CHALK,
    cut: 'jersey',
    sleeves: [null, null],
    shorts: PALETTE.foeDark,
    shortsStripe: CHALK,
    socks: [
      { color: 0x2a2526, top: 0.62 },
      { color: 0x2a2526, top: 0.62 },
    ],
    shoes: { upper: CHALK, sole: 0x2a2526, accent: PALETTE.foe },
    ...MARKO,
  },

  // Lesia: ready for anything, down to the knee pads.
  lesia: {
    fine: true,
    trunk: 0.97,
    belly: 1,
    neck: 0.88,
    muscle: 0.5,
    bust: true,
    jaw: 0.83,
    eyes: 1.3,
    brows: 0.65,
    lips: 1.25,
    nose: 0.8,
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
    shortsCut: 0.84,
    shortsStripe: PALETTE.foe,
    kneePads: 0x2f2a2b,
    ...LESIA,
  },

  // Zlata: dressed for running, in a sports bra and with the hair out of the way.
  zlata: {
    fine: true,
    limbs: 1,
    trunk: 0.97,
    belly: 1,
    neck: 0.9,
    muscle: 0.85,
    bust: true,
    jaw: 0.87,
    eyes: 1.2,
    brows: 0.8,
    lips: 1.15,
    nose: 0.85,
    skin: 0xb98363,
    hair: 0xc39a58,
    hairstyle: 'tail',
    shirt: PALETTE.foe,
    shirtDark: PALETTE.foeDark,
    trim: CHALK,
    cut: 'bra',
    sleeves: [null, null],
    shorts: 0x2f3438,
    shortsCut: 0.86,
    shortsStripe: PALETTE.foe,
    ...ZLATA,
  },

  // Halyna: straight from the last round of the day, in the road vest and the gloves for the trolley ropes.
  halyna: {
    fine: true,
    limbs: 1.15,
    trunk: 1.16,
    belly: 1.2,
    neck: 1.05,
    muscle: 0.6,
    bust: true,
    jaw: 1.08,
    eyes: 1.04,
    // Warm, a little sleepy, with the blue on the lids that has been right since the first day on the trolley.
    gaze: { iris: 0x7a5a34, open: 0.0066, ball: 0.006, tilt: -0.0012, hood: 0.2, lash: 0.0019, shadow: 0x6f95ad },
    brows: 0.7,
    lips: 1,
    nose: 0.92,
    tired: 1,
    smile: 1,
    soft: 1,
    skin: 0xdcab8e,
    hair: 0xb09c7c,
    hairstyle: 'bob',
    glasses: 0x4a2f2a,
    shirt: PALETTE.foe,
    shirtDark: PALETTE.foeDark,
    trim: CHALK,
    cut: 'tee',
    sleeves: [null, null],
    vest: { color: 0x868e47, strip: 0xc2b89f },
    gloves: { color: 0xb08a5c, cuff: 0x96704a },
    shorts: 0x343a40,
    shortsCut: 1.03,
    shortsLong: 0.05,
    shortsStripe: 0x343a40,
    socks: [
      { color: 0x8d8272, top: 0.27 },
      { color: 0x8d8272, top: 0.27 },
    ],
    shoes: { upper: 0x33291f, sole: 0x4d443d, accent: 0x33291f },
  },

  // Ihor: long sleeves and long trousers, as in front of a goal, the number one, and the hair in a knot out of the way.
  ihor: {
    fine: true,
    limbs: 0.91,
    trunk: 0.93,
    belly: 0.98,
    neck: 0.96,
    muscle: 0.65,
    jaw: 0.98,
    eyes: 1,
    brows: 1.1,
    lips: 0.95,
    nose: 1.2,
    skin: 0xe3b699,
    hair: 0x8c4a26,
    hairstyle: 'knot',
    shirt: PALETTE.foe,
    shirtDark: PALETTE.foeDark,
    trim: CHALK,
    cut: 'jersey',
    number: '1',
    sleeves: [
      { color: PALETTE.foeDark, from: -0.05 },
      { color: PALETTE.foeDark, from: -0.05 },
    ],
    shorts: 0x5b574f,
    shortsStripe: 0x5b574f,
    socks: [
      { color: 0x5b574f, top: 0.66, loose: 0.017 },
      { color: 0x5b574f, top: 0.66, loose: 0.017 },
    ],
    shoes: { upper: PALETTE.foeDark, sole: 0xb08a5c, accent: CHALK },
    ...IHOR,
  },

  // Ostap: a wall with a beard.
  ostap: {
    fine: true,
    limbs: 1.17,
    trunk: 1.12,
    belly: 1.24,
    neck: 1.14,
    muscle: 1.05,
    jaw: 1.14,
    eyes: 0.9,
    // Dark and calm, far back under the brow.
    gaze: { iris: 0x4a3020, open: 0.0062, ball: 0.0058, hood: 0.3, lash: 0.002 },
    split: true,
    brows: 1.4,
    lips: 1,
    nose: 1.15,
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
    ...OSTAP,
  },
};

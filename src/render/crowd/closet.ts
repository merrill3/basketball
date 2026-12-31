import type { Bottom, Outfit, Top } from './body.ts';

/**
 * Clothes. Blue, green and red tops lie far apart, so that people differ in daylight. Dark trousers stay dark, and
 * whatever is close to the orange of the ball stays dull, so that ball and players stay ahead.
 */
export const CLOTH = {
  soot: 0x2c2826,
  ink: 0x34373a,
  slate: 0x4f6a84,
  steel: 0x7390a6,
  bark: 0x3f342c,
  umber: 0x54443a,
  taupe: 0x84715f,
  linen: 0x7f7565,
  chalk: 0x938b7b,
  cotton: 0xa6a092,
  moss: 0x566a3c,
  olive: 0x6f6f45,
  sage: 0x7f9468,
  sand: 0x8c7a5e,
  ochre: 0x84703f,
  clay: 0x7b5d4c,
  rust: 0x6b4a3d,
  wine: 0x7c3d4c,
  plum: 0x775a7c,
};
export const SKIN = { fair: 0xae8c78, rosy: 0xa87f6b, tan: 0x986f56, olive: 0x8f6e57, brown: 0x6f4f3d };
export const HAIR = {
  black: 0x231e1c,
  dark: 0x33261f,
  brown: 0x4b3728,
  light: 0x6b5138,
  straw: 0x857049,
  red: 0x63382a,
  gray: 0x807a72,
  white: 0xa59f94,
};

export type Clothes = Omit<Outfit, 'skin'>;

export const wear = (
  top: Top,
  topColor: number,
  bottom: Bottom,
  bottomColor: number,
  shoes: number = CLOTH.bark,
  under: number = CLOTH.linen,
): Clothes => ({ top, topColor, bottom, bottomColor, shoes, under });

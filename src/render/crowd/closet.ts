import type { Bottom, Outfit, Top } from './body.ts';

/** Clothes: earth colors, dull enough that the players and the ball stay ahead of them. */
export const CLOTH = {
  soot: 0x2c2826,
  ink: 0x34373a,
  slate: 0x4a525a,
  steel: 0x62686b,
  bark: 0x3f342c,
  umber: 0x54443a,
  taupe: 0x6a5c50,
  linen: 0x7f7565,
  chalk: 0x938b7b,
  cotton: 0xa6a092,
  moss: 0x454b39,
  olive: 0x585840,
  sage: 0x6c705a,
  sand: 0x7c6b51,
  ochre: 0x74603f,
  clay: 0x6c5345,
  rust: 0x5c4035,
  wine: 0x55353a,
  plum: 0x5a4850,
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

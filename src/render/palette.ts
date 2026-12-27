/**
 * Every color in the picture. Earth pigments only: ochre, sienna, umber,
 * terre verte, slate and chalk. The ball is the strongest color on screen, so
 * the eye finds it first. You are always ochre, the neighbor is always brick.
 */
export const PALETTE = {
  // Sky, from the horizon up. The gap between the two towers glows.
  skyGlow: 0xe6ab6e,
  skyLow: 0xc4835c,
  skyMid: 0x8a5f52,
  skyHigh: 0x57423f,
  skyTop: 0x382d2c,
  haze: 0xa87359,

  // Light
  floodlight: 0xffd9a3,
  ambientSky: 0x9a8f95,
  ambientGround: 0x5a4636,
  fill: 0x8793a1,
  afterglow: 0xee9560,

  // Court
  court: 0x66735c,
  key: 0x4c5a48,
  apron: 0x6a5949,
  lines: 0xeadfc8,
  lineWear: 0xb9ad93,

  // Hoop and metal
  board: 0xe9dfcb,
  boardMark: 0xb4512c,
  rim: 0xd2572a,
  net: 0xf0e8d6,
  metal: 0x5b534d,
  metalDark: 0x3c3633,

  // Buildings
  concrete: 0x92867a,
  concreteDark: 0x776c62,
  seam: 0x5b524a,
  windowDark: 0x2f2a2b,
  windowSky: 0x6b544c,
  windowHome: 0xc99a5b,
  brick: 0x8a4a35,

  // Yard
  asphalt: 0x4d443d,
  dirt: 0x6e573f,
  grass: 0x5a5b39,
  leaf: 0x4b5236,
  leafDark: 0x363c2b,
  bark: 0x4a3b30,
  rust: 0x8f4c2d,
  slate: 0x5c6670,
  wood: 0x8a643f,

  // Teams: jersey, a darker shade, and the light of that side's windows
  you: 0xe3a02f,
  youDark: 0x8f5f1f,
  youLight: 0xffcf6b,
  foe: 0xa03a24,
  foeDark: 0x5f2418,
  foeLight: 0xf0683a,

  // The ball
  ball: 0xe8682a,
  ballSeam: 0x3a231a,
} as const;

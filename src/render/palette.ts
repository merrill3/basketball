/**
 * Every color in the picture that the hour does not change, as it is in plain daylight:
 * the light of the hour comes from `daylight/`. Earth pigments only: ochre, sienna, umber,
 * terre verte, slate and chalk. The ball is the strongest color on screen, so
 * the eye finds it first. You are always ochre, the neighbor is always brick.
 */
export const PALETTE = {
  // Light
  floodlight: 0xffd9a3,

  // Court
  court: 0x54807b,
  key: 0x3b6764,
  apron: 0x8b857b,
  lines: 0xfbf5e8,
  lineWear: 0xe0d8c4,

  // Hoop and metal
  board: 0xe9dfcb,
  boardMark: 0xb4512c,
  rim: 0xd2572a,
  net: 0xf0e8d6,
  metal: 0x6e6a67,
  metalDark: 0x4b4846,

  // Buildings
  concrete: 0xb3ada2,
  concreteDark: 0x8f8a82,
  seam: 0x716c66,
  windowDark: 0x37414b,
  windowSky: 0x7f909a,
  windowHome: 0xc99a5b,
  brick: 0x8a4a35,

  // Yard
  asphalt: 0x6b6a6d,
  dirt: 0xb7a484,
  grass: 0x7b8449,
  leaf: 0x73843f,
  leafDark: 0x4b5c33,
  bark: 0x6a5a4b,
  rust: 0x8f4c2d,
  slate: 0x6f7d88,
  wood: 0xa07a4f,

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

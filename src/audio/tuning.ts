/**
 * Every number about sound that someone may want to change.
 *
 * Sounds are evened out when they are made, so at the same level any two of
 * them are equally loud to the ear. Levels are in decibels: 6 more is clearly
 * louder, 10 more is about twice as loud. Times are in seconds.
 */

/** The ball is on top, then the crowd, then the yard. */
export const LEVEL = {
  // Ball
  dribble: -8,
  crossover: -9,
  floor: -4,
  rim: -2,
  board: -4,
  pole: -5,
  fence: -7,
  net: -5,
  cleanNet: -1.5,
  dunk: 3,
  catch: -15,

  // Hands, bodies and shoes
  block: 0,
  steal: -5,
  bump: -10,
  reach: -16,
  step: -26,
  squeak: -17,
  scuffle: -17,
  takeOff: -20,
  landing: -14,

  // Signals
  light: -8,
  tick: -12,
  horn: -13,
  whistle: -15,
  lastWhistle: -11,

  // Crowd
  murmur: -33,
  excited: -27,
  cheer: -10,
  polite: -15,
  lastCheer: -6,
  claps: -17,
  groan: -16,
  wow: -12,
  hope: -22,
  lone: -30,

  // Yard
  air: -39,
  road: -38,
  crickets: -39,
  dog: -32,
  tram: -33,
} as const;

/** The way from all sounds to the speakers. */
export const MIX = {
  /** Loudness of everything, in decibels. */
  master: 0,
  /** Gentle: brings loud and quiet moments a little closer together. Then everything is lifted by this many decibels. */
  compressor: { threshold: -20, ratio: 2.2, attack: 0.012, release: 0.22 },
  lift: 10,
  /** Firm: holds back peaks when many sounds meet. */
  limiter: { threshold: -3, ratio: 20, attack: 0.001, release: 0.09 },
  /** Nothing ever gets past this share of full scale. */
  ceiling: 0.96,
  /** Highest treble that is let through, in hertz. */
  treble: 18500,
  /** Most sounds at the same time, the beds not counted. */
  voices: 26,
  /** How much each group is heard back from the walls of the yard. */
  echo: { court: 0.3, crowd: 0.45, yard: 0.8 },
  /** Turning the sound on and off. */
  fadeIn: 0.3,
  fadeOut: 0.045,
  /** The pause menu: quieter by this many decibels, and treble only up to here. */
  paused: { level: -6, treble: 650, time: 0.25 },
};

/** No two plays of a sound are exactly alike: up to this many decibels and, for things without a fixed pitch, this share of speed apart. */
export const VARY = { level: 1, rate: 0.03 };

/** Where on the court a sound comes from. */
export const PLACE = {
  /** How far apart left and right are: 0 is all in the middle, 1 is hard to one side. */
  width: 0.55,
  /** Near and far end of the court along z, and the treble in hertz that arrives from there. */
  nearZ: 11,
  farZ: -3.5,
  nearTreble: 19000,
  farTreble: 11000,
};

/** How the speed of a hit turns into loudness. */
export const HITS = {
  /** Decibels below and above a normal hit. */
  softest: -15,
  loudest: 3,
  /** Hits on the same thing closer together than this blend into one. */
  apart: 0.03,
  /** Speed at which a tap on the ring becomes a clang. */
  hardRim: 2,
};

/** A floor of the scorer's block lights up for every point. */
export const LIGHTS = {
  /** Seconds after the basket, right behind the swish, and between two floors, so both come before the ball hits the ground. */
  first: 0.22,
  gap: 0.24,
  /** The last floor of all waits for the slow swish, and has a much bigger switch: this much louder and slower. */
  last: { first: 0.44, louder: 3, rate: 0.62 },
  /** Semitones each floor is higher than the one below. */
  climb: 0.6,
  /** How far left or right the block is heard. */
  x: 6,
};

export const SIGNALS = {
  /** Each second of the last four ticks higher by this share. */
  tickRise: 0.07,
  /** The horn sounds from behind the garages, the whistle from the bench. */
  hornX: 8,
  hornTreble: 3000,
  whistleX: -4,
  whistleTreble: 7500,
};

/** Shoes on asphalt, heard from how the players move. */
export const SHOES = {
  /** Meters per step at a walk, a run and a sprint, and for a defender who slides along. As in the picture. */
  walk: 0.62,
  run: 1.12,
  sprint: 1.5,
  slide: 0.65,
  /** Below this speed nobody takes a step. */
  slowest: 0.7,
  /** How much speed must be braked away or turned aside within a moment before the sole scrapes, and squeals. */
  scrapeAt: 1.7,
  squealAt: 2.5,
  /** Seconds it takes to forget that strain, and to rest before the next squeal, for one player and for both. */
  forget: 0.13,
  rest: 0.9,
  restBoth: 0.45,
  /** Your own shoes are a little closer to you. */
  yours: 2,
};

/** The neighbors along the fence. */
export const CROWD = {
  /** Seconds until they react to a basket, and to a miss or a block. */
  delay: 0.17,
  missDelay: 0.14,
  /** After the winning basket they first watch the ball drop through, in slow motion. */
  lastDelay: 0.42,
  /** How far left your neighbors stand, and how far right those of the other block. */
  side: 5,
  /** Seconds to get excited and to calm down again. */
  rise: 0.4,
  fall: 1.5,
  /** Decibels the talk grows when it gets tense, and its treble when calm and when tense. */
  swell: 5,
  calmTreble: 2600,
  tenseTreble: 7000,
  /** Shots from beyond this distance make them hold their breath. That sound peaks this many seconds in, as the ball gets to the ring. */
  hopeFrom: 4.5,
  hopePeak: 1.6,
  /** Seconds between single laughs and calls. */
  lone: [7, 18],
};

/** The yard around the court. */
export const YARD = {
  /** Decibels quieter than on the title while a game is on. */
  inGame: -7,
  /** Seconds between far sounds: a dog, a tram. The first one on the title comes sooner. */
  far: [17, 42],
  firstFar: 8,
};

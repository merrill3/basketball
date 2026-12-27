/** One person's bones, in the order the skeleton stores them. */
export const BONE = {
  hips: 0,
  chest: 1,
  head: 2,
  mouth: 3,
  armR: 4,
  foreR: 5,
  armL: 6,
  foreL: 7,
  thighR: 8,
  shinR: 9,
  footR: 10,
  thighL: 11,
  shinL: 12,
  footL: 13,
} as const;
export const BONES_PER_PERSON = 14;

/** What sets one body apart from an average adult. Plain numbers are multipliers. */
export interface Build {
  /** Standing height in meters. */
  height: number;
  /** Height of the hip joint as a share of the whole. Children have shorter legs. */
  legs: number;
  shoulders: number;
  hips: number;
  girth: number;
  /** Meters that stick out in front. */
  belly: number;
  bust: number;
  /** Chin to crown, in meters. */
  head: number;
  /** A bent upper back: meters the neck sits in front of the hips. */
  stoop: number;
  /** 0 is an adult's face, 1 a small child's. */
  youth: number;
}

const build = (b: Partial<Build> & { height: number }): Build => ({
  legs: 0.525,
  shoulders: 1,
  hips: 1,
  girth: 1,
  belly: 0,
  bust: 0,
  head: 0.245,
  stoop: 0,
  youth: 0,
  ...b,
});

export const BUILDS = {
  man: build({ height: 1.78 }),
  tallMan: build({ height: 1.91, shoulders: 1.02, girth: 0.94, legs: 0.535 }),
  broadMan: build({ height: 1.77, shoulders: 1.17, hips: 1.1, girth: 1.34, belly: 0.075, head: 0.255 }),
  oldMan: build({ height: 1.67, shoulders: 0.96, girth: 1.1, belly: 0.035, stoop: 0.075, head: 0.25 }),
  woman: build({ height: 1.67, shoulders: 0.85, hips: 1.02, girth: 0.84, bust: 0.028, head: 0.235 }),
  broadWoman: build({ height: 1.63, shoulders: 0.98, hips: 1.26, girth: 1.24, bust: 0.05, belly: 0.03 }),
  oldWoman: build({ height: 1.54, shoulders: 0.9, hips: 1.18, girth: 1.18, bust: 0.035, belly: 0.03, stoop: 0.09 }),
  teen: build({ height: 1.66, shoulders: 0.86, hips: 0.88, girth: 0.8, head: 0.235, legs: 0.535, youth: 0.25 }),
  kid: build({ height: 1.27, shoulders: 0.88, hips: 0.92, girth: 0.92, head: 0.232, legs: 0.49, youth: 0.7 }),
  toddler: build({ height: 0.92, shoulders: 0.95, hips: 1.1, girth: 1.12, head: 0.212, legs: 0.43, youth: 1 }),
} satisfies Record<string, Build>;

export type BuildName = keyof typeof BUILDS;

/** Where the joints are when a person stands straight with hanging arms, facing -z. */
export interface Frame extends Build {
  /** Size of limbs and torso next to an average adult. */
  size: number;
  hipX: number;
  hipY: number;
  kneeY: number;
  ankleY: number;
  waistY: number;
  shoulderX: number;
  shoulderY: number;
  shoulderZ: number;
  elbowY: number;
  wristY: number;
  neckY: number;
  neckZ: number;
  chinY: number;
  mouthY: number;
  mouthZ: number;
}

export function frameOf(b: Build): Frame {
  const size = (b.height - b.head) / 1.535;
  const hipY = b.height * b.legs;
  const chinY = b.height - b.head;
  const neckY = chinY - 0.012;
  const shoulderY = neckY - 0.062 * size;
  const elbowY = shoulderY - 0.285 * size;
  return {
    ...b,
    size,
    hipX: 0.088 * size * (0.4 + 0.6 * b.hips),
    hipY,
    kneeY: hipY * 0.535,
    ankleY: 0.085 * size,
    waistY: hipY + 0.16 * size,
    shoulderX: 0.184 * size * b.shoulders,
    shoulderY,
    shoulderZ: -b.stoop * 0.55,
    elbowY,
    wristY: elbowY - 0.245 * size,
    neckY,
    neckZ: -b.stoop,
    chinY,
    mouthY: chinY + b.head * 0.212,
    mouthZ: -b.stoop - b.head * 0.36,
  };
}

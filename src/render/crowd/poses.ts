import type { ArmPose } from './rig.ts';

const RAD = Math.PI / 180;

/** Swing, out, twist and bend in degrees. */
type Degrees = readonly [swing: number, out: number, twist: number, bend: number];
const arm = ([swing, out, twist, bend]: Degrees): ArmPose => ({
  swing: swing * RAD,
  out: out * RAD,
  twist: twist * RAD,
  bend: bend * RAD,
});

/** What the upper body does in one pose or gesture. Lean and nod are in radians. */
export interface Gesture {
  right: ArmPose;
  left: ArmPose;
  lean: number;
  nod: number;
}
const both = (a: Degrees, lean = 0, nod = 0): Gesture => ({ right: arm(a), left: arm(a), lean, nod });
const each = (right: Degrees, left: Degrees, lean = 0, nod = 0): Gesture => ({
  right: arm(right),
  left: arm(left),
  lean,
  nod,
});

const HANG: Degrees = [5, 9, 20, 16];

/** Quiet poses, held for as long as nothing happens. */
export const STANCES = {
  hang: both(HANG),
  crossed: each([10, -2, 66, 95], [4, 6, 70, 100]),
  crossedWide: each([23, -7, 56, 84], [16, -1, 59, 89]),
  onHips: both([-17, 45, 62, 94]),
  oneHip: each([-17, 45, 62, 94], HANG),
  pockets: both([-18, 10, 25, 50]),
  behindBack: both([-39, 8, 50, 60], -0.03),
  fence: both([92, 14, 0, 22], 0.13, -0.1),
  fenceLow: each([58, 14, 26, 62], [84, 10, 0, 30], 0.12, -0.08),
  rail: both([44, 15, 65, 74], 0.3, -0.26),
  filming: both([60, 20, 32, 104]),
  phone: each([8, 15, 44, 108], HANG, 0.03, 0.3),
  cup: each([2, 25, 33, 111], HANG),
  seeds: each(HANG, [2, 25, 33, 111]),
  bag: each(HANG, [2, 7, 0, 8]),
  broom: each([10, 16, 24, 96], [22, 10, 52, 104], 0.04),
  underArm: each([-6, 34, 30, 66], HANG),
  shoulderedKid: both([0, 31, 42, 137], 0.02),
  aroundFriend: each(HANG, [-28, 74, 34, 50]),
  handlebar: both([6, 27, 16, 66], 0.1),
  knees: both([33, 12, 60, 34], 0.12, -0.08),
  lap: both([12, 15, 58, 70], 0.04),
  elbowsOnKnees: both([48, 5, 44, 62], 0.5, -0.46),
  caneSeated: both([38, 12, 60, 62], 0.1, -0.06),
  benchBack: both([-8, 68, 0, 24], -0.08),
  wallEdge: both([-16, 17, 0, 10], 0.04),
} satisfies Record<string, Gesture>;
export type Stance = keyof typeof STANCES;

/** Big gestures for what happens on the court. */
export const GESTURES = {
  // Joy
  up: both([166, 24, 74, 14], -0.06, -0.14),
  fists: both([111, 62, 34, 104], -0.03, -0.1),
  rightFist: each([156, 18, 60, 34], [4, 26, 20, 112], -0.02, -0.1),
  leftFist: each([4, 26, 20, 112], [156, 18, 60, 34], -0.02, -0.1),
  clap: both([26, 15, 46, 100], 0.02),
  clapHigh: both([146, 20, 74, 62], -0.05, -0.16),
  // Disappointment
  drop: both([16, 5, 10, 10], 0.34, 0.38),
  /** The same on a bench, with the arms on the knees. */
  sink: both([48, 5, 44, 62], 0.42, 0.3),
  dropToHips: both([-17, 45, 62, 94], 0.2, 0.42),
  openPalms: both([-4, 30, -34, 98], -0.06, 0),
  waveOff: each([64, 18, -10, 38], HANG, 0.12, 0.22),
  // A near miss, or a dunk or block by the other side
  headInHands: both([149, 44, 65, 123], 0.04, 0.02),
  coverMouth: both([50, -4, 38, 134], 0.05),
  // Holding their breath while a shot is in the air
  hold: both([9, 18, 47, 128], 0.05),
} satisfies Record<string, Gesture>;
export type GestureName = keyof typeof GESTURES;

/** Small things people do with one hand in a quiet moment. */
export const HABITS = {
  talk: arm([14, 16, -4, 84]),
  point: arm([80, 8, 0, 8]),
  sip: arm([68, 17, 47, 134]),
  snack: arm([52, 0, 44, 136]),
  scratch: arm([170, 34, 67, 130]),
  chin: arm([30, -8, 48, 138]),
} satisfies Record<string, ArmPose>;
export type Habit = keyof typeof HABITS;

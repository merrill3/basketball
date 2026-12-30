import type { Corner } from './sculpt.ts';

/**
 * Muscles, bones and folds for the finer figure, laid onto the simple one.
 * Everything is measured on the resting body in meters, see JOINT in bones.ts,
 * and given for the right side. Each swelling fades out to all sides.
 */
type Swelling = readonly [x: number, y: number, z: number, rise: number, wide: number, high: number, deep: number];

/** `strong` makes all of it stand out more or less. */
const swell =
  (all: readonly Swelling[], strong = 1) =>
  ({ x, y, z }: Readonly<Corner>): number => {
    let sum = 0;
    for (const [cx, cy, cz, rise, wide, high, deep] of all) {
      const far = ((Math.abs(x) - cx) / wide) ** 2 + ((y - cy) / high) ** 2 + ((z - cz) / deep) ** 2;
      if (far < 9) sum += rise * Math.exp(-far);
    }
    return sum * strong;
  };

const ARM: readonly Swelling[] = [
  // Shoulder cap, and the notch where it runs in between the two muscles of the upper arm
  [0.25, 1.53, 0.01, 0.003, 0.045, 0.05, 0.065],
  [0.25, 1.435, 0.015, -0.006, 0.04, 0.022, 0.05],
  // Biceps, triceps, and the line between them
  [0.19, 1.365, -0.05, 0.011, 0.036, 0.05, 0.03],
  [0.215, 1.4, 0.068, 0.01, 0.036, 0.055, 0.03],
  [0.245, 1.35, 0.008, -0.005, 0.02, 0.055, 0.016],
  // Elbow
  [0.195, 1.258, 0.058, 0.006, 0.02, 0.018, 0.016],
  [0.195, 1.27, -0.04, -0.004, 0.03, 0.016, 0.02],
  // Forearm: thick below the elbow, sinews toward the wrist
  [0.236, 1.2, -0.025, 0.009, 0.026, 0.045, 0.03],
  [0.165, 1.185, 0.035, 0.005, 0.025, 0.05, 0.025],
  [0.19, 1.07, -0.03, 0.002, 0.008, 0.05, 0.012],
  [0.217, 1, 0.028, 0.004, 0.012, 0.012, 0.014],
];

const LEG: readonly Swelling[] = [
  // The teardrops above the knee, the kneecap, and the hollows beside it
  [0.062, 0.605, -0.045, 0.009, 0.024, 0.032, 0.03],
  [0.138, 0.625, -0.04, 0.007, 0.022, 0.036, 0.03],
  [0.095, 0.533, -0.066, 0.007, 0.024, 0.024, 0.02],
  [0.055, 0.522, -0.045, -0.005, 0.014, 0.026, 0.02],
  [0.135, 0.522, -0.045, -0.005, 0.014, 0.026, 0.02],
  [0.095, 0.468, -0.05, 0.005, 0.014, 0.026, 0.016],
  // Two heads of the calf, the inner one lower and fuller, and the edge of the shin
  [0.066, 0.4, 0.062, 0.01, 0.026, 0.05, 0.034],
  [0.13, 0.42, 0.056, 0.008, 0.026, 0.046, 0.034],
  [0.086, 0.36, -0.048, 0.004, 0.012, 0.09, 0.016],
];

export const armMuscles = (strong: number) => swell(ARM, strong);
export const legMuscles = (strong: number) => swell(LEG, strong);

const FACE: readonly Swelling[] = [
  // Eye sockets, brow, temples
  [0.033, 1.807, -0.088, -0.0075, 0.019, 0.011, 0.03],
  [0.03, 1.832, -0.095, 0.004, 0.026, 0.007, 0.03],
  [0.076, 1.835, -0.04, -0.003, 0.015, 0.02, 0.025],
  // Cheekbones and the hollow below them
  [0.056, 1.782, -0.068, 0.0045, 0.02, 0.011, 0.025],
  [0.058, 1.747, -0.06, -0.004, 0.016, 0.018, 0.03],
  // Mouth, chin and the corner of the jaw
  [0, 1.74, -0.1, 0.004, 0.026, 0.014, 0.03],
  [0, 1.72, -0.1, -0.003, 0.024, 0.006, 0.03],
  [0, 1.69, -0.095, 0.006, 0.017, 0.013, 0.025],
  [0.062, 1.716, 0, 0.004, 0.018, 0.014, 0.025],
];
/** A round face after many good dinners: cheeks like apples, no hollows, no corner in the jaw, a small chin over a soft throat. */
const SOFT: readonly Swelling[] = [
  [0.043, 1.768, -0.086, 0.007, 0.02, 0.016, 0.03],
  [0.06, 1.747, -0.056, 0.012, 0.02, 0.02, 0.036],
  [0.05, 1.715, -0.06, 0.008, 0.02, 0.018, 0.034],
  [0.062, 1.716, 0, -0.005, 0.018, 0.014, 0.025],
  [0, 1.69, -0.095, -0.004, 0.017, 0.013, 0.025],
  [0, 1.67, -0.06, 0.007, 0.034, 0.016, 0.03],
];
export const faceBones = (strong: number, soft = 0): ((at: Readonly<Corner>) => number) => {
  const bones = swell(FACE, strong);
  if (!soft) return bones;
  const cheeks = swell(SOFT, soft);
  return (at) => bones(at) + cheeks(at);
};

/** Where blood shows through the skin: cheeks, nose, ears, elbows, knees and knuckles. 0..1. */
export const flushed = swell([
  [0.05, 1.768, -0.08, 0.7, 0.024, 0.018, 0.05],
  [0, 1.77, -0.125, 0.9, 0.016, 0.014, 0.03],
  [0.09, 1.8, 0.02, 0.8, 0.015, 0.03, 0.03],
  [0.195, 1.255, 0.05, 0.9, 0.03, 0.03, 0.03],
  [0.095, 0.53, -0.06, 0.8, 0.035, 0.035, 0.03],
  [0.195, 0.86, 0.015, 0.7, 0.05, 0.04, 0.06],
]);

const CHEST = swell([
  // Chest and shoulder blades push the cloth out, and it hangs from there
  [0.078, 1.455, -0.13, 0.009, 0.062, 0.045, 0.06],
  [0, 1.45, -0.14, -0.004, 0.02, 0.06, 0.04],
  [0.088, 1.475, 0.13, 0.01, 0.05, 0.065, 0.05],
  [0, 1.4, 0.12, -0.005, 0.022, 0.12, 0.05],
]);

/** Rounder in front, under a jersey that hangs straight down from there. */
const BUST = swell([
  [0.07, 1.415, -0.125, 0.014, 0.055, 0.05, 0.06],
  [0, 1.415, -0.13, 0.004, 0.03, 0.05, 0.04],
]);

/** A crease: 0 on the flat, down to -1 in a soft valley, every time `v` passes a multiple of pi. */
const crease = (v: number): number => -Math.exp(-((Math.sin(v) / 0.5) ** 2));
/** 0 at `from`, 1 at `to`. */
const rise = (v: number, from: number, to: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Jersey cloth: pulled from the shoulders to the waist, where it bunches up before it falls over the shorts. */
export const jerseyFolds = (bust: boolean) => (at: Readonly<Corner>): number => {
  const { x, y, z } = at;
  const turn = Math.atan2(x, -z);
  const side = Math.abs(turn);
  // Loose around the waist, where the simple figure is slim.
  const room = 0.013 * rise(y, 1.36, 1.2) * rise(y, 0.93, 1.04);
  // Long folds from the armpits down to the other hip, a few and not all as deep.
  const depth = 0.6 + 0.4 * Math.sin(turn * 2 + 0.9);
  const drape = crease(y * 7.5 + turn * 1.25 + 0.4) * rise(y, 1.44, 1.3) * rise(y, 1, 1.1);
  // At the sides the cloth sags in short ones on top of each other.
  const sag = crease(y * 13 - side * 0.8 + 0.5) * rise(side, 0.7, 1.3) * rise(side, 2.7, 2.1) * rise(y, 1.28, 1.2) * rise(y, 0.98, 1.06);
  const hang = Math.sin(turn * 5 + 0.8) * rise(y, 1.06, 0.92);
  return (bust ? CHEST(at) * 0.5 + BUST(at) : CHEST(at)) + room + 0.014 * depth * drape + 0.009 * sag + 0.006 * hang;
};

/** A sports bra: close to the body and without folds. */
export const snug = (at: Readonly<Corner>): number => CHEST(at) * 0.45 + BUST(at) * 0.9;

/** A trained stomach, not more than daylight shows: the line down the middle, two across, and the edge of the ribs. */
const MIDRIFF = swell([
  [0, 1.17, -0.11, -0.0045, 0.012, 0.09, 0.05],
  [0.034, 1.235, -0.11, 0.0035, 0.024, 0.022, 0.05],
  [0.032, 1.175, -0.11, 0.0035, 0.022, 0.02, 0.05],
  [0.03, 1.11, -0.11, 0.003, 0.02, 0.026, 0.05],
  [0.105, 1.09, -0.07, 0.004, 0.02, 0.045, 0.05],
  [0.085, 1.285, -0.09, 0.004, 0.04, 0.016, 0.05],
  // Both sides of the spine
  [0.036, 1.14, 0.1, 0.005, 0.022, 0.08, 0.05],
  [0, 1.15, 0.1, -0.005, 0.012, 0.1, 0.05],
]);
export const midriff = (strong: number) => (at: Readonly<Corner>): number => MIDRIFF(at) * strong;

/** Hair pulled into one tail, in long strands. */
export const strands = ({ x, y, z }: Readonly<Corner>): number =>
  0.0035 * (Math.abs(Math.sin(Math.atan2(x, -z) * 4 + Math.sin(y * 30) * 0.5)) - 0.5);

/** Hair that hangs straight and parts into locks toward the end, with a parting on the left. */
export const locks = ({ x, y, z }: Readonly<Corner>): number =>
  0.007 * rise(y, 1.93, 1.82) * (Math.abs(Math.sin(Math.atan2(x, -z) * 6.5 + Math.sin(y * 34) * 0.45)) - 0.5) -
  0.007 * Math.exp(-(((x + 0.03) / 0.009) ** 2)) * rise(y, 1.88, 1.905) * rise(z, 0.06, 0.02);

/** Shorts cloth: long folds that open toward the hem. `x` and `z` count from the middle of the leg. */
export function shortsFolds(x: number, y: number, z: number): number {
  const turn = Math.atan2(x, -z);
  const open = rise(y, 0.9, 0.66);
  return 0.009 * open * crease(turn * 2.5 + y * 5) + 0.004 * open * Math.sin(turn * 4 + 1.7);
}

/** A sock that has slid down a little rests on the shoe in soft rolls. */
export const sockRolls = (y: number): number => 0.0035 * Math.sin(y * 210) * rise(y, 0.25, 0.2);

/** Short hair, combed forward and up in clumps. */
export const clumps = ({ x, y, z }: Readonly<Corner>): number =>
  0.0045 * Math.abs(Math.sin(x * 105 + Math.sin(z * 60) * 1.2)) * rise(y, 1.86, 1.9) + 0.0015 * Math.sin(z * 230 + x * 90);

/** A sleeve tight on the arm wrinkles where the elbow bends. */
export const sleeveWrinkles = (y: number): number => 0.0025 * Math.sin(y * 190) * Math.exp(-(((y - 1.265) / 0.035) ** 2));

/** A wide sleeve falls in a few soft folds. `x` and `z` count from the middle of the arm. */
export const sleeveFolds = (x: number, y: number, z: number): number =>
  0.007 * rise(y, 1.52, 1.36) * crease(Math.atan2(x, -z) * 2 + y * 9 + 0.6);

/** Curls packed closely together, each with its own bulge. */
export function curls({ x, y, z }: Readonly<Corner>): number {
  const turn = Math.atan2(x, -z);
  const u = turn * 5.5 + Math.sin(y * 70) * 0.7;
  const v = y * 88 + Math.sin(turn * 4 + 1) * 0.9;
  return 0.017 * Math.abs(Math.sin(u) * Math.cos(v)) + 0.007 * Math.sin(u * 1.9 + v * 1.3) - 0.005;
}

/** Hair of a beard, in strands that run together toward the tip. */
export const beardStrands = ({ x, y, z }: Readonly<Corner>): number =>
  0.0045 * rise(y, 1.775, 1.7) * (Math.abs(Math.sin(Math.atan2(x, -z) * 9 + Math.sin(y * 55) * 0.7)) - 0.4);

/** How far a point is above the hairline of a shaved head, 0..1: high on the forehead, down behind the ears. */
export function stubble({ x, y, z }: Readonly<Corner>): number {
  const back = Math.atan2(Math.abs(x), -z) / Math.PI;
  const line = 1.872 - 0.055 * rise(back, 0.18, 0.42) - 0.05 * rise(back, 0.55, 0.75);
  return rise(y, line - 0.006, line + 0.012);
}

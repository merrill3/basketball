import type { Figure } from './figure.ts';
import type { Girth, Hill } from './form.ts';
import type { Slice } from './limbs.ts';

/**
 * A grown woman's body, built from the pelvis up instead of being cut out of the shared one: a wide, shallow pelvis that is widest at the
 * thigh bones and not at the hip bones, tipped forward a little, so the small of the back is hollow and the seat stands out below it; a
 * short, narrow rib cage; a high waist and a high crotch, which is where long legs come from; and full thighs over slim calves.
 * Meters on a body 1.92 m tall. The joints are the same as everybody's.
 */
export interface Woman {
  /** Half widths where the hips are widest, at the waist and at the ribs. */
  hips: number;
  waist: number;
  ribs: number;
  /** How far the seat stands out, how full the chest and the thighs are, how strong the calves: 1 is a trained runner. */
  seat: number;
  bust: number;
  thigh: number;
  calf: number;
  /** How wide and strong the shoulders are, 1 is a trained runner's. */
  shoulders?: number;
  /** How much the muscles of belly and back show. */
  cut: number;
}

const trunk = ({ hips, waist, ribs, seat, shoulders: top = 1 }: Woman): Girth[] => [
  { y: 0.85, width: hips * 0.93, front: 0.088, back: 0.104 },
  { y: 0.89, width: hips * 0.985, front: 0.097, back: 0.122 * seat },
  { y: 0.925, width: hips, front: 0.102, back: 0.133 * seat },
  { y: 0.965, width: hips * 0.985, front: 0.105, back: 0.136 * seat },
  { y: 1.01, width: hips * 0.925, front: 0.107, back: 0.126 * seat },
  { y: 1.06, width: hips * 0.5 + waist * 0.53, front: 0.105, back: 0.107 },
  { y: 1.115, width: hips * 0.17 + waist * 0.85, front: 0.099, back: 0.088 },
  { y: 1.175, width: waist, front: 0.092, back: 0.079 },
  { y: 1.235, width: waist * 0.6 + ribs * 0.41, front: 0.093, back: 0.085 },
  { y: 1.3, width: ribs * 0.95, front: 0.101, back: 0.101 },
  { y: 1.38, width: ribs, front: 0.104, back: 0.117 },
  { y: 1.46, width: ribs * 1.025 * (0.4 + 0.6 * top), front: 0.1, back: 0.124 },
  { y: 1.53, width: 0.168 * top, front: 0.086, back: 0.12 },
  { y: 1.58, width: 0.161 * top, front: 0.067, back: 0.106 },
  { y: 1.605, width: 0.127 * top, front: 0.053, back: 0.096 },
  { y: 1.63, width: 0.08, front: 0.0445, back: 0.086 },
  { y: 1.655, width: 0.0585, front: 0.0405, back: 0.078 },
  { y: 1.685, width: 0.0515, front: 0.039, back: 0.074 },
  { y: 1.73, width: 0.0515, front: 0.038, back: 0.08 },
  { y: 1.78, width: 0.048, front: 0.03, back: 0.085 },
];

const shape = ({ cut, seat }: Woman): Hill[] => [
  // Collarbones, the notch between them, and the front of the shoulder running into the chest
  [0.062, 1.594, -0.05, 0.005, 0.05, 0.008, 0.05],
  [0.055, 1.616, -0.04, -0.004, 0.034, 0.01, 0.05],
  [0, 1.597, -0.05, -0.005, 0.013, 0.012, 0.05],
  [0.15, 1.52, -0.055, 0.012, 0.04, 0.055, 0.05],
  // The line down the belly, the navel, and the soft lower belly between the points of the hip bones
  [0, 1.265, -0.1, -0.004 * cut, 0.018, 0.022, 0.05],
  [0, 1.2, -0.1, -0.0035 * cut, 0.012, 0.07, 0.05],
  [0.06, 1.17, -0.09, -0.003 * cut, 0.013, 0.075, 0.05],
  [0, 1.135, -0.1, -0.005, 0.0075, 0.008, 0.05],
  [0, 1.055, -0.105, 0.004, 0.055, 0.04, 0.05],
  [0.122, 1.062, -0.065, 0.004, 0.024, 0.022, 0.04],
  // Spine, the long muscles beside it, shoulder blades
  [0, 1.2, 0.09, -0.008, 0.015, 0.16, 0.05],
  [0.034, 1.13, 0.085, 0.005 * cut, 0.022, 0.09, 0.05],
  [0.08, 1.485, 0.115, 0.006, 0.036, 0.05, 0.05],
  [0, 1.5, 0.12, -0.005, 0.022, 0.07, 0.05],
  // The seat: the large muscle on each side, the one above and outside of it, and the furrow between
  [0.08, 0.968, 0.13, 0.017 * seat, 0.07, 0.05, 0.09],
  [0.078, 0.905, 0.13, 0.019 * seat, 0.07, 0.048, 0.09],
  [0.115, 1.0, 0.08, 0.008 * seat, 0.05, 0.045, 0.06],
  [0, 0.925, 0.13, -0.006, 0.02, 0.06, 0.06],
];

/** A hill that is this much larger every way: half as much again in volume. */
const FULL = 1.5 ** (1 / 3);
const fuller = (all: readonly Hill[]): Hill[] => all.map(([x, y, z, rise, wide, high, deep]) => [x, y, z, rise * FULL, wide * FULL, high * FULL, deep]);
/** In a sports bra: held up and together. Two low hills over each other, round from the side, where a single one comes to a point. */
const held = (k: number): Hill[] => fuller([
  [0.062, 1.444, -0.11, 0.0125 * k, 0.062, 0.05, 0.09],
  [0.064, 1.396, -0.11, 0.0125 * k, 0.062, 0.043, 0.09],
  [0, 1.416, -0.11, 0.0135 * k, 0.034, 0.048, 0.05],
]);
/**
 * Under a shirt, and a sports bra under that: fullest at 73 % of the height, a little above the 71 % of women without one, and about as far
 * apart as on real ones. Above that a long, nearly straight slope up to the collarbones, below it short and round.
 */
const loose = (k: number): Hill[] => fuller([
  [0.08, 1.392, -0.1, 0.0115 * k, 0.047, 0.037, 0.08],
  [0.078, 1.43, -0.1, 0.0105 * k, 0.05, 0.042, 0.08],
  [0.07, 1.48, -0.1, 0.0045 * k, 0.05, 0.04, 0.08],
  // Cloth is stretched from one to the other.
  [0, 1.406, -0.1, 0.0125 * k, 0.042, 0.045, 0.06],
]);

const arm: readonly Slice[] = [
  { down: -0.034, size: [0.02, 0.024, 0.026, -0.018, 0], slope: 0.004, bones: { girdle: 0.1, upperArm: 0.9 } },
  { down: -0.012, size: [0.04, 0.0405, 0.043, -0.012, 0], slope: 0.014, bones: { girdle: 0.05, upperArm: 0.95 } },
  { down: 0.024, size: [0.047, 0.049, 0.0505, -0.005, 0], slope: 0.018, bones: { upperArm: 1 } },
  { down: 0.068, size: [0.046, 0.049, 0.049, -0.004, 0], slope: 0.006, bones: { upperArm: 1 } },
  { down: 0.125, size: [0.0375, 0.0435, 0.0435, -0.003, 0], bones: { upperArm: 1 } },
  { down: 0.19, size: [0.0355, 0.0435, 0.0415, -0.001, -0.002], bones: { upperArm: 1 } },
  { down: 0.258, size: [0.0315, 0.035, 0.037, 0, 0.002], bones: { upperArm: 1 } },
  { down: 0.305, size: [0.0305, 0.0285, 0.036, 0, 0.002], bones: { elbow: 1 } },
  { down: 0.352, size: [0.038, 0.039, 0.035, 0.003, 0], bones: { forearm: 1 } },
  { down: 0.41, size: [0.036, 0.037, 0.033, 0.003, 0], bones: { forearm: 1 } },
  { down: 0.495, size: [0.0275, 0.0325, 0.0295, 0, 0], bones: { forearm: 0.6, wrist: 0.4 } },
  { down: 0.575, size: [0.0215, 0.028, 0.0265, 0, 0], bones: { wrist: 1 } },
  { down: 0.6, size: [0.021, 0.028, 0.0265, 0, 0], bones: { hand: 1 } },
];

/** Softer around the shoulder and down to the elbow. */
const slim = (k: number): Slice[] =>
  arm.map((slice) => {
    const share = 1 - (1 - k) * Math.min(1, Math.max(0, (0.3 - slice.down) / 0.15));
    const [width, front, back, x, z] = slice.size;
    return { ...slice, size: [width * share, front * share, back * share, x, z] };
  });

const leg = ({ thigh: t, calf: c, seat }: Woman): Slice[] => {
  const on = (down: number, k: number, size: Slice['size'], bones: Slice['bones']): Slice =>
    ({ down, size: [size[0] * k, size[1] * k, size[2] * k, size[3], size[4]], bones });
  return [
    // The seat runs out into the back of the thigh, with a fold under it.
    on(0, 1, [0.088 * t, 0.1, 0.138 * seat, 0.006, 0.006], { thigh: 1 }),
    on(0.045, 1, [0.095 * t, 0.106, 0.145 * seat, 0.007, 0.006], { thigh: 1 }),
    on(0.09, 1, [0.097 * t, 0.109, 0.137 * seat, 0.007, 0.006], { thigh: 1 }),
    on(0.13, t, [0.0965, 0.111, 0.12, 0.007, 0.004], { thigh: 1 }),
    on(0.18, t, [0.093, 0.11, 0.106, 0.006, 0.001], { thigh: 1 }),
    on(0.235, t, [0.0885, 0.107, 0.1, 0.004, 0], { thigh: 1 }),
    on(0.29, t, [0.0815, 0.099, 0.0915, 0.003, -0.001], { thigh: 1 }),
    on(0.335, 1, [0.0735, 0.088, 0.08, 0.002, -0.001], { thigh: 1 }),
    on(0.38, 1, [0.0625, 0.073, 0.066, 0, 0], { thigh: 1 }),
    on(0.44, 1, [0.053, 0.062, 0.053, 0, 0], { knee: 1 }),
    on(0.49, 1, [0.05, 0.053, 0.053, 0, 0], { shin: 1 }),
    on(0.55, c, [0.0545, 0.047, 0.069, 0.004, 0.002], { shin: 1 }),
    on(0.635, c, [0.048, 0.0425, 0.059, 0.003, 0.002], { shin: 1 }),
    on(0.74, 1, [0.0325, 0.0345, 0.038, 0, 0], { shin: 1 }),
    on(0.81, 1, [0.0285, 0.0325, 0.0345, 0, 0.002], { shin: 0.75, foot: 0.25 }),
    on(0.865, 1, [0.031, 0.037, 0.037, 0, 0.002], { shin: 0.2, foot: 0.8 }),
  ];
};

export const woman = (own: Woman, clothes: Pick<Figure, 'bra' | 'shorts' | 'soft'> & Partial<Figure>): Figure =>
  ({ trunk: trunk(own), shape: shape(own), bust: (clothes.jersey ? loose : held)(own.bust), shade: Math.min(0.34, 0.13 * own.bust), crotch: 0.036, arm: slim(own.shoulders ?? 1), leg: leg(own), ...clothes });

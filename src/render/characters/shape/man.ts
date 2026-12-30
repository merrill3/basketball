import type { Figure } from './figure.ts';
import type { Girth, Hill } from './form.ts';
import type { Slice } from './limbs.ts';

/**
 * A strong man's body: a wide shoulder girdle on a narrow, upright pelvis, a deep rib cage with the broad muscles of the back
 * standing out beside it, so the trunk runs to a V, and limbs that swell between slim joints.
 * Meters on a body 1.92 m tall. The joints are the same as everybody's.
 */
export interface Man {
  /** Half widths under the armpits with the broad back muscles, at the waist, and at the hips. */
  back: number;
  waist: number;
  hips: number;
  /** How far the chest and the seat stand out, how thick shoulder cap, arm, forearm, thigh and calf are, and the neck with the muscle beside it: 1 is an athlete. */
  chest: number;
  seat: number;
  cap: number;
  arm: number;
  forearm: number;
  thigh: number;
  calf: number;
  neck: number;
  /** A strong belly, how far it stands out, in meters. */
  belly?: number;
  /** How much the muscles of belly and back show. */
  cut: number;
}

const trunk = ({ back: lats, waist, hips, chest, seat, neck, belly = 0 }: Man): Girth[] => [
  { y: 0.85, width: hips * 0.95, front: 0.09, back: 0.108 },
  { y: 0.89, width: hips * 0.99, front: 0.1, back: 0.121 * seat },
  { y: 0.93, width: hips, front: 0.104, back: 0.13 * seat },
  { y: 0.975, width: hips * 0.985, front: 0.105, back: 0.128 * seat },
  { y: 1.03, width: hips * 0.94, front: 0.104 + belly * 0.6, back: 0.112 },
  { y: 1.09, width: hips * 0.35 + waist * 0.63, front: 0.103 + belly * 0.95, back: 0.097 },
  { y: 1.15, width: waist, front: 0.102 + belly, back: 0.092 },
  { y: 1.22, width: waist * 0.85 + lats * 0.16, front: 0.104 + belly * 0.8, back: 0.098 },
  { y: 1.3, width: waist * 0.4 + lats * 0.6, front: 0.111 + belly * 0.4, back: 0.113 },
  { y: 1.38, width: lats * 0.96, front: 0.112 + 0.006 * chest, back: 0.13 },
  { y: 1.45, width: lats, front: 0.108 + 0.006 * chest, back: 0.137 },
  { y: 1.52, width: 0.182, front: 0.097, back: 0.13 },
  { y: 1.575, width: 0.168, front: 0.076, back: 0.115 },
  { y: 1.61, width: 0.128 + 0.012 * (neck - 1) * 5, front: 0.06, back: 0.103 },
  { y: 1.64, width: 0.09 * neck, front: 0.052, back: 0.093 * neck },
  { y: 1.665, width: 0.0675 * neck, front: 0.048, back: 0.084 * neck },
  { y: 1.695, width: 0.0605 * neck, front: 0.046, back: 0.079 * neck },
  { y: 1.735, width: 0.0585 * neck, front: 0.044, back: 0.083 },
  { y: 1.78, width: 0.054, front: 0.034, back: 0.087 },
];

const shape = ({ chest, cut, seat, neck }: Man): Hill[] => [
  // The chest: two flat plates with a clear lower edge, not hills, and the line between them
  [0.075, 1.475, -0.115, 0.012 * chest, 0.075, 0.05, 0.08],
  [0.09, 1.43, -0.11, 0.012 * chest, 0.07, 0.034, 0.08],
  [0, 1.45, -0.125, -0.007 * chest, 0.014, 0.06, 0.05],
  // Collarbones, the notch between them, and the muscle from the neck to the shoulder
  [0.075, 1.583, -0.055, 0.005, 0.055, 0.009, 0.05],
  [0, 1.59, -0.055, -0.005, 0.014, 0.014, 0.05],
  [0.085, 1.6, 0.035, 0.006 + 0.06 * (neck - 1), 0.045, 0.035, 0.05],
  // The belly in its fields, the edge of the ribs, and the saw teeth at the side
  [0, 1.2, -0.11, -0.005 * cut, 0.011, 0.11, 0.05],
  [0.034, 1.275, -0.11, 0.0035 * cut, 0.022, 0.024, 0.05],
  [0.034, 1.215, -0.11, 0.0035 * cut, 0.022, 0.023, 0.05],
  [0.033, 1.15, -0.11, 0.003 * cut, 0.021, 0.028, 0.05],
  [0.12, 1.1, -0.06, 0.005 * cut, 0.025, 0.045, 0.05],
  // Spine, the long muscles beside it, shoulder blades, the lower edge of the broad muscle
  [0, 1.25, 0.11, -0.01, 0.016, 0.2, 0.05],
  [0.038, 1.14, 0.095, 0.007 * cut, 0.024, 0.09, 0.05],
  [0.09, 1.48, 0.13, 0.009, 0.045, 0.055, 0.05],
  [0.13, 1.38, 0.1, 0.007, 0.05, 0.06, 0.06],
  [0, 1.52, 0.13, -0.005, 0.024, 0.06, 0.05],
  // The seat, higher and squarer than a woman's
  [0.075, 0.965, 0.13, 0.013 * seat, 0.06, 0.055, 0.08],
  [0.08, 0.91, 0.13, 0.011 * seat, 0.06, 0.045, 0.08],
  [0, 0.935, 0.13, -0.006, 0.018, 0.06, 0.06],
];

const armOf = ({ cap: d, arm: a, forearm: f }: Man): Slice[] => {
  const on = (down: number, k: number, size: Slice['size'], bones: Slice['bones'], slope?: number): Slice =>
    ({ down, size: [size[0] * k, size[1] * k, size[2] * k, size[3], size[4]], bones, slope });
  return [
    on(-0.052, 1, [0.03, 0.036, 0.038, -0.016, 0], { girdle: 0.45, upperArm: 0.55 }, 0.012),
    on(-0.032, d, [0.053, 0.057, 0.058, -0.007, 0], { girdle: 0.2, upperArm: 0.8 }, 0.022),
    // The cap is thickest a hand's breadth below the top and runs to a point halfway down.
    on(0.006, d, [0.063, 0.067, 0.066, 0, 0], { upperArm: 1 }, 0.018),
    on(0.055, d, [0.063, 0.067, 0.065, 0.001, 0], { upperArm: 1 }, 0.008),
    on(0.105, (d + a) / 2, [0.053, 0.06, 0.058, 0, 0], { upperArm: 1 }),
    on(0.155, a, [0.0485, 0.063, 0.059, 0, 0], { upperArm: 1 }),
    on(0.205, a, [0.046, 0.061, 0.055, 0, -0.001], { upperArm: 1 }),
    on(0.26, 1, [0.0375, 0.0415, 0.044, 0, 0.002], { upperArm: 1 }),
    on(0.305, 1, [0.036, 0.034, 0.042, 0, 0.002], { elbow: 1 }),
    on(0.35, f, [0.0455, 0.045, 0.04, 0.003, 0], { forearm: 1 }),
    on(0.4, f, [0.0445, 0.0435, 0.039, 0.003, 0], { forearm: 1 }),
    on(0.495, 1, [0.0305, 0.035, 0.0315, 0, 0], { forearm: 0.6, wrist: 0.4 }),
    on(0.575, 1, [0.022, 0.029, 0.027, 0, 0], { wrist: 1 }),
    on(0.6, 1, [0.021, 0.028, 0.027, 0, 0], { hand: 1 }),
  ];
};

const legOf = ({ thigh: t, calf: c, seat }: Man): Slice[] => {
  const on = (down: number, k: number, size: Slice['size'], bones: Slice['bones']): Slice =>
    ({ down, size: [size[0] * k, size[1] * k, size[2] * k, size[3], size[4]], bones });
  return [
    on(0, 1, [0.071, 0.096, 0.12 * seat, 0.002, 0.004], { thigh: 1 }),
    on(0.06, (1 + t) / 2, [0.081, 0.106, 0.122 * seat, 0.004, 0.004], { thigh: 1 }),
    on(0.13, t, [0.09, 0.11, 0.111, 0.006, 0.003], { thigh: 1 }),
    on(0.2, t, [0.086, 0.108, 0.1, 0.006, 0], { thigh: 1 }),
    on(0.27, t, [0.079, 0.099, 0.09, 0.004, 0], { thigh: 1 }),
    on(0.335, (1 + t) / 2, [0.069, 0.083, 0.075, 0.002, -0.001], { thigh: 1 }),
    on(0.38, 1, [0.061, 0.069, 0.062, 0, 0], { thigh: 1 }),
    on(0.44, 1, [0.055, 0.063, 0.053, 0, 0], { knee: 1 }),
    on(0.49, 1, [0.052, 0.054, 0.054, 0, 0], { shin: 1 }),
    on(0.55, c, [0.057, 0.048, 0.071, 0.003, 0.003], { shin: 1 }),
    on(0.625, c, [0.052, 0.045, 0.064, 0.003, 0.002], { shin: 1 }),
    on(0.74, 1, [0.036, 0.036, 0.041, 0, 0], { shin: 1 }),
    on(0.81, 1, [0.03, 0.033, 0.035, 0, 0.002], { shin: 0.75, foot: 0.25 }),
    on(0.865, 1, [0.031, 0.037, 0.037, 0, 0.002], { shin: 0.2, foot: 0.8 }),
  ];
};

export const man = (own: Man, clothes: Pick<Figure, 'bra' | 'shorts' | 'soft'> & Partial<Figure>): Figure =>
  ({ trunk: trunk(own), shape: shape(own), bust: [], shade: 0.16 * own.chest, under: 1.375, arm: armOf(own), leg: legOf(own), ...clothes });

/**
 * The bones a man's face has more of than every face has, 1 is usual: the ridge over the eyes, the corners of the jaw, a square
 * chin, the cheekbones, and the flat place below them. Deeper than this, it looks like a painted stripe under a high sun.
 */
export const jawed = (ridge: number, jaw: number, chin: number, cheek: number, hollow: number): Hill[] => [
  [0.024, 1.8035, -0.096, 0.0035 * ridge, 0.02, 0.0075, 0.03],
  [0.058, 1.71, -0.02, 0.006 * jaw, 0.014, 0.014, 0.03],
  [0.011, 1.684, -0.092, 0.004 * chin, 0.011, 0.009, 0.025],
  [0.051, 1.762, -0.072, 0.0026 * cheek, 0.023, 0.017, 0.035],
  [0.056, 1.728, -0.06, -0.0017 * hollow, 0.02, 0.02, 0.04],
];

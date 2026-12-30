// Three ways Zlata could look, for the owner to pick from. Only the viewer uses them until one is picked.
import type { Outfit } from '../../src/render/characters/shape/outfits.ts';
import type { Face } from '../../src/render/characters/shape/face.ts';
import type { Figure } from '../../src/render/characters/shape/figure.ts';
import type { Hill, Girth } from '../../src/render/characters/shape/form.ts';
import type { Slice } from '../../src/render/characters/shape/limbs.ts';
import { woman } from '../../src/render/characters/shape/woman.ts';

/** Measurements that make the difference between the three. Half widths in meters. */
interface Build { hips: number; seat: number; waist: number; ribs: number; bust: number; thigh: number; cut: number; /** How much higher than usual the waist sits. */ high?: number; /** Slimmer arms and shoulders than the first drafts, 1 is as they were. */ arms?: number }

const trunkOf = ({ hips, seat, waist, ribs, high = 0 }: Build): Girth[] => [
  { y: 0.85, width: hips * 0.93, front: 0.09, back: 0.1 * seat, z: 0.004 },
  { y: 0.9, width: hips, front: 0.1, back: 0.126 * seat },
  { y: 0.95, width: hips * 0.985, front: 0.102, back: 0.13 * seat },
  { y: 1.0, width: hips * 0.91, front: 0.1, back: 0.117 * seat },
  { y: 1.05 + high * 0.6, width: (hips * 0.42 + waist * 0.58) * 1.02, front: 0.097, back: 0.1 },
  { y: 1.1 + high, width: waist * 1.02, front: 0.092, back: 0.087 },
  { y: 1.15 + high, width: waist, front: 0.09, back: 0.085 },
  { y: 1.21 + high * 0.7, width: waist * 0.45 + ribs * 0.52, front: 0.095, back: 0.092 },
  { y: 1.29, width: ribs * 0.94, front: 0.104, back: 0.106 },
  { y: 1.38, width: ribs, front: 0.106, back: 0.12 },
  { y: 1.46, width: ribs * 1.02, front: 0.101, back: 0.126 },
  { y: 1.53, width: 0.17, front: 0.087, back: 0.121 },
  { y: 1.58, width: 0.164, front: 0.068, back: 0.106 },
  { y: 1.605, width: 0.13, front: 0.053, back: 0.096 },
  { y: 1.63, width: 0.082, front: 0.0445, back: 0.086 },
  { y: 1.655, width: 0.0605, front: 0.041, back: 0.078 },
  { y: 1.685, width: 0.0535, front: 0.0395, back: 0.074 },
  { y: 1.73, width: 0.0525, front: 0.038, back: 0.08 },
  { y: 1.78, width: 0.048, front: 0.03, back: 0.085 },
];

const shapeOf = ({ cut }: Build): Hill[] => [
  // Collarbones, the notch between them, and the front of the shoulder running into the chest
  [0.062, 1.594, -0.05, 0.005, 0.05, 0.008, 0.05],
  [0.055, 1.616, -0.04, -0.004, 0.034, 0.01, 0.05],
  [0, 1.597, -0.05, -0.005, 0.013, 0.012, 0.05],
  [0.15, 1.52, -0.055, 0.013, 0.04, 0.055, 0.05],
  // Edge of the ribs, the line down the middle and the ones beside it
  [0.062, 1.272, -0.1, 0.0045 * cut, 0.036, 0.015, 0.05],
  [0, 1.255, -0.1, -0.004 * cut, 0.02, 0.022, 0.05],
  [0, 1.18, -0.1, -0.004 * cut, 0.011, 0.08, 0.05],
  [0.062, 1.15, -0.09, -0.004 * cut, 0.012, 0.085, 0.05],
  [0, 1.122, -0.1, -0.005, 0.0075, 0.008, 0.05],
  [0, 1.075, -0.1, 0.003, 0.045, 0.032, 0.05],
  [0.118, 1.05, -0.055, 0.004, 0.026, 0.02, 0.04],
  // Spine, the long muscles beside it, shoulder blades, and the seat
  [0, 1.22, 0.1, -0.007, 0.015, 0.17, 0.05],
  [0.036, 1.12, 0.09, 0.005 * cut, 0.022, 0.1, 0.05],
  [0.082, 1.485, 0.115, 0.007, 0.036, 0.05, 0.05],
  [0, 1.5, 0.12, -0.005, 0.022, 0.07, 0.05],
  [0.075, 0.915, 0.12, 0.009, 0.06, 0.066, 0.06],
  [0, 0.9, 0.13, -0.007, 0.018, 0.05, 0.05],
];

const bustOf = ({ bust }: Build): Hill[] => [
  // Two low hills over each other: round from the side, where a single one comes to a point.
  [0.06, 1.424, -0.11, 0.0125 * bust, 0.066, 0.052, 0.09],
  [0.06, 1.374, -0.11, 0.0125 * bust, 0.066, 0.045, 0.09],
  [0, 1.394, -0.11, 0.0135 * bust, 0.036, 0.05, 0.05],
];

const ARM: Slice[] = [
  { down: -0.034, size: [0.022, 0.026, 0.028, -0.018, 0], slope: 0.004, bones: { girdle: 0.1, upperArm: 0.9 } },
  { down: -0.012, size: [0.043, 0.044, 0.047, -0.012, 0], slope: 0.014, bones: { girdle: 0.05, upperArm: 0.95 } },
  { down: 0.024, size: [0.051, 0.053, 0.055, -0.005, 0], slope: 0.018, bones: { upperArm: 1 } },
  { down: 0.068, size: [0.05, 0.053, 0.053, -0.004, 0], slope: 0.006, bones: { upperArm: 1 } },
  { down: 0.125, size: [0.0405, 0.047, 0.047, -0.003, 0], bones: { upperArm: 1 } },
  { down: 0.19, size: [0.0385, 0.047, 0.045, -0.001, -0.002], bones: { upperArm: 1 } },
  { down: 0.258, size: [0.034, 0.038, 0.04, 0, 0.002], bones: { upperArm: 1 } },
  { down: 0.305, size: [0.033, 0.031, 0.039, 0, 0.002], bones: { elbow: 1 } },
  { down: 0.352, size: [0.041, 0.042, 0.038, 0.003, 0], bones: { forearm: 1 } },
  { down: 0.41, size: [0.039, 0.04, 0.036, 0.003, 0], bones: { forearm: 1 } },
  { down: 0.495, size: [0.0275, 0.0325, 0.0295, 0, 0], bones: { forearm: 0.6, wrist: 0.4 } },
  { down: 0.575, size: [0.0215, 0.028, 0.0265, 0, 0], bones: { wrist: 1 } },
  { down: 0.6, size: [0.021, 0.028, 0.0265, 0, 0], bones: { hand: 1 } },
];

const armOf = ({ arms = 1 }: Build): Slice[] => ARM.map((slice) => {
  // The wrist is thin already.
  const k = slice.down > 0.45 ? 1 : arms;
  const [w, f, b, x, z] = slice.size;
  return { ...slice, size: [w * k, f * k, b * k, x, z] };
});

const legOf = ({ thigh: k }: Build): Slice[] => [
  // The seat runs out into the back of the thigh.
  { down: 0.05, size: [0.082 * k, 0.09, 0.122, 0.004, 0.006], bones: { thigh: 1 } },
  { down: 0.1, size: [0.084 * k, 0.092, 0.112, 0.005, 0.006], bones: { thigh: 1 } },
  { down: 0.16, size: [0.082 * k, 0.093 * k, 0.098, 0.005, 0.003], bones: { thigh: 1 } },
  { down: 0.22, size: [0.076 * k, 0.086 * k, 0.085, 0.003, 0], bones: { thigh: 1 } },
  { down: 0.28, size: [0.069 * k, 0.079 * k, 0.077, 0.002, -0.001], bones: { thigh: 1 } },
  { down: 0.33, size: [0.0635, 0.073, 0.069, 0.001, -0.001], bones: { thigh: 1 } },
  { down: 0.375, size: [0.058, 0.066, 0.062, 0, 0], bones: { thigh: 1 } },
  { down: 0.44, size: [0.053, 0.062, 0.053, 0, 0], bones: { knee: 1 } },
  { down: 0.49, size: [0.05, 0.053, 0.053, 0, 0], bones: { shin: 1 } },
  { down: 0.55, size: [0.055, 0.047, 0.07, 0.004, 0.002], bones: { shin: 1 } },
  { down: 0.635, size: [0.049, 0.043, 0.06, 0.003, 0.002], bones: { shin: 1 } },
  { down: 0.74, size: [0.0335, 0.035, 0.039, 0, 0], bones: { shin: 1 } },
  { down: 0.81, size: [0.029, 0.033, 0.035, 0, 0.002], bones: { shin: 0.75, foot: 0.25 } },
  { down: 0.865, size: [0.031, 0.037, 0.037, 0, 0.002], bones: { shin: 0.2, foot: 0.8 } },
];

const figureOf = (b: Build, more: Pick<Figure, 'bra' | 'shorts' | 'soft'> & Partial<Figure>): Figure =>
  ({ trunk: trunkOf(b), shape: shapeOf(b), bust: bustOf(b), shade: Math.min(0.34, 0.13 * b.bust), arm: armOf(b), leg: legOf(b), ...more });

/** Heads: height, half width, reach to the front and to the back. */
type Skull = readonly (readonly [number, number, number, number])[];
const skull = (rows: Skull): Girth[] => rows.map(([y, width, front, back]) => ({ y, width, front, back, square: 0.9 }));
const TOP: Skull = [
  [1.785, 0.0755, 0.095, 0.101],
  [1.81, 0.077, 0.0965, 0.106],
  [1.835, 0.077, 0.0985, 0.108],
  [1.86, 0.0745, 0.0965, 0.107],
  [1.885, 0.066, 0.086, 0.098],
  [1.902, 0.051, 0.066, 0.08],
  [1.914, 0.024, 0.032, 0.04],
];

const oval: Face = {
  head: skull([
    [1.676, 0.018, 0.082, 0.01], [1.682, 0.0305, 0.0895, 0.025], [1.695, 0.0435, 0.0935, 0.044], [1.713, 0.0555, 0.0945, 0.06],
    [1.737, 0.067, 0.0945, 0.078], [1.76, 0.0735, 0.0945, 0.092], ...TOP,
  ]),
  bones: [
    [0.047, 1.757, -0.075, 0.004, 0.022, 0.017, 0.03],
    [0, 1.689, -0.092, 0.003, 0.013, 0.009, 0.025],
  ],
  eyes: { y: 1.7845, x: 0.0325, half: 0.0162, open: 0.008, tilt: 0.002, iris: 0x5d7a63, lash: 0.0024 },
  brows: { rise: [0.0185, 0.0242, 0.0188], thick: 0.0019, color: 0x7d5832 },
  nose: { y: 1.753, out: 0.0155, half: 0.0105, up: 0.0025, root: 0.0025 },
  mouth: { y: 1.7235, half: 0.0245, upper: 0.0052, lower: 0.0072, smile: 0.0026, color: 0xb85f50 },
  blush: 0.7,
  soft: 0.9,
};
const carved: Face = {
  head: skull([
    [1.673, 0.013, 0.083, 0.008], [1.679, 0.025, 0.091, 0.022], [1.692, 0.0375, 0.095, 0.042], [1.712, 0.052, 0.0945, 0.06],
    [1.737, 0.0655, 0.0935, 0.078], [1.762, 0.0755, 0.094, 0.092], [1.785, 0.0785, 0.095, 0.101], ...TOP.slice(1),
  ]),
  bones: [
    [0.054, 1.764, -0.066, 0.0035, 0.024, 0.018, 0.03],
    [0.05, 1.734, -0.066, -0.0015, 0.02, 0.018, 0.03],
    [0, 1.686, -0.092, 0.004, 0.011, 0.009, 0.025],
  ],
  eyes: { y: 1.785, x: 0.0332, half: 0.0168, open: 0.0078, tilt: 0.0042, iris: 0x6f8f94, lash: 0.0029 },
  brows: { rise: [0.0198, 0.026, 0.021], thick: 0.0021, color: 0x6d4a2a },
  nose: { y: 1.7525, out: 0.017, half: 0.01, up: 0.003, root: 0.004 },
  mouth: { y: 1.7225, half: 0.025, upper: 0.006, lower: 0.0084, smile: 0.0016, color: 0xa84f45 },
  blush: 0.5,
  soft: 0.72,
  wide: true,
};
const sunny: Face = {
  head: skull([
    [1.672, 0.019, 0.082, 0.01], [1.678, 0.0305, 0.0895, 0.025], [1.692, 0.0425, 0.0935, 0.044], [1.712, 0.0555, 0.0945, 0.06],
    [1.737, 0.068, 0.0945, 0.078], [1.762, 0.0765, 0.0945, 0.092], [1.785, 0.078, 0.095, 0.101], ...TOP.slice(1),
  ]),
  bones: [
    [0.048, 1.761, -0.076, 0.005, 0.02, 0.013, 0.03],
    [0, 1.685, -0.092, 0.003, 0.013, 0.009, 0.025],
  ],
  eyes: { y: 1.784, x: 0.0332, half: 0.0158, open: 0.0071, tilt: 0.0014, iris: 0x4f7a86, lash: 0.0024 },
  brows: { rise: [0.0195, 0.0252, 0.0188], thick: 0.0021, color: 0x84592f },
  nose: { y: 1.7545, out: 0.0145, half: 0.0108, up: 0.0045, root: 0.0015 },
  mouth: { y: 1.721, half: 0.0285, upper: 0.0046, lower: 0.0072, smile: 0.0056, color: 0xc06a57 },
  blush: 1,
  freckles: 0.6,
  soft: 0.8,
};

const LINE = [[0, 1.873], [16, 1.871], [32, 1.866], [46, 1.849], [58, 1.822], [68, 1.794], [75, 1.782], [84, 1.79], [96, 1.806], [112, 1.782], [130, 1.752], [155, 1.728], [180, 1.722]] as const;

/** Short socks show the whole calf. */
const SOCKS: Partial<Outfit>['socks'] = [0, 1].map(() => ({ color: 0xd9ccb2, top: 0.2, stripes: { color: 0xa8321f, count: 1 } })) as Outfit['socks'];
const LOW_SOCKS = [0, 1].map(() => ({ color: 0xd9ccb2, top: 0.145 })) as Outfit['socks'];
const PONYTAIL: Outfit['coiffure'] = { line: LINE, side: 0.009, top: 0.019, tail: 1, locks: [
  { width: 0.004, path: [[36, 1.882, 0.006], [50, 1.845, 0.01], [60, 1.8, 0.013], [62, 1.768, 0.01], [58, 1.74, 0.009]] },
  { width: 0.004, path: [[-36, 1.882, 0.006], [-50, 1.845, 0.01], [-60, 1.8, 0.013], [-62, 1.768, 0.01], [-58, 1.74, 0.009]] },
] };
const HEAD = { portrait: oval, coiffure: PONYTAIL, socks: SOCKS, narrow: 0.004 };

export const ZLATA: Record<string, Partial<Outfit>> = {
  runner: {
    figure: figureOf({ hips: 0.181, seat: 1.02, waist: 0.12, ribs: 0.152, bust: 0.9, thigh: 1.02, cut: 0.8 },
      { bra: { low: 1.318, neck: 1.468, side: 1.455, strap: 0.094 }, shorts: { waist: 1.045, hem: 0.665, ease: 0.008, flare: 0.021 }, soft: 0.8 }),
    portrait: oval,
    coiffure: { line: LINE, side: 0.009, top: 0.019, tail: 1, locks: [
      { width: 0.004, path: [[36, 1.882, 0.006], [50, 1.845, 0.01], [60, 1.8, 0.013], [62, 1.768, 0.01], [58, 1.74, 0.009]] },
      { width: 0.004, path: [[-36, 1.882, 0.006], [-50, 1.845, 0.01], [-60, 1.8, 0.013], [-62, 1.768, 0.01], [-58, 1.74, 0.009]] },
    ] },
  },
  carved: {
    figure: figureOf({ hips: 0.196, seat: 1.12, waist: 0.117, ribs: 0.157, bust: 1.1, thigh: 1.12, cut: 1.35 },
      { bra: { low: 1.05, neck: 1.475, side: 1.45, strap: 0.092 }, shorts: { waist: 1.06, hem: 0.76, ease: 0.003, flare: 0.004 }, soft: 0.3, wide: true }),
    portrait: carved,
    coiffure: { line: LINE, side: 0.008, top: 0.028, tail: 1.35, locks: [] },
  },
  sunny: {
    figure: figureOf({ hips: 0.201, seat: 1.1, waist: 0.124, ribs: 0.157, bust: 1.25, thigh: 1.19, cut: 0.5 },
      { bra: { low: 1.31, neck: 1.46, side: 1.45, strap: 0.094 }, shorts: { waist: 1.05, hem: 0.755, ease: 0.007, flare: 0.018 }, soft: 0.7 }),
    portrait: sunny,
    coiffure: { line: LINE, side: 0.009, top: 0.023, tail: 1.15, sun: 0.16, band: 0xa8321f, open: { side: 1.668, back: 1.6 }, locks: [
      { width: 0.008, path: [[6, 1.88, 0.012], [20, 1.862, 0.02], [36, 1.83, 0.018], [50, 1.795, 0.013], [57, 1.765, 0.012], [55, 1.735, 0.011]] },
      { width: 0.007, path: [[2, 1.88, 0.013], [-16, 1.864, 0.02], [-34, 1.832, 0.018], [-50, 1.795, 0.013], [-58, 1.76, 0.012], [-57, 1.73, 0.011]] },
      { width: 0.005, path: [[12, 1.882, 0.012], [28, 1.86, 0.019], [44, 1.825, 0.016], [54, 1.8, 0.013]] },
      { width: 0.005, path: [[-6, 1.882, 0.012], [-24, 1.86, 0.019], [-42, 1.825, 0.016], [-53, 1.8, 0.013]] },
    ] },
  },
  // The owner picked the runner's face. Three bodies for it, with longer legs and a fuller figure.
  long: { ...HEAD,
    figure: figureOf({ hips: 0.187, seat: 1.02, waist: 0.114, ribs: 0.15, bust: 2.2, thigh: 1.03, cut: 0.7, high: 0.035, arms: 0.92 },
      { bra: { low: 1.315, neck: 1.468, side: 1.455, strap: 0.094 }, shorts: { waist: 1.09, hem: 0.8, ease: 0.006, flare: 0.013 }, soft: 0.8 }),
  },
  curvy: { ...HEAD,
    figure: figureOf({ hips: 0.202, seat: 1.06, waist: 0.111, ribs: 0.15, bust: 2.7, thigh: 1.16, cut: 0.4, high: 0.03, arms: 0.92 },
      { bra: { low: 1.2, neck: 1.475, side: 1.455, strap: 0.096 }, shorts: { waist: 1.1, hem: 0.765, ease: 0.003, flare: 0.004 }, soft: 0.8 }),
  },
  tennis: { ...HEAD,
    figure: figureOf({ hips: 0.194, seat: 1.04, waist: 0.114, ribs: 0.151, bust: 2.6, thigh: 1.14, cut: 0.6, high: 0.03, arms: 0.92 },
      { bra: { low: 1.045, neck: 1.475, side: 1.455, strap: 0.092 }, shorts: { waist: 1.085, hem: 0.755, ease: 0.003, flare: 0.004 }, skirt: { hem: 0.8, flare: 0.04 }, soft: 0.8 }),
  },
  // Body 1 was picked, with a wish: a woman's body from the pelvis up, stronger thighs and seat, longer legs.
  woman: { ...HEAD, socks: LOW_SOCKS, shoes: { upper: 0x2f3438, sole: 0xd9ccb2, accent: 0xa8321f, low: true },
    figure: woman({ hips: 0.204, waist: 0.119, ribs: 0.147, seat: 1.02, bust: 2.2, thigh: 1.04, calf: 1, cut: 0.7 },
      { bra: { low: 1.315, neck: 1.468, side: 1.455, strap: 0.094 }, shorts: { waist: 1.1, hem: 0.805, ease: 0.004, flare: 0.006, rise: 0.032 }, soft: 0.8 }),
  },
};

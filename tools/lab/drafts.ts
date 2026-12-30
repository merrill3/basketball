// Looks that are not in the game yet, for the owner to judge. Only the viewer knows them: `marko/new` is Marko with what stands under `new`.
import type { Crop } from '../../src/render/characters/shape/crop.ts';
import type { Face } from '../../src/render/characters/shape/face.ts';
import { heads } from '../../src/render/characters/shape/face.ts';
import type { Look, Outfit } from '../../src/render/characters/shape/outfits.ts';
import { OUTFITS } from '../../src/render/characters/shape/outfits.ts';
import { PALETTE } from '../../src/render/palette.ts';

/** The bones a man's face has more of: the ridge over the eyes, corners of the jaw, a square chin, and flat cheeks between them. */
const bones = (ridge: number, jaw: number, chin: number, cheek: number, hollow: number): Face['bones'] => [
  [0.024, 1.8035, -0.096, 0.0035 * ridge, 0.02, 0.0075, 0.03],
  [0.058, 1.71, -0.02, 0.006 * jaw, 0.014, 0.014, 0.03],
  [0.011, 1.684, -0.092, 0.004 * chin, 0.011, 0.009, 0.025],
  [0.052, 1.763, -0.072, 0.0045 * cheek, 0.02, 0.012, 0.03],
  [0.056, 1.733, -0.06, -0.0045 * hollow, 0.014, 0.014, 0.03],
];

// The player ------------------------------------------------------------------
const youHair = (more: Partial<Crop>): Crop => ({
  line: [[0, 1.866], [20, 1.866], [40, 1.858], [55, 1.84], [66, 1.8], [74, 1.783], [84, 1.79], [96, 1.8], [112, 1.775], [130, 1.752], [155, 1.735], [180, 1.73]],
  side: 0.008, top: 0.02, quiff: 0.012, band: PALETTE.lines, ...more,
});
const YOU: Record<string, Partial<Outfit>> = {
  // Open and friendly, a soft square jaw
  1: {
    portrait: {
      head: heads([[1.669, 0.02, 0.083, 0.01], [1.676, 0.035, 0.091, 0.026], [1.69, 0.0495, 0.0955, 0.046], [1.71, 0.0605, 0.0965, 0.062], [1.737, 0.0695, 0.096, 0.079], [1.76, 0.0745, 0.095, 0.092]]),
      bones: bones(1, 0.8, 0.9, 1, 0.7),
      eyes: { y: 1.7845, x: 0.0328, half: 0.0158, open: 0.0074, tilt: 0.001, iris: 0x6b4a2e, lash: 0.0019 },
      brows: { rise: [0.0145, 0.0185, 0.0142], thick: 0.0029, color: 0x2b2220 },
      nose: { y: 1.752, out: 0.0185, half: 0.0122, up: 0.001, root: 0.0045 },
      mouth: { y: 1.7205, half: 0.027, upper: 0.0042, lower: 0.0064, smile: 0.0032, color: 0xa8604f },
      blush: 0.55, soft: 0.75, carve: 1.2,
    },
    crop: youHair({ lean: 0.5, quiff: 0.018 }),
  },
  // Rugged: a broad jaw, two days without shaving, low brows
  2: {
    portrait: {
      head: heads([[1.667, 0.026, 0.084, 0.01], [1.674, 0.0415, 0.092, 0.028], [1.688, 0.0555, 0.0965, 0.048], [1.71, 0.065, 0.0965, 0.064], [1.737, 0.0715, 0.096, 0.08], [1.76, 0.075, 0.095, 0.092]]),
      bones: bones(1.6, 1.2, 1.4, 1, 1),
      eyes: { y: 1.783, x: 0.0325, half: 0.0155, open: 0.0064, tilt: 0.0004, iris: 0x4d5f66, lash: 0.0019 },
      brows: { rise: [0.0118, 0.0158, 0.0125], thick: 0.0035, color: 0x2b2220 },
      nose: { y: 1.7505, out: 0.0198, half: 0.0132, up: -0.001, root: 0.006 },
      mouth: { y: 1.718, half: 0.0265, upper: 0.0034, lower: 0.0058, smile: 0.0016, color: 0x9c5a4b },
      blush: 0.35, soft: 0.6, carve: 1.35, beard: { color: 0x3a2c28, full: 0.36 },
    },
    crop: youHair({ top: 0.013, quiff: 0.007 }),
  },
  // Fine: a long face, high cheekbones, green eyes, hair that falls over the band
  3: {
    portrait: {
      head: heads([[1.666, 0.0165, 0.083, 0.01], [1.673, 0.0305, 0.091, 0.025], [1.688, 0.0445, 0.0955, 0.045], [1.71, 0.0565, 0.0965, 0.061], [1.737, 0.068, 0.096, 0.079], [1.762, 0.0755, 0.095, 0.092]]),
      bones: bones(0.8, 0.7, 0.8, 1.7, 1.3),
      eyes: { y: 1.785, x: 0.0332, half: 0.0166, open: 0.0074, tilt: 0.0026, iris: 0x5f7f5c, lash: 0.0023 },
      brows: { rise: [0.0142, 0.0192, 0.0152], thick: 0.0026, color: 0x2b2220 },
      nose: { y: 1.7515, out: 0.0188, half: 0.0112, up: 0.0014, root: 0.005 },
      mouth: { y: 1.7205, half: 0.0245, upper: 0.0048, lower: 0.007, smile: 0.0018, color: 0xa8604f },
      blush: 0.45, soft: 0.8, carve: 1.2,
    },
    crop: youHair({
      lean: -0.7, side: 0.011, top: 0.024, quiff: 0.014,
      locks: [
        { width: 0.013, path: [[-10, 1.892, 0.03], [6, 1.886, 0.037], [19, 1.872, 0.036], [28, 1.852, 0.03], [33, 1.832, 0.021], [35, 1.818, 0.013]] },
        { width: 0.011, path: [[4, 1.892, 0.03], [20, 1.884, 0.036], [34, 1.866, 0.032], [43, 1.843, 0.024], [47, 1.824, 0.014]] },
      ],
    }),
  },
};

// Marko -----------------------------------------------------------------------
const markoHair = (more: Partial<Crop> = {}): Crop => ({
  line: [[0, 1.862], [18, 1.862], [34, 1.86], [46, 1.856], [52, 1.836], [66, 1.812], [74, 1.785], [84, 1.79], [96, 1.8], [112, 1.775], [130, 1.752], [155, 1.735], [180, 1.73]],
  side: 0.007, top: 0.01, quiff: 0, level: 0.046, fade: 0.05, ...more,
});
const MARKO: Record<string, Partial<Outfit>> = {
  // Cheekbones: smooth and clean, wide awake
  1: {
    portrait: {
      head: heads([[1.67, 0.0185, 0.083, 0.01], [1.677, 0.0335, 0.0915, 0.026], [1.69, 0.047, 0.0965, 0.046], [1.71, 0.0585, 0.0975, 0.062], [1.737, 0.0695, 0.0965, 0.079], [1.762, 0.077, 0.095, 0.092]]),
      bones: bones(0.9, 0.8, 0.8, 1.9, 1.3),
      eyes: { y: 1.785, x: 0.0335, half: 0.0166, open: 0.0082, tilt: 0.0022, iris: 0x4a2c1a, lash: 0.0022 },
      brows: { rise: [0.0152, 0.0192, 0.0155], thick: 0.0027, color: 0x120d0c },
      nose: { y: 1.753, out: 0.0165, half: 0.015, up: 0.0014, root: 0.003 },
      mouth: { y: 1.721, half: 0.0265, upper: 0.0066, lower: 0.0088, smile: 0.0024, color: 0x8a4a40 },
      blush: 0.35, soft: 0.8, carve: 2.4, lit: 0.55,
    },
    crop: markoHair(),
  },
  // Strong: a square jaw with a beard shaved to a sharp edge
  2: {
    portrait: {
      head: heads([[1.668, 0.0255, 0.084, 0.01], [1.675, 0.041, 0.092, 0.028], [1.689, 0.0545, 0.097, 0.048], [1.71, 0.064, 0.0975, 0.064], [1.737, 0.0715, 0.0965, 0.08], [1.762, 0.0765, 0.095, 0.092]]),
      bones: bones(1.4, 1.2, 1.2, 1.3, 0.8),
      eyes: { y: 1.7835, x: 0.0332, half: 0.016, open: 0.007, tilt: 0.0012, iris: 0x3d2517, lash: 0.0021 },
      brows: { rise: [0.0128, 0.017, 0.0135], thick: 0.0034, color: 0x120d0c },
      nose: { y: 1.752, out: 0.0172, half: 0.016, up: 0, root: 0.0035 },
      mouth: { y: 1.7195, half: 0.0262, upper: 0.0058, lower: 0.0082, smile: 0.0014, color: 0x8a4a40 },
      blush: 0.25, soft: 0.65, carve: 2.4, lit: 0.55, beard: { color: 0x1c1614, full: 0.75 },
    },
    crop: markoHair({ fade: 0.035 }),
  },
  // The charmer: a smile that sits higher at the corners, a small beard on the chin
  3: {
    portrait: {
      head: heads([[1.669, 0.021, 0.084, 0.01], [1.676, 0.036, 0.092, 0.026], [1.69, 0.05, 0.0965, 0.046], [1.71, 0.0615, 0.0975, 0.062], [1.737, 0.071, 0.0965, 0.079], [1.762, 0.0765, 0.095, 0.092]]),
      bones: [...bones(1, 0.9, 1, 1.4, 0.6), [0.037, 1.727, -0.09, -0.002, 0.005, 0.009, 0.02]],
      eyes: { y: 1.7845, x: 0.0335, half: 0.0166, open: 0.0072, tilt: 0.0016, iris: 0x54331d, lash: 0.0022 },
      brows: { rise: [0.0145, 0.0205, 0.0148], thick: 0.0029, color: 0x120d0c },
      nose: { y: 1.7525, out: 0.0168, half: 0.0155, up: 0.0008, root: 0.003 },
      mouth: { y: 1.72, half: 0.0295, upper: 0.0056, lower: 0.0082, smile: 0.0052, color: 0x8a4a40 },
      blush: 0.35, soft: 0.75, carve: 2.4, lit: 0.55, beard: { color: 0x1c1614, full: 0.7, chin: true },
    },
    crop: markoHair(),
  },
};

// Ihor ------------------------------------------------------------------------
const ihorHair = (more: Partial<Crop> = {}): Crop => ({
  line: [[0, 1.878], [16, 1.876], [32, 1.868], [46, 1.852], [58, 1.826], [68, 1.796], [75, 1.782], [84, 1.79], [96, 1.8], [112, 1.778], [130, 1.752], [155, 1.735], [180, 1.73]],
  side: 0.009, top: 0.012, quiff: 0.002, knot: true, ...more,
});
const wisp = (s: 1 | -1): NonNullable<Crop['locks']>[number] =>
  ({ width: 0.0055, path: [[30 * s, 1.88, 0.01], [44 * s, 1.855, 0.015], [56 * s, 1.818, 0.016], [60 * s, 1.782, 0.013], [58 * s, 1.748, 0.011]] });
const IHOR: Record<string, Partial<Outfit>> = {
  // Clear: a long straight nose, freckles, pale eyes, loose strands
  1: {
    portrait: {
      head: heads([[1.665, 0.0175, 0.083, 0.01], [1.672, 0.032, 0.091, 0.025], [1.687, 0.046, 0.0955, 0.045], [1.71, 0.0575, 0.0965, 0.061], [1.737, 0.067, 0.096, 0.079], [1.762, 0.0735, 0.095, 0.092]]),
      bones: bones(0.9, 0.9, 1, 1.4, 1.1),
      eyes: { y: 1.7855, x: 0.0325, half: 0.016, open: 0.0074, tilt: 0.0006, iris: 0x6d8fa0, lash: 0.0019 },
      brows: { rise: [0.0145, 0.0185, 0.015], thick: 0.0028, color: 0x7a3f20 },
      nose: { y: 1.7495, out: 0.0222, half: 0.0122, up: 0, root: 0.0075 },
      mouth: { y: 1.718, half: 0.0255, upper: 0.0038, lower: 0.006, smile: 0.0022, color: 0xb06a58 },
      blush: 0.7, freckles: 1, soft: 0.75, carve: 1.2,
    },
    crop: ihorHair({ locks: [wisp(1), wisp(-1)] }),
  },
  // The northman: a short full beard in red
  2: {
    portrait: {
      head: heads([[1.666, 0.0225, 0.084, 0.01], [1.673, 0.038, 0.092, 0.027], [1.688, 0.051, 0.0965, 0.047], [1.71, 0.0615, 0.0965, 0.063], [1.737, 0.069, 0.096, 0.08], [1.762, 0.0738, 0.095, 0.092]]),
      bones: bones(1.4, 0.8, 1, 1.3, 0.6),
      eyes: { y: 1.7845, x: 0.0325, half: 0.0157, open: 0.0066, tilt: 0.0004, iris: 0x6d8fa0, lash: 0.0019 },
      brows: { rise: [0.0125, 0.0168, 0.0132], thick: 0.0034, color: 0x7a3f20 },
      nose: { y: 1.7505, out: 0.0215, half: 0.0128, up: -0.0005, root: 0.007 },
      mouth: { y: 1.7185, half: 0.0255, upper: 0.0036, lower: 0.006, smile: 0.0022, color: 0xb06a58 },
      blush: 0.6, soft: 0.65, carve: 1.25, beard: { color: 0x8c4a26, full: 0.95 },
    },
    crop: ihorHair(),
  },
  // Lean: hollow cheeks, a day's stubble, narrow eyes
  3: {
    portrait: {
      head: heads([[1.664, 0.021, 0.084, 0.01], [1.671, 0.036, 0.092, 0.026], [1.686, 0.0495, 0.0965, 0.046], [1.71, 0.0595, 0.0965, 0.062], [1.737, 0.0675, 0.096, 0.079], [1.764, 0.075, 0.095, 0.092]]),
      bones: bones(1.3, 1.5, 1.3, 1.9, 1.9),
      eyes: { y: 1.785, x: 0.0328, half: 0.0164, open: 0.0062, tilt: 0.0022, iris: 0x6c8a5a, lash: 0.0021 },
      brows: { rise: [0.012, 0.0172, 0.0145], thick: 0.003, color: 0x7a3f20 },
      nose: { y: 1.75, out: 0.0218, half: 0.012, up: 0, root: 0.0085 },
      mouth: { y: 1.718, half: 0.0265, upper: 0.0036, lower: 0.0056, smile: 0.0012, color: 0xa8604f },
      blush: 0.45, freckles: 0.5, soft: 0.6, carve: 1.4, beard: { color: 0x8c4a26, full: 0.55 },
    },
    crop: ihorHair({ side: 0.006, locks: [wisp(1)] }),
  },
};

/** The viewer cannot swap the player's looks, so their drafts stand on a neighbor's place: `tymko/1`. */
const asYou = (d: Record<string, Partial<Outfit>>): Record<string, Partial<Outfit>> =>
  Object.fromEntries(Object.entries(d).map(([k, v]) => [k, { ...OUTFITS.you, ...v }]));
export const DRAFTS: Partial<Record<Look, Record<string, Partial<Outfit>>>> = { marko: MARKO, ihor: IHOR, tymko: asYou(YOU) };

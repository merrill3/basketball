import type { Crop } from './crop.ts';
import type { Face } from './face.ts';
import { heads } from './face.ts';
import { jawed } from './man.ts';
import type { Outfit } from './outfits.ts';

/** A man from the north: a full red beard, low brows and pale eyes. */
const portrait: Face = {
  head: heads([
    [1.666, 0.0225, 0.084, 0.01], [1.673, 0.038, 0.092, 0.027], [1.688, 0.051, 0.0965, 0.047], [1.71, 0.0615, 0.0965, 0.063],
    [1.737, 0.069, 0.096, 0.08], [1.762, 0.0738, 0.095, 0.092],
  ]),
  bones: jawed(1.4, 0.8, 1, 1.3, 0.6),
  eyes: { y: 1.7845, x: 0.0325, half: 0.0157, open: 0.0066, tilt: 0.0004, iris: 0x6d8fa0, lash: 0.0019 },
  brows: { rise: [0.0125, 0.0168, 0.0132], thick: 0.0034, color: 0x7a3f20 },
  nose: { y: 1.7505, out: 0.0215, half: 0.0128, up: -0.0005, root: 0.007 },
  mouth: { y: 1.7185, half: 0.0255, upper: 0.0036, lower: 0.006, smile: 0.0022, color: 0xb06a58 },
  blush: 0.6, soft: 0.65, carve: 1.25, beard: { color: 0x8c4a26, full: 0.95 },
};

/** Drawn back tight and twisted into a knot. */
const crop: Crop = {
  line: [[0, 1.878], [16, 1.876], [32, 1.868], [46, 1.852], [58, 1.826], [68, 1.796], [75, 1.782], [84, 1.79], [96, 1.8], [112, 1.778], [130, 1.752], [155, 1.735], [180, 1.73]],
  side: 0.009,
  top: 0.012,
  quiff: 0.002,
  knot: true,
};

/** Ihor: only the head is their own, the body is still everybody's. */
export const IHOR: Pick<Outfit, 'portrait' | 'crop'> = { portrait, crop };

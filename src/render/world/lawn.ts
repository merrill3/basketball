import { MathUtils } from 'three';
import { PALETTE } from '../palette.ts';

/** Greens of the grass all over the town. */
export const GREENS = [0x8aa055, 0x849d53, 0x8fa558, 0x80974f, 0x88a157];
/** The lawn and the bare earth around our own court, where people walk every day. */
export const OWN_LAWN = 0x85954f;
export const DIRT = PALETTE.dirt;

/**
 * How much a place in the grass is our own worn lawn, and how much of it is trodden down to the earth. Both grounds ask here, the yard's and the
 * town's, so nobody sees where one ends and the other begins. `chance` is between 0 and 1.
 */
export function lawnAt(x: number, z: number, chance: number): { own: number; dirt: number } {
  const own = MathUtils.clamp(1 - (Math.hypot(x, z - 14) - 34) / 50, 0, 1);
  // Trodden around the court, greener farther away.
  const worn = Math.max(0, 1 - Math.hypot(x / 1.3, z - 4) / 24);
  return { own, dirt: Math.min(1, worn * 1.3 + chance * (0.07 + 0.28 * own)) };
}

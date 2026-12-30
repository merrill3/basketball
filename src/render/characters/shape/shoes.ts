import { Vector3 } from 'three';
import { JOINT, signOf } from '../bones.ts';
import type { Side } from '../bones.ts';
import { skinOf } from './limbs.ts';
import type { Outfit } from './outfits.ts';
import type { Corner, Sculpt } from './sculpt.ts';
import { round } from './sculpt.ts';

/** Slices from heel to toe: distance in front of the ankle, half width, height, gap under the sole. */
const SHOE = [
  [-0.098, 0.03, 0.07, 0.014],
  [-0.084, 0.041, 0.112, 0.004],
  [-0.035, 0.045, 0.135, 0],
  [0.03, 0.046, 0.128, 0],
  [0.08, 0.051, 0.092, 0],
  [0.128, 0.057, 0.074, 0],
  [0.178, 0.054, 0.062, 0.002],
  [0.216, 0.04, 0.05, 0.008],
  [0.234, 0.022, 0.036, 0.018],
] as const;
/** Heights of the same slices on a low shoe. */
const LOW = [0.068, 0.092, 0.1, 0.108, 0.088, 0.073, 0.062, 0.05, 0.036] as const;
const SOLE = 0.034;

/** A chunky basketball shoe. It bends at the ball of the foot. */
export function shoe(sculpt: Sculpt, side: Side, outfit: Outfit): void {
  const s = signOf(side);
  const { upper, sole, accent, low } = outfit.shoes;
  const size = 0.95 + 0.05 * outfit.limbs;
  const { x: ankleX, z: ankleZ } = JOINT.ankle;
  const rings = SHOE.map(([ahead, half, high, gap], slice): Corner[] => {
    const height = low ? LOW[slice] : high;
    const bend = Math.min(1, Math.max(0, (ahead - 0.08) / 0.05));
    const skin = skinOf(side, bend <= 0 ? { foot: 1 } : bend >= 1 ? { toes: 1 } : { foot: 1 - bend, toes: bend });
    // A shoe is straighter on the inside and curves in toward the big toe.
    const lean = ahead > 0.08 ? (ahead - 0.08) * 0.09 : 0;
    const top = Math.max(height, SOLE + 0.008);
    const outline: [number, number][] = [
      [-0.88, gap],
      [0.88, gap],
      [1.04, SOLE * 0.55 + gap * 0.5],
      [0.97, SOLE + gap * 0.3],
      [0.86, SOLE + (top - SOLE) * 0.55],
      [0.42, top],
      [-0.42, top],
      [-0.86, SOLE + (top - SOLE) * 0.55],
      [-0.97, SOLE + gap * 0.3],
      [-1.04, SOLE * 0.55 + gap * 0.5],
    ];
    return outline.map(([u, y]) => ({
      x: s * (ankleX - lean + u * half * size),
      y,
      z: ankleZ - ahead * size,
      skin,
    }));
  });
  const paint = (slice: number) => (column: number): number => {
    if (column <= 2 || column >= 8) return sole;
    // A tab of color at the heel.
    return slice === 1 && (column === 3 || column === 7) ? accent : upper;
  };
  sculpt.skin(rings, rings.map((_, i) => paint(i)), { start: true, end: true, across: 2 });
  if (sculpt.rough) return;

  const collar = skinOf(side, { foot: 1 });
  const at = (y: number, width: number, front: number, back: number, color: number) => ({
    x: s * ankleX,
    y,
    z: ankleZ + 0.004,
    width: width * size,
    front: front * size,
    back: back * size,
    skin: collar,
    paint: color,
  });
  if (low) {
    sculpt.loft(round(8), [
      at(0.078, 0.043, 0.052, 0.066, upper),
      at(0.106, 0.0405, 0.05, 0.06, accent),
      at(0.113, 0.04, 0.049, 0.06, upper),
      at(0.109, 0.034, 0.04, 0.046, upper),
      at(0.085, 0.032, 0.038, 0.044, upper),
    ], { across: 2 });
  } else sculpt.loft(round(8), [
    at(0.1, 0.044, 0.05, 0.062, upper),
    at(0.15, 0.044, 0.05, 0.056, accent),
    at(0.163, 0.044, 0.049, 0.056, upper),
    at(0.158, 0.036, 0.04, 0.046, upper),
    at(0.12, 0.034, 0.038, 0.044, upper),
  ], { across: 2 });
  if (sculpt.fine) laces(sculpt, side, outfit, size);
}

/** Bars across the instep: distance in front of the ankle, height, half width. */
const LACES = [
  [0.05, 0.1225, 0.0205],
  [0.064, 0.1115, 0.021],
  [0.078, 0.1005, 0.0215],
  [0.092, 0.093, 0.022],
] as const;

function laces(sculpt: Sculpt, side: Side, outfit: Outfit, size: number): void {
  const s = signOf(side);
  const skin = skinOf(side, { foot: 1 });
  const up = new Vector3(0, 1, -0.6);
  const { x, z } = JOINT.ankle;
  for (const [ahead, y, half] of LACES) {
    const on = (u: number, forward: number): Corner => ({
      x: s * x + u * half,
      y: y - (outfit.shoes.low ? Math.max(0, 0.016 - (ahead - 0.05) * 0.3) : 0) - forward * 0.75 - Math.abs(u) * 0.004,
      z: z - (ahead + forward) * size,
      skin,
    });
    sculpt.patch([on(-1, 0), on(0, 0), on(1, 0), on(1, 0.0065), on(0, 0.0065), on(-1, 0.0065)], outfit.shoes.sole, up);
  }
}

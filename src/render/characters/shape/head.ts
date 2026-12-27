import { Vector3 } from 'three';
import { BONE, SIDES, signOf } from '../bones.ts';
import type { Outfit } from './outfits.ts';
import type { Corner, Outline, Ring, Sculpt, Skin } from './sculpt.ts';

const SKULL: Skin = [[BONE.head, 1]];

/** Directions of the twelve points around the head, in degrees from the nose. */
export const AROUND = [0, 24, 50, 84, 118, 150, 180, 210, 242, 276, 310, 336];

/** A little squarer than an ellipse, so the face has a front and sides. */
const FACE: Outline = AROUND.map((degrees) => {
  const a = (degrees * Math.PI) / 180;
  const soft = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.86;
  return [soft(Math.sin(a)), -soft(Math.cos(a))] as const;
});

/** Height, half width, reach of the face and of the back of the head. */
const HEAD: readonly [y: number, width: number, front: number, back: number][] = [
  [1.664, 0.028, 0.066, 0.02],
  [1.677, 0.043, 0.093, 0.042],
  [1.708, 0.061, 0.1, 0.066],
  [1.742, 0.072, 0.1, 0.086],
  [1.778, 0.079, 0.099, 0.1],
  [1.806, 0.077, 0.092, 0.107],
  [1.828, 0.079, 0.103, 0.109],
  [1.868, 0.076, 0.097, 0.106],
  [1.902, 0.057, 0.07, 0.082],
  [1.918, 0.026, 0.032, 0.04],
];
export const CROWN = HEAD[HEAD.length - 1][0];
/** Jaws differ in width from the cheekbones down. */
const CHEEKS = 1.778;
const jawAt = (y: number, jaw: number): number => 1 + (jaw - 1) * Math.min(1, Math.max(0, (CHEEKS - y) / 0.05));

/** A point on the bare head in one of the twelve directions, pushed out by `off`. */
export function onHead(column: number, y: number, off: number, jaw = 1): Corner {
  const above = Math.min(HEAD.length - 1, Math.max(1, HEAD.findIndex((r) => r[0] >= y)));
  const [a, b] = [HEAD[above - 1], HEAD[above]];
  const t = Math.min(1, (y - a[0]) / (b[0] - a[0]));
  const [width, front, back] = [1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * t);
  const [u, v] = FACE[(column + 12) % 12];
  const x = u * width * jawAt(y, jaw);
  const z = v * (v < 0 ? front : back);
  const size = Math.hypot(x, z) || 1;
  return { x: x * (1 + off / size), y, z: z * (1 + off / size), skin: SKULL };
}

/** Head, ears, nose, eyes and brows. */
export function head(sculpt: Sculpt, outfit: Outfit): void {
  const { skin } = outfit;
  const shade = darker(skin, 0.86);
  const scalp = outfit.hairstyle === 'shaved' ? darker(skin, 0.8) : skin;
  sculpt.loft(
    FACE,
    HEAD.map(([y, width, front, back]): Ring => ({
      y,
      width: width * jawAt(y, outfit.jaw),
      front,
      back,
      skin: SKULL,
      paint: y > 1.86 ? scalp : skin,
    })),
    { start: true, end: true },
  );
  if (sculpt.rough) return;

  // Nose
  const bridge = { x: 0, y: 1.816, z: -0.098, skin: SKULL };
  const tip = { x: 0, y: 1.774, z: -0.126, skin: SKULL };
  const [left, right] = [-0.017, 0.017].map((x) => ({ x, y: 1.763, z: -0.098, skin: SKULL }));
  sculpt.triangle(bridge, tip, right, skin);
  sculpt.triangle(bridge, left, tip, skin);
  sculpt.triangle(tip, left, right, shade);

  const front = new Vector3(0, 0, -1);
  for (const side of SIDES) {
    const s = signOf(side);
    const on = (x: number, y: number, off: number): Corner => onFace(s * x, y, off);
    const lid = outfit.eyes * 0.0075;
    sculpt.patch([on(0.0165, 1.803, 0.002), on(0.031, 1.804 + lid, 0.004), on(0.048, 1.804, 0.002), on(0.033, 1.803 - lid, 0.004)], 0x231a18, front);
    // Brows arch a little, which looks awake rather than angry.
    sculpt.patch([on(0.013, 1.8235, 0.004), on(0.014, 1.831, 0.004), on(0.035, 1.8375, 0.003), on(0.056, 1.8295, 0.003), on(0.035, 1.8295, 0.004)], outfit.hair, front);
    ear(sculpt, s, skin, shade);
  }
  sculpt.patch([on(-0.021), on(0.021), { ...on(0.015), y: 1.7305 }, { ...on(-0.015), y: 1.7305 }], darker(skin, 0.62), front);

  function on(x: number): Corner {
    return onFace(x, 1.737, 0.003);
  }
}

/** A point on the front of the face. */
function onFace(x: number, y: number, off: number): Corner {
  const s = x < 0 ? -1 : 1;
  const row = [0, 1, 2, 3].map((c) => onHead(s * c, y, 0));
  const i = Math.max(1, row.findIndex((p) => p.x * s >= x * s));
  const [a, b] = [row[i - 1], row[i]];
  const t = (x - a.x) / (b.x - a.x);
  return { x, y, z: a.z + (b.z - a.z) * t - off, skin: SKULL };
}

function ear(sculpt: Sculpt, s: 1 | -1, skin: number, shade: number): void {
  const outline = [
    [0.004, 1.768],
    [0.024, 1.783],
    [0.032, 1.812],
    [0.016, 1.824],
    [0.002, 1.806],
  ];
  const at = (out: number, size: number): Corner[] =>
    outline.map(([z, y]) => ({
      x: s * (out + (z - 0.004) * 0.35 * size),
      y: 1.797 + (y - 1.797) * size,
      z: 0.014 + (z - 0.014) * size,
      skin: SKULL,
    }));
  sculpt.skin([at(0.07, 1), at(0.092, 1), at(0.088, 0.6)], [skin, skin, shade], { end: true });
}

/** The same color with less light. */
export const darker = (color: number, k: number): number =>
  (Math.round(((color >> 16) & 255) * k) << 16) |
  (Math.round(((color >> 8) & 255) * k) << 8) |
  Math.round((color & 255) * k);

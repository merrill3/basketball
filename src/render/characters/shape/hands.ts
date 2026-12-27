import { JOINT, signOf } from '../bones.ts';
import type { Side } from '../bones.ts';
import { skinOf } from './limbs.ts';
import type { Outfit } from './outfits.ts';
import type { Corner, Outline, Sculpt, Skin } from './sculpt.ts';

/** A flat palm: the thumb side is at the front, the inside of the hand looks at the body. */
const PALM: Outline = [
  [-0.35, -1],
  [0.75, -0.8],
  [1, 0],
  [0.75, 0.8],
  [-0.35, 1],
  [-1, 0],
];
const SQUARE: Outline = [
  [-0.75, -0.9],
  [0.75, -0.9],
  [0.75, 0.9],
  [-0.75, 0.9],
];

/** Distance from the middle of the palm toward the thumb, length and thickness. Index finger first. */
const FINGERS = [
  [-0.036, 0.098, 0.0125],
  [-0.0125, 0.108, 0.013],
  [0.0115, 0.1, 0.0125],
  [0.034, 0.08, 0.0112],
] as const;

/** The fingers fan out a little, as on a ball. */
const FAN = 0.13;

export function hand(sculpt: Sculpt, side: Side, outfit: Outfit): void {
  const s = signOf(side);
  const { x, y, z } = JOINT.wrist;
  const size = 0.94 + outfit.limbs * 0.08;
  const whole = skinOf(side, { hand: 1 });
  const slice = (down: number, width: number, reach: number, forward = 0, skin: Skin = whole) => ({
    x: s * x,
    y: y - down,
    z: z - forward,
    width: s * width * size,
    front: reach * size,
    back: reach * size,
    skin,
    paint: outfit.skin,
  });
  sculpt.loft(PALM, [
    slice(-0.012, 0.021, 0.029),
    slice(0.022, 0.021, 0.036, 0.002),
    slice(0.062, 0.02, 0.05, 0.001),
    slice(0.1, 0.017, 0.05),
    slice(0.112, 0.012, 0.044),
  ], { end: true });
  if (sculpt.rough) return;

  const base = skinOf(side, { fingers: 1 });
  const tip = skinOf(side, { fingertips: 1 });
  FINGERS.forEach(([across, length, thick], i) => {
    const taped = outfit.tapedFingers !== undefined && (i === 1 || i === 2);
    const at = (down: number, k: number, skin: Skin, paint: number) => ({
      x: s * x,
      y: y - 0.097 - down,
      z: z + across + across * FAN * (down / 0.03),
      width: s * thick * k * size,
      front: thick * k * size,
      back: thick * k * size,
      skin,
      paint,
    });
    const wrap = taped ? (outfit.tapedFingers ?? outfit.skin) : outfit.skin;
    sculpt.loft(SQUARE, [
      at(0, 1, base, outfit.skin),
      at(0.024, taped ? 1.12 : 1, base, wrap),
      at(JOINT.knuckles.y - JOINT.fingerJoint.y + 0.004, 1, tip, outfit.skin),
      at(length, 0.68, tip, outfit.skin),
    ], { end: true });
  });
  thumb(sculpt, side, outfit.skin, size, whole);
}

/** Leaves the palm near the wrist and points forward and down. */
function thumb(sculpt: Sculpt, side: Side, paint: number, size: number, skin: Skin): void {
  const s = signOf(side);
  const { x, y, z } = JOINT.wrist;
  const points = [
    [0.018, 0.02, 0.019],
    [0.052, 0.058, 0.0165],
    [0.086, 0.079, 0.0135],
    [0.112, 0.086, 0.009],
  ] as const;
  const rings = points.map(([down, forward, thick], i): Corner[] => {
    const next = points[Math.min(i + 1, points.length - 1)];
    const before = points[Math.max(i - 1, 0)];
    const a = Math.atan2(next[1] - before[1], next[0] - before[0]);
    return SQUARE.map(([u, v]) => ({
      x: s * (x - 0.006 - i * 0.003 + u * thick * size),
      y: y - down * size + v * thick * size * Math.sin(a),
      z: z - forward * size + v * thick * size * Math.cos(a),
      skin,
    }));
  });
  sculpt.skin(rings, rings.map(() => paint), { end: true });
}

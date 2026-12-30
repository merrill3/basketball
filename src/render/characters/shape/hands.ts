import { JOINT, signOf } from '../bones.ts';
import type { Side } from '../bones.ts';
import { darker } from './head.ts';
import { skinOf } from './limbs.ts';
import { flushed } from './anatomy.ts';
import type { Outfit } from './outfits.ts';
import type { Corner, Outline, Ring, Sculpt, Skin } from './sculpt.ts';
import { round } from './sculpt.ts';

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
/** How much a work glove adds to the hand. More, and the fingers would sink into the ball. */
const GLOVE = 1.05;

export function hand(sculpt: Sculpt, side: Side, outfit: Outfit): void {
  const s = signOf(side);
  const { x, y, z } = JOINT.wrist;
  const { gloves } = outfit;
  const paint = gloves?.color ?? outfit.skin;
  const size = (0.94 + outfit.limbs * 0.08) * (gloves ? GLOVE : 1);
  const whole = skinOf(side, { hand: 1 });
  const slice = (down: number, width: number, reach: number, forward = 0, skin: Skin = whole) => ({
    x: s * x,
    y: y - down,
    z: z - forward,
    width: s * width * size,
    front: reach * size,
    back: reach * size,
    skin,
    paint,
  });
  sculpt.loft(PALM, [
    slice(-0.012, 0.021, 0.029),
    slice(0.022, 0.021, 0.036, 0.002),
    slice(0.062, 0.02, 0.05, 0.001),
    slice(0.1, 0.017, 0.05),
    slice(0.112, 0.012, 0.044),
  ], { end: true, flush: gloves ? undefined : flushed });
  if (sculpt.rough) return;
  if (gloves) cuff(sculpt, side, gloves);

  FINGERS.forEach(([across, length, thick], i) => {
    const base = skinOf(side, i === 0 ? { index: 1 } : { fingers: 1 });
    const tip = skinOf(side, i === 0 ? { indexTip: 1 } : { fingertips: 1 });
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
    if (sculpt.fine) {
      if (gloves) glovedFinger(sculpt, (down, k, own) => at(down, k, own, paint), length, base, tip);
      else fineFinger(sculpt, (down, k, own) => at(down, k, own, outfit.skin), length, base, tip);
      return;
    }
    const wrap = taped ? (outfit.tapedFingers ?? outfit.skin) : paint;
    sculpt.loft(SQUARE, [
      at(0, 1, base, paint),
      at(0.024, taped ? 1.12 : 1, base, wrap),
      at(JOINT.knuckles.y - JOINT.fingerJoint.y + 0.004, 1, tip, paint),
      at(length, 0.68, tip, paint),
    ], { end: true });
  });
  thumb(sculpt, side, paint, size, whole);
}

/** Seams instead of knuckles, and blunt at the end. */
function glovedFinger(sculpt: Sculpt, at: (down: number, k: number, skin: Skin) => Ring, length: number, base: Skin, tip: Skin): void {
  const joint = JOINT.knuckles.y - JOINT.fingerJoint.y;
  sculpt.loft(round(6), [
    at(-0.008, 0.95, base),
    at(0.022, 1, base),
    at(joint - 0.004, 0.98, base),
    at(joint + 0.006, 0.98, tip),
    at(length * 0.9, 0.86, tip),
    at(length, 0.55, tip),
  ], { end: true, across: 1, every: 0.05 });
}

/** Gathered at the wrist, then wide and stiff over the start of the forearm. Distances up from the wrist. */
function cuff(sculpt: Sculpt, side: Side, { color, cuff: paint }: NonNullable<Outfit['gloves']>): void {
  const { x, y, z } = JOINT.wrist;
  const at = (up: number, width: number, reach: number, skin: Skin, shade = paint): Ring => ({
    x: signOf(side) * x,
    y: y + up,
    z,
    width,
    front: reach,
    back: reach,
    skin,
    paint: shade,
    over: 0.004,
  });
  // It starts inside the glove and in its color, because a bent wrist brings that part to light.
  const [hand, wrist] = [skinOf(side, { hand: 0.7, wrist: 0.3 }), skinOf(side, { wrist: 1 })];
  sculpt.loft(round(8), [
    at(-0.016, 0.0245, 0.034, skinOf(side, { hand: 1 }), color),
    at(0.004, 0.0255, 0.0325, hand, color),
    at(0.014, 0.027, 0.033, wrist),
    at(0.034, 0.035, 0.0395, wrist),
    at(0.056, 0.039, 0.0435, wrist),
    at(0.054, 0.034, 0.0385, wrist, darker(paint, 0.5)),
    at(0.024, 0.024, 0.03, wrist, darker(paint, 0.5)),
  ], { across: 1, every: 0.05 });
}

/** Round, with knuckles and a tapered tip, and no thicker than the simple one, so it does not sink into the ball. */
function fineFinger(sculpt: Sculpt, at: (down: number, k: number, skin: Skin) => Ring, length: number, base: Skin, tip: Skin): void {
  const joint = JOINT.knuckles.y - JOINT.fingerJoint.y;
  const ring = (down: number, k: number, own: Skin): Ring => at(down, k * 0.88, own);
  sculpt.loft(round(6), [
    ring(-0.008, 0.9, base),
    ring(0.004, 1.08, base),
    ring(0.024, 0.96, base),
    ring(joint - 0.005, 1.06, base),
    ring(joint + 0.006, 1.02, tip),
    ring(length * 0.8, 0.9, tip),
    ring(length * 0.95, 0.74, tip),
    ring(length, 0.45, tip),
  ], { end: true, across: 1, every: 0.05, flush: flushed });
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
  sculpt.skin(rings, rings.map(() => paint), { end: true, across: 2 });
}

import { Vector3 } from 'three';
import { clamp01 } from '../../../sim/vec.ts';
import { BONE, JOINT, SIDES, limbBone, signOf } from '../bones.ts';
import type { Side } from '../bones.ts';
import { flushed, jerseyFolds, midriff, shortsFolds, sleeveFolds, snug } from './anatomy.ts';
import { lay } from './fine.ts';
import { skinOf } from './limbs.ts';
import type { Outfit } from './outfits.ts';
import type { Corner, Outline, Ring, Sculpt, Skin } from './sculpt.ts';
import { round } from './sculpt.ts';
import { vest } from './vest.ts';

/** Ten points with a ridge down the breastbone and another down the spine. */
const TRUNK: Outline = [
  [0, -1],
  [0.6, -0.9],
  [0.96, -0.38],
  [0.95, 0.36],
  [0.58, 0.95],
  [0, 0.86],
  [-0.58, 0.95],
  [-0.95, 0.36],
  [-0.96, -0.38],
  [-0.6, -0.9],
];
const BACK = 5;

/** How much a point belongs to its side of the body: 0 in the middle, 1 at the shoulder. */
const sideShare = (column: number): number => {
  const step = Math.min(column, 10 - column);
  return step === 0 || step === 5 ? 0 : step === 2 || step === 3 ? 1 : 0.35;
};
const sideOf = (column: number): Side => (column < 5 ? 1 : 0);

/** Follows the chest, and near the shoulders also the shoulder blade. */
const withShoulder =
  (most: number) =>
  (column: number): Skin => {
    const share = most * sideShare(column);
    return share === 0
      ? [[BONE.chest, 1]]
      : [
          [BONE.chest, 1 - share],
          [limbBone(sideOf(column), 'girdle'), share],
        ];
  };

/** The hem hangs from the waist. In front it also lies on the thighs, and rides up when a knee comes up. */
const HEM = (column: number): Skin => {
  const step = Math.min(column, 10 - column);
  const share = [0.4, 0.42, 0.32, 0.16, 0, 0][step];
  if (step === 0) return [[BONE.hem, 1 - share], [limbBone(0, 'shorts'), share / 2], [limbBone(1, 'shorts'), share / 2]];
  return [[BONE.hem, 1 - share], [limbBone(sideOf(column), 'shorts'), share]];
};

/** Front point of the collar sits lower than the back. */
const scoop =
  (depth: number) =>
  (column: number): number => {
    const step = Math.min(column, 10 - column);
    return step === 0 ? -depth : step === 1 ? -depth * 0.45 : 0;
  };

/** How far the shirt is drawn in front of the shorts, and the shorts in front of the legs, in meters. */
const OVER_SHORTS = 0.06;
const OVER_LEGS = 0.035;

/** The shirt, from the hem up to the collar. */
export function shirt(sculpt: Sculpt, outfit: Outfit): void {
  const { trunk: k, shirt: cloth, shirtDark: dark, trim, cut } = outfit;
  if (cut === 'bra') {
    sportsBra(sculpt, outfit);
    return;
  }
  const tee = cut === 'tee';
  // A panel down each side makes the waist look narrower.
  const panel = (column: number): number => (column === 2 || column === 7 ? dark : cloth);
  const body = tee ? cloth : panel;
  const ring = (y: number, width: number, front: number, back: number, skin: Ring['skin'], paint: Ring['paint'], lift?: Ring['lift']): Ring => {
    const belly = 1 + (outfit.belly - 1) * Math.max(0, 1 - Math.abs(y - 1.08) / 0.3);
    // The lower part hangs loose over the shorts.
    const over = OVER_SHORTS * clamp01((1.2 - y) / 0.2);
    return { y, z: 0.004, width: width * k * (1 + (belly - 1) * 0.6), front: front * k * belly, back: back * k, skin, paint, lift, over };
  };
  const low = tee ? 0.83 : 0.905;
  const loose = tee ? 0.024 : 0;
  const neck = tee ? 0.03 : cut === 'tank' ? 0.1 : 0.065;

  const rings = [
    // Turned under at the hem, so it has an edge and a dark inside.
    ring(low + 0.06, 0.13, 0.09, 0.1, HEM, dark),
    ring(low + 0.004, 0.178 + loose, 0.12 + loose, 0.132 + loose, HEM, dark),
    ring(low, 0.188 + loose, 0.13 + loose, 0.142 + loose, HEM, tee ? cloth : trim),
    ring(low + 0.018, 0.188 + loose, 0.13 + loose, 0.142 + loose, HEM, body),
    ring(1, 0.162 + loose, 0.12 + loose, 0.132 + loose, [[BONE.hem, 0.6], [BONE.hips, 0.4]], body),
    ring(1.095, 0.135 + loose, 0.107 + loose, 0.108 + loose, [[BONE.hips, 0.45], [BONE.waist, 0.55]], body),
    ring(1.2, 0.148 + loose * 0.8, 0.116 + loose * 0.6, 0.112 + loose * 0.6, [[BONE.waist, 0.7], [BONE.chest, 0.3]], body),
    ring(1.32, 0.172 + loose * 0.4, 0.133, 0.128, [[BONE.chest, 0.9], [BONE.waist, 0.1]], body),
    ring(1.43, 0.186, 0.139, 0.137, [[BONE.chest, 1]], cut === 'tank' ? sideBare(outfit) : body),
    ring(1.525, 0.181, 0.121, 0.132, withShoulder(0.35), cut === 'tank' ? sideBare(outfit) : body),
    ring(1.592, 0.162, 0.09, 0.11, withShoulder(0.8), cloth, scoop(neck * 0.3)),
    ring(1.622, 0.126, 0.071, 0.097, withShoulder(0.55), cloth, scoop(neck * 0.7)),
    ring(1.643, 0.088, 0.06, 0.08, withShoulder(0.25), tee ? dark : trim, scoop(neck)),
    ring(1.65, 0.078, 0.053, 0.072, withShoulder(0.2), tee ? dark : trim, scoop(neck)),
    ring(1.61, 0.064, 0.045, 0.055, withShoulder(0.1), dark, scoop(neck)),
  ];
  const surface = sculpt.loft(TRUNK, rings, { across: 4, every: 0.02, relief: jerseyFolds(outfit.bust === true), hollows: 0.8 });
  if (tee) for (const side of SIDES) sleeve(sculpt, side, outfit);
  if (sculpt.rough) return;
  if (sculpt.fine && !tee) for (const side of SIDES) armpit(sculpt, side, outfit);
  if (outfit.vest) vest(sculpt, outfit, surface);
  if (outfit.number) number(sculpt, outfit.number, trim, sculpt.fine ? surface : rings.map((r) => sculpt.ring(TRUNK, r)));
  if (!tee) for (const side of SIDES) if (!outfit.sleeves[side]) armHole(sculpt, side, outfit);
}

/** A sports bra with a broad band, and the bare stomach under it down into the shorts. */
function sportsBra(sculpt: Sculpt, outfit: Outfit): void {
  const { trunk: k, shirt: cloth, shirtDark: dark, trim, skin } = outfit;
  const ring = (y: number, width: number, front: number, back: number, own: Ring['skin'], paint: Ring['paint'], lift?: Ring['lift']): Ring =>
    ({ y, z: 0.004, width: width * k, front: front * k, back: back * k, skin: own, paint, lift });
  const chest: Skin = [[BONE.chest, 1]];
  sculpt.loft(TRUNK, [
    ring(0.95, 0.142, 0.094, 0.108, [[BONE.hips, 1]], skin),
    ring(1.02, 0.14, 0.098, 0.108, [[BONE.hips, 0.9], [BONE.waist, 0.1]], skin),
    ring(1.095, 0.123, 0.097, 0.099, [[BONE.hips, 0.45], [BONE.waist, 0.55]], skin),
    ring(1.19, 0.125, 0.102, 0.101, [[BONE.waist, 0.7], [BONE.chest, 0.3]], skin),
    ring(1.28, 0.145, 0.114, 0.111, [[BONE.waist, 0.25], [BONE.chest, 0.75]], skin),
    ring(1.38, 0.16, 0.12, 0.12, chest, skin),
  ], { across: 4, every: 0.02, relief: midriff(outfit.muscle), flush: flushed });
  // Cut out around the neck, in front and behind, so that two straps are left.
  const straps = (inner: number, side = cloth) => (column: number): number => (column % 5 === 0 || column % 5 === 4 ? inner : column === 2 || column === 7 ? side : cloth);
  const round = scoop(0.022);
  sculpt.loft(TRUNK, [
    // Turned under at the lower edge, so the cloth has a thickness.
    ring(1.35, 0.152, 0.116, 0.116, chest, dark),
    ring(1.325, 0.155, 0.119, 0.117, chest, dark),
    ring(1.321, 0.162, 0.127, 0.123, chest, trim),
    ring(1.327, 0.164, 0.129, 0.125, chest, dark),
    ring(1.357, 0.169, 0.132, 0.129, chest, cloth),
    ring(1.43, 0.178, 0.137, 0.135, chest, cloth),
    ring(1.512, 0.179, 0.125, 0.132, withShoulder(0.3), straps(trim, skin), round),
    ring(1.519, 0.179, 0.121, 0.131, withShoulder(0.35), straps(skin, skin), round),
    ring(1.592, 0.161, 0.088, 0.109, withShoulder(0.8), straps(skin)),
    ring(1.618, 0.13, 0.072, 0.097, withShoulder(0.55), skin),
    ring(1.64, 0.092, 0.06, 0.081, withShoulder(0.25), skin),
    ring(1.655, 0.07, 0.056, 0.068, withShoulder(0.1), skin),
    ring(1.64, 0.05, 0.045, 0.05, chest, skin),
  ], { across: 4, every: 0.02, relief: snug, hollows: 0.9 });
  if (sculpt.rough) return;
  if (sculpt.fine) for (const side of SIDES) armpit(sculpt, side, outfit);
  for (const side of SIDES) armHole(sculpt, side, outfit);
}

/** A tank top is cut deep at the sides, down to the ribs. */
const sideBare =
  (outfit: Outfit) =>
  (column: number): number =>
    column === 2 || column === 7 ? outfit.skin : outfit.shirt;

/** Bars from left to right and from bottom to top, as shares of the height. */
type Bar = readonly [left: number, right: number, bottom: number, top: number];
type Point = readonly [x: number, y: number];

/** What a digit is made of, seen from behind: upright and level bars, and slanted pieces with four corners. In meters from its middle, and its height. */
const DIGITS: Record<string, { bars: readonly Bar[]; slants: readonly (readonly [Point, Point, Point, Point])[] }> = {
  1: {
    bars: [[-0.021, 0.021, 0, 1]],
    slants: [[[-0.021, 1], [-0.021, 0.774], [-0.0525, 0.661], [-0.0525, 0.843]]],
  },
  4: {
    bars: [[0.012, 0.05, 0, 1], [-0.068, 0.012, 0.24, 0.4], [0.05, 0.072, 0.24, 0.4]],
    slants: [[[-0.068, 0.4], [-0.024, 0.4], [0.012, 0.76], [0.012, 1]]],
  },
};

/** The number on the back, as strokes that lie on the cloth. */
export function number(sculpt: Sculpt, text: string, paint: number, surface: readonly Corner[][]): void {
  const [top, bottom, gap] = [1.5, 1.27, 0.108];
  const toward = new Vector3(0, 0, 1);
  const heights = sculpt.fine ? [1.285, 1.3, 1.315, 1.33, 1.345, 1.36, 1.375, 1.39, 1.405, 1.42, 1.435, 1.45, 1.465, 1.485] : surface.map((r) => r[BACK].y);
  const at = (share: number): number => bottom + (top - bottom) * share;
  text.split('').forEach((digit, i) => {
    const x = (i - (text.length - 1) / 2) * gap + (text.length > 1 ? 0.008 : 0);
    const on = (dx: number, y: number): Corner =>
      sculpt.fine ? lay(surface, x + dx, y, 0.005, toward) : onBack(surface, x + dx, y, 0.007);
    const { bars, slants } = DIGITS[digit];
    for (const [left, right, low, high] of bars) {
      const [from, to] = [at(low), at(high)];
      const levels = [from, ...heights.filter((y) => y > from + 0.01 && y < to - 0.01), to];
      const parts = sculpt.fine ? Math.max(2, Math.round((right - left) / 0.014)) : 1;
      for (let l = 0; l + 1 < levels.length; l++) {
        const [y0, y1] = [levels[l], levels[l + 1]];
        for (let p = 0; p < parts; p++) {
          const [x0, x1] = [left + ((right - left) * p) / parts, left + ((right - left) * (p + 1)) / parts];
          sculpt.patch([on(x0, y0), on(x1, y0), on(x1, y1), on(x0, y1)], paint, toward);
        }
      }
    }
    for (const corners of slants) {
      // Cut into strips, so that it follows the round of the back.
      const [a, b, c, d] = corners;
      const strips = sculpt.fine ? 4 : 1;
      const mix = (p: Point, q: Point, t: number): Corner => on(p[0] + (q[0] - p[0]) * t, at(p[1] + (q[1] - p[1]) * t));
      for (let k = 0; k < strips; k++) {
        const [t0, t1] = [k / strips, (k + 1) / strips];
        sculpt.patch([mix(a, d, t0), mix(b, c, t0), mix(b, c, t1), mix(a, d, t1)], paint, toward);
      }
    }
  });
}

/** A point on the back of the shirt, lifted off it by a hair. */
function onBack(surface: readonly Corner[][], x: number, y: number, off: number): Corner {
  const above = Math.max(1, surface.findIndex((r, i) => i > 3 && r[BACK].y >= y));
  const [low, high] = [surface[above - 1], surface[above]];
  const across = (ring: readonly Corner[]): number => {
    const edge = x >= 0 ? ring[BACK - 1] : ring[BACK + 1];
    return ring[BACK].z + (edge.z - ring[BACK].z) * (x / edge.x);
  };
  const t = (y - low[BACK].y) / (high[BACK].y - low[BACK].y);
  const z = across(low) * (1 - t) + across(high) * t + off;
  const skin: Skin = [[BONE.chest, 1]];
  return { x, y, z, skin };
}

/**
 * The armpit: skin that hangs on the chest at one end and on the arm at the
 * other, so it stretches when the arm goes up. Below it lies hidden in both.
 */
function armpit(sculpt: Sculpt, side: Side, outfit: Outfit): void {
  const s = signOf(side);
  const inset = outfit.narrow ?? 0;
  const thick = 0.75 + 0.25 * outfit.limbs;
  const sleeve = outfit.sleeves[side];
  const paint = sleeve && sleeve.from < 0 ? sleeve.color : outfit.skin;
  const at = (x: number, y: number, high: number, deep: number, chest: number, girdle: number): Corner[] => {
    const own = skinOf(side, { girdle, upperArm: 1 - chest - girdle });
    const skin: Skin = [[BONE.chest, chest], ...own];
    return round(8).map(([u, v]) => ({
      x: s * (x - inset),
      y: y - v * high * thick,
      z: JOINT.shoulder.z + u * deep * thick,
      skin,
    }));
  };
  const rings = [
    at(0.115, 1.525, 0.05, 0.055, 0.8, 0.2),
    at(0.145, 1.527, 0.052, 0.058, 0.5, 0.4),
    at(0.17, 1.53, 0.05, 0.055, 0.2, 0.4),
    at(0.192, 1.535, 0.046, 0.05, 0, 0.2),
    at(0.205, 1.535, 0.036, 0.04, 0, 0),
  ];
  sculpt.skin(rings, rings.map(() => paint), { across: 2, end: true });
}

/** A band around the shoulder where a sleeveless shirt ends. */
function armHole(sculpt: Sculpt, side: Side, outfit: Outfit): void {
  const s = signOf(side);
  const deep = outfit.cut === 'tank' ? 0.05 : outfit.cut === 'bra' ? 0.03 : 0;
  const skin: Skin = [[BONE.chest, 0.4], [limbBone(side, 'girdle'), 0.6]];
  const at = (out: number, size: number): Corner[] =>
    round(8).map(([u, v]) => ({
      x: s * (JOINT.shoulder.x - 0.042 + out - v * 0.012),
      y: JOINT.shoulder.y - 0.022 - deep / 2 - v * (0.078 + deep / 2) * size,
      z: JOINT.shoulder.z + u * 0.079 * size,
      skin,
    }));
  const k = 0.9 + outfit.trunk * 0.1;
  // The finer one is a narrow binding.
  const out = sculpt.fine ? 0.006 : 0.014;
  const rings = [at(-0.02, 1.02 * k), at(out, 1.02 * k), at(out + 0.002, 0.9 * k), at(-0.01, 0.84 * k)];
  // What shows of its inside is mostly shoulder.
  const inside = sculpt.fine ? outfit.skin : outfit.shirtDark;
  sculpt.skin(rings, [outfit.trim, outfit.trim, inside, inside]);
}

/** A wide short sleeve that hangs off the shoulder. */
function sleeve(sculpt: Sculpt, side: Side, outfit: Outfit): void {
  const s = signOf(side);
  const { shoulder } = JOINT;
  const at = (down: number, width: number, reach: number, skin: Skin, paint: number, x = 0, slope = 0): Ring => ({
    x: s * (shoulder.x + x),
    y: shoulder.y - down,
    z: shoulder.z,
    width,
    front: reach,
    back: reach,
    skin,
    paint,
    // The seam falls off the shoulder: the outer side sits lower.
    lift: (column) => -s * slope * Math.sin((column / 8) * Math.PI * 2),
  });
  const own = skinOf(side, { upperArm: 1 });
  sculpt.loft(round(8), [
    at(-0.043, 0.032, 0.044, skinOf(side, { girdle: 0.8, upperArm: 0.2 }), outfit.shirt, -0.036, 0.012),
    at(-0.02, 0.052, 0.062, skinOf(side, { girdle: 0.4, upperArm: 0.6 }), outfit.shirt, -0.016, 0.026),
    at(0.05, 0.062, 0.071, own, outfit.shirt, -0.004, 0.016),
    at(0.14, 0.071, 0.081, own, outfit.shirt, 0.002),
    at(0.226, 0.08, 0.089, own, outfit.shirtDark, 0.006),
    at(0.246, 0.081, 0.09, own, outfit.shirtDark, 0.006),
    at(0.242, 0.071, 0.08, own, outfit.shirtDark, 0.006),
    at(0.16, 0.056, 0.062, own, outfit.shirtDark),
  ], { start: true, relief: (p) => sleeveFolds(s * p.x - shoulder.x, p.y, p.z - shoulder.z) });
}

/** Loose shorts: a seat and two wide legs. */
export function shorts(sculpt: Sculpt, outfit: Outfit): void {
  const { shorts: cloth, shortsStripe: stripe, trunk: k } = outfit;
  const hips: Skin = [[BONE.hips, 1]];
  // The stripe starts at the waist, or it would break off where the hip bends.
  const seatPaint = (column: number): number => (column === 2 || column === 7 ? stripe : cloth);
  const seat = (y: number, width: number, front: number, back: number): Ring =>
    ({ y, width: width * k, front: front * k, back: back * k, skin: hips, paint: seatPaint });
  // Without a shirt over it the waistband shows, and closes around the body.
  const band = (y: number, width: number, front: number, back: number): Ring => ({ ...seat(y, width, front, back), paint: stripe });
  sculpt.loft(TRUNK, [
    ...(outfit.cut === 'bra'
      ? [band(1.0, 0.142, 0.097, 0.108), band(1.043, 0.144, 0.102, 0.111), band(1.045, 0.15, 0.108, 0.117), seat(1.008, 0.156, 0.11, 0.122)]
      : [seat(1.08, 0.13, 0.095, 0.1)]),
    seat(0.98, 0.158, 0.108, 0.124),
    seat(0.9, 0.166, 0.112, 0.13),
    seat(0.855, 0.12, 0.095, 0.105),
  ], { end: true, across: 2 });

  const wide = (0.75 + 0.25 * outfit.limbs) * (outfit.shortsCut ?? 1);
  const long = outfit.shortsLong ?? 0;
  for (const side of SIDES) {
    const s = signOf(side);
    // Point 2 of 8 is the outside of the leg on the right, point 6 on the left.
    const outer = side === 1 ? 2 : 6;
    const lined = (column: number): number => (column === outer || column === outer - 1 ? stripe : cloth);
    const at = (y: number, x: number, size: number, skin: Skin, paint: Ring['paint'], over = 0): Ring => ({
      x: s * x,
      y,
      width: size * wide,
      front: size * wide * 1.06,
      back: size * wide * 1.08,
      skin,
      paint,
      over,
    });
    const own = skinOf(side, { shorts: 1 });
    sculpt.loft(round(8), [
      at(0.97, 0.08, 0.058, [[BONE.hips, 0.8], ...skinOf(side, { thigh: 0.2 })], cloth),
      at(0.9, 0.09, 0.087, [[BONE.hips, 0.4], ...skinOf(side, { thigh: 0.6 })], lined),
      at(0.8, 0.1, 0.1, skinOf(side, { thigh: 0.6, shorts: 0.4 }), lined, OVER_LEGS / 2),
      at(0.7 - long / 2, 0.106, 0.106, own, lined, OVER_LEGS),
      at(0.63 - long, 0.11, 0.112, own, stripe === cloth ? cloth : lined, OVER_LEGS),
      at(0.606 - long, 0.111, 0.114, own, outfit.shorts, OVER_LEGS),
      at(0.608 - long, 0.109, 0.101, own, 0x241d1a),
      at(0.72, 0.1, 0.07, skinOf(side, { thigh: 1 }), 0x241d1a),
    ], { relief: (p) => shortsFolds(s * (p.x - s * 0.106), p.y, p.z) * (p.y > 0.6 - long ? 1 : 0) });
  }
}

/** Neck and the slope down to the shoulders. */
export function neck(sculpt: Sculpt, outfit: Outfit): void {
  const { skin, dummy } = outfit;
  const chest: Skin = [[BONE.chest, 1]];
  const at = (y: number, width: number, front: number, back: number, z: number, own: Ring['skin']): Ring => {
    // A thick neck starts above the collar. Under the shirt it would only poke through.
    // At the top it has to stay inside the head.
    const k = 1 + (outfit.neck - 1) * (y > 1.72 ? 0.35 : y > 1.65 ? 1 : 0.25);
    // Lower down it has to stay inside the collar.
    const fit = y < 1.65 ? Math.min(1, outfit.trunk) : 1;
    return { y, z, width: width * k * fit, front: front * k, back: back * k, skin: own, paint: dummy !== undefined && y > 1.65 && y < 1.68 ? dummy : skin };
  };
  sculpt.loft(round(8), [
    at(1.5, 0.12, 0.08, 0.09, 0.006, chest),
    at(1.6, 0.106, 0.06, 0.066, 0.012, [[BONE.chest, 0.85], [BONE.neck, 0.15]]),
    // The muscle from the shoulders runs up into the neck.
    at(1.642, 0.083, 0.056, 0.068, 0.016, [[BONE.chest, 0.4], [BONE.neck, 0.6]]),
    at(1.66, 0.068, 0.057, 0.066, 0.016, [[BONE.chest, 0.15], [BONE.neck, 0.85]]),
    at(1.69, 0.061, 0.057, 0.063, 0.016, [[BONE.neck, 1]]),
    at(1.735, 0.061, 0.052, 0.071, 0.012, [[BONE.neck, 0.4], [BONE.head, 0.6]]),
    at(1.78, 0.054, 0.042, 0.081, 0.012, [[BONE.head, 1]]),
  ], {
    // The jaw keeps the light off the throat.
    tone: ({ y, z }) => 1 - 0.3 * Math.min(1, Math.max(0, (y - 1.62) / 0.06)) * (z < 0.02 ? 1 : 0.4),
  });
}

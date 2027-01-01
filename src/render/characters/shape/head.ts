import { Vector3 } from 'three';
import { BONE, SIDES, signOf } from '../bones.ts';
import { faceBones, flushed, stubble } from './anatomy.ts';
import { eye, strips } from './eye.ts';
import { lay } from './fine.ts';
import type { Outfit } from './outfits.ts';
import type { Corner, Outline, Ring, Sculpt, Skin } from './sculpt.ts';
import { round } from './sculpt.ts';

/** Height of the eyes. */
const EYE = 1.8035;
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
/** The same for a mannequin: no hollows for eyes. */
const EGG: typeof HEAD = HEAD.map(([y, width, front, back]) => [y, y > 1.75 && y < 1.85 ? 0.079 : width, y > 1.79 && y < 1.85 ? 0.103 : front, back] as const);
export const CROWN = HEAD[HEAD.length - 1][0];
/** Hair so thick that the top of the skull never shows: it is left out. */
const COVERED: ReadonlySet<Outfit['hairstyle']> = new Set(['mop', 'bob']);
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
  const shaved = outfit.hairstyle === 'shaved';
  const scalp = shaved && !sculpt.fine ? darker(skin, 0.8) : skin;
  const surface = sculpt.loft(
    FACE,
    (outfit.dummy !== undefined ? EGG : sculpt.fine && COVERED.has(outfit.hairstyle) ? HEAD.slice(0, -2) : HEAD).map(([y, width, front, back]): Ring => ({
      y,
      width: width * jawAt(y, outfit.jaw),
      front,
      back,
      skin: SKULL,
      paint: y > 1.86 ? scalp : skin,
    })),
    {
      start: true,
      end: true,
      every: 0.012,
      relief: outfit.dummy === undefined ? faceBones(outfit.bust ? 0.7 : 1, outfit.soft) : undefined,
      flush: flushed,
      // The shadow of a beard along the jaw.
      tone: (at) => {
        const jaw = outfit.bust || outfit.dummy !== undefined ? 0 : 0.09 * Math.min(1, Math.max(0, (1.745 - at.y) / 0.03)) * (at.z < 0.03 ? 1 : 0);
        return 1 - jaw - (shaved ? 0.26 * stubble(at) : 0);
      },
    },
  );
  if (sculpt.rough || outfit.dummy !== undefined) return;
  if (sculpt.fine) {
    fineFace(sculpt, outfit, surface);
    return;
  }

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

/** Nose, eyes, brows, lips and ears for a head that has bones under its skin. */
function fineFace(sculpt: Sculpt, outfit: Outfit, surface: readonly Corner[][]): void {
  const { skin } = outfit;
  const front = new Vector3(0, 0, -1);
  const at = (y: number, width: number, reach: number): Ring => ({
    y,
    z: -0.085,
    width: width * (0.4 + 0.6 * outfit.nose),
    // It grows from the face outward, its root stays in place.
    front: 0.013 + (reach - 0.013) * outfit.nose,
    back: 0.004,
    skin: SKULL,
    paint: skin,
  });
  sculpt.loft(round(6), [
    at(1.828, 0.0075, 0.014),
    at(1.812, 0.007, 0.022),
    at(1.795, 0.0085, 0.031),
    at(1.78, 0.0115, 0.0405),
    at(1.771, 0.0155, 0.042),
    at(1.763, 0.017, 0.033),
    at(1.76, 0.012, 0.018),
  ], { end: true, every: 0.008, across: 2, flush: flushed, tone: ({ y }) => (y < 1.765 ? 0.72 : 1) });

  for (const side of SIDES) {
    const s = signOf(side);
    /** A strip that lies on the face, from the nose outward: x, lower and upper edge. */
    const strip = (points: readonly (readonly [x: number, low: number, high: number])[], off: number, paint: number): void => {
      for (let i = 0; i + 1 < points.length; i++) {
        const [a, b] = [points[i], points[i + 1]];
        const on = (x: number, y: number): Corner => lay(surface, s * x, y, off, front);
        sculpt.patch([on(a[0], a[1]), on(b[0], b[1]), on(b[0], b[2]), on(a[0], a[2])], paint, front);
      }
    };
    const open = outfit.eyes * 0.0058;
    const own = outfit.gaze;
    const fine = strips(sculpt, surface, s);
    if (own) eye(fine, { y: EYE, x: 0.033, half: 0.0165, open, tilt: 0, lash: 0.0022, ...own, ...(s > 0 ? own.right : own.left) }, skin, s);
    if (outfit.tired) {
      const bag = 0.0035 * outfit.tired;
      strip([
        [0.02, EYE - open - 0.0035, EYE - open - 0.0025],
        [0.028, EYE - open - 0.0035 - bag, EYE - open - 0.0035],
        [0.038, EYE - open - 0.0035 - bag, EYE - open - 0.0035],
        [0.0475, EYE - open - 0.002, EYE - open - 0.001],
      ], 0.0014, darker(skin, 0.86));
    }
    const soft = outfit.soft ?? 0;
    if (soft) {
      // Two lines from the nose around the mouth, and a short one at the corner of the eye: somebody who laughs a lot.
      strip([
        [0.0215, 1.764, 1.7665],
        [0.0305, 1.7505, 1.7545],
        [0.0335, 1.7375, 1.7385],
      ], 0.0012, darker(skin, 0.8));
      strip([
        [0.0535, 1.8015, 1.8022],
        [0.061, 1.798, 1.7995],
      ], 0.0012, darker(skin, 0.82));
    }
    const brow = 0.0035 * outfit.brows;
    // Soft ones sit higher and hang a little at the outer end.
    const arch = 0.004 * soft + (s > 0 ? outfit.cocked ?? 0 : 0);
    fine([
      [0.0125, 1.826 + arch - brow, 1.826 + arch + brow],
      [0.022, 1.8285 + arch * 1.2 - brow * 1.1, 1.8285 + arch * 1.2 + brow * 1.1],
      [0.036, 1.831 + arch - brow, 1.831 + arch + brow],
      [0.048, 1.829 + arch * 0.4 - brow * 0.6, 1.829 + arch * 0.4 + brow * 0.6],
      [0.057, 1.8235 - arch * 0.3 - brow * 0.3, 1.8235 - arch * 0.3 + brow * 0.3],
    ], 0.0032, outfit.hair);
    // Bare skin where a brow was split once and no hair grew back.
    if (outfit.split && s < 0) fine([[0.0405, 1.831 - brow * 1.3, 1.831 + brow * 0.2], [0.0425, 1.8305 - brow * 1.2, 1.8305 + brow * 1.3], [0.0445, 1.8295 - brow * 0.1, 1.8295 + brow * 1.4]], 0.0042, mix(skin, 0xf0c8b4, 0.35));
    const full = outfit.lips;
    const mouth = 1.7385;
    const up = 0.0035 * (outfit.smile ?? 0);
    strip([
      [0, mouth - 0.0008, mouth + 0.0052 * full],
      [0.006, mouth - 0.0004, mouth + 0.0062 * full],
      [0.015, mouth + up * 0.35, mouth + up * 0.35 + 0.0038 * full],
      [0.0235, mouth + up, mouth + up + 0.0008],
    ], 0.002, mix(darker(skin, 0.68), LIPS, outfit.bust ? 0.35 : 0));
    strip([
      [0, mouth - 0.0085 * full, mouth - 0.0008],
      [0.009, mouth - 0.0078 * full, mouth - 0.0004],
      [0.0235, mouth + up - 0.0006, mouth + up],
    ], 0.0022, mix(darker(skin, 0.82), LIPS, outfit.bust ? 0.35 : 0));
    strip([
      [0, mouth - 0.0014, mouth + 0.0002],
      [0.014, mouth + up * 0.3 - 0.001, mouth + up * 0.3 + 0.0006],
      [0.0245, mouth + up * 1.1 - 0.0002, mouth + up * 1.1 + 0.001],
    ], 0.003, darker(skin, 0.4));
    ear(sculpt, s, skin, darker(skin, 0.86));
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

const LIPS = 0xa5503f;
/** Part of the way from one color to another. */
const mix = (from: number, to: number, t: number): number =>
  [16, 8, 0].reduce((sum, at) => sum | (Math.round(((from >> at) & 255) * (1 - t) + ((to >> at) & 255) * t) << at), 0);

/** The same color with less light. */
export const darker = (color: number, k: number): number =>
  (Math.round(((color >> 16) & 255) * k) << 16) |
  (Math.round(((color >> 8) & 255) * k) << 8) |
  Math.round((color & 255) * k);

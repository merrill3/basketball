import { armMuscles, flushed, legMuscles, sleeveWrinkles, sockRolls } from './anatomy.ts';
import { JOINT, limbBone, signOf } from '../bones.ts';
import type { LIMB, Side } from '../bones.ts';
import type { Outfit } from './outfits.ts';
import type { Ring, Sculpt, Skin } from './sculpt.ts';
import { round } from './sculpt.ts';

type LimbName = keyof typeof LIMB;

/** One cross-section of a limb. */
export interface Slice {
  /** Distance below the first joint. */
  down: number;
  /** Half width, reach to the front and to the back, and how far the muscle sits off the bone. */
  size: readonly [width: number, front: number, back: number, x: number, z: number];
  /** How much lower the outer side is than the middle. Slopes the shoulder. */
  slope?: number;
  bones: Partial<Record<LimbName, number>>;
}

const ARM: readonly Slice[] = [
  { down: -0.05, size: [0.03, 0.034, 0.036, -0.016, 0], slope: 0.012, bones: { girdle: 0.55, upperArm: 0.45 } },
  { down: -0.03, size: [0.052, 0.054, 0.056, -0.006, 0], slope: 0.024, bones: { girdle: 0.25, upperArm: 0.75 } },
  { down: 0.008, size: [0.061, 0.065, 0.065, 0.001, 0], slope: 0.02, bones: { upperArm: 1 } },
  { down: 0.065, size: [0.058, 0.063, 0.06, 0.002, 0], slope: 0.006, bones: { upperArm: 1 } },
  { down: 0.125, size: [0.046, 0.055, 0.052, 0, 0], bones: { upperArm: 1 } },
  { down: 0.19, size: [0.046, 0.058, 0.053, 0, -0.002], bones: { upperArm: 1 } },
  { down: 0.258, size: [0.037, 0.04, 0.043, 0, 0.002], bones: { upperArm: 1 } },
  { down: 0.305, size: [0.036, 0.033, 0.042, 0, 0.002], bones: { elbow: 1 } },
  { down: 0.352, size: [0.045, 0.045, 0.04, 0.003, 0], bones: { forearm: 1 } },
  { down: 0.41, size: [0.043, 0.043, 0.038, 0.003, 0], bones: { forearm: 1 } },
  { down: 0.495, size: [0.03, 0.035, 0.031, 0, 0], bones: { forearm: 0.6, wrist: 0.4 } },
  { down: 0.575, size: [0.022, 0.029, 0.027, 0, 0], bones: { wrist: 1 } },
  { down: 0.6, size: [0.021, 0.028, 0.027, 0, 0], bones: { hand: 1 } },
];

const LEG: readonly Slice[] = [
  // Slim under the shorts, which trail behind the leg and would let it poke through.
  { down: 0.2, size: [0.044, 0.05, 0.046, 0.004, 0], bones: { thigh: 1 } },
  { down: 0.28, size: [0.054, 0.062, 0.056, 0.002, -0.002], bones: { thigh: 1 } },
  { down: 0.33, size: [0.063, 0.071, 0.064, 0.001, -0.001], bones: { thigh: 1 } },
  { down: 0.375, size: [0.061, 0.066, 0.06, 0, 0], bones: { thigh: 1 } },
  { down: 0.44, size: [0.057, 0.066, 0.055, 0, 0], bones: { knee: 1 } },
  { down: 0.49, size: [0.054, 0.056, 0.056, 0, 0], bones: { shin: 1 } },
  { down: 0.56, size: [0.056, 0.049, 0.069, 0.003, 0.002], bones: { shin: 1 } },
  { down: 0.635, size: [0.053, 0.046, 0.065, 0.003, 0.002], bones: { shin: 1 } },
  { down: 0.74, size: [0.037, 0.037, 0.043, 0, 0], bones: { shin: 1 } },
  { down: 0.81, size: [0.031, 0.034, 0.036, 0, 0.002], bones: { shin: 0.75, foot: 0.25 } },
  { down: 0.865, size: [0.032, 0.038, 0.038, 0, 0.002], bones: { shin: 0.2, foot: 0.8 } },
];

/** Where a mannequin is put together, as distances below the shoulder and the hip. */
const SEAMS = { arm: [[0.03, 0.05], [0.278, 0.325], [0.572, 0.592]], leg: [[0.417, 0.466], [0.79, 0.815]] } as const;
const ARM_SHAPE = round(6);
const LEG_SHAPE = round(7);
/** Slices closer together than this would only make slivers. */
const CLOSEST = 0.016;

export const skinOf = (side: Side, bones: Slice['bones']): Skin =>
  (Object.entries(bones) as [LimbName, number][]).map(([name, share]) => [limbBone(side, name), share]);

/** The limb at any distance from its joint. */
function sliceAt(limb: readonly Slice[], down: number): Slice {
  const next = Math.max(1, limb.findIndex((s) => s.down >= down));
  const [a, b] = [limb[next - 1], limb[next]];
  const t = (down - a.down) / (b.down - a.down);
  const [w, f, k, x, z] = a.size.map((v, i) => v + (b.size[i] - v) * t);
  const bones: Slice['bones'] = {};
  for (const [name, share] of Object.entries(a.bones) as [LimbName, number][]) bones[name] = share * (1 - t);
  for (const [name, share] of Object.entries(b.bones) as [LimbName, number][]) {
    bones[name] = (bones[name] ?? 0) + share * t;
  }
  const slope = (a.slope ?? 0) * (1 - t) + (b.slope ?? 0) * t;
  return { down, size: [w, f, k, x, z], slope, bones };
}

/** A stretch of a limb with a slice at every cut and at each end. */
function stretch(limb: readonly Slice[], cuts: readonly number[]): Slice[] {
  const [from, to] = [cuts[0], cuts[cuts.length - 1]];
  const own = limb.filter(
    (s) => s.down > from && s.down < to && cuts.every((c) => Math.abs(c - s.down) > CLOSEST),
  );
  return [...own, ...cuts.map((c) => sliceAt(limb, c))].sort((a, b) => a.down - b.down);
}

interface Cover {
  /** Thickness of the limb compared to the average body. */
  amount: number;
  /** How far the cloth stands off the skin. */
  off?: number;
  /** Moves the top of the limb toward the body, in meters. */
  narrow?: number;
  paint: (down: number) => number;
}

function rings(slices: Slice[], side: Side, joint: { x: number; y: number; z: number }, cover: Cover): Ring[] {
  const s = signOf(side);
  return slices.map(({ down, size: [width, front, back, x, z], slope = 0, bones }) => {
    // Joints thicken less than muscles on a heavy body, and thin less on a slim one.
    const bony = (bones.elbow ?? 0) + (bones.knee ?? 0) + (bones.wrist ?? 0) + (bones.hand ?? 0);
    const k = 1 + (cover.amount - 1) * (1 - 0.5 * Math.min(1, bony));
    const off = cover.off ?? 0;
    return {
      x: s * (joint.x + x - (cover.narrow ?? 0) * Math.min(1, Math.max(0, (0.24 - down) / 0.16))),
      y: joint.y - down,
      z: joint.z + z,
      width: width * k + off,
      front: front * k + off,
      back: back * k + off,
      skin: skinOf(side, bones),
      paint: cover.paint(down),
      lift: (column) => -s * slope * Math.sin((column / ARM_SHAPE.length) * Math.PI * 2),
    };
  });
}

const cutsOf = (outfit: Outfit, limb: keyof typeof SEAMS): number[] => (outfit.dummy === undefined ? [] : SEAMS[limb].flat());

/** Skin, or the shell of a mannequin with its joints. */
function shell({ skin, dummy }: Outfit, limb: keyof typeof SEAMS): (down: number) => number {
  if (dummy === undefined) return () => skin;
  return (down) => (SEAMS[limb].some(([from, to]) => down > from - 0.001 && down < to - 0.001) ? dummy : skin);
}

/** Shoulder to wrist, with a sleeve where the outfit has one. */
export function arm(sculpt: Sculpt, side: Side, outfit: Outfit): void {
  const { limbs: amount } = outfit;
  const sleeve = outfit.sleeves[side];
  const own = outfit.figure?.arm ?? ARM;
  const wrist = own[own.length - 1].down;
  // A T-shirt has its own shoulder, and the arm hangs out of the sleeve.
  const top = outfit.cut === 'tee' ? 0.09 : own[0].down;
  const cloth = sleeve ? Math.max(top, sleeve.from) : wrist;
  if (cloth > top) {
    const bare = stretch(own, [top, ...cutsOf(outfit, 'arm'), sleeve ? cloth + 0.02 : wrist]);
    sculpt.loft(ARM_SHAPE, rings(bare, side, JOINT.shoulder, { amount, narrow: outfit.narrow, paint: shell(outfit, 'arm') }), {
      start: true,
      relief: armMuscles(outfit.muscle),
      flush: flushed,
    });
  }
  if (!sleeve) return;
  const covered = stretch(own, [cloth, 0.572]);
  sculpt.loft(
    ARM_SHAPE,
    rings(covered, side, JOINT.shoulder, { amount, off: outfit.figure ? 0.003 : 0.005, narrow: outfit.narrow, paint: () => sleeve.color }),
    {
      start: true,
      end: true,
      relief: (() => {
        const muscles = armMuscles(outfit.muscle);
        return (at) => muscles(at) + sleeveWrinkles(at.y);
      })(),
    },
  );
}

/** Hip to ankle, with the sock and, for some, a knee pad. */
export function leg(sculpt: Sculpt, side: Side, outfit: Outfit): void {
  const { limbs: amount } = outfit;
  const muscles = legMuscles(outfit.muscle);
  const sock = outfit.socks[side];
  const cuff = JOINT.hip.y - sock.top;
  const own = outfit.figure?.leg ?? LEG;
  const ankle = own[own.length - 1].down;
  /** Close shorts show no more of the leg than what looks out of them. */
  const top = outfit.figure ? Math.max(own[0].down, JOINT.hip.y - outfit.figure.shorts.hem - 0.06) : own[0].down;
  /** Where the light begins to reach under the shorts. */
  const lit = outfit.figure ? outfit.figure.shorts.hem - 0.035 : 0.57;
  sculpt.loft(
    LEG_SHAPE,
    rings(stretch(own, [top, ...cutsOf(outfit, 'leg').filter((down) => down < cuff), cuff + 0.02]), side, JOINT.hip, { amount, paint: shell(outfit, 'leg') }),
    // Dark up inside the shorts.
    { start: true, relief: muscles, flush: flushed, tone: ({ y }) => 1 - 0.35 * Math.min(1, Math.max(0, (y - lit) / 0.08)) },
  );

  const cuts = [cuff, cuff + 0.034];
  const { stripes } = sock;
  const first = cuff + 0.05;
  if (stripes) for (let i = 0; i < stripes.count * 2; i++) cuts.push(first + i * STRIPE);
  cuts.push(ankle);
  const paint = (down: number): number => {
    if (!stripes) return sock.color;
    const band = Math.round((down - first) / STRIPE);
    const inside = band >= 0 && band < stripes.count * 2 && Math.abs(first + band * STRIPE - down) < 0.001;
    return inside && band % 2 === 0 ? stripes.color : sock.color;
  };
  sculpt.loft(LEG_SHAPE, rings(stretch(own, cuts), side, JOINT.hip, { amount, off: sock.loose ?? 0.006, paint }), {
    start: true,
    relief: (at) => muscles(at) + sockRolls(at.y),
  });
  if (outfit.kneePads !== undefined) kneePad(sculpt, side, outfit);
}

const STRIPE = 0.022;

const KNEE_PAD: Slice[] = [
  { down: 0.36, size: [0.055, 0.062, 0.052, 0, 0], bones: { thigh: 1 } },
  { down: 0.366, size: [0.063, 0.075, 0.058, 0, 0], bones: { thigh: 1 } },
  { down: 0.41, size: [0.063, 0.087, 0.056, 0, 0], bones: { thigh: 0.45, knee: 0.55 } },
  { down: 0.445, size: [0.062, 0.089, 0.054, 0, 0], bones: { knee: 1 } },
  { down: 0.48, size: [0.06, 0.079, 0.056, 0, 0], bones: { knee: 0.55, shin: 0.45 } },
  { down: 0.516, size: [0.06, 0.063, 0.062, 0, 0], bones: { shin: 1 } },
  { down: 0.522, size: [0.052, 0.052, 0.056, 0, 0], bones: { shin: 1 } },
];

function kneePad(sculpt: Sculpt, side: Side, outfit: Outfit): void {
  const color = outfit.kneePads ?? outfit.skin;
  const pad = rings(KNEE_PAD, side, JOINT.hip, { amount: outfit.figure ? 0.93 : 1, off: sculpt.fine ? 0.006 : 0, paint: () => color });
  // Drawn a little in front, or the skin pokes through where the knee bends.
  sculpt.loft(LEG_SHAPE, pad.map((ring) => ({ ...ring, over: 0.02 })));
}

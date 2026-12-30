import { Vector3 } from 'three';
import { smooth } from '../../../sim/vec.ts';
import { BONE, HAIR_BONE, HAIR_BONES } from '../bones.ts';
import type { Face } from './face.ts';
import { darker as darkened, headOf } from './face.ts';
import type { Form } from './form.ts';
import { braid, hairJoints } from './hair.ts';
import type { Outfit } from './outfits.ts';
import type { Corner, Sculpt, Skin } from './sculpt.ts';
import { round } from './sculpt.ts';

const SKULL: Skin = [[BONE.head, 1]];
const RAD = Math.PI / 180;
/** Ridges over half the head. */
const STRANDS = 6.5;

/** Hair tied up at the back, on a head with a face of its own. Angles in degrees from the nose, heights in meters. */
export interface Coiffure {
  /** The hairline from the forehead to the nape: angle and height. */
  line: readonly (readonly [turn: number, y: number])[];
  /** How far it stands off the skull at the sides and on top. */
  side: number;
  top: number;
  /** Thickness of the ponytail, 1 is as usual. */
  tail: number;
  /** Single locks, each from a place in the hair along some points to its tip: angle, height, how far off the head. */
  locks: readonly { width: number; path: readonly (readonly [turn: number, y: number, off: number])[] }[];
  /** Hair the sun has bleached: how much lighter the strands around the face are. */
  sun?: number;
  band?: number;
  /** Drawn back low and braided, instead of tied up high. */
  braid?: boolean;
  /** Worn open instead of tied: how low it hangs at the sides and at the back. */
  open?: { side: number; back: number };
}

/** Hair drawn back runs together here. */
const TIE = new Vector3(0, 1.892, 0.1);
/** And here for a braid. */
const LOW_TIE = new Vector3(0, 1.8, 0.115);
const MIDDLE = new Vector3(0, 1.8, 0.01);

export function coiffure(sculpt: Sculpt, outfit: Outfit, face: Face, own: Coiffure): void {
  const head = headOf(face);
  const crown = face.head[face.head.length - 1].y;
  const paint = outfit.hair;
  const n = sculpt.rough ? 12 : 52;
  const turns = Array.from({ length: n }, (_, i) => ((i / n) * 360 + 180) % 360 - 180);
  // Nobody's hairline is drawn with a ruler.
  const edge = turns.map((d) => heightAt(own.line, Math.abs(d)) + (sculpt.fine ? 0.0022 * Math.sin(d * 0.31) + 0.0018 * Math.sin(d * 0.83 + 1) : 0));
  const axis = (own.braid ? LOW_TIE : TIE).clone().sub(MIDDLE).normalize();
  const right = new Vector3(1, 0, 0);
  const up = new Vector3().crossVectors(axis, right);
  const p = new Vector3();
  /** Every strand has a number, the same from the hairline to the tie. */
  const strand = (c: Readonly<Corner>): number => {
    p.set(c.x, c.y, c.z).sub(MIDDLE);
    return Math.atan2(p.dot(up), p.dot(right));
  };
  /** How far the hair stands off the skull, `t` is the way from the hairline to the crown. */
  const thickness = (turn: number, t: number): number => {
    // Pulled back tight, so it rises from the hairline slowly and not like the rim of a cap.
    const front = Math.max(0, Math.cos(turn));
    return ((own.side + (own.top - own.side) * smooth(t * 1.1)) * Math.min(1, t / (0.12 + 0.5 * front)) ** 0.75 + 0.0008) * (1 - 0.75 * t ** 5);
  };
  const lift = (t: number): number => own.top * t ** 2.2;
  const row = (t: number): Corner[] =>
    turns.map((d, i) => {
      const c = head.at(d * RAD, edge[i] + (crown - edge[i]) * t, t < 1 ? thickness(d * RAD, t) : 0);
      if (!sculpt.fine) return { ...c, y: c.y + lift(t) };
      // Every strand is a ridge of its own.
      const ridge = 0.0034 * (Math.abs(Math.sin(strand(c) * STRANDS)) - 0.6) * smooth(t / 0.25);
      const size = Math.hypot(c.x, c.z) || 1;
      return { ...c, x: c.x * (1 + ridge / size), y: c.y + lift(t) + ridge * 0.7, z: c.z * (1 + ridge / size) };
    });
  const steps = [0, 0.05, 0.13, 0.24, 0.37, 0.5, 0.63, 0.75, 0.86, 0.94, 0.985];
  sculpt.skin(steps.map(row), steps.map(() => paint), {
    end: true, across: 1, every: 1, soft: 0.55, hollows: 0.8,
    tone: (c) => {
      const s = strand(c);
      const near = 1 - smooth((c.z + 0.075) / 0.07);
      // Darker where it grows and under the ears, streaked toward the tie.
      const root = 1 - 0.24 * (1 - smooth((c.y - heightAt(own.line, (Math.abs(Math.atan2(c.x, -c.z)) / RAD)) - 0.002) / 0.016));
      return root * (0.76 + 0.36 * Math.abs(Math.sin(s * STRANDS)) + 0.12 * Math.sin(s * 5.3) * Math.sin(s * 3.1 + 1)) * (1 + (own.sun ?? 0) * near) * (c.z > 0.02 && c.y < 1.8 ? 0.86 : 1);
    },
  });
  if (own.band !== undefined && !sculpt.rough) {
    band(sculpt, own.band, (turn, y, off) => {
      const from = heightAt(own.line, Math.abs(turn) / RAD);
      const t = Math.max(0, (y - from) / (crown - from));
      return { ...head.at(turn, y, thickness(turn, t) + off), y: y + lift(t) };
    });
  }
  if (!sculpt.rough) for (const lock of own.locks) for (const s of [-1, 1]) if (lock.path[0][0] * s > 0 || lock.path[0][0] === 0) strandOf(sculpt, head, lock, paint);
  if (own.braid) braid(sculpt, outfit);
  else if (own.open) open(sculpt, outfit, own, head);
  else tail(sculpt, outfit, own);
}

export function heightAt(line: Coiffure['line'], turn: number): number {
  const k = Math.max(1, line.findIndex(([t]) => t >= turn));
  const [a, b] = [line[k - 1], line[k]];
  return a[1] + (b[1] - a[1]) * smooth((turn - a[0]) / (b[0] - a[0]));
}

/** One loose lock: flat, thin at the root and running out to a point. */
export function strandOf(sculpt: Sculpt, head: Form, { width, path }: Coiffure['locks'][number], paint: number): void {
  const thick = [0.5, 1, 1, 0.8, 0.5, 0.1];
  const rings = path.map(([d, y, off], i): Corner[] => {
    const w = width * thick[Math.min(thick.length - 1, Math.round((i / (path.length - 1)) * (thick.length - 1)))];
    const c = head.at(d * RAD, Math.min(y, 1.9), off);
    const [cos, sin] = [Math.cos(d * RAD), Math.sin(d * RAD)];
    const y1 = y;
    return [
      { x: c.x - cos * w, y: y1, z: c.z - sin * w, skin: SKULL },
      { x: c.x + sin * w * 0.45, y: y1, z: c.z - cos * w * 0.45, skin: SKULL },
      { x: c.x + cos * w, y: y1, z: c.z + sin * w, skin: SKULL },
      { x: c.x - sin * w * 0.3, y: y1, z: c.z + cos * w * 0.3, skin: SKULL },
    ];
  });
  sculpt.skin(rings, rings.map(() => paint), { start: true, end: true, across: 1, every: 0.02, soft: 0.5, hollows: 0.5 });
}

/** Around the head: on the hair in front, behind the ears, and low in the neck. */
export function band(sculpt: Sculpt, paint: number, on: (turn: number, y: number, off: number) => Corner, front = 1.8765): void {
  const n = 28;
  const row = (up: number, off: number): Corner[] =>
    Array.from({ length: n }, (_, i) => {
      const turn = ((i + n / 2) % n - n / 2) / n * Math.PI * 2;
      // Drawn in front of the strands it holds down.
      return { ...on(turn, front - 0.026 * (1 - Math.cos(turn)) + up, off), over: 0.014 };
    });
  sculpt.skin([row(0, -0.006), row(0, 0.0028), row(0.011, 0.0036), row(0.022, 0.0028), row(0.023, -0.008)], [paint, paint, paint, paint, paint], { across: 1, every: 1, soft: 0.8 });
}

/** Falls in waves from behind the ears over the neck. The middle swings most, the sides stay with the head. */
function open(sculpt: Sculpt, outfit: Outfit, own: Coiffure, head: Form): void {
  const { side, back } = own.open!;
  const joints = hairJoints(outfit);
  const n = sculpt.rough ? 6 : 17;
  const from = 74 * RAD;
  const low = (k: number): number => side + (back - side) * smooth(1 - Math.abs(k) * 1.1) + (sculpt.fine ? 0.005 * Math.sin(k * 14) : 0);
  const top = 1.872;
  const point = (k: number, t: number, off: number): Corner => {
    // `k` goes from -1 at the right ear around the back to 1 at the left one.
    const turn = Math.PI - k * (Math.PI - from);
    const y = top + (low(k) - top) * t;
    const c = head.at(turn, Math.max(y, 1.795), 0);
    const size = Math.hypot(c.x, c.z);
    const wave = sculpt.fine ? 0.0055 * Math.sin(y * 62 + k * 5) * smooth(t * 1.6) + 0.004 * (Math.abs(Math.sin(k * 11 + y * 9)) - 0.6) : 0;
    const out = (off + (off > 0 ? 0.011 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + wave : 0)) * (1 - 0.9 * smooth((t - 0.62) / 0.38));
    const joint = Math.min(HAIR_BONES - 1, Math.max(0, Math.round((joints[0].y - y) / (joints[0].y - joints[1].y))));
    const swing = smooth((1.8 - y) / 0.12) * (0.55 - 0.4 * Math.abs(k));
    return { ...c, x: c.x * (1 + out / size), y, z: c.z * (1 + out / size) + 0.012 * smooth((1.8 - y) / 0.15), skin: swing > 0.01 ? [[BONE.head, 1 - swing], [HAIR_BONE + joint, swing]] : SKULL };
  };
  const row = (t: number): Corner[] => [
    ...Array.from({ length: n }, (_, i) => point(-1 + (2 * i) / (n - 1), t, own.side + 0.003)),
    ...Array.from({ length: n - 2 }, (_, i) => point(1 - (2 * (i + 1)) / (n - 1), t, -0.012 * (1 - smooth((t - 0.55) / 0.45)))),
  ];
  const steps = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.96, 1];
  const inside = darkened(outfit.hair, 0.55);
  sculpt.skin(steps.map(row), steps.map(() => (column: number) => (column < n - 1 ? outfit.hair : inside)), {
    start: true, end: true, across: 1, every: 1, soft: 0.55, hollows: 0.8,
    tone: ({ x, y, z }) => {
      const k = Math.atan2(x, z);
      return (0.74 + 0.38 * Math.abs(Math.sin(k * 7 + y * 9))) * (1 + (own.sun ?? 0) * smooth((1.75 - y) / 0.1));
    },
  });
}

/** Tied high, lifts off the tie before it falls, and is full in the middle. */
function tail(sculpt: Sculpt, outfit: Outfit, own: Coiffure): void {
  const joints = hairJoints(outfit);
  const [top] = joints;
  const step = joints[0].y - joints[1].y;
  const n = sculpt.rough ? 6 : 10;
  /** `lean` is where the tail heads for, in degrees: 0 up, 90 back, 180 down. */
  const ring = (y: number, z: number, size: number, deep: number, lean: number, skin: Skin): Corner[] =>
    round(n).map(([u, v]) => ({ x: u * size, y: y - v * deep * Math.sin(lean * RAD), z: z + v * deep * Math.cos(lean * RAD), skin }));
  const loose = (joint: number, share: number): Skin => (share < 1 ? [[HAIR_BONE + joint, share], [BONE.head, 1 - share]] : [[HAIR_BONE + joint, 1]]);
  // The tie sits on the hair of the head and points up and back.
  const [y, z] = [top.y + own.top * 0.35 - 0.012, top.z + own.top * 0.5];
  sculpt.skin([
    ring(y - 0.006, z - 0.01, 0.016, 0.014, 58, loose(0, 0.2)),
    ring(y - 0.002, z, 0.0235, 0.021, 58, loose(0, 0.3)),
    ring(y + 0.005, z + 0.011, 0.0235, 0.021, 58, loose(0, 0.4)),
    ring(y + 0.007, z + 0.014, 0.016, 0.014, 58, loose(0, 0.4)),
  ], [outfit.trim, outfit.trim, outfit.trim, outfit.trim], { start: true, end: true, across: 1, every: 1 });
  const k = own.tail;
  const wide = [0.036, 0.043, 0.043, 0.037, 0.028, 0.016].map((w) => w * k);
  const rings = [
    ring(y + 0.004, z + 0.008, 0.017, 0.015, 58, loose(0, 0.5)),
    ring(y + 0.006, z + 0.018, 0.024 * k, 0.018 * k, 80, loose(0, 0.7)),
    ring(y - 0.002, z + 0.029, 0.031 * k, 0.021 * k, 120, loose(0, 0.9)),
    ring(y - 0.024, z + 0.038, 0.036 * k, 0.026 * k, 155, loose(0, 1)),
    ...joints.slice(1).map((j, i) => ring(j.y - step * 0.2, j.z + 0.032 - 0.003 * i + 0.01 * Math.sin(i * 1.3), wide[i + 1], wide[i + 1] * 0.7, 180, loose(i + 1, 1))),
    ring(joints[HAIR_BONES - 1].y - step * 1.4, joints[HAIR_BONES - 1].z + 0.014, 0.004, 0.004, 180, loose(HAIR_BONES - 1, 1)),
  ];
  // Strands wind a little around each other on the way down.
  const strand = ({ y: h }: Readonly<Corner>, turn: number): number => Math.abs(Math.sin(turn * Math.PI * 4 + h * 5));
  sculpt.skin(rings, rings.map(() => outfit.hair), {
    start: true, end: true, across: 3, every: 0.035, soft: 0.55,
    relief: (c, turn) => 0.008 * (strand(c, turn) - 0.6),
    tone: (c, turn) => (0.74 + 0.38 * strand(c, turn)) * (1 + (own.sun ?? 0) * smooth((1.8 - c.y) / 0.2)),
  });
}

import { Vector3 } from 'three';
import { clamp01, smooth } from '../../../sim/vec.ts';
import { BONE, SIDES, signOf } from '../bones.ts';
import { lay } from './fine.ts';
import type { Girth, Hill } from './form.ts';
import { Form, hills } from './form.ts';
import type { Corner, Sculpt, Skin } from './sculpt.ts';

const SKULL: Skin = [[BONE.head, 1]];
const FRONT = new Vector3(0, 0, -1);

/** What makes a face somebody's own. Lengths are in meters on a head of the usual size, `y` is height above the ground. */
export interface Face {
  /** The bare head from the chin to the crown. */
  head: readonly Girth[];
  /** Cheekbones, jaw corners, dimples and the like, on top of what every face has. */
  bones: readonly Hill[];
  /** Middle of the eyes, half their width, how far they open, how much higher the outer corner is. */
  eyes: { y: number; x: number; half: number; open: number; tilt: number; iris: number; lash: number };
  /** Height above the eyes at the inner end, the peak and the outer end, thickness, color. */
  brows: { rise: readonly [number, number, number]; thick: number; color: number };
  /** Tip and wings: height of the tip, how far it stands out, half its width, how high the tip turns up. */
  nose: { y: number; out: number; half: number; up: number; root?: number };
  /** Line between the lips, half the width, fullness of the upper and the lower one, how far the corners go up, color. */
  mouth: { y: number; half: number; upper: number; lower: number; smile: number; color: number };
  /** Blood in the cheeks, 0..1. */
  blush: number;
  freckles?: number;
  /** How round the light goes over it: 0 cut planes, 1 smooth. */
  soft: number;
  /** Fewer and larger planes, as if cut with a wide chisel. */
  wide?: boolean;
  beard?: Beard;
  /** How strongly light and shade are laid on, 1 as usual. Dark skin needs more of it, or the face is one tone at dusk. */
  carve?: number;
  /** How much lighter the middle of the face is than the rest of the skin, so that it stands out from hair and neck. */
  lit?: number;
}

/** What grows on a jaw: 0.3 is the shadow of a day, 1 a full short beard. */
export interface Beard {
  color: number;
  full: number;
  /** Only around the mouth and on the chin. */
  chin?: boolean;
}

/** Where a beard grows, 0..1: along the jaw up to the ears, and over the upper lip. */
function grows({ beard, mouth, nose }: Face): (x: number, y: number, z: number) => number {
  if (!beard) return () => 0;
  return (x, y, z) => {
    const out = Math.abs(x);
    const edge = mouth.y + 0.002 + (1.79 - mouth.y) * (0.45 * smooth((z + 0.094) / 0.04) + 0.55 * smooth((z + 0.05) / 0.04));
    const jaw = smooth((edge - y) / 0.012 + 0.5) * (1 - smooth((z - 0.006) / 0.014)) * (beard.chin ? 1 - smooth((out - 0.024) / 0.01) : 1);
    const under = nose.y - 0.013;
    const lip = smooth((under - y) / 0.004) * (1 - smooth((out - mouth.half * 1.05) / 0.008)) * (z < -0.05 ? 1 : 0);
    const mouthAt = Math.exp(-((out / (mouth.half * 0.95)) ** 4) - ((y - mouth.y + 0.001) / 0.0065) ** 4);
    return Math.max(jaw, lip * 0.9) * (1 - mouthAt);
  };
}

/** From the ears up every head is alike: height, half width, reach to the front and to the back. */
const CROWN: readonly Row[] = [
  [1.785, 0.0755, 0.095, 0.101],
  [1.81, 0.077, 0.0965, 0.106],
  [1.835, 0.077, 0.0985, 0.108],
  [1.86, 0.0745, 0.0965, 0.107],
  [1.885, 0.066, 0.086, 0.098],
  [1.902, 0.051, 0.066, 0.08],
  [1.914, 0.024, 0.032, 0.04],
];
type Row = readonly [y: number, width: number, front: number, back: number];
/** A head with its own jaw and cheeks, from the chin to the ears. */
export const heads = (jaw: readonly Row[]): Girth[] => [...jaw, ...CROWN].map(([y, width, front, back]) => ({ y, width, front, back, square: 0.9 }));

/** Degrees from the nose. Close together in front, where the features are. */
const TURNS = [0, 3, 6, 9, 12.5, 16.5, 21, 26.5, 33, 41, 50, 60, 72, 86, 102, 120, 140, 160, 180];
/** And closer together on the cheeks, for the edge of a beard. */
const BEARD_TURNS = [...TURNS, 29.5, 37, 45.5, 55, 66, 79, 94].sort((a, b) => a - b);
/** The same with a wide chisel. */
const WIDE_TURNS = [0, 5, 10, 16.5, 25, 36, 50, 66, 86, 112, 145, 180];
const allAround = (turns: readonly number[]): number[] => [...turns, ...turns.slice(1, -1).map((d) => -d).reverse()].map((d) => (d * Math.PI) / 180);
const [ALL_TURNS, ALL_BEARD, ALL_WIDE] = [TURNS, BEARD_TURNS, WIDE_TURNS].map(allAround);

/** What every face has: sockets, the ridge of the brow, the muzzle under the nose, and the dip above the chin. */
const EVERY = ({ eyes: { y, x }, mouth }: Face): Hill[] => [
  [x, y + 0.001, -0.09, -0.0085, 0.019, 0.0125, 0.03],
  // The eyeball under the lids
  [x, y, -0.09, 0.0035, 0.012, 0.007, 0.03],
  [x * 0.9, y + 0.024, -0.095, 0.003, 0.026, 0.008, 0.03],
  [0, mouth.y + 0.003, -0.1, 0.0065, 0.026, 0.015, 0.03],
  [0, mouth.y + 0.0045, -0.1, 0.0022, 0.014, 0.005, 0.03],
  [0, mouth.y - 0.0055, -0.1, 0.003, 0.014, 0.0055, 0.03],
  [0, mouth.y - 0.0165, -0.1, -0.0035, 0.02, 0.006, 0.03],
];

/** The nose as part of the face: how far its ridge stands out at a height, and how wide it is there. */
function noseOf({ eyes, nose }: Face): (x: number, y: number) => number {
  const { y: tip, out, half, up, root = 0.004 } = nose;
  const top = eyes.y + 0.013;
  const line: readonly (readonly [y: number, out: number, half: number])[] = [
    [tip - 0.02, 0, half * 0.8],
    [tip - 0.0125 + up * 0.5, out * 0.2, half * 1.05],
    [tip - 0.0065 + up * 0.5, out * 0.82, half * 1.02],
    [tip, out, half * 0.86],
    [tip + 0.009, out * 0.8 - up * 0.25, half * 0.64],
    [(tip + top) / 2 + 0.002, out * 0.48 - up * 0.2, half * 0.52],
    [eyes.y + 0.002, root + 0.002, half * 0.5],
    [top, root * 0.6, half * 0.7],
    [top + 0.012, 0, half],
  ];
  return (x, y) => {
    const k = line.findIndex(([h]) => h >= y);
    if (k < 1) return 0;
    const [a, b] = [line[k - 1], line[k]];
    const t = (y - a[0]) / (b[0] - a[0]);
    const wide = a[2] + (b[2] - a[2]) * t;
    const wings = 0.0042 * Math.exp(-(((Math.abs(x) - half * 0.86) / 0.0048) ** 2) - ((y - tip + 0.005) / 0.0055) ** 2);
    return (a[1] + (b[1] - a[1]) * t) * Math.exp(-((Math.abs(x) / wide) ** 2.4)) + wings;
  };
}

/** The bare head as a surface, for the face and for the hair that lies on it. */
export function headOf(face: Face): Form {
  const bones = hills([...EVERY(face), ...face.bones]);
  const nose = noseOf(face);
  const beard = grows(face);
  const thick = Math.max(0, (face.beard?.full ?? 0) - 0.4) * 0.007;
  return new Form(face.head, (x, y, z) => bones(x, y, z) + (z < -0.03 ? nose(x, y) : 0) + (thick ? thick * beard(x, y, z) : 0), () => SKULL);
}

export function portrait(sculpt: Sculpt, face: Face, skin: number): void {
  const form = headOf(face);
  const [chin, crown] = [face.head[0].y, face.head[face.head.length - 1].y];
  const brow = face.eyes.y + 0.045;
  const rows: number[] = [];
  for (let y = chin; y < brow; y += face.wide ? 0.0095 : 0.0066) rows.push(y);
  for (let i = 0; i <= 5; i++) rows.push(brow + (crown - brow) * (i / 5) ** 0.8);
  const { eyes, nose, mouth } = face;
  const cheeks = hills([
    [0.047, eyes.y - 0.032, -0.08, 1, 0.02, 0.014, 0.05],
    [0, nose.y, -0.12, 0.55, 0.014, 0.01, 0.03],
    [0.08, eyes.y, 0.02, 0.6, 0.02, 0.03, 0.03],
  ]);
  const shade = hills([
    // Under the brow, under the nose, under the lower lip, and beside the bridge
    [eyes.x, eyes.y + 0.011, -0.09, -0.16, 0.017, 0.006, 0.04],
    [0, nose.y - 0.0135, -0.1, -0.26, 0.013, 0.0045, 0.05],
    [0, mouth.y - 0.0165, -0.1, -0.13, 0.013, 0.005, 0.05],
    [0.0125, eyes.y - 0.004, -0.1, -0.08, 0.005, 0.014, 0.05],
    // What catches the light: cheekbones, forehead, ridge and tip of the nose, chin
    [0.05, eyes.y - 0.018, -0.075, 0.07, 0.016, 0.009, 0.04],
    [0, eyes.y + 0.05, -0.1, 0.06, 0.04, 0.02, 0.05],
    [0, eyes.y - 0.02, -0.11, 0.09, 0.0045, 0.022, 0.05],
    [0, chin + 0.013, -0.1, 0.05, 0.012, 0.008, 0.05],
  ]);
  const carve = face.carve ?? 1;
  const middle = hills([[0, eyes.y - 0.012, -0.1, face.lit ?? 0, 0.062, 0.062, 0.09]]);
  const beard = grows(face);
  const full = face.beard?.full ?? 0;
  const every = face.wide ? ALL_WIDE : face.beard && !face.beard.chin && !sculpt.rough ? ALL_BEARD : ALL_TURNS;
  const turns = sculpt.rough ? every.filter((_, i) => i % 4 === 0) : every;
  const surface = sculpt.skin(
    rows.map((y) => turns.map((turn) => form.at(turn, y))),
    rows.map(() => skin),
    {
      start: true, end: true, across: 1, every: 1, soft: face.soft, hollows: face.wide ? 0.25 : 0.7,
      flush: ({ x, y, z }) => face.blush * cheeks(x, y, z),
      dye: face.beard && { color: face.beard.color, share: ({ x, y, z }) => full * 0.92 * beard(x, y, z) },
      // The underside of the jaw lies in the shade.
      tone: ({ x, y, z }) => (1 + carve * shade(x, y, z)) * (1 + middle(x, y, z)) * (1 - (face.wide ? 0.12 : 0.3) * (1 - smooth((y - chin) / 0.009)) * smooth((0.05 - z) / 0.03)),
    },
  );
  if (sculpt.rough || !sculpt.fine) return;
  for (const side of SIDES) half(sculpt, surface, face, skin, signOf(side));
  if (face.freckles) freckles(sculpt, surface, face, darker(skin, 0.74));
}

/** Largest piece of what is painted on a face, in meters. */
const PIECE = { wide: 0.0065, high: 0.0042 };
type Strip = readonly (readonly [x: number, low: number, high: number])[];

function half(sculpt: Sculpt, surface: readonly Corner[][], face: Face, skin: number, s: 1 | -1): void {
  const strip = (points: Strip, off: number, paint: number): void => {
    const on = (x: number, y: number): Corner => lay(surface, s * x, y, off, FRONT);
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]];
      // Small enough pieces that the face does not bulge through.
      const across = Math.ceil((b[0] - a[0]) / PIECE.wide);
      const up = Math.max(1, Math.ceil(Math.max(a[2] - a[1], b[2] - b[1]) / PIECE.high));
      const at = (u: number, v: number): Corner => {
        const [x, low, high] = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u);
        return on(x, low + (high - low) * v);
      };
      for (let u = 0; u < across; u++) {
        for (let v = 0; v < up; v++) {
          sculpt.patch([at(u / across, v / up), at((u + 1) / across, v / up), at((u + 1) / across, (v + 1) / up), at(u / across, (v + 1) / up)], paint, FRONT);
        }
      }
    }
  };
  const { eyes, brows, mouth } = face;
  /** Along an eye, -1 at the nose, 1 outside: its lower and its upper edge. */
  const lids = (u: number): [x: number, low: number, high: number] => {
    const middle = eyes.y + (eyes.tilt * u) / 2;
    const arch = Math.max(0, 1 - Math.abs(u) ** 2.3);
    // Highest a little toward the nose, lowest a little outside.
    return [
      eyes.x + u * eyes.half,
      middle - eyes.open * 0.78 * Math.max(0, 1 - Math.abs(u) ** 2) * (1 + 0.15 * u),
      middle + eyes.open * 1.12 * arch * (1 - 0.12 * u),
    ];
  };
  const along = [-1, -0.72, -0.4, 0, 0.4, 0.72, 1];
  strip(along.map((u) => lids(u)), 0.0012, 0xd8cbbb);
  const round = (r: number): Strip =>
    [-1, -0.7, 0, 0.7, 1].map((k) => {
      const [, low, high] = lids(((k * r) / eyes.half) * 1);
      const reach = r * Math.sqrt(1 - k * k * 0.86);
      const middle = eyes.y + eyes.open * 0.16;
      return [eyes.x + k * r, Math.max(low, middle - reach), Math.min(high, middle + reach)];
    });
  strip(round(eyes.open * 0.9), 0.002, eyes.iris);
  strip(round(eyes.open * 0.46), 0.003, 0x17100e);
  // One spot of light, on the same side in both eyes.
  const glint = -s * 0.0021;
  strip([[eyes.x + glint - 0.0012, eyes.y + 0.0018, eyes.y + 0.0042], [eyes.x + glint + 0.0012, eyes.y + 0.0018, eyes.y + 0.0042]], 0.004, 0xf3ead9);
  // The upper lid with its lashes runs on past the corner. A soft crease above it, and hardly anything below.
  const lash = eyes.lash;
  strip([
    ...along.map((u): [number, number, number] => {
      const [x, , high] = lids(u);
      return [x, high - 0.0006, high + lash * (0.45 + 0.55 * smooth((u + 1) / 1.5))];
    }),
    [eyes.x + eyes.half * 1.2, eyes.y + eyes.tilt * 0.85 + lash * 0.5, eyes.y + eyes.tilt * 0.85 + lash * 0.95],
  ], 0.0026, 0x261814);
  strip([-0.7, -0.2, 0.3, 0.85].map((u): [number, number, number] => {
    const [x, , high] = lids(u);
    return [x, high + lash + 0.0022, high + lash + 0.0034];
  }), 0.0012, darker(skin, 0.7));
  strip([-0.4, 0.2, 0.7, 1].map((u): [number, number, number] => {
    const [x, low] = lids(u);
    return [x, low - 0.0011, low + 0.0001];
  }), 0.0016, darker(skin, 0.62));

  const [inner, peak, outer] = brows.rise.map((r) => eyes.y + r);
  const at = (u: number): number => eyes.x + u * eyes.half;
  const thick = brows.thick;
  strip([
    [at(-1.02), inner - thick * 0.75, inner + thick * 0.55],
    [at(-0.6), inner + (peak - inner) * 0.4 - thick, inner + (peak - inner) * 0.4 + thick],
    [at(0), inner + (peak - inner) * 0.8 - thick * 0.95, inner + (peak - inner) * 0.8 + thick * 0.95],
    [at(0.5), peak - thick * 0.75, peak + thick * 0.75],
    [at(0.95), (peak + outer) / 2 + 0.0008 - thick * 0.5, (peak + outer) / 2 + 0.0008 + thick * 0.5],
    [at(1.35), outer - thick * 0.15, outer + thick * 0.15],
  ], 0.0022, brows.color);

  const { half: w, upper, lower, smile, color } = mouth;
  const lift = (t: number): number => mouth.y + smile * t ** 1.8;
  strip([
    [0, lift(0), lift(0) + upper * 0.82],
    [w * 0.2, lift(0.2), lift(0.2) + upper],
    [w * 0.55, lift(0.55), lift(0.55) + upper * 0.66],
    [w * 0.97, lift(0.97), lift(0.97) + upper * 0.1],
  ], 0.0016, darker(color, 0.84));
  strip([
    [0, lift(0) - lower, lift(0)],
    [w * 0.35, lift(0.35) - lower * 0.95, lift(0.35)],
    [w * 0.7, lift(0.7) - lower * 0.55, lift(0.7)],
    [w * 0.95, lift(0.95) - lower * 0.05, lift(0.95)],
  ], 0.0018, lighter(color, 0.06));
  strip([
    [0, lift(0) - 0.0007, lift(0) + 0.0005],
    [w * 0.5, lift(0.5) - 0.0007, lift(0.5) + 0.0005],
    [w * 1.04, lift(1.04) - 0.0002, lift(1.04) + 0.0009],
  ], 0.0024, darker(color, 0.42));
  // Nostrils
  const { nose } = face;
  strip([
    [nose.half * 0.32, nose.y - 0.0105 + nose.up * 0.5, nose.y - 0.0092 + nose.up * 0.5],
    [nose.half * 0.72, nose.y - 0.0108 + nose.up * 0.5, nose.y - 0.0084 + nose.up * 0.5],
  ], 0.0012, darker(skin, 0.42));
  ear(sculpt, headOf(face), face.eyes.y, s, skin);
}

/** Close to the head and leaning back: a rim, a hollow and a lobe. */
function ear(sculpt: Sculpt, form: Form, y: number, s: number, skin: number): void {
  const base = form.at(s * 1.68, y);
  const outline = [[-0.004, -0.024], [0.006, -0.022], [0.017, -0.004], [0.021, 0.013], [0.012, 0.022], [0, 0.017], [-0.005, 0]];
  const at = (out: number, size: number, sink = 0): Corner[] =>
    outline.map(([z, up]) => ({ x: base.x + s * (out + z * 0.42 - sink), y: y - 0.004 + up * size, z: base.z + 0.002 + (z + up * 0.16) * size, skin: SKULL }));
  sculpt.skin([at(-0.012, 0.9), at(0.004, 1), at(0.0075, 0.88), at(0.003, 0.6)], [skin, skin, darker(skin, 0.8), darker(skin, 0.7)], { end: true, across: 1, every: 1, flush: () => 0.5 });
}

function freckles(sculpt: Sculpt, surface: readonly Corner[][], { eyes, freckles: many = 0 }: Face, paint: number): void {
  const n = Math.round(34 * many);
  for (let i = 0; i < n; i++) {
    // Thickest over the nose and the cheekbones, a little uneven, as they are.
    const a = Math.sin(i * 12.99) * 43758.5;
    const b = Math.sin(i * 78.23) * 12543.7;
    const x = ((i * 0.618) % 1 - 0.5) * 0.104 + (a - Math.floor(a) - 0.5) * 0.008;
    const y = eyes.y - 0.02 - (b - Math.floor(b)) * 0.021 + Math.abs(x) * 0.12;
    const size = 0.0008 + 0.0005 * (b * 7 - Math.floor(b * 7));
    const on = (u: number, v: number): Corner => lay(surface, x + u * size, y + v * size, 0.001, FRONT);
    sculpt.patch([on(-1, 0), on(0, -1), on(1, 0), on(0, 1)], paint, FRONT);
  }
}

const each = (color: number, change: (v: number) => number): number =>
  [16, 8, 0].reduce((sum, at) => sum | (Math.round(clamp01(change(((color >> at) & 255) / 255)) * 255) << at), 0);
export const darker = (color: number, k: number): number => each(color, (v) => v * k);
export const lighter = (color: number, k: number): number => each(color, (v) => v + (1 - v) * k);

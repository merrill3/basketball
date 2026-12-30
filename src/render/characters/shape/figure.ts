import { clamp01, smooth } from '../../../sim/vec.ts';
import { BONE, JOINT, SIDES, signOf } from '../bones.ts';
import type { Side } from '../bones.ts';
import { darker } from './face.ts';
import type { Girth, Hill } from './form.ts';
import { Form, hills, trunkBones } from './form.ts';
import type { Slice } from './limbs.ts';
import { skinOf } from './limbs.ts';
import type { Outfit } from './outfits.ts';
import type { Corner, Paint, Sculpt, Skin } from './sculpt.ts';
import { number } from './torso.ts';

/** The body of one person, from the hips to the throat, and how their clothes are cut. Meters on a body 1.92 m tall. */
export interface Figure {
  trunk: readonly Girth[];
  /** Bones and muscles on it. Clothes that are close to the body show them too. */
  shape: readonly Hill[];
  /** The chest under a sports bra: one wide form, not two. */
  bust: readonly Hill[];
  /** How dark the shade under it is on the cloth, 0 to 1. */
  shade: number;
  /** At which height, if it is not under a woman's chest. */
  under?: number;
  arm?: readonly Slice[];
  leg?: readonly Slice[];
  /** Lower edge, the dip of the neckline in front, the height under the arm, and how far out the straps sit. */
  bra: { low: number; neck: number; side: number; strap: number };
  /** A sleeveless jersey instead, with a V at the neck and tucked into the shorts: how loose it is, and the color of its collar. */
  jersey?: { loose: number; trim: number; /** The armholes have an edge of that color too, for bare arms. */ armholes?: boolean; /** It hangs over the shorts instead of being tucked in. */ hangs?: boolean };
  /** Upper edge of the waistband, the hem, how loose the legs are at the hip and at the hem, and the thigh in them. */
  shorts: { waist: number; hem: number; ease: number; flare: number; /** How much higher the hem is on the outer side. */ rise?: number };
  /** A short pleated skirt over them: its hem, and how far it stands off there. */
  skirt?: { hem: number; flare: number };
  /** How much higher the shorts are cut between the legs than at the sides of the seat. */
  crotch?: number;
  /** 0 cut planes, 1 smooth. */
  soft: number;
  /** Fewer and larger planes, as if cut with a wide chisel. */
  wide?: boolean;
  /** Paint on the skin, 1 is as it is: tan lines, light on the ribs. */
  tone?: readonly Hill[];
}

/** All the way around, from the breastbone by the right side. */
const around = (columns: number): number[] => Array.from({ length: columns }, (_, i) => (i / columns) * Math.PI * 2).map((a) => (a > Math.PI ? a - Math.PI * 2 : a));
const [NARROW, WIDE, ROUGH] = [around(36), around(24), around(12)];
const turnsOf = ({ rough }: Sculpt, { wide }: Figure): readonly number[] => (rough ? ROUGH : wide ? WIDE : NARROW);
/** How much higher the neckline is at the straps than in the middle. */
const RISE = 0.05;
const DEGREE = Math.PI / 180;
/** Where a collar meets the slope of the neck: height, and half the width there. */
const COLLAR = { y: 1.632, half: 0.085 };
/** Cloth over cloth, and shorts over the thigh, are drawn this far in front, in meters. */
const OVER = { band: 0.012, bra: 0.012, shorts: 0.02, hem: 0.06 };

export function figure(sculpt: Sculpt, outfit: Outfit, own: Figure): void {
  const bare = hills(own.shape);
  const bust = hills(own.bust);
  const body = new Form(own.trunk, (x, y, z) => bare(x, y, z) + (z < 0 ? bust(x, y, z) : 0), trunkBones);
  trunk(sculpt, outfit, own, body);
  // It lies so close that the flat outline does without it.
  if (own.jersey) jersey(sculpt, outfit, own, own.jersey, body);
  else if (!sculpt.rough) bra(sculpt, outfit, own, body);
  shorts(sculpt, outfit, own, body);
  for (const side of SIDES) shoulder(sculpt, side, outfit);
}

const levels = (from: number, to: number, every: number): number[] => {
  const n = Math.max(1, Math.round(Math.abs((to - from) / every)));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};

/** Skin from the hips to the chin, in one piece. */
function trunk(sculpt: Sculpt, { skin }: Outfit, own: Figure, body: Form): void {
  const TURNS = turnsOf(sculpt, own);
  const k = sculpt.rough ? 4 : own.wide ? 1.5 : 1;
  // A jersey hides everything up to the collar.
  const rows = [...(own.jersey ? [] : [...levels(own.shorts.waist - 0.06, 1.3, 0.021 * k), ...levels(1.33, 1.53, 0.04)]), ...levels(own.jersey ? 1.52 : 1.55, 1.78, 0.0165 * k)];
  const light = hills(own.tone ?? []);
  sculpt.skin(
    rows.map((y) => TURNS.map((turn) => body.at(turn, y))),
    rows.map(() => skin),
    {
      across: 1, every: 1, soft: own.soft, hollows: 0.9,
      // The jaw keeps the light off the throat, the bra off the ribs right below it.
      tone: ({ x, y, z }) =>
        (1 - 0.3 * smooth((y - 1.625) / 0.055) * (z < 0.02 ? 1 : 0.45)) *
        (1 - 0.16 * smooth((y - own.bra.low + 0.045) / 0.04) * (y < own.bra.low + 0.02 && z < 0.02 ? 1 : 0)) *
        (1 + light(x, y, z)),
      flush: ({ x, y, z }) => 0.35 * Math.exp(-(((Math.abs(x) - 0.12) / 0.05) ** 2) - ((y - 1.58) / 0.04) ** 2 - ((z + 0.02) / 0.09) ** 2),
    },
  );
}

/** From inside the chest out over the joint: distance from the middle, top, bottom, depth, and the shares of chest and shoulder blade. */
const SHOULDER: readonly (readonly [x: number, top: number, bottom: number, deep: number, chest: number, girdle: number])[] = [
  [0.105, 1.583, 1.47, 0.054, 0.8, 0.2],
  [0.14, 1.594, 1.478, 0.058, 0.5, 0.4],
  [0.165, 1.59, 1.49, 0.055, 0.15, 0.55],
  [0.186, 1.578, 1.5, 0.049, 0, 0.45],
  [0.207, 1.562, 1.515, 0.036, 0, 0.3],
];

/** Fills what the arm leaves open: turns about half as far, so neither the armpit nor the top of the shoulder gapes. */
function shoulder(sculpt: Sculpt, side: Side, { skin, limbs, sleeves, narrow = 0 }: Outfit): void {
  const sleeve = sleeves[side];
  const paint = sleeve && sleeve.from < 0 ? sleeve.color : skin;
  const s = signOf(side);
  const n = sculpt.rough ? 7 : 14;
  const rings = SHOULDER.map(([x, top, bottom, deep, chest, girdle]): Corner[] => {
    const bones: Skin = [[BONE.chest, chest], ...skinOf(side, { girdle, upperArm: 1 - chest - girdle })];
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return { x: s * (x - Math.max(0, narrow - 0.004) * smooth((x - 0.12) / 0.05)), y: (top + bottom) / 2 + (Math.cos(a) * (top - bottom)) / 2, z: JOINT.shoulder.z + Math.sin(a) * deep * limbs, skin: bones };
    });
  });
  sculpt.skin(rings, rings.map(() => paint), { end: true, across: 1, every: 0.02, soft: 0.8 });
}

/** How far cloth stands off the body when it is held at the waist and at the collarbones and hangs in between. Cloth makes no sharp corner. */
function bridge(body: Form, turn: number, waist: number): (y: number) => number {
  const step = 0.012;
  const skin = Array.from({ length: Math.round((1.52 - waist) / step) + 1 }, (_, i) => {
    const y = waist + i * step;
    const { x, z } = body.at(turn, y);
    return { y, far: Math.hypot(x, z) };
  });
  const held: typeof skin = [];
  for (const p of skin) {
    for (; held.length > 1; held.pop()) {
      const [a, b] = held.slice(-2);
      if ((b.far - a.far) * (p.y - a.y) > (p.far - a.far) * (b.y - a.y)) break;
    }
    held.push(p);
  }
  const straight = skin.map(({ y }) => {
    const k = Math.max(1, held.findIndex((p) => p.y >= y - 1e-9));
    const [a, b] = [held[k - 1], held[k]];
    return a.far + ((b.far - a.far) * (y - a.y)) / (b.y - a.y);
  });
  const off = skin.map(({ far }, i) => {
    if (i === 0 || i === skin.length - 1) return 0;
    const near = [-3, -2, -1, 0, 1, 2, 3].map((d) => straight[Math.min(skin.length - 1, Math.max(0, i + d))]);
    return Math.max(-0.004, near.reduce((sum, v) => sum + v, 0) / near.length - far);
  });
  return (y) => {
    const at = Math.min(skin.length - 1, Math.max(0, (y - waist) / step));
    const i = Math.min(skin.length - 2, Math.floor(at));
    return off[i] + (off[i + 1] - off[i]) * (at - i);
  };
}

/** Falls from the chest to the waistband instead of clinging to every hollow, and bunches up a little above it. */
function jersey(sculpt: Sculpt, { shirt: cloth, shirtDark: dark, number: digits }: Outfit, own: Figure, { loose, trim, armholes, hangs: free }: NonNullable<Figure['jersey']>, body: Form): void {
  const TURNS = turnsOf(sculpt, own);
  const { low, neck } = own.bra;
  /** The collar: a V in front, straight as seen from there, and close to the neck at the sides and behind. */
  const collar = new Map(TURNS.map((turn) => {
    let [from, to] = [neck, COLLAR.y];
    for (let i = 0; i < 12; i++) {
      const y = (from + to) / 2;
      const { x, z } = body.at(turn, y, 0);
      if (z < 0 && y > neck + (COLLAR.y - neck) * (Math.abs(x) / COLLAR.half) ** 1.1) to = y;
      else from = y;
    }
    // On the slope of the shoulder a finger's width of trim is only a little height.
    return [turn, { top: to, trim: 0.015 - 0.009 * smooth((to - 1.59) / 0.035) }];
  }));
  // Cloth does not follow the body back in below the chest: it hangs from there to the waistband. The same behind, over the small of the back.
  const hangs = new Map(TURNS.map((turn) => [turn, bridge(body, turn, free ? low : own.shorts.waist)]));
  /** `share` goes from the hem to the trim, and `up` from there to the edge. */
  const row = (share: number, off = 0, up = 0) => (turn: number): Corner => {
    const { top, trim: wide } = collar.get(turn)!;
    const y = low + (top - wide - low) * share + wide * up;
    const c = Math.cos(turn);
    if (free) {
      // From the chest straight down past the waistband, a little wider at the hem.
      const wave = sculpt.fine ? 0.004 * Math.sin(turn * 5 + 0.8) * smooth((1.2 - y) / 0.2) + 0.003 * Math.sin(turn * 7 + y * 24) * smooth((1.3 - y) / 0.12) : 0;
      const near = smooth((1.02 - share) / 0.13);
      return { ...body.at(turn, y, 0.005 + (loose + hangs.get(turn)!(y) * 0.7 + 0.014 * smooth((1.14 - y) / 0.12) + wave) * near + off), over: OVER.bra + OVER.hem * smooth((1.16 - y) / 0.14) };
    }
    const hang = hangs.get(turn)!(y) * (c > 0 ? 0.55 * smooth((c - 0.1) / 0.45) : 0.4 * smooth((-c - 0.3) / 0.5));
    const bunch = 0.007 * Math.exp(-(((y - own.shorts.waist - 0.026) / 0.02) ** 2));
    const fold = sculpt.fine ? 0.0035 * Math.sin(turn * 7 + y * 26) * smooth((1.3 - y) / 0.12) + 0.0025 * Math.sin(Math.abs(turn) * 3 - y * 38) * smooth((1.36 - y) / 0.1) : 0;
    // The collar lies on the skin, and the hem inside the shorts.
    const near = smooth((1.02 - share) / 0.13) * smooth((y - own.shorts.waist + 0.004) / 0.018);
    return { ...body.at(turn, y, (y < own.shorts.waist ? 0.002 : 0.005) + (loose + hang + bunch + fold) * near + off), over: y < own.shorts.waist ? 0 : OVER.bra };
  };
  const steps = sculpt.rough ? [0, 0.12, 0.3, 0.5, 0.65, 0.8, 0.9, 1] : [...levels(0, 0.84, 0.042), 0.88, 0.92, 0.96, 1];
  const panel = (column: number): number => {
    const turn = Math.abs(TURNS[column] + Math.PI / TURNS.length);
    return turn > 78 * DEGREE && turn < 105 * DEGREE ? dark : cloth;
  };
  /** A free hem is turned under, so the cloth has a thickness. */
  const hem = free && !sculpt.rough ? [row(0.09, -0.014), row(0.004, -0.006), row(0)] : [];
  const rows = [...hem, ...steps.map((t) => row(free && !t ? 0.026 : t)), ...(sculpt.rough ? [] : [row(1, 0.002, 0.1), row(1, 0.0025, 0.55), row(1, 0.002, 1), row(1, -0.007, 0.8)])];
  sculpt.skin(rows.map((r) => TURNS.map(r)), rows.map((_, i) => (i < hem.length ? (i < hem.length - 1 ? dark : trim) : i < hem.length + steps.length ? panel : i < rows.length - 1 ? trim : dark)), {
    across: 1, every: 1, soft: 0.7, hollows: 0.9,
    tone: ({ x, y, z }) => 1 - 0.7 * own.shade * Math.exp(-(((y - (own.under ?? 1.325)) / 0.035) ** 2) - (x / 0.115) ** 4) * smooth((-z - 0.05) / 0.04),
  });
  if (sculpt.rough) return;
  if (digits) number(sculpt, digits, trim, rows.slice(hem.length, hem.length + steps.length).map((r) => TURNS.map(r)));
  if (!armholes) return;
  // A band around each armhole, a little wider than the arm that comes out of it.
  for (const s of [-1, 1]) {
    const ring = (size: number, off: number): Corner[] => Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * Math.PI * 2;
      return { ...body.at(s * (94 + 44 * size * Math.sin(a)) * DEGREE, 1.502 + 0.108 * size * Math.cos(a), off), over: OVER.bra * 1.3 };
    });
    sculpt.skin([ring(1.05, 0.004), ring(1.04, loose + 0.009), ring(0.9, loose + 0.009), ring(0.88, 0)], [trim, trim, trim, trim], { across: 1, every: 1, soft: 0.7, hollows: 0 });
  }
}

/** Close to the body, cut round in front and to a racer back, with two straps over the shoulders. */
function bra(sculpt: Sculpt, { shirt: cloth, shirtDark: dark }: Outfit, own: Figure, body: Form): void {
  const TURNS = turnsOf(sculpt, own);
  const { low, neck, side, strap } = own.bra;
  const front = body.turnAt(strap + 0.012, neck + RISE);
  const back = body.turnAt(strap * 0.62, 1.5, true);
  /** Upper edge at a turn, 0 in front. */
  const top = (turn: number): number => {
    const a = Math.abs(turn);
    if (a <= front) return neck + RISE * (a / front) ** 2.4;
    if (a <= 1.5) return neck + RISE + (side - neck - RISE) * ((a - front) / (1.5 - front)) ** 0.8;
    if (a <= back) return side + (1.5 - side) * smooth((a - 1.5) / (back - 1.5)) ** 1.5;
    return 1.5;
  };
  /** A long top gets more rows, or the waist would shine through. */
  const steps = levels(0.17, 0.95, Math.min(0.16, 0.033 / (neck - low)));
  const at = (share: number, off: number) => (turn: number): Corner => ({ ...body.at(turn, low + 0.022 + (top(turn) - low - 0.022) * share, off), over: OVER.bra });
  const flat = (y: number, off: number) => (turn: number): Corner => ({ ...body.at(turn, y, off), over: OVER.bra });
  // Tucked into the shorts it has no band of its own to show.
  const rim = low < own.shorts.waist ? 0.003 : 0.009;
  const rows = [flat(low + 0.012, -0.001), flat(low, rim / 2), flat(low + 0.003, rim), flat(low + 0.02, rim), flat(low + 0.023, rim < 0.006 ? 0.004 : 0.006), ...steps.map((t) => at(t, 0.006)), at(0.96, 0.0068), at(1, 0.0062), at(0.99, -0.002)];
  const paints: Paint[] = [dark, dark, dark, dark, ...steps.map(() => cloth), cloth, cloth, cloth];
  sculpt.skin(rows.map((row) => TURNS.map(row)), paints, {
    across: 1, every: 1, soft: 0.8, hollows: 0.9,
    // The light comes from above, so it is the shade below that shows the form from the front.
    tone: ({ x, y, z }) => 1 - own.shade * Math.exp(-(((y - 1.338) / 0.024) ** 2) - (x / 0.115) ** 4) * smooth((-z - 0.05) / 0.04),
  });

  const wide = 0.021;
  for (const s of [-1, 1]) {
    const edge = (x: number): { x: number; y: number; behind: boolean }[] => {
      const ridge = body.ridgeAt(x, 1.55, 1.66) - 0.0005;
      const [f, b] = [neck + RISE - 0.03, 1.47];
      const steps = [0, 0.2, 0.4, 0.6, 0.78, 0.92, 1];
      return [
        ...steps.map((t) => ({ x, y: f + (ridge - f) * t, behind: false })),
        ...[...steps].reverse().slice(1).map((t) => ({ x: x * (0.62 + 0.38 * smooth(t)), y: b + (ridge - b) * t, behind: true })),
      ];
    };
    const [inner, middle, outer] = [edge(strap - wide), edge(strap), edge(strap + wide)];
    const point = (e: { x: number; y: number; behind: boolean }, off: number): Corner => ({ ...body.at(s * body.turnAt(e.x, e.y, e.behind), e.y, off), over: OVER.bra });
    sculpt.skin(
      inner.map((e, i) => [point(e, 0.0052), point(middle[i], 0.0062), point(outer[i], 0.0052), point(outer[i], -0.003), point(e, -0.003)]),
      inner.map(() => cloth),
      { across: 1, every: 1, soft: 0.7, hollows: 0 },
    );
  }
}

/** The seat is the body itself with cloth on it, and the legs hang on the thighs. */
function shorts(sculpt: Sculpt, outfit: Outfit, own: Figure, body: Form): void {
  const { shorts: cloth, shortsStripe: stripe } = outfit;
  /** Under a jersey of the same color a red one would not show. */
  const band = own.jersey ? cloth : stripe;
  const TURNS = turnsOf(sculpt, own);
  const { waist, hem, ease, flare } = own.shorts;
  const dark = darker(cloth, 0.6);
  const lined = (column: number): number => {
    const turn = Math.abs(TURNS[column] + Math.PI / TURNS.length);
    return turn > 80 * DEGREE && turn < 103 * DEGREE ? stripe : cloth;
  };
  const row = (y: number, off: number, over = 0): Corner[] => TURNS.map((turn) => {
    const on = body.at(turn, y, off);
    const arch = (own.crotch ?? 0) * smooth((0.945 - y) / 0.083) * (1 - smooth((Math.abs(on.x) - 0.008) / 0.06));
    // The lower seat is muscle that runs into the thigh, and goes along with it.
    const along = own.crotch ? 0.6 * smooth((0.965 - y) / 0.1) * smooth(Math.abs(on.x) / 0.05) : 0;
    const seated: Skin = along > 0.01 ? [[BONE.hips, 1 - along], ...skinOf(on.x > 0 ? 1 : 0, { thigh: along })] : [[BONE.hips, 1]];
    return { ...on, y: y + arch, skin: y < 1 ? seated : on.skin, over };
  });
  const seat = [
    row(waist - 0.012, -0.002), row(waist, 0.004, OVER.band), row(waist - 0.003, 0.009, OVER.band), row(waist - 0.028, 0.0095, OVER.band), row(waist - 0.031, 0.006),
    // A high waistband has the curve of the hip below it.
    ...(waist > 1.07 && !sculpt.rough ? levels(waist - 0.055, 1.0, -0.027).map((y) => row(y, 0.006)) : []),
    row(0.975, 0.006), row(0.945, 0.007), row(0.915, 0.007), row(0.885, 0.004), row(0.862, -0.012),
  ];
  sculpt.skin(seat, [dark, band, band, band, ...seat.slice(4).map(() => lined)], { end: true, across: 1, every: 1, soft: own.soft });

  if (own.skirt) skirt(sculpt, outfit, own.skirt, waist, body);
  const slices = own.leg;
  if (!slices) return;
  for (const side of SIDES) {
    const s = signOf(side);
    const n = sculpt.rough ? 8 : 24;
    const line = (column: number): number => {
      const turn = ((column + 0.5) / n) * 360;
      return Math.abs(turn - (side === 1 ? 91 : 269)) < 14 ? stripe : cloth;
    };
    const at = (level: number, off: number, bones: Skin, over: number): Corner[] => {
      return Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const [u, v] = [Math.sin(a), -Math.cos(a)];
        const y = level + (own.shorts.rise ?? 0) * clamp01((0.955 - level) / (0.955 - hem)) ** 1.5 * smooth((s * u + 0.3) / 1.3);
        const [w, f, b, x, z] = thighAt(slices, JOINT.hip.y - y);
        // Loose cloth folds, and lies against the leg on the inside.
        const fold = off > 0.006 ? 1 + 0.2 * Math.sin(a * 5 + y * 9 + side) : 1;
        const inside = s * u < 0 ? 1 - 0.55 * Math.abs(u) : 1;
        const o = off * fold * inside;
        return { x: s * (JOINT.hip.x + x) + u * (w + o), y, z: z + v * ((v < 0 ? f : b) + o), skin: bones, over };
      });
    };
    const top = 0.955;
    const rows: Corner[][] = [];
    for (const y of levels(top, hem, (sculpt.rough ? -0.09 : -0.031) * Math.sign(top - hem))) {
      const t = clamp01((top - y) / (top - hem));
      const thigh = smooth((0.985 - y) / 0.11);
      const loose = ease + (flare - ease) * t ** 1.5;
      rows.push(at(y, loose, [[skinOf(side, { thigh: 1 })[0][0], thigh], [BONE.hips, 1 - thigh]], OVER.shorts * smooth(t * 2)));
    }
    const own1 = skinOf(side, { thigh: 1 });
    rows.push(at(hem - 0.004, flare, own1, OVER.shorts), at(hem, flare - 0.006, own1, OVER.shorts), at(hem + 0.05, -0.004, own1, 0));
    sculpt.skin(rows, rows.map((_, i) => (i >= rows.length - 3 ? dark : line)), { across: 1, every: 1, soft: own.soft });
  }
}

/** Hangs from the hips. Lower down each half goes along with its thigh, and the middle with both. */
function skirt(sculpt: Sculpt, { shorts: cloth, shortsStripe: stripe }: Outfit, { hem, flare }: NonNullable<Figure['skirt']>, waist: number, body: Form): void {
  const TURNS = around(sculpt.rough ? 14 : 44);
  const top = waist - 0.026;
  const row = (y: number, thin = 0): Corner[] => TURNS.map((turn, i) => {
    const t = clamp01((top - y) / (top - hem));
    const pleat = sculpt.rough ? 0 : (i % 2 ? -0.5 : 0.5) * 0.013 * smooth(t * 1.6 - 0.3);
    // Below the widest place cloth falls straight down.
    const on = body.at(turn, Math.max(y, 0.915), 0.0075 + flare * t ** 1.3 + pleat - thin);
    const swing = 0.97 * smooth((1.0 - y) / 0.13);
    const right = clamp01(0.5 + on.x / 0.15);
    const bones: Skin = [[BONE.hips, 1 - swing], ...SIDES.flatMap((side) => skinOf(side, { thigh: swing * (signOf(side) > 0 ? right : 1 - right) }))];
    return { ...on, y, skin: bones, over: thin ? 0 : 0.02 + 0.035 * t };
  });
  const rows = [row(top + 0.004, 0.01), ...levels(top, hem + 0.016, -0.034).map((y) => row(y)), row(hem + 0.013), row(hem), row(hem + 0.003, 0.005),
    // The inside, seen from the front when the knees are far apart.
    ...levels(hem + 0.02, 0.92, 0.05).map((y) => row(y, 0.007))];
  const dark = darker(cloth, 0.6);
  const edge = 1 + levels(top, hem + 0.016, -0.034).length;
  sculpt.skin(rows, rows.map((_, i) => (i > edge ? dark : i === edge ? stripe : cloth)), { across: 1, every: 1, soft: 0.35 });
}

/** Half width, reach to the front and back, and offset of a leg at a distance below the hip. */
function thighAt(slices: readonly Slice[], down: number): readonly [number, number, number, number, number] {
  if (down <= slices[0].down) return slices[0].size;
  const k = Math.max(1, slices.findIndex((s) => s.down >= down));
  const [a, b] = [slices[k - 1], slices[k]];
  const t = clamp01((down - a.down) / (b.down - a.down));
  const mix = (i: number): number => a.size[i] + (b.size[i] - a.size[i]) * t;
  return [mix(0), mix(1), mix(2), mix(3), mix(4)];
}


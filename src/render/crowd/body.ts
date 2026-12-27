import type { Frame } from './frame.ts';
import { BONE } from './frame.ts';
import type { Paint, Ring, Shape, Ties } from './shape.ts';
import { between, on } from './shape.ts';

export type Top =
  | 'tee'
  | 'singlet'
  | 'shirt'
  | 'sweater'
  | 'hoodie'
  | 'jacket'
  | 'cardigan'
  | 'vest'
  | 'overalls'
  | 'dress'
  | 'robe';
export type Bottom = 'trousers' | 'shorts' | 'skirt' | 'longSkirt';

export interface Outfit {
  skin: number;
  top: Top;
  topColor: number;
  /** What shows in an open front, or the sleeves under a vest and overalls. */
  under: number;
  bottom: Bottom;
  bottomColor: number;
  shoes: number;
}

interface Cut {
  /** Meters the cloth stands off the body. */
  loose: number;
  /** Share of the arm that the sleeve covers. */
  sleeve: number;
  /** Meters from the hip joint down to the hem. Without it the top is tucked in. */
  hem?: number;
}
const CUTS: Record<Top, Cut> = {
  tee: { loose: 0.012, sleeve: 0.36, hem: 0.05 },
  singlet: { loose: 0.002, sleeve: 0 },
  shirt: { loose: 0.01, sleeve: 0.5, hem: 0.06 },
  sweater: { loose: 0.014, sleeve: 1, hem: 0.045 },
  hoodie: { loose: 0.024, sleeve: 1, hem: 0.05 },
  jacket: { loose: 0.022, sleeve: 1, hem: 0.08 },
  cardigan: { loose: 0.016, sleeve: 1, hem: 0.2 },
  vest: { loose: 0.032, sleeve: 1, hem: 0.03 },
  overalls: { loose: 0.008, sleeve: 0.4 },
  dress: { loose: 0.006, sleeve: 0.3 },
  robe: { loose: 0.014, sleeve: 0.66 },
};

interface Side {
  sign: 1 | -1;
  arm: number;
  fore: number;
  thigh: number;
  shin: number;
  foot: number;
}
const SIDES: readonly Side[] = [
  { sign: 1, arm: BONE.armR, fore: BONE.foreR, thigh: BONE.thighR, shin: BONE.shinR, foot: BONE.footR },
  { sign: -1, arm: BONE.armL, fore: BONE.foreL, thigh: BONE.thighL, shin: BONE.shinL, foot: BONE.footL },
];

/** Clothes and limbs from the neck down. */
export function addBody(shape: Shape, f: Frame, o: Outfit): void {
  const { loose } = CUTS[o.top];
  const whole = o.top === 'dress' || o.top === 'robe';
  const skirt = o.bottom === 'skirt' || o.bottom === 'longSkirt';
  // Light tops are tucked into a skirt.
  const hem = skirt && (o.top === 'tee' || o.top === 'shirt') ? undefined : CUTS[o.top].hem;
  const upper = upperRings(f, loose * f.size);
  const lower = whole ? skirtRings(f, o.bottom === 'longSkirt') : hem ? hemRings(f, loose * f.size, hem) : [];
  shape.loft([...lower, ...upper], topPaint(o, lower.length), { sides: 8, square: 2.6 });
  if (o.top === 'jacket' || o.top === 'shirt' || o.top === 'robe') addCollar(shape, f, o.topColor);
  if (o.top === 'hoodie') addHoodBehind(shape, f, o.topColor);
  if (!whole && skirt) {
    shape.loft([...skirtRings(f, o.bottom === 'longSkirt'), waistband(f)], o.bottomColor, { sides: 8, square: 2.4 });
  }
  if (!hem && !whole && !skirt) {
    shape.loft([...seatRings(f), waistband(f)], o.bottomColor, { sides: 8, square: 2.6 });
  }
  for (const side of SIDES) {
    addArm(shape, f, o, side);
    if (whole || skirt) addShin(shape, f, o.skin, side);
    else addLeg(shape, f, o, side);
    addShoe(shape, f, o.shoes, side);
  }
}

/** From the waist to the neck. */
function upperRings(f: Frame, loose: number): Ring[] {
  const { size: s, stoop } = f;
  const wide = f.girth * 0.55 + f.shoulders * 0.45;
  return [
    {
      y: f.waistY + 0.02 * s,
      w: 0.142 * s * f.girth + loose,
      d: 0.1 * s * f.girth + loose * 0.7 + f.belly * 0.6,
      z: -f.belly * 0.6,
      ties: between(BONE.hips, BONE.chest, 0.6),
      shade: 0.9,
    },
    {
      y: f.shoulderY - 0.15 * s,
      w: 0.16 * s * wide + loose * 0.6,
      d: 0.108 * s * wide + loose * 0.5 + f.bust * 0.6 + stoop * 0.12,
      z: -f.bust * 0.75 - stoop * 0.1,
      ties: on(BONE.chest),
    },
    {
      y: f.shoulderY - 0.035 * s,
      w: 0.176 * s * f.shoulders + loose * 0.4,
      d: 0.094 * s * wide + loose * 0.4 + stoop * 0.3,
      z: -stoop * 0.42,
      ties: on(BONE.chest),
    },
    {
      y: f.shoulderY + 0.024 * s,
      w: 0.146 * s * f.shoulders + loose * 0.4,
      d: 0.07 * s + loose * 0.4,
      z: -stoop * 0.7,
      ties: on(BONE.chest),
    },
    {
      y: f.neckY + 0.004 * s,
      w: 0.062 * s,
      d: 0.062 * s,
      z: f.neckZ,
      ties: between(BONE.chest, BONE.head, 0.25),
      shade: 0.8,
    },
  ];
}

/** The part of a top that hangs over the hips. */
function hemRings(f: Frame, loose: number, hem: number): Ring[] {
  const { size: s } = f;
  return [
    {
      y: f.hipY - hem * s,
      w: 0.17 * s * f.hips + loose * 1.2 + hem * 0.05,
      d: 0.114 * s * f.girth + loose + f.belly * 0.4 + hem * 0.05,
      z: -f.belly * 0.35,
      ties: hem > 0.1 ? legTies(0.45) : on(BONE.hips),
      shade: 0.68,
    },
    {
      y: f.hipY + 0.08 * s,
      w: 0.154 * s * (f.hips * 0.5 + f.girth * 0.5) + loose,
      d: 0.104 * s * f.girth + loose + f.belly * 0.6,
      z: -f.belly * 0.6,
      ties: between(BONE.hips, BONE.chest, 0.15),
      shade: 0.84,
    },
  ];
}

/** Cloth around both legs follows the leg on its own side, by thigh or by shin. */
const legTies =
  (legs: number, shins = 0) =>
  (side: number): Ties => {
    const right = Math.min(1, Math.max(0, 0.5 + side * 0.9));
    const ties: Ties = [
      [BONE.thighR, legs * right * (1 - shins)],
      [BONE.thighL, legs * (1 - right) * (1 - shins)],
      [BONE.shinR, legs * right * shins],
      [BONE.shinL, legs * (1 - right) * shins],
      [BONE.hips, 1 - legs],
    ];
    return ties.filter(([, share]) => share > 0);
  };

function skirtRings(f: Frame, long: boolean): Ring[] {
  const { size: s } = f;
  const w = 0.172 * s * f.hips;
  const d = 0.128 * s * f.girth;
  return [
    {
      y: f.kneeY - (long ? 0.24 : 0.09) * s,
      w: w * (long ? 1.26 : 1.2),
      d: d * 1.28,
      ties: legTies(1, 1),
      shade: 0.6,
    },
    { y: f.kneeY + 0.03 * s, w: w * 1.17, d: d * 1.2, ties: legTies(1, 0.5), shade: 0.7 },
    { y: f.kneeY + 0.24 * s, w: w * 1.1, d: d * 1.12, ties: legTies(0.85), shade: 0.78 },
    { y: f.hipY, w, d, ties: legTies(0.3), shade: 0.85 },
  ];
}

/** The seat of trousers, seen when the top is tucked in. */
function seatRings(f: Frame): Ring[] {
  const { size: s } = f;
  return [
    { y: f.hipY - 0.085 * s, w: 0.09 * s, d: 0.08 * s, ties: on(BONE.hips), shade: 0.7 },
    { y: f.hipY, w: 0.166 * s * f.hips, d: 0.116 * s * f.girth, ties: on(BONE.hips), shade: 0.8 },
  ];
}

/** High enough to close the gap to a tucked top. */
const waistband = (f: Frame): Ring => ({
  y: f.waistY + 0.03 * f.size,
  w: 0.147 * f.size * f.girth + 0.006,
  d: 0.104 * f.size * f.girth + 0.006 + f.belly * 0.6,
  z: -f.belly * 0.6,
  ties: between(BONE.hips, BONE.chest, 0.6),
  shade: 0.88,
});

/** Which color each face of a top gets. Face 0 is the front. The last four bands are waist, chest, shoulders, neck. */
function topPaint(o: Outfit, lower: number): Paint {
  const { top, topColor, under, skin, bottomColor } = o;
  const [chest, shoulders, neck] = [lower + 1, lower + 2, lower + 3];
  switch (top) {
    case 'jacket':
    case 'cardigan':
      return (face, band) => {
        if (face !== 0) return topColor;
        return band === 0 ? bottomColor : band === neck ? skin : under;
      };
    case 'singlet':
      return (face, band) => (band === neck || (band === shoulders && face % 4 === 2) ? skin : topColor);
    case 'overalls':
      return (face, band) => (face === 0 && band <= chest ? bottomColor : under);
    case 'robe':
      return (face, band) => (face === 0 && band >= shoulders ? skin : topColor);
    case 'tee':
    case 'dress':
      return (_face, band) => (band === neck ? skin : topColor);
    default:
      return topColor;
  }
}

function addCollar(shape: Shape, f: Frame, color: number): void {
  if (shape.coarse) return;
  const { size: s } = f;
  const ties = between(BONE.chest, BONE.head, 0.3);
  shape.loft(
    [
      { y: f.neckY - 0.022 * s, w: 0.092 * s, d: 0.086 * s, z: f.neckZ * 0.95, tilt: -0.016 * s, ties, shade: 0.9 },
      { y: f.neckY + 0.04 * s, w: 0.07 * s, d: 0.072 * s, z: f.neckZ + 0.012 * s, tilt: -0.018 * s, ties },
    ],
    color,
    { sides: 8, open: (face) => face === 0 },
  );
}

/** A hood that hangs down the back. */
function addHoodBehind(shape: Shape, f: Frame, color: number): void {
  const { size: s } = f;
  const ties = on(BONE.chest);
  shape.loft(
    [
      { y: f.neckY - 0.075 * s, w: 0.11 * s, d: 0.07 * s, z: f.neckZ + 0.075 * s, ties, shade: 0.8 },
      { y: f.neckY - 0.005 * s, w: 0.125 * s, d: 0.1 * s, z: f.neckZ + 0.045 * s, tilt: -0.03 * s, ties },
      { y: f.neckY + 0.045 * s, w: 0.088 * s, d: 0.078 * s, z: f.neckZ + 0.03 * s, tilt: -0.03 * s, ties, shade: 0.7 },
    ],
    color,
    { sides: 6 },
  );
}

function addArm(shape: Shape, f: Frame, o: Outfit, side: Side): void {
  const { size: s } = f;
  const { sleeve: covered } = CUTS[o.top];
  const loose = CUTS[o.top].loose * 0.5 * s;
  const cloth = o.top === 'vest' || o.top === 'overalls' ? o.under : o.topColor;
  const length = f.shoulderY - f.wristY;
  const thick = s * (0.5 + 0.5 * f.girth);
  /** `t` runs from 0 at the shoulder joint to 1 at the wrist. */
  const ring = (t: number, r: number, extra: number, shade = 1, inward = 0): Ring => ({
    y: f.shoulderY - t * length,
    w: r * thick + extra,
    d: r * thick * 1.08 + extra,
    x: side.sign * (f.shoulderX + (0.004 - inward) * s),
    z: f.shoulderZ,
    ties: between(side.arm, side.fore, Math.min(1, Math.max(0, (t - 0.44) / 0.18))),
    shade,
  });
  // The top of the arm leans into the shoulder, so the two read as one slope.
  const shoulder = [
    ring(0.08, 0.055, loose),
    ring(-0.03, 0.045, loose * 0.8, 1, 0.014),
    ring(-0.062, 0.022, loose * 0.5, 1, 0.034),
  ];
  if (covered < 1) {
    const bare = [ring(1, 0.026, 0, 0.92), ring(0.6, 0.041, 0), ring(0.46, 0.041, 0)];
    if (covered > 0) shape.loft([...bare, ring(covered - 0.05, 0.043, 0)], o.skin, { sides: 6 });
    else shape.loft([...bare, ...shoulder], o.skin, { sides: 6, top: true });
  }
  if (covered === 1) {
    const cuff = ring(0.985, 0.029, loose + 0.004, 0.78);
    shape.loft([cuff, ring(0.6, 0.042, loose), ring(0.46, 0.043, loose), ...shoulder], cloth, { sides: 6, top: true });
  } else if (covered > 0) {
    const hem = [ring(covered, 0.038, 0, 0.5), ring(covered, 0.049, loose + 0.006, 0.84)];
    shape.loft([...hem, ...shoulder], cloth, { sides: 6, top: true });
  }
  if (!shape.coarse) addHand(shape, f, o.skin, side);
}

function addHand(shape: Shape, f: Frame, skin: number, side: Side): void {
  const { size: s } = f;
  const x = side.sign * (f.shoulderX + 0.004 * s);
  const z = f.shoulderZ;
  const ties = on(side.fore);
  shape.loft(
    [
      { y: f.wristY - 0.185 * s, w: 0.012 * s, d: 0.027 * s, x: x - side.sign * 0.014 * s, z, ties },
      { y: f.wristY - 0.09 * s, w: 0.02 * s, d: 0.049 * s, x, z: z - 0.004 * s, ties },
      { y: f.wristY + 0.012 * s, w: 0.02 * s, d: 0.027 * s, x, z, ties },
    ],
    skin,
    { sides: 5, bottom: true },
  );
  const thumb = x - side.sign * 0.004 * s;
  shape.loft(
    [
      { y: f.wristY - 0.122 * s, w: 0.01 * s, d: 0.012 * s, x: thumb, z: z - 0.07 * s, ties },
      { y: f.wristY - 0.03 * s, w: 0.015 * s, d: 0.022 * s, x: thumb, z: z - 0.022 * s, ties },
    ],
    skin,
    { sides: 3, bottom: true },
  );
}

function addLeg(shape: Shape, f: Frame, o: Outfit, side: Side): void {
  const { size: s } = f;
  const thick = s * (0.4 + 0.6 * f.girth);
  const ring = (y: number, w: number, d: number, ties: Ties, shade: number): Ring => ({
    y,
    w: w * thick,
    d: d * thick,
    x: side.sign * f.hipX,
    ties,
    shade,
  });
  const thigh = [
    ring(f.kneeY + 0.05 * s, 0.066, 0.074, between(side.thigh, side.shin, 0.2), 0.78),
    ring(f.hipY - 0.16 * s, 0.075, 0.088, on(side.thigh), 0.78),
    ring(f.hipY - 0.01 * s, 0.066, 0.076, between(BONE.hips, side.thigh, 0.5), 0.75),
  ];
  if (o.bottom === 'shorts') {
    addShin(shape, f, o.skin, side);
    const inside = ring(f.kneeY + 0.05 * s, 0.05, 0.055, between(side.thigh, side.shin, 0.2), 0.45);
    shape.loft([inside, ...thigh], o.bottomColor, { sides: 6 });
    return;
  }
  const hem = ring(f.ankleY - 0.03 * s, 0.05, 0.06, on(side.shin), 0.58);
  const knee = ring(f.kneeY - 0.05 * s, 0.06, 0.066, between(side.thigh, side.shin, 0.8), 0.74);
  shape.loft([hem, knee, ...thigh], o.bottomColor, { sides: 6 });
}

/** A bare lower leg, up to just above the knee. */
function addShin(shape: Shape, f: Frame, skin: number, side: Side): void {
  const { size: s } = f;
  const thick = s * (0.45 + 0.55 * f.girth);
  const ring = (y: number, w: number, d: number, ties: Ties, shade: number): Ring => ({
    y,
    w: w * thick,
    d: d * thick,
    x: side.sign * f.hipX,
    ties,
    shade,
  });
  shape.loft(
    [
      ring(f.ankleY - 0.03 * s, 0.032, 0.038, on(side.shin), 0.7),
      ring(f.kneeY - 0.12 * s, 0.047, 0.055, on(side.shin), 0.82),
      ring(f.kneeY, 0.047, 0.053, between(side.thigh, side.shin, 0.5), 0.84),
      ring(f.kneeY + 0.1 * s, 0.054, 0.06, on(side.thigh), 0.7),
    ],
    skin,
    { sides: 5 },
  );
}

function addShoe(shape: Shape, f: Frame, color: number, side: Side): void {
  const { size: s } = f;
  const x = side.sign * f.hipX;
  const ties = on(side.foot);
  shape.loft(
    [
      { y: 0, w: 0.046 * s, d: 0.13 * s, x, z: -0.045 * s, ties, shade: 0.6 },
      { y: 0.04 * s, w: 0.052 * s, d: 0.138 * s, x, z: -0.045 * s, ties, shade: 0.8 },
      { y: f.ankleY + 0.012 * s, w: 0.038 * s, d: 0.052 * s, x, z: 0.012 * s, ties, shade: 0.75 },
    ],
    color,
    { sides: 6, square: 3 },
  );
}

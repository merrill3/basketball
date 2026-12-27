import type { Paint, Ring, Shape, Ties } from './shape.ts';
import { between, on } from './shape.ts';

export const DOG_BONE = {
  hips: 0,
  chest: 1,
  head: 2,
  tail: 3,
  armR: 4,
  foreR: 5,
  armL: 6,
  foreL: 7,
  thighR: 8,
  shinR: 9,
  footR: 10,
  thighL: 11,
  shinL: 12,
  footL: 13,
} as const;
export const DOG_BONES = 14;

/** Where the joints of the standing dog are, in meters. It faces -z. */
export const DOG = {
  hip: { x: 0.076, y: 0.415, z: 0.18 },
  spine: { y: 0.44, z: 0.02 },
  shoulder: { x: 0.08, y: 0.39, z: -0.17 },
  neck: { y: 0.51, z: -0.24 },
  tail: { y: 0.475, z: 0.25 },
  /** Lengths of the leg segments, from the body down. */
  front: { upper: 0.135, lower: 0.265 },
  hind: { upper: 0.16, lower: 0.175, foot: 0.12 },
};

const COAT = 0x85725a;
const SADDLE = 0x4a3a30;
const CHALK = 0xaca291;
const DARK = 0x231b18;

/** A yard dog of no particular breed: sandy, a dark saddle, white socks, one ear that never stands up. */
export function addDog(shape: Shape): void {
  addTrunk(shape);
  addHead(shape);
  addTail(shape);
  for (const side of [1, -1] as const) {
    addFrontLeg(shape, side);
    addHindLeg(shape, side);
  }
}

/** A slice of the lying body: how far back it is, how high its middle is, half its width and half its height. */
const slice = (back: number, z: number, w: number, d: number, ties: Ties, shade = 1): Ring => ({
  y: -back,
  z,
  w,
  d,
  ties,
  shade,
});

/** On a lying tube face 0 is the belly and face 4 the back. The saddle hangs down farther in the middle. */
const coat: Paint = (face, band) => {
  if (face === 0) return CHALK;
  const fromBack = Math.abs(face - 4);
  return fromBack <= (band === 2 || band === 3 ? 2 : band === 0 ? -1 : 1) ? SADDLE : COAT;
};

function addTrunk(shape: Shape): void {
  const { hips, chest, head } = DOG_BONE;
  shape.loft(
    [
      slice(0.29, 0.435, 0.04, 0.05, on(hips)),
      slice(0.225, 0.43, 0.092, 0.095, on(hips)),
      slice(0.09, 0.445, 0.09, 0.088, between(hips, chest, 0.25)),
      slice(-0.02, 0.43, 0.1, 0.115, between(hips, chest, 0.75), 0.96),
      slice(-0.13, 0.405, 0.112, 0.145, on(chest)),
      slice(-0.24, 0.425, 0.09, 0.125, on(chest)),
    ],
    coat,
    { sides: 8, lying: true, bottom: true },
  );
  // The neck rises out of the chest, white in front.
  shape.loft(
    [
      { y: 0.42, w: 0.08, d: 0.095, z: -0.215, tilt: -0.05, ties: on(chest), shade: 0.95 },
      { y: 0.53, w: 0.071, d: 0.09, z: -0.255, tilt: -0.04, ties: between(chest, head, 0.4) },
      { y: 0.62, w: 0.066, d: 0.075, z: -0.285, ties: on(head) },
    ],
    (face) => (face === 0 ? CHALK : face === 3 ? SADDLE : COAT),
    { sides: 6 },
  );
}

/** Middle of the skull, from which the head is measured. */
const SKULL = { y: 0.665, z: -0.3 };

function addHead(shape: Shape): void {
  const ties = on(DOG_BONE.head);
  const { y, z } = SKULL;
  /** How far ahead of the skull's middle, how high, half the width and half the height. */
  const cut = (ahead: number, up: number, w: number, d: number, shade = 1): Ring =>
    slice(z - ahead, y + up, w, d, ties, shade);
  shape.loft(
    [
      cut(-0.085, -0.012, 0.055, 0.055, 0.9),
      cut(-0.015, 0, 0.09, 0.086),
      cut(0.075, -0.008, 0.081, 0.077),
      cut(0.115, -0.032, 0.053, 0.053),
      cut(0.215, -0.042, 0.04, 0.041),
    ],
    (face, band) => (band === 3 || face === 0 ? CHALK : face === 3 ? SADDLE : COAT),
    { sides: 6, lying: true, bottom: true, top: true },
  );
  shape.loft([cut(0.2, -0.013, 0.027, 0.018), cut(0.232, -0.015, 0.02, 0.015)], DARK, {
    sides: 5,
    lying: true,
    top: true,
  });
  for (const side of [1, -1]) {
    const x = side * 0.044;
    const eye = [
      [x - 0.015, y + 0.003, z - 0.113],
      [x - 0.015, y + 0.032, z - 0.095],
      [x + 0.015, y + 0.032, z - 0.095],
      [x + 0.015, y + 0.003, z - 0.113],
    ] as const;
    shape.patch(eye, DARK, ties);
  }
  const ear = (up: number, w: number, d: number, x: number, back: number, shade = 1): Ring => ({
    y: y + up,
    w,
    d,
    x,
    z: z + back,
    ties,
    shade,
  });
  shape.loft(
    [ear(0.045, 0.04, 0.02, 0.058, 0, 0.8), ear(0.125, 0.031, 0.015, 0.074, 0.005), ear(0.195, 0.004, 0.004, 0.083, 0.01)],
    SADDLE,
    { sides: 4 },
  );
  shape.loft(
    [ear(0.045, 0.04, 0.02, -0.058, 0, 0.8), ear(0.1, 0.036, 0.018, -0.074, -0.002), ear(0.108, 0.029, 0.026, -0.088, -0.04)],
    SADDLE,
    { sides: 4, top: true },
  );
  shape.patch(
    [
      [-0.12, y + 0.09, z - 0.032],
      [-0.058, y + 0.1, z - 0.058],
      [-0.095, y + 0.02, z - 0.088],
    ],
    SADDLE,
    ties,
  );
}

/** Curled over the back, with a white tip. */
function addTail(shape: Shape): void {
  const ties = on(DOG_BONE.tail);
  shape.loft(
    [
      { y: 0.445, w: 0.027, d: 0.03, z: 0.25, ties: on(DOG_BONE.hips), shade: 0.85 },
      { y: 0.52, w: 0.032, d: 0.038, z: 0.325, ties },
      { y: 0.61, w: 0.04, d: 0.047, z: 0.345, ties },
      { y: 0.685, w: 0.038, d: 0.055, z: 0.29, tilt: 0.025, ties },
      { y: 0.7, w: 0.007, d: 0.012, z: 0.205, tilt: 0.02, ties },
    ],
    (face, band) => (band === 3 ? CHALK : face === 0 ? SADDLE : COAT),
    { sides: 5, top: true },
  );
}

/** Legs are modeled hanging straight down from their joint. The pose bends them. */
function addFrontLeg(shape: Shape, side: 1 | -1): void {
  const { x, y, z } = DOG.shoulder;
  const { upper, lower } = DOG.front;
  const [arm, fore] = side === 1 ? [DOG_BONE.armR, DOG_BONE.foreR] : [DOG_BONE.armL, DOG_BONE.foreL];
  const ring = (down: number, w: number, d: number, ties: Ties, ahead = 0, shade = 1): Ring => ({
    y: y - down,
    w,
    d,
    x: side * x,
    z: z - ahead,
    ties,
    shade,
  });
  const paw = upper + lower;
  shape.loft(
    [
      ring(paw, 0.034, 0.05, on(fore), 0.02, 0.7),
      ring(paw - 0.038, 0.03, 0.04, on(fore), 0.014),
      ring(paw - 0.12, 0.022, 0.026, on(fore)),
      ring(upper, 0.032, 0.04, between(arm, fore, 0.5)),
      ring(0.03, 0.038, 0.06, on(arm)),
      ring(-0.035, 0.016, 0.03, on(arm), 0, 0.95),
    ],
    (_face, band) => (band <= 1 ? CHALK : COAT),
    { sides: 5, bottom: true, top: true },
  );
}

function addHindLeg(shape: Shape, side: 1 | -1): void {
  const { x, y, z } = DOG.hip;
  const { upper, lower, foot } = DOG.hind;
  const [thigh, shin, paw] =
    side === 1 ? [DOG_BONE.thighR, DOG_BONE.shinR, DOG_BONE.footR] : [DOG_BONE.thighL, DOG_BONE.shinL, DOG_BONE.footL];
  const ring = (down: number, w: number, d: number, ties: Ties, ahead = 0, shade = 1): Ring => ({
    y: y - down,
    w,
    d,
    x: side * x,
    z: z - ahead,
    ties,
    shade,
  });
  const hock = upper + lower;
  shape.loft(
    [
      ring(hock + foot, 0.032, 0.052, on(paw), 0.024, 0.7),
      ring(hock + foot - 0.035, 0.028, 0.042, on(paw), 0.016),
      ring(hock, 0.021, 0.028, between(shin, paw, 0.5)),
      ring(upper, 0.037, 0.053, between(thigh, shin, 0.5)),
      ring(0.055, 0.048, 0.088, on(thigh)),
      ring(-0.035, 0.03, 0.055, between(DOG_BONE.hips, thigh, 0.6), 0, 0.95),
    ],
    (_face, band) => (band <= 1 ? CHALK : COAT),
    { sides: 5, bottom: true, top: true },
  );
}

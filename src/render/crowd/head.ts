import type { Frame } from './frame.ts';
import { BONE } from './frame.ts';
import type { Point, Ring, Shape, Ties } from './shape.ts';
import { on } from './shape.ts';

export interface Face {
  skin: number;
  /** Color of the brows, beard and moustache. */
  hair: number;
  beard?: boolean;
  moustache?: boolean;
  /** Color of the frames. */
  glasses?: number;
}

const EYES = 0x231b18;
const MOUTH = 0x472720;
const LENS = 0x877f70;

/** Corners of a head, seen from above: a wide flat face, cheeks, sides and back. */
const CORNERS = [-30, 30, 62, 105, 150, 210, 255, 298];
export const HEAD = { sides: CORNERS, square: 2.3 };

/** Places a ring on the head. All sizes are shares of the head's height, and `y` counts up from the chin. */
export function headRing(
  f: Frame,
  y: number,
  w: number,
  d: number,
  z: number,
  more: { tilt?: number; shade?: number; ties?: Ties } = {},
): Ring {
  const h = f.head;
  return {
    y: f.chinY + y * h,
    w: w * h,
    d: d * h,
    z: f.neckZ + z * h,
    tilt: (more.tilt ?? 0) * h,
    ties: more.ties ?? on(BONE.head),
    shade: more.shade ?? 1,
  };
}

/** Skull, face and neck. `covered` leaves out the top of the skull, under hair or a hat. */
export function addHead(shape: Shape, f: Frame, face: Face, covered: boolean): void {
  const { youth } = f;
  const jaw = 1 - (f.bust > 0 ? 0.07 : 0) + 0.12 * Math.max(0, f.girth - 1);
  const crown = [headRing(f, 0.9, 0.24, 0.3, 0.02), headRing(f, 0.985, 0.1, 0.13, 0.02)];
  shape.loft(
    [
      headRing(f, 0, (0.115 + 0.02 * youth) * jaw, 0.095, -0.255 + 0.02 * youth, { shade: 0.7 }),
      headRing(f, 0.1, (0.2 + 0.035 * youth) * jaw, 0.21, -0.15, { shade: 0.88 }),
      headRing(f, 0.29, (0.272 + 0.035 * youth) * jaw, 0.335, -0.045),
      headRing(f, 0.52, 0.305 + 0.012 * youth, 0.375, -0.005),
      headRing(f, 0.76, 0.31, 0.383, 0.01),
      ...(covered ? [] : crown),
    ],
    (side, band) => (face.beard && band <= 1 && (side <= 2 || side >= 6) ? face.hair : face.skin),
    { ...HEAD, bottom: true, top: true },
  );
  const thick = 0.6 + 0.4 * f.girth;
  shape.loft(
    [
      {
        y: f.neckY - 0.045 * f.size,
        w: 0.056 * f.size * thick,
        d: 0.058 * f.size,
        z: f.neckZ * 0.9 + 0.012,
        ties: on(BONE.chest),
        shade: 0.75,
      },
      headRing(f, 0.24, 0.19 * thick, 0.2, 0.07, { shade: 0.6 }),
    ],
    face.skin,
    { sides: 6 },
  );
  if (!shape.coarse) addFace(shape, f, face);
}

function addFace(shape: Shape, f: Frame, face: Face): void {
  const h = f.head;
  const head = on(BONE.head);
  const front = f.neckZ - h * 0.342;
  /** A point on the face: to the side, up from the chin, and out from the skin. */
  const at = (x: number, y: number, out: number): Point => [x * h, f.chinY + y * h, front - out * h];
  // Children have lower, larger eyes and a small nose.
  const eyes = 0.515 - 0.055 * f.youth;
  const open = 1 + 0.25 * f.youth;
  const nose = 1 - 0.35 * f.youth;

  const bridge = at(0, eyes + 0.03, 0.005);
  const tip = at(0, eyes - 0.19 * nose, 0.12 * nose);
  const left = at(-0.066 * nose, eyes - 0.215 * nose, 0);
  const right = at(0.066 * nose, eyes - 0.215 * nose, 0);
  shape.patch([bridge, tip, right], face.skin, head);
  shape.patch([bridge, left, tip], face.skin, head);
  shape.patch([left, right, tip], face.skin, head);

  for (const side of [-1, 1]) {
    /** A flat strip centered on one eye. A positive slant lifts its outer end. */
    const strip = (w: number, low: number, high: number, slant: number, out: number, color: number): void => {
      const x = side * 0.128;
      const lift = slant * side;
      shape.patch(
        [
          at(x - w, low - lift, out),
          at(x - w, high - lift, out),
          at(x + w, high + lift, out),
          at(x + w, low + lift, out),
        ],
        color,
        head,
      );
    };
    if (face.glasses === undefined) {
      strip(0.05, eyes - 0.036 * open, eyes + 0.03 * open, 0, 0.012, EYES);
    } else {
      strip(0.108, eyes - 0.09, eyes + 0.072, 0, 0.03, face.glasses);
      strip(0.082, eyes - 0.066, eyes + 0.05, 0, 0.034, LENS);
      strip(0.046, eyes - 0.036, eyes + 0.026, 0, 0.038, EYES);
    }
    strip(0.078, eyes + 0.1, eyes + 0.136, 0.006, 0.014, face.hair);
    shape.patch(
      [
        [side * 0.27 * h, f.chinY + 0.36 * h, f.neckZ + 0.02 * h],
        [side * (side > 0 ? 0.28 : 0.375) * h, f.chinY + 0.6 * h, f.neckZ + 0.05 * h],
        [side * (side > 0 ? 0.375 : 0.28) * h, f.chinY + 0.6 * h, f.neckZ + 0.05 * h],
      ],
      face.skin,
      head,
    );
  }
  if (face.moustache || face.beard) {
    shape.patch(
      [at(-0.135, 0.265, 0.012), at(-0.075, 0.335, 0.04), at(0.075, 0.335, 0.04), at(0.135, 0.265, 0.012)],
      face.hair,
      head,
    );
  }
  // The mouth is drawn wide open. Its bone squeezes it to a line and moves it, while the corners
  // stay on the face: with the line below them it is a smile, above them it is a frown.
  shape.patch(
    [
      at(-0.092, 0.24, 0.022),
      at(-0.045, 0.285, 0.022),
      at(0.045, 0.285, 0.022),
      at(0.092, 0.24, 0.022),
      at(0.05, 0.12, 0.022),
      at(-0.05, 0.12, 0.022),
    ],
    MOUTH,
    (corner) => on(corner === 0 || corner === 3 ? BONE.head : BONE.mouth),
  );
}

import type { Frame } from './frame.ts';
import { BONE } from './frame.ts';
import { HEAD, headRing } from './head.ts';
import type { Ring, Shape, Ties } from './shape.ts';
import { between, on } from './shape.ts';

export type Hair = 'bald' | 'crop' | 'side' | 'fringe' | 'curls' | 'bob' | 'long' | 'ponytail' | 'bun';
export type Hat = 'flatCap' | 'cap' | 'capBack' | 'beanie' | 'sunHat' | 'scarf' | 'towel' | 'headphones' | 'hood';

/** Faces of the head that hair and hoods leave free. */
const inFront = (face: number): boolean => face === 0 || face === 1 || face === 7;

export function addHair(shape: Shape, f: Frame, hair: Hair, color: number): void {
  const ring = (y: number, w: number, d: number, z: number, tilt = 0, shade = 1): Ring =>
    headRing(f, y, w, d, z, { tilt, shade });
  /** Hair on top of the head. The tilt puts the hairline higher in front than at the neck. */
  const cover = (low: number, tilt: number, volume: number): void =>
    shape.loft(
      [
        ring(low, 0.318 + volume * 0.5, 0.4 + volume * 0.5, 0.015, tilt, 0.8),
        ring(0.79, 0.336 + volume, 0.418 + volume, 0.015, tilt * 0.35),
        ring(0.98, 0.265 + volume, 0.33 + volume, 0.02, 0.02),
        ring(1.07 + volume * 0.6, 0.11 + volume, 0.15 + volume, 0.03),
      ],
      color,
      { ...HEAD, top: true },
    );
  /** Hair around the back and the sides, open toward the face. */
  const curtain = (low: number, w: number, d: number, ties: Ties): void =>
    shape.loft(
      [
        headRing(f, low, w * 0.92, d * 0.86, 0.09, { ties, shade: 0.7 }),
        headRing(f, 0.3, w, d, 0.05, { shade: 0.85 }),
        headRing(f, 0.74, 0.335, 0.42, 0.02),
      ],
      color,
      { ...HEAD, open: inFront, lined: true },
    );

  switch (hair) {
    case 'bald':
      shape.loft([ring(0.36, 0.32, 0.4, 0.02, 0.1, 0.8), ring(0.62, 0.33, 0.405, 0.02, 0.06)], color, {
        ...HEAD,
        open: inFront,
      });
      break;
    case 'crop':
      cover(0.55, 0.29, 0);
      break;
    case 'side':
      cover(0.55, 0.27, 0.025);
      // A wave of hair over the forehead.
      shape.loft(
        [ring(0.86, 0.3, 0.1, -0.3), ring(1.0, 0.25, 0.12, -0.25, 0.02), ring(1.12, 0.1, 0.1, -0.14)],
        color,
        { sides: 5, top: true, bottom: true },
      );
      break;
    case 'fringe':
      cover(0.5, 0.2, 0.012);
      break;
    case 'curls':
      cover(0.52, 0.24, 0.07);
      break;
    case 'bob':
      cover(0.52, 0.24, 0.018);
      curtain(0.04, 0.37, 0.4, on(BONE.head));
      break;
    case 'long':
      cover(0.54, 0.27, 0.015);
      // The ends rest on the shoulders and only half follow the head.
      curtain(-0.45, 0.37, 0.36, between(BONE.head, BONE.chest, 0.5));
      break;
    case 'ponytail':
      cover(0.55, 0.3, 0);
      shape.loft([ring(0.2, 0.05, 0.05, 0.62), ring(0.62, 0.12, 0.11, 0.6), ring(0.92, 0.07, 0.08, 0.44)], color, {
        sides: 5,
        top: true,
        bottom: true,
      });
      break;
    case 'bun':
      cover(0.54, 0.3, 0.004);
      shape.loft([ring(0.96, 0.08, 0.08, 0.2), ring(1.09, 0.155, 0.155, 0.2), ring(1.24, 0.07, 0.07, 0.2)], color, {
        sides: 6,
        top: true,
      });
      break;
  }
}

export function addHat(shape: Shape, f: Frame, hat: Hat, color: number): void {
  const ring = (y: number, w: number, d: number, z: number, tilt = 0, shade = 1): Ring =>
    headRing(f, y, w, d, z, { tilt, shade });
  const dome = (rings: Ring[]): void => shape.loft(rings, color, { ...HEAD, top: true });

  switch (hat) {
    case 'flatCap':
      dome([
        ring(0.78, 0.335, 0.42, 0.015, 0.02, 0.8),
        ring(0.9, 0.38, 0.47, -0.02),
        ring(1.05, 0.26, 0.34, 0.02, -0.03),
      ]);
      shape.loft([ring(0.77, 0.24, 0.13, -0.43, -0.03, 0.7), ring(0.85, 0.26, 0.12, -0.38, 0, 0.9)], color, {
        sides: 6,
        top: true,
        bottom: true,
      });
      break;
    case 'cap':
    case 'capBack': {
      const front = hat === 'cap' ? 1 : -1;
      dome([
        ring(0.74, 0.338, 0.42, 0.012, 0.04 * front, 0.85),
        ring(0.94, 0.325, 0.4, 0.015),
        ring(1.08, 0.18, 0.24, 0.02),
      ]);
      shape.loft(
        [
          ring(0.735, 0.22, 0.2, -0.46 * front, -0.05 * front, 0.65),
          ring(0.78, 0.235, 0.2, -0.45 * front, -0.05 * front, 0.95),
        ],
        color,
        { sides: 6, top: true, bottom: true },
      );
      break;
    }
    case 'beanie':
      dome([
        ring(0.62, 0.35, 0.435, 0.02, 0.1, 0.75),
        ring(0.8, 0.352, 0.438, 0.02, 0.06, 0.8),
        ring(1.05, 0.28, 0.35, 0.04),
        ring(1.2, 0.11, 0.14, 0.08),
      ]);
      break;
    case 'sunHat':
      dome([
        ring(0.7, 0.58, 0.66, 0.01, 0.02, 0.65),
        ring(0.79, 0.34, 0.425, 0.012, 0.02, 0.85),
        ring(1.02, 0.29, 0.37, 0.015),
        ring(1.1, 0.15, 0.2, 0.015),
      ]);
      break;
    case 'scarf':
      shape.loft(
        [
          ring(-0.06, 0.25, 0.27, -0.02, -0.02, 0.7),
          ring(0.3, 0.335, 0.385, 0.01, 0, 0.85),
          ring(0.66, 0.35, 0.43, 0.02, 0.06),
          ring(0.92, 0.3, 0.38, 0.03),
          ring(1.06, 0.13, 0.18, 0.05),
        ],
        color,
        { ...HEAD, lined: true, top: true, open: (face, band) => face === 0 && band <= 1 },
      );
      break;
    case 'towel':
      dome([
        ring(0.62, 0.34, 0.42, 0.02, 0.17, 0.85),
        ring(0.92, 0.4, 0.47, 0.03, 0.06),
        ring(1.2, 0.33, 0.36, 0.05),
        ring(1.4, 0.14, 0.16, 0.12),
      ]);
      break;
    case 'headphones':
      addHeadphones(shape, f, color);
      break;
    case 'hood':
      shape.loft(
        [
          headRing(f, -0.12, 0.36, 0.38, 0.06, { shade: 0.75, ties: between(BONE.head, BONE.chest, 0.6) }),
          ring(0.3, 0.4, 0.46, 0.03),
          ring(0.78, 0.4, 0.5, 0.02, 0.06),
          ring(1.04, 0.27, 0.36, 0.05, 0.04),
          ring(1.13, 0.1, 0.14, 0.1),
        ],
        color,
        { ...HEAD, lined: true, top: true, open: (face, band) => face === 0 && band <= 1 },
      );
      break;
  }
}

function addHeadphones(shape: Shape, f: Frame, color: number): void {
  const band = [headRing(f, 0.98, 0.33, 0.06, 0), headRing(f, 1.1, 0.23, 0.06, 0), headRing(f, 1.14, 0.08, 0.06, 0)];
  shape.loft(band, color, { sides: 4, top: true });
  for (const side of [-1, 1]) {
    const cup = (y: number, w: number, d: number, x: number): Ring => ({
      ...headRing(f, y, w, d, 0.03),
      x: side * x * f.head,
    });
    shape.loft([cup(0.36, 0.05, 0.1, 0.34), cup(0.62, 0.06, 0.12, 0.34), cup(0.98, 0.02, 0.05, 0.31)], color, {
      sides: 6,
      bottom: true,
    });
  }
}

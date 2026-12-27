import type { Faces } from './faces.ts';
import { shade } from './faces.ts';

/** Where the sun of the picture stands on the wall, and its size. */
const SUN = { up: 10.4, radius: 2 };
/** One ray for every floor of the tall blocks. */
const RAYS = 11;
/** Layers of paint lie this far apart, so they do not flicker in the distance. */
const COAT = 0.03;
const SUN_PAINT = 0xb58440;
const SKIN = 0x8a5a45;

/** Fingers from the thumb on, each a tapering strip from its root to its tip. */
const FINGERS: readonly (readonly [root: number, foot: number, tip: number, top: number, wide: number])[] = [
  [-1.02, 4.75, -2.75, 6.35, 0.62],
  [-0.98, 6.2, -1.62, 8.35, 0.54],
  [-0.34, 6.4, -0.5, 8.8, 0.56],
  [0.32, 6.4, 0.56, 8.75, 0.54],
  [0.95, 6.15, 1.62, 8.1, 0.48],
];

/**
 * The painting on the blind end wall: a hand that lets go of the sun, or of a
 * ball. Faded, so it stays behind the game. The wall is centered on 0.
 */
export function mural(f: Faces, wall: number, half: number, top: number): void {
  const sky = shade(wall, 0.86);
  f.rect(-half + 0.5, 0.6, half - 0.5, top - 0.5, COAT, sky);
  for (let i = 0; i < RAYS; i++) {
    // They fan out over the top and leave the lower side to the hand.
    const a = Math.PI * (-0.2 + (1.4 * i) / (RAYS - 1));
    const near = SUN.radius + 0.5;
    const far = near + (i % 2 ? 1.35 : 2.1);
    const spread = i % 2 ? 0.05 : 0.085;
    const at = (angle: number, r: number): [number, number, number] => [Math.cos(angle) * r, SUN.up + Math.sin(angle) * r, COAT * 2];
    f.quad(at(a - spread, near), at(a - spread * 0.55, far), at(a + spread * 0.55, far), at(a + spread, near), shade(SUN_PAINT, i % 2 ? 0.86 : 0.96));
  }
  const corners = 10;
  for (let i = 0; i < corners; i++) {
    const [a, b] = [(i / corners) * Math.PI * 2, ((i + 1) / corners) * Math.PI * 2];
    const rim = (angle: number): [number, number, number] => [Math.cos(angle) * SUN.radius, SUN.up + Math.sin(angle) * SUN.radius, COAT * 2];
    f.tri([0, SUN.up, COAT * 2], rim(a), rim(b), shade(SUN_PAINT, 1 + (i % 3) * 0.05));
  }
  const skin = COAT * 3;
  f.quad([-1.3, 0.6, skin], [1.3, 0.6, skin], [0.72, 3.9, skin], [-0.72, 3.9, skin], shade(SKIN, 0.92));
  f.quad([-0.72, 3.9, skin], [0.72, 3.9, skin], [1.24, 5, skin], [-1.24, 4.8, skin], SKIN);
  f.quad([-1.24, 4.8, skin], [1.24, 5, skin], [1.2, 6.45, skin], [-1.24, 6.45, skin], shade(SKIN, 1.04));
  for (const [root, foot, tip, end, wide] of FINGERS) {
    f.quad([root - wide / 2, foot, skin * 1.3], [root + wide / 2, foot, skin * 1.3], [tip + wide * 0.36, end, skin * 1.3], [tip - wide * 0.36, end, skin * 1.3], shade(SKIN, 1.08));
  }
}

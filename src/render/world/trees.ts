import type { BufferGeometry } from 'three';
import { BufferAttribute, BufferGeometry as Geometry, Color } from 'three';
import type { Rng } from '../../sim/rng.ts';
import { merge, tube } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import { loosen } from './breeze.ts';
import { bar } from './shapes.ts';

/** How far the top of a tall tree leans, in meters, and how fast it rocks. */
const LEAN = 0.34;
const ROCK = 0.95;

interface Tree {
  x: number;
  z: number;
  height: number;
  /** Lower trunk painted white, as people do in spring against sun and bugs. */
  whitewash?: boolean;
}

const leaf = new Color();

type Profile = readonly (readonly [height: number, radius: number])[];

/**
 * A leafy body: rings of loose corners around a slightly bent axis, closed at
 * both ends. `profile` lists height and radius as shares of the whole, `rough`
 * is how ragged it is, and `light` makes it lighter or darker than the palette.
 */
function crown(
  rng: Rng,
  profile: Profile,
  sides: number,
  height: number,
  radius: number,
  rough: number,
  at: { x: number; y: number; z: number; leanX?: number; leanZ?: number },
  light = 1,
): BufferGeometry {
  const rings = profile.map(([h, r], k) =>
    Array.from({ length: sides }, (_, i) => {
      const a = ((i + (k % 2) * 0.5 + rng.range(-0.16, 0.16)) / sides) * Math.PI * 2;
      const wide = r * radius * (1 + rng.range(-rough, rough));
      const up = (h + (r > 0 ? rng.range(-0.03, 0.03) : 0)) * height;
      return [
        at.x + Math.cos(a) * wide + (at.leanX ?? 0) * h * height,
        at.y + up,
        at.z + Math.sin(a) * wide + (at.leanZ ?? 0) * h * height,
      ] as const;
    }),
  );
  const position: number[] = [];
  const colors: number[] = [];
  const low = new Color(PALETTE.leafDark).multiplyScalar(light);
  const high = new Color(PALETTE.leaf).multiplyScalar(light);
  const face = (...p: (readonly [number, number, number])[]): void => {
    const h = (p[0][1] + p[1][1] + p[2][1]) / 3;
    leaf.lerpColors(low, high, Math.min(1, Math.max(0, (h - at.y) / height))).multiplyScalar(1 + rng.range(-0.16, 0.16));
    for (const q of p) {
      position.push(...q);
      colors.push(leaf.r, leaf.g, leaf.b);
    }
  };
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const [a, b] = [rings[k], rings[k + 1]];
      if (k % 2) {
        if (profile[k][1] > 0) face(a[i], b[j], a[j]);
        if (profile[k + 1][1] > 0) face(a[i], b[i], b[j]);
      } else {
        if (profile[k][1] > 0) face(a[i], b[i], a[j]);
        if (profile[k + 1][1] > 0) face(a[j], b[i], b[j]);
      }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.computeVertexNormals();
  g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  return g;
}

const SPINDLE = [[0, 0.16], [0.07, 0.5], [0.22, 0.82], [0.42, 1], [0.63, 0.84], [0.82, 0.5], [1, 0]] as const;
const PLUME = [[0, 0], [0.26, 0.92], [0.55, 0.78], [1, 0]] as const;
const TUFT = [[0, 0], [0.16, 0.68], [0.46, 1], [0.76, 0.76], [1, 0]] as const;

function trunk(t: Tree, height: number, foot: number, head: number): BufferGeometry[] {
  const parts = [tube(head, foot, height, 6, PALETTE.bark, { x: t.x, y: height / 2, z: t.z }, 0.12)];
  if (t.whitewash) parts.push(tube(foot * 0.97, foot * 1.12, 1.25, 6, 0xcfc4ae, { x: t.x, y: 0.62, z: t.z }, 0.05));
  return parts;
}

/** A Lombardy poplar: a slim body, and plumes that all reach up and break its outline. */
export function poplar(rng: Rng, t: Tree): BufferGeometry {
  const { x, z, height: h } = t;
  const start = h * 0.12;
  const wide = h * 0.058;
  const parts = trunk(t, h * 0.3, h * 0.016, h * 0.011);
  parts.push(crown(rng, SPINDLE, 7, h - start, wide, 0.2, { x, y: start, z }));
  const plumes = 11;
  for (let i = 0; i < plumes; i++) {
    // Around the tree in a loose spiral, from the skirt to the shoulder.
    const k = i / (plumes - 1);
    const a = i * 2.4 + rng.range(-0.3, 0.3);
    const up = start + h * (0.02 + k * 0.56);
    const girth = wide * (0.5 + 0.62 * Math.sin(Math.PI * (0.2 + k * 0.62)));
    const out = girth * rng.range(0.72, 0.95);
    const lean = rng.range(0.01, 0.07);
    parts.push(
      crown(rng, PLUME, 5, h * rng.range(0.17, 0.26), wide * rng.range(0.34, 0.5), 0.18, { x: x + Math.cos(a) * out, y: up, z: z + Math.sin(a) * out, leanX: Math.cos(a) * lean, leanZ: Math.sin(a) * lean }, rng.range(1, 1.4)),
    );
  }
  return loosen(merge(parts), (_x, y) => LEAN * (h / 18) * Math.max(0, y / h) ** 2, rng.range(0, 6), ROCK * rng.range(0.85, 1.15));
}

/**
 * A chestnut or linden: tufts of leaves packed around a round crown, with a
 * bough showing here and there. `tufts` sets how finely it is built.
 */
export function roundTree(rng: Rng, t: Tree, tufts = 9): BufferGeometry {
  const { x, z, height: h } = t;
  const wide = h * 0.36;
  const middle = h * 0.62;
  const parts = trunk(t, h * 0.56, h * 0.032, h * 0.018);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + rng.range(-0.3, 0.3);
    parts.push(bar([x, h * 0.3, z], [x + Math.cos(a) * wide * 0.6, h * 0.56, z + Math.sin(a) * wide * 0.6], h * 0.012, 4, PALETTE.bark));
  }
  parts.push(crown(rng, TUFT, 8, h * 0.6, wide * 0.84, 0.1, { x, y: h * 0.34, z }, 0.9));
  for (let i = 0; i < tufts; i++) {
    // Spread evenly over the ball, then flattened underneath.
    const v = 1 - (2 * (i + 0.5)) / tufts;
    const ring = Math.sqrt(1 - v * v);
    const a = i * 2.4 + rng.range(-0.25, 0.25);
    const size = wide * rng.range(0.42, 0.56);
    const out = wide * 0.66;
    const py = middle + v * h * (v > 0 ? 0.2 : 0.13);
    parts.push(
      crown(rng, TUFT, 6, size * 1.5, size, 0.16, { x: x + Math.cos(a) * ring * out, y: py - size * 0.7, z: z + Math.sin(a) * ring * out }, 1.12 + v * 0.36),
    );
  }
  return loosen(merge(parts), (_x, y) => 0.1 * Math.max(0, y / h) ** 2, rng.range(0, 6), 1.2);
}

/** A low bush for the front gardens. */
export function bush(rng: Rng, x: number, z: number, size: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const s = size * rng.range(0.6, 1);
    parts.push(crown(rng, TUFT, 6, s * 1.4, s, 0.16, { x: x + rng.range(-0.4, 0.4) * size, y: -0.25 * s, z: z + rng.range(-0.8, 0.8) * size }));
  }
  return loosen(merge(parts), (_x, y) => 0.02 * Math.max(0, y), rng.range(0, 6), 1.6);
}

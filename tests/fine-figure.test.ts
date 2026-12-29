import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { BONE, limbBone } from '../src/render/characters/bones.ts';
import { bodyOf } from '../src/render/characters/shape/body.ts';
import { OUTFITS } from '../src/render/characters/shape/outfits.ts';
import type { Look } from '../src/render/characters/shape/outfits.ts';

/** More than this for one player would be felt on a phone. */
const MOST_TRIANGLES = 22_000;

/**
 * Centimeters, from slim to very strong people of 1.92 m: around the neck,
 * across the shoulders, and around the forearm, the wrist, the knee and the calf.
 */
const HUMAN = {
  neck: [33, 47],
  shoulders: [46, 56],
  forearm: [23, 38],
  wrist: [15, 19],
  knee: [33, 47],
  calf: [30, 46],
} as const;

type Point = readonly [x: number, z: number];

/** Tape measure: around everything these bones carry at one height, in centimeters. */
function around(body: BufferGeometry, y: number, bones: readonly number[]): number {
  const at = body.getAttribute('position');
  const bone = body.getAttribute('skinIndex');
  const cut: Point[] = [];
  for (let i = 0; i < at.count; i++) {
    const j = i % 3 === 2 ? i - 2 : i + 1;
    if (!bones.includes(bone.getX(i)) || !bones.includes(bone.getX(j))) continue;
    const t = (y - at.getY(i)) / (at.getY(j) - at.getY(i));
    if (!(t >= 0 && t <= 1)) continue;
    cut.push([at.getX(i) + (at.getX(j) - at.getX(i)) * t, at.getZ(i) + (at.getZ(j) - at.getZ(i)) * t]);
  }
  cut.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (points: Point[]): Point[] => {
    const hull: Point[] = [];
    for (const p of points) {
      for (; hull.length > 1; hull.pop()) {
        const [a, b] = hull.slice(-2);
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
      }
      hull.push(p);
    }
    return hull.slice(0, -1);
  };
  const tape = [...half(cut), ...half([...cut].reverse())];
  return 100 * tape.reduce((sum, p, i) => sum + Math.hypot(p[0] - tape[(i + 1) % tape.length][0], p[1] - tape[(i + 1) % tape.length][1]), 0);
}

function acrossShoulders(body: BufferGeometry): number {
  const at = body.getAttribute('position');
  let most = 0;
  for (let i = 0; i < at.count; i++) if (at.getY(i) > 1.4 && at.getY(i) < 1.6) most = Math.max(most, at.getX(i));
  return most * 200;
}

describe('the finer figure', () => {
  for (const look of (Object.keys(OUTFITS) as Look[]).filter((l) => OUTFITS[l].fine)) {
    const fine = bodyOf(OUTFITS[look]);
    const simple = bodyOf({ ...OUTFITS[look], fine: false });

    it(`${look}: every corner is sound and hangs on its bones`, () => {
      const at = fine.getAttribute('position');
      const normal = fine.getAttribute('normal');
      const share = fine.getAttribute('skinWeight');
      let worst = 0;
      for (let i = 0; i < at.count; i++) {
        const size = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        const sum = share.getX(i) + share.getY(i) + share.getZ(i) + share.getW(i);
        const off = Math.max(Math.abs(size - 1), Math.abs(sum - 1));
        worst = Number.isFinite(at.getX(i) + at.getY(i) + at.getZ(i) + off) ? Math.max(worst, off) : Infinity;
      }
      expect(worst).toBeLessThan(1e-3);
    });

    it(`${look}: stays as big as the simple one and light enough`, () => {
      fine.computeBoundingBox();
      simple.computeBoundingBox();
      for (const end of ['min', 'max'] as const) {
        expect(fine.boundingBox![end].distanceTo(simple.boundingBox![end])).toBeLessThan(0.04);
      }
      expect(fine.getAttribute('position').count / 3).toBeLessThan(MOST_TRIANGLES);
    });

    it(`${look}: has the proportions of a person`, () => {
      const [arm, leg] = [
        ['upperArm', 'elbow', 'forearm', 'wrist', 'hand'] as const,
        ['thigh', 'knee', 'shin', 'foot'] as const,
      ].map((names) => names.map((name) => limbBone(1, name)));
      const sizes = {
        neck: around(fine, 1.675, [BONE.neck]),
        shoulders: acrossShoulders(fine),
        forearm: around(fine, 1.2, arm),
        wrist: around(fine, 0.985, arm),
        knee: around(fine, 0.53, leg),
        calf: around(fine, 0.4, leg),
      };
      for (const part of Object.keys(HUMAN) as (keyof typeof HUMAN)[]) {
        expect(sizes[part], part).toBeGreaterThan(HUMAN[part][0]);
        expect(sizes[part], part).toBeLessThan(HUMAN[part][1]);
      }
    });
  }
});

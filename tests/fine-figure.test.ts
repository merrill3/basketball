import { describe, expect, it } from 'vitest';
import { bodyOf } from '../src/render/characters/shape/body.ts';
import { OUTFITS } from '../src/render/characters/shape/outfits.ts';
import type { Look } from '../src/render/characters/shape/outfits.ts';

/** More than this for one player would be felt on a phone. */
const MOST_TRIANGLES = 22_000;

describe('the finer figure', () => {
  // Not only the outfit that is on trial: sleeves, knee pads, braids and beards have to survive it too.
  for (const look of Object.keys(OUTFITS) as Look[]) {
    const fine = bodyOf({ ...OUTFITS[look], fine: true });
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
        expect(fine.boundingBox![end].distanceTo(simple.boundingBox![end])).toBeLessThan(0.03);
      }
      expect(fine.getAttribute('position').count / 3).toBeLessThan(MOST_TRIANGLES);
    });
  }
});

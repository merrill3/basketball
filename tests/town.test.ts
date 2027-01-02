import { describe, expect, it } from 'vitest';
import { IN_SIGHT } from '../src/render/world/town.ts';
import { wholeTown } from '../src/render/world/town/around.ts';
import { buildTown, FLOOR } from '../src/render/world/town/build.ts';
import type { At, House, TownPlan } from '../src/render/world/town/plan.ts';
import { along, inside, lineOf, outline, seenAt, WIDE } from '../src/render/world/town/plan.ts';
import { TOWER } from '../src/render/world/tower.ts';

const WHOLE = wholeTown(IN_SIGHT);
const ringOf = (h: House): At[] => { const { left, right } = outline(h); return [...left, ...[...right].reverse()]; };
const apart = ([ax, az]: At, [bx, bz]: At): number => Math.hypot(ax - bx, az - bz);
const toEdge = (q: At, a: At, b: At): number => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz)));
  return apart(q, [a[0] + dx * t, a[1] + dz * t]);
};
/** Meters from a spot to a house, 0 inside it. */
const toHouse = (q: At, ring: At[]): number => (inside(ring, q) ? 0 : Math.min(...ring.map((a, i) => toEdge(q, a, ring[(i + 1) % ring.length]))));
const middle = (ring: At[]): At => [ring.reduce((sum, q) => sum + q[0], 0) / ring.length, ring.reduce((sum, q) => sum + q[1], 0) / ring.length];
const name = (ring: At[]): string => middle(ring).map(Math.round).join(',');
const size = (ring: At[]): number => { const m = middle(ring); return Math.max(...ring.map((q) => apart(q, m))); };
const roads = (plan: TownPlan) => plan.streets.filter((q) => q.kind !== 'path' || q.over).map((q) => ({ half: (q.wide ?? WIDE[q.kind]) / 2 + (q.kind === 'street' || q.kind === 'avenue' ? 1.5 : 0), points: along(lineOf(q), 2, 0).map(({ at }) => at) }));

describe('the town', () => {
  const rings = WHOLE.houses.map(ringOf);

  it('has no house on a road', () => {
    const wrong: string[] = [];
    for (const ring of rings) for (const { half, points } of roads(WHOLE)) {
      const near = points.filter((q) => apart(q, middle(ring)) < size(ring) + half + 2 && toHouse(q, ring) < half);
      if (near.length) wrong.push(`${name(ring)} at ${near[0].map(Math.round).join(',')}`);
    }
    expect(wrong).toEqual([]);
  });

  it('leaves room between two houses', () => {
    const wrong: string[] = [];
    rings.forEach((a, i) => rings.slice(i + 1).forEach((b, k) => {
      if (WHOLE.houses[i].joins || WHOLE.houses[i + 1 + k].joins || apart(middle(a), middle(b)) > size(a) + size(b) + 4) return;
      const points = (ring: At[]): At[] => along([...ring, ring[0]], 2, 0).map(({ at }) => at);
      if (Math.min(...points(a).map((q) => toHouse(q, b))) < 4) wrong.push(`${name(a)} and ${name(b)}`);
    }));
    expect(wrong).toEqual([]);
  });

  it('has nothing standing in the water, and no tree in a house', () => {
    const water = WHOLE.patches.filter((p) => p.what === 'water').map((p) => p.ring);
    const wet = (q: At): boolean => water.some((ring) => inside(ring, q));
    expect(rings.filter((ring) => along([...ring, ring[0]], 2, 0).some(({ at }) => wet(at))).map(name)).toEqual([]);
    expect(WHOLE.trees.filter(({ at }) => wet(at) || rings.some((ring) => inside(ring, at))).map(({ at }) => at)).toEqual([]);
    expect(WHOLE.things.filter(({ at }) => wet(at) || rings.some((ring) => toHouse(at, ring) < 2)).map(({ what, at }) => [what, ...at.map(Math.round)])).toEqual([]);
  });

  it('ends no street in the grass', () => {
    const all = WHOLE.streets.filter((q) => q.kind !== 'path').map((q) => ({ q, line: lineOf(q) }));
    const lost: string[] = [];
    for (const { q, line } of all) {
      if (q.kind === 'lane') continue;
      for (const end of [line[0], line[line.length - 1]]) {
        // Our own cross street is part of the yard's ground, and far out the town goes on past the edge of every picture.
        const own = Math.abs(end[1] + 62) < 5 && Math.abs(end[0]) <= 50;
        if (own || Math.hypot(end[0], end[1] + 80) > 440) continue;
        if (!WHOLE.streets.some((o) => o !== q && along(lineOf(o), 2, 0).some(({ at }) => apart(at, end) < (o.wide ?? WIDE[o.kind]) / 2 + 3))) lost.push(end.map(Math.round).join(','));
      }
    }
    expect(lost).toEqual([]);
  });

  it('stays below the two towers that keep score', () => {
    const top = Math.atan2(TOWER.base + TOWER.floors * TOWER.floorHeight - 4.3, 14 - TOWER.z);
    for (const h of IN_SIGHT.houses) {
      const at = middle(ringOf(h));
      const { turn, away } = seenAt(...at);
      if (Math.abs(turn) > 24) continue;
      const roof = Math.atan2(IN_SIGHT.hill(...at) + h.floors * FLOOR + (h.roof === undefined ? 1 : 3) - 4.3, away);
      expect(roof, `the house at ${name(ringOf(h))}`).toBeLessThan(top * (Math.abs(turn) < 10 ? 0.75 : 0.84));
    }
  });

  it('has everything that a camera can see, and loads nothing else', () => {
    // Measured over whole games and practice rounds (tools/lab/yard/looks.cjs): how far to the side the camera goes, and how wide it sees
    // from there. Our own two old blocks hide a part of it: their corners.
    const LEFT: [At, At] = [[-28, -9], [-28, -45]];
    const RIGHT: [At, At] = [[28, -24], [28, -60]];
    const turn = (x: number, [px, pz]: At): number => Math.atan2(px - x, 14.5 - pz);
    const sees = (q: At): boolean => [-11.3, -8, -4, 0, 4, 8, 11.3].some((x) => {
      const t = turn(x, q);
      const aim = -Math.atan2(0.7 * x, 12);
      if (q[1] > 14 || Math.abs(t - aim) > 0.67) return false;
      return ![LEFT, RIGHT].some(([near, far]) => { const [a, b] = [turn(x, near), turn(x, far)]; return t > Math.min(a, b) && t < Math.max(a, b); });
    });
    // The hill has a crest, and hides what stands behind it lower than that. Seen from the highest place the camera goes to, 6.1 m up.
    const up = (height: number, away: number): number => Math.atan2(height - 6.1, away);
    const behindTheCrest = (h: House): boolean => {
      const at = middle(ringOf(h));
      const { away } = seenAt(...at);
      const ground = (share: number): number => up(IN_SIGHT.hill(at[0] * share, 14 + (at[1] - 14) * share), away * share);
      const crest = Math.max(...Array.from({ length: 60 }, (_, i) => ground((i + 1) / 60)));
      return up(IN_SIGHT.hill(...at) + h.floors * FLOOR + (h.roof === undefined ? 1 : 3), away) < crest;
    };
    const more = WHOLE.houses.slice(IN_SIGHT.houses.length).filter((h) => !behindTheCrest(h)).map(ringOf);
    expect(more.filter((ring) => along([...ring, ring[0]], 2, 0).some(({ at }) => sees(at))).map(name)).toEqual([]);
    // The yard as a whole has to stay under 209,000 triangles in play, and everything but the town takes about 175,000.
    expect(buildTown(IN_SIGHT).position.length / 9).toBeLessThan(9000);
  });
});

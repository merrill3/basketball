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

  it('leads no footpath through a house or into the water', () => {
    const closed = [...rings, ...WHOLE.patches.filter((p) => p.what === 'water').map((p) => p.ring)];
    const wrong = WHOLE.streets.filter((q) => q.kind === 'path' && !q.over).flatMap((q) => {
      const points = along(lineOf(q), 2, 0).map(({ at }) => at);
      // Its two ends may stand at a door.
      return points.slice(2, -2).filter((at) => closed.some((ring) => inside(ring, at))).slice(0, 1);
    });
    expect(wrong.map((at) => at.map(Math.round))).toEqual([]);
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

  it('has everything that a camera can see in play', () => {
    // Where the camera goes and how far it looks, measured over whole games and practice rounds on a phone of 22:9, wider than any we know of
    // (tools/lab/yard/looks.cjs <url> 880 360). By how far it stands from the middle: nearest and farthest z, how high, and the edges of the
    // picture in degrees, across the court and outward.
    const SEATS: [number, number, number, number, number, number][] = [
      [0, 8.4, 27, 7.5, 52.4, 51.7], [2, 8.4, 24.4, 7, 55.7, 50], [4, 10, 21.9, 6, 63.5, 38], [6, 10.2, 19.4, 5.6, 69.5, 36.7],
      [8, 10.5, 16.3, 4.7, 74.9, 27.1], [10, 11.1, 14.6, 4.4, 75.5, 15.6], [12, 12.9, 14.6, 4.2, 75.9, 9.3],
    ];
    // Our own two old blocks stand in the way: their corners.
    const LEFT: At[] = [[-28, -9], [-28, -45], [-40, -9]];
    const RIGHT: At[] = [[28, -24], [28, -55], [40, -24]];
    const spots = SEATS.flatMap(([x, near, far, high, across, outward]) => [near, (near + far) / 2, far].flatMap((z) => [
      { x: -x, z, high, left: -outward, right: across }, { x, z, high, left: -across, right: outward },
    ]));
    const sees = ([px, pz]: At, tall: number): boolean => spots.some(({ x, z, high, left, right }) => {
      const turn = ([ax, az]: At): number => (Math.atan2(ax - x, z - az) * 180) / Math.PI;
      const t = turn([px, pz]);
      if (t < left || t > right) return false;
      for (const block of [LEFT, RIGHT]) {
        const turns = block.map(turn);
        if (t > Math.min(...turns) && t < Math.max(...turns) && Math.hypot(px - x, pz - z) > 32) return false;
      }
      // The hill has a crest, and hides what stands behind it lower than that.
      const up = (share: number, more = 0): number => (IN_SIGHT.hill(x + (px - x) * share, z + (pz - z) * share) + more - high) / share;
      const top = up(1, tall);
      for (let i = 1; i < 60; i++) if (up(i / 60) > top + 1e-6) return false;
      return true;
    });
    const wrong: string[] = [];
    const ask = (what: string, points: readonly At[], tall: number): void => {
      // Nearer than that lies the yard's own ground, and the painted map ends where the air has taken every color.
      const seen = points.find((q) => { const { away } = seenAt(...q); return away > 84 && away < 560 && sees(q, tall); });
      if (seen) wrong.push(`${what} at ${seen.map(Math.round).join(',')}`);
    };
    const walk = (line: readonly At[]): At[] => along(line, 4, 0).map(({ at }) => at);
    const rest = <T>(all: readonly T[], loaded: readonly T[]): T[] => all.filter((one) => !loaded.includes(one));
    for (const h of rest(WHOLE.houses, IN_SIGHT.houses)) ask('a house', walk([...ringOf(h), ringOf(h)[0]]), h.floors * FLOOR + (h.roof === undefined ? 1 : 3));
    for (const q of rest(WHOLE.streets, IN_SIGHT.streets)) ask(q.kind, walk(lineOf(q)), 0);
    for (const p of rest(WHOLE.patches, IN_SIGHT.patches)) ask(p.what, walk([...p.ring, p.ring[0]]), 0);
    for (const w of rest(WHOLE.woods, IN_SIGHT.woods)) ask('a wood', walk([...w.ring, w.ring[0]]), 7);
    for (const t of rest(WHOLE.trees, IN_SIGHT.trees)) ask('a tree', [t.at], t.flat ? 0 : 7);
    for (const t of rest(WHOLE.things, IN_SIGHT.things)) ask(t.what, [t.at], t.flat ? 0 : 3);
    expect(wrong).toEqual([]);
  });

  it('stays small', () => {
    // The yard as a whole has to stay under 209,000 triangles in play, and everything but the town takes about 175,000.
    expect(buildTown(IN_SIGHT).position.length / 9).toBeLessThan(9000);
  });
});

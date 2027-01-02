import type { Rng } from '../../../sim/rng.ts';
import type { Shapes } from './build.ts';

/**
 * A town written down the way a surveyor would: streets, houses, yards, trees. Meters from the hoop; x to the right, z toward the camera,
 * so what the court sees of it has mostly a negative z. The map on the ground and the houses are both made from this.
 */
export type At = readonly [x: number, z: number];

export interface Street {
  kind: 'avenue' | 'street' | 'lane' | 'path';
  line: readonly At[];
  /** Curb to curb. Left out: 13, 8, 4.5 and 2 meters. */
  wide?: number;
  /** Goes round its corners in a bow. */
  bends?: boolean;
  /** Meters between two lamps, two trees and two parked cars. Left out: none. */
  lamps?: number;
  trees?: number;
  cars?: number;
  poplars?: boolean;
  /** Older than the others: they end at it. */
  over?: boolean;
}

export interface House {
  /** Its middle line: two points for a slab, more for a house bent around its yard. */
  line: readonly At[];
  deep?: number;
  floors: number;
  wall: number;
  /** Paint on its bare ends. */
  end?: number;
  /** Color of a pitched roof. Left out: a flat one. */
  roof?: number;
  /** Shops on the ground floor. */
  shops?: boolean;
  /** Built onto its neighbor on purpose, as the wings of a school. */
  joins?: boolean;
}

export interface Patch {
  ring: readonly At[];
  what: 'grass' | 'meadow' | 'paving' | 'sand' | 'plots' | 'wood' | 'water';
}

export interface Thing {
  what: 'court' | 'playground' | 'garages' | 'parking' | 'chimney' | 'watertower' | 'stalls' | 'stop';
  at: At;
  /** Degrees; 0 looks at the court. */
  turn?: number;
  long?: number;
  color?: number;
  /** Shines at night. */
  lit?: boolean;
  /** Only painted on the ground, for places the court never looks at. */
  flat?: boolean;
  /** What a playground is: swings on sand, a little football pitch, or a round place with benches. Left out: one after the other. */
  sort?: 0 | 1 | 2;
}

/** A flat one is only painted, where a crown would hide behind something anyway. */
export interface Tree { at: At; size: number; tall?: number; poplar?: boolean; flat?: boolean }
/** A way in a yard: for feet, or wide enough for a car. */
export interface Way { line: readonly At[]; wide: number }
export const FEET = 1.7;
const DRIVE = 3.4;
export interface Wood { ring: readonly At[]; gap: number; size: number }

export interface TownPlan {
  /** Height of the land. 0 as far as the two towers. */
  hill: (x: number, z: number) => number;
  streets: Street[];
  houses: House[];
  patches: Patch[];
  things: Thing[];
  trees: Tree[];
  woods: Wood[];
  /** Anything the kit has no word for, built by hand with `s.box`, `s.quad`, `s.tri`. */
  extra?: (s: Shapes, rng: Rng) => void;
}

export const WIDE = { avenue: 13, street: 8, lane: 4.5, path: 2 };
/** Where the camera stands, more or less. What looks away from here is never seen and never built. */
export const EYE: At = [0, 14];

const RAD = Math.PI / 180;

/** A system of its own inside the town: `ahead` along `turn` (degrees, 0 is straight away from the court), `right` of that line. */
export const frame = (from: At, turn: number) => (right: number, ahead: number): At => {
  const [s, c] = [Math.sin(turn * RAD), Math.cos(turn * RAD)];
  return [from[0] + right * c + ahead * s, from[1] + right * s - ahead * c];
};

/** The same line with its corners rounded. */
export function rounded(line: readonly At[], steps = 7): At[] {
  const out: At[] = [line[0]];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b, c, d] = [line[Math.max(0, i - 1)], line[i], line[i + 1], line[Math.min(line.length - 1, i + 2)]];
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const at = (j: 0 | 1): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  return out;
}

export const lineOf = (s: Street): readonly At[] => (s.bends ? rounded(s.line) : s.line);

/** Every `gap` meters along a line: where, and which way it runs. */
export function along(line: readonly At[], gap: number, from = gap / 2): { at: At; way: At }[] {
  const out: { at: At; way: At }[] = [];
  let next = from;
  let gone = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 1e-6) continue;
    const way: At = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    while (next <= gone + long) {
      const k = next - gone;
      out.push({ at: [a[0] + way[0] * k, a[1] + way[1] * k], way });
      next += gap;
    }
    gone += long;
  }
  return out;
}

/**
 * How near a row of spots, none farther than `gap` from the next, comes to a place. Whoever is far away from one spot is far away from its
 * neighbors too, so most of them are stepped over. Gives `best` back if nothing in the row is nearer than that.
 */
export function nearness(row: readonly { at: At }[], [x, z]: At, gap: number, best = Infinity): number {
  for (let i = 0; i < row.length;) {
    const { at } = row[i];
    const far = Math.hypot(at[0] - x, at[1] - z);
    if (far < best) { best = far; i++; } else i += Math.max(1, Math.floor((far - best) / gap));
  }
  return best;
}

/** The nearest spot in any of several such rows, and how far it is. Nothing at `best` or farther counts. */
export function nearestIn(rows: readonly (readonly { at: At }[])[], [x, z]: At, gap: number, best = Infinity): { spot: At | null; far: number } {
  let spot: At | null = null;
  let most = best;
  for (const row of rows) for (let i = 0; i < row.length;) {
    const { at } = row[i];
    const far = Math.hypot(at[0] - x, at[1] - z);
    if (far < most) { most = far; spot = at; i++; } else i += Math.max(1, Math.floor((far - most) / gap));
  }
  return { spot, far: most };
}

/** Does work that comes in small portions all at once. */
export function whole<T>(work: Generator<undefined, T>): T {
  for (;;) { const step = work.next(); if (step.done) return step.value; }
}

export const inside = (ring: readonly At[], [x, z]: At): boolean => {
  let is = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) is = !is;
  }
  return is;
};

/** The outline of a house: its left side there and its right side back. Corners meet at a point, as walls do. */
export function outline(h: House): { left: At[]; right: At[] } {
  const w = (h.deep ?? 12) / 2;
  const n = h.line.length;
  const normal = (i: number): At => {
    const [a, b] = [h.line[i], h.line[i + 1]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
  };
  const left: At[] = [];
  const right: At[] = [];
  for (let i = 0; i < n; i++) {
    const p = normal(Math.max(0, i - 1));
    const q = normal(Math.min(n - 2, i));
    const k = w / (0.5 + 0.5 * (p[0] * q[0] + p[1] * q[1]));
    const m: At = [((p[0] + q[0]) / 2) * k, ((p[1] + q[1]) / 2) * k];
    left.push([h.line[i][0] + m[0], h.line[i][1] + m[1]]);
    right.push([h.line[i][0] - m[0], h.line[i][1] - m[1]]);
  }
  return { left, right };
}

/** One section of a house: its four corners (left there, right back), how high its floor lies, and how deep its foot goes down. */
export interface Piece { ring: readonly [At, At, At, At]; foot: number; under: number; first: boolean; last: boolean }
/** Half a floor: by so much one section stands higher than the next on a slope. */
const STEP = 1.43;

/**
 * Houses are put together from sections with a staircase each. On a slope every section stands on a level of its own, and some step
 * back from the line. Sections at a corner stay in line, or the corner would not close.
 */
export function pieces(h: House, hill: (x: number, z: number) => number, own: number): Piece[] {
  const { left, right } = outline(h);
  const w = (h.deep ?? 12) / 2;
  const whole = h.joins || h.roof !== undefined || h.floors < 4;
  const out: Piece[] = [];
  const last = h.line.length - 2;
  for (let i = 0; i <= last; i++) {
    const [a, b] = [h.line[i], h.line[i + 1]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = whole ? 1 : Math.max(1, Math.round(long / 21));
    const side: At = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
    const cut = (t: number, off: number): [At, At] => {
      const m: At = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return [[m[0] + side[0] * (w + off), m[1] + side[1] * (w + off)], [m[0] - side[0] * (w - off), m[1] - side[1] * (w - off)]];
    };
    for (let k = 0; k < n; k++) {
      const [first, end] = [i === 0 && k === 0, i === last && k === n - 1];
      const corner = (k === 0 && i > 0) || (k === n - 1 && i < last);
      const off = corner || n === 1 ? 0 : [0, 1.7, 0, -1.7][(own + k * 3 + i) % 4];
      const [l0, r0] = k === 0 && i > 0 ? [left[i], right[i]] : cut(k / n, off);
      const [l1, r1] = k === n - 1 && i < last ? [left[i + 1], right[i + 1]] : cut((k + 1) / n, off);
      const ring = [l0, l1, r1, r0] as const;
      const lands = ring.map(([x, z]) => hill(x, z));
      const foot = whole ? Math.max(...lands) + 0.2 : Math.ceil((Math.max(...lands) + 0.2) / STEP) * STEP;
      out.push({ ring, foot, under: Math.min(...lands) - foot - 1.5, first, last: end });
    }
  }
  // Houses that are one piece stand on one level, bends or not.
  if (whole) { const foot = Math.max(...out.map((q) => q.foot)); const low = Math.min(...out.map((q) => q.foot + q.under)); for (const q of out) Object.assign(q, { foot, under: low - foot }); }
  return out;
}

/** The short ways from the doors to the nearest lane. They are only drawn on the map and cost nothing. */
export function* doorPaths(plan: TownPlan): Generator<undefined, At[][]> {
  const roads = plan.streets.filter((s) => s.kind !== 'path' || s.over).map((s) => along(lineOf(s), 2.5, 0));
  const rings = plan.houses.map((h) => { const { left, right } = outline(h); return [...left, ...[...right].reverse()]; });
  const out: At[][] = [];
  for (const [i, h] of plan.houses.entries()) {
    if (h.floors < 4 && h.roof === undefined) continue;
    yield;
    for (const { ring: [l0, l1, r1, r0] } of pieces(h, () => 0, i)) {
      const doors = ([[l0, l1], [r0, r1]] as const).map(([p, q]): At => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
      let best: [number, At, At] | null = null;
      for (const door of doors) { const { spot, far } = nearestIn(roads, door, 2.5, best ? best[0] : 34); if (spot) best = [far, door, spot]; }
      if (!best) continue;
      const [, door, road] = best;
      const through = [0.15, 0.4, 0.7, 0.95].some((t) => { const q: At = [door[0] + (road[0] - door[0]) * t, door[1] + (road[1] - door[1]) * t]; return rings.some((r) => inside(r, q)); });
      if (!through) out.push([door, road]);
    }
  }
  return out;
}

/**
 * The ways in the yards: past the doors of every long house, out to the nearest street, and across to the next house. Along the longest
 * ones a car can drive up to the doors. Nobody walks in spikes: where two ways would leave a place side by side, there is only one.
 * They are only drawn on the map.
 */
export function* yardPaths(plan: TownPlan): Generator<undefined, Way[]> {
  const roads = plan.streets.map((s) => along(lineOf(s), 2.5, 0));
  const ringOf = (h: House): At[] => { const { left, right } = outline(h); return [...left, ...[...right].reverse()]; };
  const rings = plan.houses.map(ringOf);
  const apart = (a: At, b: At): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const free = (a: At, b: At): boolean => {
    const n = Math.ceil(apart(a, b) / 2);
    return Array.from({ length: n + 1 }, (_, k): At => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]).every((q) => !rings.some((r) => inside(r, q)));
  };
  const nearest = (from: At): At => nearestIn(roads, from, 2.5).spot!;
  const out: Way[] = [];
  const ends: At[][] = [];
  const leaves = (from: At, to: At): boolean => !out.some(({ line }) => [line, [...line].reverse()].some(([a, b]) => {
    if (apart(a, from) > 0.5) return false;
    return ((b[0] - a[0]) * (to[0] - from[0]) + (b[1] - a[1]) * (to[1] - from[1])) / (apart(a, b) * apart(from, to)) > 0.78;
  }));
  const overRoad = (a: At, b: At): boolean => [0.2, 0.35, 0.5, 0.65, 0.8].some((t) => nearestIn(roads, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], 2.5, 3).spot);
  for (const h of plan.houses) {
    const long = h.line.slice(1).reduce((sum, q, i) => sum + apart(q, h.line[i]), 0);
    if (h.floors < 4 || h.roof !== undefined || h.joins || long < 30) continue;
    yield;
    const { left, right } = outline({ ...h, deep: (h.deep ?? 12) + 9 });
    const middle = (line: At[]): At => { const k = Math.floor((line.length - 1) / 2); return [(line[k][0] + line[k + 1][0]) / 2, (line[k][1] + line[k + 1][1]) / 2]; };
    const [l, r] = [middle(left), middle(right)];
    const walk = apart(l, nearest(l)) < apart(r, nearest(r)) ? left : right;
    const exits = [walk[0], walk[walk.length - 1]].map((end): [At, At] => [end, nearest(end)]).filter(([end, road]) => apart(end, road) > 3 && apart(end, road) < 42 && free(end, road)).sort((p, q) => apart(...p) - apart(...q));
    const cars = long > 44 && exits.length > 0;
    out.push({ line: walk, wide: cars ? DRIVE : FEET });
    exits.forEach((line, i) => { if (leaves(...line)) out.push({ line, wide: cars && i === 0 ? DRIVE : FEET }); });
    ends.push([walk[0], walk[walk.length - 1]]);
  }
  for (const [i, mine] of ends.entries()) {
    yield;
    ends.slice(i + 1).forEach((other) => {
      const pairs = mine.flatMap((a) => other.map((b): [At, At] => [a, b])).sort((p, q) => apart(...p) - apart(...q));
      const [a, b] = pairs[0];
      if (apart(a, b) > 6 && apart(a, b) < 58 && free(a, b) && !overRoad(a, b) && leaves(a, b) && leaves(b, a)) out.push({ line: [a, b], wide: FEET });
    });
  }
  return out;
}

/** The direction of a spot as seen from the court, in degrees: 0 straight behind the hoop, positive to the right. And how far it is. */
export const seenAt = (x: number, z: number): { turn: number; away: number } => ({ turn: (Math.atan2(x - EYE[0], EYE[1] - z) * 180) / Math.PI, away: Math.hypot(x - EYE[0], z - EYE[1]) });

/**
 * Land that gets steeper with the distance, so that all of it stays tilted toward the court by about `tilt` (meters up per meter,
 * may depend on the direction in degrees). Level ground above our eyes would be out of sight. It is flat up to `start` meters.
 */
export const slope = (tilt: (turn: number) => number, start = 150) => (x: number, z: number): number => {
  const { turn, away } = seenAt(x, z);
  return away < start ? 0 : tilt(turn) * away * Math.log(away / start);
};

import { Vector3 } from 'three';
import type { Outfit } from './outfits.ts';
import type { Corner, Sculpt, Skin } from './sculpt.ts';
import { darker } from './head.ts';

/**
 * How far the cloth stands off the shirt, and how far it is drawn in front, so that no fold pokes through. The band is sewn
 * on top of the straps, so it comes further out in both. In meters.
 */
const LAID = { off: 0.012, over: 0.018 };
const SEWN = { off: 0.014, over: 0.027 };
/** Cloth is flat up to its edge. Any rounder, and it looks padded like a life jacket. */
const SOFT = 0.3;
/** The straps turn over the shoulder around this height. */
const TURN = 1.4;
/** Lower and upper edge of the band around the ribs, and of the pale strip on it. */
const BAND = [1.137, 1.171, 1.199, 1.236];
/** Where the band ends in front, in degrees from the middle. */
const OPEN = 18;
/** Points along the band. */
const BAND_STEPS = 26;
/** Half the width of the pale strip on a strap. */
const STRIP = 0.0095;
/** Beyond this far from the middle the front goes on around the side of the ribs, and how quickly. */
const SPREAD = { from: 0.125, more: 16 };
/** Times that the cloth is pulled straight over the folds below it. */
const STRETCHED = 2;

/**
 * One strap, from the band in front over the shoulder to the band behind: where the line starts (a height in front or behind,
 * or an angle over the shoulder), its inner and outer edge and the middle of the pale strip, in meters from the middle of the
 * body. Wide in front like any vest, narrow behind like braces, so that the back shows the color of the shirt.
 */
const STRAP: readonly (readonly [part: 'front' | 'over' | 'back', at: number, inner: number, outer: number, strip: number])[] = [
  ['front', 1.18, 0.05, 0.166, 0.1],
  ['front', 1.24, 0.05, 0.164, 0.101],
  ['front', 1.3, 0.051, 0.159, 0.103],
  ['front', 1.35, 0.053, 0.153, 0.105],
  ['front', 1.4, 0.057, 0.149, 0.107],
  ['over', 20, 0.063, 0.15, 0.109],
  ['over', 38, 0.071, 0.147, 0.111],
  ['over', 54, 0.079, 0.144, 0.113],
  ['over', 70, 0.084, 0.141, 0.113],
  ['over', 86, 0.087, 0.138, 0.112],
  ['over', 102, 0.086, 0.134, 0.109],
  ['over', 120, 0.081, 0.128, 0.104],
  ['over', 140, 0.075, 0.121, 0.098],
  ['over', 162, 0.069, 0.115, 0.092],
  ['back', 1.38, 0.065, 0.111, 0.088],
  ['back', 1.31, 0.061, 0.107, 0.084],
  ['back', 1.25, 0.059, 0.104, 0.081],
  ['back', 1.19, 0.058, 0.102, 0.08],
];

/**
 * A road vest worn open: two straps and a band, laid on the shirt that was just drawn. Every point hangs on the bones of the
 * shirt below it, so the two never come apart.
 */
export function vest(sculpt: Sculpt, { vest: cloth, trunk: k }: Outfit, shirt: readonly Corner[][]): void {
  if (!cloth) return;
  const { color, strip } = cloth;
  const from = new Vector3();
  const along = new Vector3();
  for (const s of [-1, 1]) {
    const laid = STRAP.map(([part, at, inner, outer, middle]) =>
      [inner, middle - STRIP, middle + STRIP, outer].map((x) => {
        const a = (at * Math.PI) / 180;
        from.set(s * x * k, part === 'over' ? TURN : at, 0.004);
        if (part === 'over') along.set(0, Math.sin(a), -Math.cos(a));
        else along.set(s * Math.max(0, x - SPREAD.from) * SPREAD.more, 0, part === 'front' ? -1 : 1);
        return outermost(shirt, from, along);
      }),
    );
    sheet(sculpt, laid, LAID, [color, strip, color]);
  }
  const around = Array.from({ length: BAND_STEPS + 1 }, (_, i) => {
    const a = ((OPEN + ((360 - OPEN * 2) * i) / BAND_STEPS) * Math.PI) / 180;
    return BAND.map((y) => outermost(shirt, from.set(0, y, 0.004), along.set(Math.sin(a), 0, -Math.cos(a))));
  });
  sheet(sculpt, around, SEWN, [color, strip, color]);
}

/** A strip of cloth with a thickness. `laid` holds its rows on the shirt, `paints` the color of each lane. */
function sheet(sculpt: Sculpt, laid: Corner[][], { off, over }: Readonly<typeof LAID>, paints: readonly number[]): void {
  // It bridges the folds of the shirt instead of following each one.
  let rows = laid;
  for (let i = 0; i < STRETCHED; i++) {
    rows = rows.map((row, r) => {
      const [before, after] = [rows[r - 1], rows[r + 1]];
      return before && after ? row.map((p, c) => bridge(before[c], p, after[c])) : row;
    });
  }
  const lanes = paints.length;
  const edge = darker(paints[0], 0.72);
  const rings = rows.map((row, r): Corner[] => {
    const [before, after] = [rows[Math.max(0, r - 1)], rows[Math.min(rows.length - 1, r + 1)]];
    const lift = (c: number, by: number): Corner => {
      const [p, q] = [row[Math.max(0, c - 1)], row[Math.min(lanes, c + 1)]];
      const n = away(before[c], after[c], p, q, row[c]).multiplyScalar(by);
      return { ...row[c], x: row[c].x + n.x, y: row[c].y + n.y, z: row[c].z + n.z, over: (row[c].over ?? 0) + over };
    };
    // One point below the middle is enough for the side that nobody sees.
    return [...row.map((_, c) => lift(c, off)), lift(1, -0.004)];
  });
  sculpt.skin(rings, rings.map(() => (lane: number) => paints[lane] ?? edge), { start: true, end: true, across: 1, every: 1, soft: SOFT, hollows: 0 });
}

/** The point itself, or the middle between its neighbors where that lies further out. */
function bridge(a: Corner, p: Corner, b: Corner): Corner {
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
  const far = (q: { x: number; y: number; z: number }): number => Math.hypot(q.x, Math.max(0, q.y - TURN), q.z);
  return far(m) > far(p) ? { ...p, x: m.x, z: m.z, y: p.y > TURN ? m.y : p.y } : p;
}

const one = new Vector3();
const two = new Vector3();
const out = new Vector3();
/** Straight up from a surface that runs from a to b and from p to q, away from the body. */
function away(a: Corner, b: Corner, p: Corner, q: Corner, at: Corner): Vector3 {
  out.crossVectors(one.set(b.x - a.x, b.y - a.y, b.z - a.z), two.set(q.x - p.x, q.y - p.y, q.z - p.z)).normalize();
  return out.dot(one.set(at.x, Math.max(0, at.y - TURN), at.z)) < 0 ? out.negate() : out;
}

/** Where a line that starts inside the shirt leaves it for good. */
function outermost(surface: readonly Corner[][], from: Readonly<Vector3>, along: Readonly<Vector3>): Corner {
  let best: Corner | null = null;
  let most = 0;
  const { x: dx, y: dy, z: dz } = along;
  // Two planes that cross in the line. Only a patch with corners on both sides of both can lie in its way, and most do not.
  const m = one.set(Math.abs(dy) < 0.7 ? 0 : 1, Math.abs(dy) < 0.7 ? 1 : 0, 0).cross(along);
  const w = two.crossVectors(along, m);
  const [m0, w0] = [m.dot(from), w.dot(from)];
  const beside = (n: Vector3, n0: number, a: Corner, b: Corner, c: Corner, d: Corner): boolean => {
    const first = n.x * a.x + n.y * a.y + n.z * a.z - n0;
    const second = n.x * b.x + n.y * b.y + n.z * b.z - n0;
    const third = n.x * c.x + n.y * c.y + n.z * c.z - n0;
    const fourth = n.x * d.x + n.y * d.y + n.z * d.z - n0;
    return Math.min(first, second, third, fourth) > 1e-6 || Math.max(first, second, third, fourth) < -1e-6;
  };
  for (let i = 0; i + 1 < surface.length; i++) {
    const n = surface[i].length;
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      const p = surface[i][j];
      const q = surface[i][k];
      const r = surface[i + 1][k];
      const s = surface[i + 1][j];
      if (beside(m, m0, p, q, r, s) || beside(w, w0, p, q, r, s)) continue;
      for (const [a, b, c] of [[p, q, r], [p, r, s]]) {
        const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z];
        const [vx, vy, vz] = [c.x - a.x, c.y - a.y, c.z - a.z];
        const [hx, hy, hz] = [dy * vz - dz * vy, dz * vx - dx * vz, dx * vy - dy * vx];
        const det = ux * hx + uy * hy + uz * hz;
        if (Math.abs(det) < 1e-12) continue;
        const [tx, ty, tz] = [from.x - a.x, from.y - a.y, from.z - a.z];
        const u = (tx * hx + ty * hy + tz * hz) / det;
        if (u < -1e-6 || u > 1 + 1e-6) continue;
        const [ex, ey, ez] = [ty * uz - tz * uy, tz * ux - tx * uz, tx * uy - ty * ux];
        const v = (dx * ex + dy * ey + dz * ez) / det;
        const t = (vx * ex + vy * ey + vz * ez) / det;
        if (v < -1e-6 || u + v > 1 + 1e-6 || t <= most) continue;
        most = t;
        const rest = 1 - u - v;
        best = {
          x: from.x + dx * t,
          y: from.y + dy * t,
          z: from.z + dz * t,
          skin: mixed([[a.skin, rest], [b.skin, u], [c.skin, v]]),
          over: (a.over ?? 0) * rest + (b.over ?? 0) * u + (c.over ?? 0) * v,
        };
      }
    }
  }
  if (!best) throw new Error(`no shirt beyond ${from.x}, ${from.y}`);
  return best;
}

/** The bones of several corners, each with its share. At most four, as many as one corner can have. */
function mixed(parts: readonly (readonly [Skin, number])[]): Skin {
  const shares = new Map<number, number>();
  for (const [skin, part] of parts) for (const [bone, share] of skin) shares.set(bone, (shares.get(bone) ?? 0) + share * Math.max(0, part));
  const most = [...shares].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const total = most.reduce((sum, [, share]) => sum + share, 0);
  return most.map(([bone, share]) => [bone, share / total] as const);
}

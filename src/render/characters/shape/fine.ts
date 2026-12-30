import type { Matrix4 } from 'three';
import { Color, IcosahedronGeometry, Matrix3, Vector3 } from 'three';
import { clamp01 } from '../../../sim/vec.ts';
import type { Corner, Detail, Ends, Paint, Skin } from './sculpt.ts';
import { Sculpt, middleOf } from './sculpt.ts';

/** Between two rings of the simple shape there is a finer one at least every so many meters, and never more than `most`. */
const RINGS = { every: 0.024, most: 5 };
/** Finer columns for every column of the simple shape. */
const ACROSS = 3;
/** 0 shows every facet, 1 rounds them all off. In between, planes stay visible, as in a face laid down with a wide brush. */
const SOFT = 0.7;
/** Paint gathers in the hollows and wears off the ridges: strength, and the most it darkens and lightens. */
const HOLLOWS = { strength: 1.5, dark: 0.24, light: 0.07 };
/** Strokes of the brush: columns and rings that one of them covers, and how much lighter or darker it gets. */
const STROKE = { wide: 2, long: 3, vary: 0.045 };
/** Light and dark along the strands of a curl. */
const LOCKS = 0.1;
/** Bones that can move one corner. */
const MOST_BONES = 4;

interface Fine extends Corner {
  /** Where it is around the ring, 0..1. */
  turn: number;
  nx: number;
  ny: number;
  nz: number;
  tone: number;
  flush: number;
}

/**
 * Sculpts the same shapes with a finer chisel. The rings of the simple figure
 * stay where they are, and smooth curves run through them. So the joints, the
 * outline behind other players and the grip on the ball all still fit.
 */
export class FineSculpt extends Sculpt {
  override readonly fine = true;

  override skin(
    rings: readonly Corner[][],
    paints: readonly Paint[],
    { start, end, across = ACROSS, every = RINGS.every, soft = SOFT, relief, tone, flush, dye, hollows = 1 }: Ends & Detail = {},
  ): readonly Corner[][] {
    const wide = rings.map((r) => around(r, across));
    const grid: Fine[][] = [];
    const bands: number[] = [];
    for (let i = 0; i + 1 < rings.length; i++) {
      const gap = distance(middleOf(rings[i]), middleOf(rings[i + 1]));
      const parts = Math.min(RINGS.most, Math.max(1, Math.ceil(gap / every)));
      for (let k = 0; k < parts; k++) {
        grid.push(between(wide, i, k / parts));
        bands.push(i);
      }
    }
    grid.push(wide[wide.length - 1]);

    const out = turnsOutward(grid) ? 1 : -1;
    findNormals(grid, out);
    if (relief) {
      for (const ring of grid) {
        const push = ring.map((p) => relief(p, p.turn));
        ring.forEach((p, j) => {
          p.x += p.nx * push[j];
          p.y += p.ny * push[j];
          p.z += p.nz * push[j];
        });
      }
      findNormals(grid, out);
    }
    shadeHollows(grid, hollows);
    if (tone) for (const ring of grid) for (const p of ring) p.tone *= tone(p, p.turn);
    if (flush) for (const ring of grid) for (const p of ring) p.flush = Math.min(1, flush(p));

    if (dye) {
      const { r, g, b } = new Color(dye.color);
      for (const ring of grid) for (const p of ring) p.dye = [r, g, b, clamp01(dye.share(p))];
    }

    let stroke = 1;
    const face = (a: Fine, b: Fine, c: Fine, paint: number): void => {
      if (out > 0) this.soften(a, b, c, paint, soft, stroke);
      else this.soften(a, c, b, paint, soft, stroke);
    };
    const paintAt = (band: number, column: number): number => {
      const paint = paints[band];
      return typeof paint === 'function' ? paint(Math.floor(column / across)) : paint;
    };
    for (let i = 0; i + 1 < grid.length; i++) {
      const [lower, upper] = [grid[i], grid[i + 1]];
      for (let j = 0; j < lower.length; j++) {
        const k = (j + 1) % lower.length;
        const paint = paintAt(bands[i], j);
        // Strokes beside each other start at different heights.
        const column = Math.floor(j / STROKE.wide);
        stroke = 1 + STROKE.vary * dab(column, Math.floor((i + column * 2) / STROKE.long));
        face(lower[j], lower[k], upper[k], paint);
        face(lower[j], upper[k], upper[j], paint);
      }
    }
    const close = (ring: Fine[], band: number, first: boolean): void => {
      const tip = { ...ring[0], ...middleOf(ring), nx: 0, ny: 0, nz: 0 };
      for (const p of ring) {
        tip.nx += p.nx / ring.length;
        tip.ny += p.ny / ring.length;
        tip.nz += p.nz / ring.length;
      }
      ring.forEach((p, j) => {
        const q = ring[(j + 1) % ring.length];
        if (first) face(q, p, tip, paintAt(band, j));
        else face(p, q, tip, paintAt(band, j));
      });
    };
    stroke = 1;
    if (start) close(grid[0], 0, true);
    if (end) close(grid[grid.length - 1], rings.length - 1, false);
    return grid;
  }

  /** A curl or a knot of hair: round, with strands around it. */
  override lump(placed: Matrix4, detail: number, paint: Paint, skin: Skin): void {
    const g = new IcosahedronGeometry(1, detail + 1);
    const p = g.getAttribute('position');
    const turned = new Matrix3().getNormalMatrix(placed);
    const at = new Vector3();
    const n = new Vector3();
    const corner = (i: number): Fine => {
      at.fromBufferAttribute(p, i);
      const tone = 1 + LOCKS * Math.sin(at.y * 9 + at.x * 3);
      n.copy(at).applyMatrix3(turned).normalize();
      at.applyMatrix4(placed);
      return { x: at.x, y: at.y, z: at.z, skin, turn: 0, nx: n.x, ny: n.y, nz: n.z, tone, flush: 0 };
    };
    for (let i = 0; i < p.count; i += 3) {
      this.soften(corner(i), corner(i + 1), corner(i + 2), typeof paint === 'function' ? paint(i / 3) : paint, SOFT, 1);
    }
    g.dispose();
  }

  /** One face whose light runs over into its neighbors. */
  private soften(a: Fine, b: Fine, c: Fine, paint: number, soft: number, stroke: number): void {
    const flat = normalOf(a, b, c);
    if (!flat) return;
    this.mix(paint);
    for (const p of [a, b, c]) {
      const x = flat[0] + (p.nx - flat[0]) * soft;
      const y = flat[1] + (p.ny - flat[1]) * soft;
      const z = flat[2] + (p.nz - flat[2]) * soft;
      const size = Math.hypot(x, y, z) || 1;
      this.corner(p, x / size, y / size, z / size, p.tone * stroke, p.flush);
    }
  }
}

/** -1..1, different for every stroke and always the same for the same one. */
function dab(column: number, row: number): number {
  const v = Math.sin(column * 12.9898 + row * 78.233) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}

/** Follows the smooth curve through a ring, back to where it began. */
function around(ring: readonly Corner[], across: number): Fine[] {
  const n = ring.length;
  return Array.from({ length: n * across }, (_, c) => {
    const j = Math.floor(c / across);
    const t = (c % across) / across;
    const [p, a, b, q] = [ring[(j + n - 1) % n], ring[j], ring[(j + 1) % n], ring[(j + 2) % n]];
    return { ...curve(p, a, b, q, t), skin: blend(a.skin, b.skin, t), over: mixOver(a, b, t), turn: c / (n * across), nx: 0, ny: 0, nz: 0, tone: 1, flush: 0 };
  });
}

/** A ring between two others. */
function between(rings: readonly Fine[][], i: number, t: number): Fine[] {
  if (t === 0) return rings[i];
  const last = rings.length - 1;
  return rings[i].map((a, j) => {
    const b = rings[i + 1][j];
    const p = rings[Math.max(0, i - 1)][j];
    const q = rings[Math.min(last, i + 2)][j];
    return { ...a, ...curve(p, a, b, q, t), skin: blend(a.skin, b.skin, t), over: mixOver(a, b, t) };
  });
}

const mixOver = (a: Corner, b: Corner, t: number): number => (a.over ?? 0) * (1 - t) + (b.over ?? 0) * t;

const distance = (a: Corner, b: Corner): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/**
 * A point on the curve from a to b, coming from p and going on to q. The steps
 * count by the root of their length, so it does not swing out at a tight corner
 * such as a hem.
 */
function curve(p: Corner, a: Corner, b: Corner, q: Corner, t: number): { x: number; y: number; z: number } {
  const mid = Math.sqrt(distance(a, b)) || 1e-4;
  const before = Math.sqrt(distance(p, a)) || mid;
  const after = Math.sqrt(distance(b, q)) || mid;
  const on = (k: 'x' | 'y' | 'z'): number => {
    const step = b[k] - a[k];
    // At an open end the curve sets off straight.
    const from = distance(p, a) === 0 ? step : ((a[k] - p[k]) / before - (b[k] - p[k]) / (before + mid) + step / mid) * mid;
    const to = distance(b, q) === 0 ? step : (step / mid - (q[k] - a[k]) / (mid + after) + (q[k] - b[k]) / after) * mid;
    const t2 = t * t;
    const t3 = t2 * t;
    return a[k] * (2 * t3 - 3 * t2 + 1) + from * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + to * (t3 - t2);
  };
  return { x: on('x'), y: on('y'), z: on('z') };
}

/** The bones of two corners, part of the way from one to the other. */
function blend(a: Skin, b: Skin, t: number): Skin {
  if (a === b || t === 0) return a;
  const shares = new Map<number, number>();
  for (const [bone, share] of a) shares.set(bone, (shares.get(bone) ?? 0) + share * (1 - t));
  for (const [bone, share] of b) shares.set(bone, (shares.get(bone) ?? 0) + share * t);
  const most = [...shares].sort((p, q) => q[1] - p[1]).slice(0, MOST_BONES);
  const total = most.reduce((sum, [, share]) => sum + share, 0);
  return most.map(([bone, share]) => [bone, share / total] as const);
}

function normalOf(a: Corner, b: Corner, c: Corner): [number, number, number] | null {
  const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const [vx, vy, vz] = [c.x - a.x, c.y - a.y, c.z - a.z];
  const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const size = Math.hypot(x, y, z);
  return size < 1e-9 ? null : [x / size, y / size, z / size];
}

/** Visits every face between the rings, larger ones with a longer normal. */
function eachFace(grid: readonly Fine[][], visit: (corners: Fine[], x: number, y: number, z: number, row: number) => void): void {
  for (let i = 0; i + 1 < grid.length; i++) {
    const n = grid[i].length;
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      const [a, b, c, d] = [grid[i][j], grid[i][k], grid[i + 1][k], grid[i + 1][j]];
      // The cross product of the two diagonals.
      const [ux, uy, uz] = [c.x - a.x, c.y - a.y, c.z - a.z];
      const [vx, vy, vz] = [d.x - b.x, d.y - b.y, d.z - b.z];
      visit([a, b, c, d], uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, i);
    }
  }
}

function turnsOutward(grid: readonly Fine[][]): boolean {
  const middles = grid.map(middleOf);
  let sum = 0;
  eachFace(grid, ([a, , c], x, y, z) => {
    const at = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2, z: (a.z + c.z) / 2, skin: a.skin };
    // The nearest middle, because a hem turns back on the inside.
    let near = middles[0];
    let best = Infinity;
    for (const m of middles) {
      const far = (m.x - at.x) ** 2 + (m.y - at.y) ** 2 + (m.z - at.z) ** 2;
      if (far >= best) continue;
      best = far;
      near = m;
    }
    sum += x * (at.x - near.x) + y * (at.y - near.y) + z * (at.z - near.z);
  });
  return sum >= 0;
}

function findNormals(grid: readonly Fine[][], out: number): void {
  for (const ring of grid) for (const p of ring) p.nx = p.ny = p.nz = 0;
  eachFace(grid, (corners, x, y, z) => {
    for (const p of corners) {
      p.nx += x * out;
      p.ny += y * out;
      p.nz += z * out;
    }
  });
  for (const ring of grid) {
    for (const p of ring) {
      const size = Math.hypot(p.nx, p.ny, p.nz) || 1;
      p.nx /= size;
      p.ny /= size;
      p.nz /= size;
    }
  }
}

function shadeHollows(grid: readonly Fine[][], amount: number): void {
  grid.forEach((ring, i) => {
    const n = ring.length;
    ring.forEach((p, j) => {
      const next = [ring[(j + 1) % n], ring[(j + n - 1) % n], grid[i - 1]?.[j], grid[i + 1]?.[j]].filter((q) => q !== undefined);
      let rise = 0;
      let reach = 0;
      for (const q of next) {
        rise += (q.x - p.x) * p.nx + (q.y - p.y) * p.ny + (q.z - p.z) * p.nz;
        reach += distance(p, q);
      }
      // Above 0 the neighbors stand higher than the corner itself.
      const hollow = (rise / (reach || 1)) * HOLLOWS.strength * amount;
      p.tone = 1 - Math.min(HOLLOWS.dark, Math.max(-HOLLOWS.light, hollow));
    });
  });
}

/** The point of a surface that shows at x and y to somebody who looks along z, lifted off it by `off`. */
export function lay(surface: readonly Corner[][], x: number, y: number, off: number, toward: Readonly<Vector3>): Corner {
  const s = Math.sign(toward.z);
  let best: Corner | null = null;
  for (let i = 0; i + 1 < surface.length; i++) {
    const n = surface[i].length;
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      const [a, b, c, d] = [surface[i][j], surface[i][k], surface[i + 1][k], surface[i + 1][j]];
      if (Math.min(a.x, b.x, c.x, d.x) > x || Math.max(a.x, b.x, c.x, d.x) < x) continue;
      if (Math.min(a.y, b.y, c.y, d.y) > y || Math.max(a.y, b.y, c.y, d.y) < y) continue;
      for (const [p, q, r] of [[a, b, c], [a, c, d]]) {
        const area = (q.x - p.x) * (r.y - p.y) - (r.x - p.x) * (q.y - p.y);
        if (Math.abs(area) < 1e-10) continue;
        const u = ((x - p.x) * (r.y - p.y) - (r.x - p.x) * (y - p.y)) / area;
        const v = ((q.x - p.x) * (y - p.y) - (x - p.x) * (q.y - p.y)) / area;
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        const z = p.z + (q.z - p.z) * u + (r.z - p.z) * v;
        if (!best || (z - best.z) * s > 0) best = { x, y, z, skin: p.skin, over: p.over };
      }
    }
  }
  if (!best) throw new Error(`nothing at ${x}, ${y}`);
  return { ...best, z: best.z + off * s };
}

import type { Rng } from '../../sim/rng.ts';

/** A value for every spot of a flat surface. */
export type Field = (x: number, y: number) => number;

/** One flat triangle of a mosaic: its corners, and what the builder wants to remember about it. */
export interface Tile<Tag> {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  tag: Tag;
}

interface Area {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Spreads points over a rectangle, border included. None are closer to each other than `gap`. */
export function scatter(rng: Rng, area: Area, gap: number): number[] {
  // The rectangle is divided into cells so small that each holds one point at most.
  const step = gap * 0.85;
  const cols = Math.ceil((area.x1 - area.x0) / step);
  const rows = Math.ceil((area.y1 - area.y0) / step);
  const points: number[] = [];
  const taken = new Int32Array(cols * rows).fill(-1);
  const add = (x: number, y: number): void => {
    const c = Math.min(cols - 1, Math.floor((x - area.x0) / step));
    const r = Math.min(rows - 1, Math.floor((y - area.y0) / step));
    taken[r * cols + c] = points.length;
    points.push(x, y);
  };
  const along = (x0: number, y0: number, x1: number, y1: number): void => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / Math.max(gap, 0.8)));
    for (let i = 0; i < n; i++) add(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
  };
  along(area.x0, area.y0, area.x1, area.y0);
  along(area.x1, area.y0, area.x1, area.y1);
  along(area.x1, area.y1, area.x0, area.y1);
  along(area.x0, area.y1, area.x0, area.y0);

  const order = Array.from(taken, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const i of order) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = area.x0 + (c + rng.range(0.1, 0.9)) * step;
    const y = area.y0 + (r + rng.range(0.1, 0.9)) * step;
    const border = gap * 0.4;
    let free = x < area.x1 - border && y < area.y1 - border && x > area.x0 + border && y > area.y0 + border;
    for (let row = Math.max(0, r - 2); free && row <= Math.min(rows - 1, r + 2); row++) {
      for (let col = Math.max(0, c - 2); free && col <= Math.min(cols - 1, c + 2); col++) {
        const k = taken[row * cols + col];
        free = k < 0 || Math.hypot(points[k] - x, points[k + 1] - y) >= gap;
      }
    }
    if (free) add(x, y);
  }
  return points;
}

/** Joins points into the most even triangles possible (Delaunay, one point at a time). */
export function triangulate<Tag>(points: number[], tag: () => Tag): Tile<Tag>[] {
  const FAR = 1e5;
  const p = [...points, -FAR, -FAR, FAR, -FAR, 0, FAR];
  const n = points.length;
  // Each triangle keeps its corners and the circle through them.
  interface Tri {
    a: number;
    b: number;
    c: number;
    x: number;
    y: number;
    r2: number;
  }
  const make = (a: number, b: number, c: number): Tri => {
    const bx = p[b] - p[a];
    const by = p[b + 1] - p[a + 1];
    const cx = p[c] - p[a];
    const cy = p[c + 1] - p[a + 1];
    const d = 2 * (bx * cy - by * cx);
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;
    const x = (cy * b2 - by * c2) / d;
    const y = (bx * c2 - cx * b2) / d;
    return { a, b, c, x: p[a] + x, y: p[a + 1] + y, r2: x * x + y * y };
  };
  let tris = [make(n, n + 2, n + 4)];
  for (let i = 0; i < n; i += 2) {
    const kept: Tri[] = [];
    const rim = new Map<number, [number, number]>();
    const side = (a: number, b: number): void => {
      const key = Math.min(a, b) * p.length + Math.max(a, b);
      // A side shared by two removed triangles lies inside the hole.
      if (!rim.delete(key)) rim.set(key, [a, b]);
    };
    for (const t of tris) {
      const dx = p[i] - t.x;
      const dy = p[i + 1] - t.y;
      if (dx * dx + dy * dy < t.r2 * (1 - 1e-12)) {
        side(t.a, t.b);
        side(t.b, t.c);
        side(t.c, t.a);
      } else {
        kept.push(t);
      }
    }
    for (const [a, b] of rim.values()) kept.push(make(a, b, i));
    tris = kept;
  }
  const tiles: Tile<Tag>[] = [];
  for (const { a, b, c } of tris) {
    if (a >= n || b >= n || c >= n) continue;
    tiles.push({ ax: p[a], ay: p[a + 1], bx: p[b], by: p[b + 1], cx: p[c], cy: p[c + 1], tag: tag() });
  }
  return tiles;
}

/** Where the value crosses zero between two corners. Neighbors sharing the side get the very same spot. */
function crossing(ax: number, ay: number, av: number, bx: number, by: number, bv: number): [number, number] {
  if (ax > bx || (ax === bx && ay > by)) return crossing(bx, by, bv, ax, ay, av);
  const k = av / (av - bv);
  return [ax + (bx - ax) * k, ay + (by - ay) * k];
}

/**
 * Cuts a mosaic along the line where `field` is zero. Pieces on the far side
 * (above zero) go to `over`, the rest to `under`.
 */
function split<Tag extends object>(tiles: Tile<Tag>[], field: Field, under: Tile<Tag>[], over: Tile<Tag>[]): void {
  for (const t of tiles) {
    const a = field(t.ax, t.ay);
    const b = field(t.bx, t.by);
    const c = field(t.cx, t.cy);
    const above = Number(a > 0) + Number(b > 0) + Number(c > 0);
    if (above === 0 || above === 3) {
      (above ? over : under).push(t);
      continue;
    }
    // Turn the triangle so that corner A is alone on its side.
    const lone = above === 1 ? (a > 0 ? 0 : b > 0 ? 1 : 2) : a <= 0 ? 0 : b <= 0 ? 1 : 2;
    const x = [t.ax, t.bx, t.cx];
    const y = [t.ay, t.by, t.cy];
    const v = [a, b, c];
    const [i, j, k] = [lone, (lone + 1) % 3, (lone + 2) % 3];
    const [px, py] = crossing(x[i], y[i], v[i], x[j], y[j], v[j]);
    const [qx, qy] = crossing(x[i], y[i], v[i], x[k], y[k], v[k]);
    const tip = above === 1 ? over : under;
    const rest = above === 1 ? under : over;
    tip.push({ ax: x[i], ay: y[i], bx: px, by: py, cx: qx, cy: qy, tag: { ...t.tag } });
    rest.push({ ax: px, ay: py, bx: x[j], by: y[j], cx: x[k], cy: y[k], tag: { ...t.tag } });
    rest.push({ ax: px, ay: py, bx: x[k], by: y[k], cx: qx, cy: qy, tag: { ...t.tag } });
  }
}

/** Cuts out a shape with straight sides and no dents, and marks what is inside. Corners go around counterclockwise. */
export function cutShape<Tag extends object>(tiles: Tile<Tag>[], corners: [number, number][], mark: (tag: Tag) => void): Tile<Tag>[] {
  const outside: Tile<Tag>[] = [];
  let inside = tiles;
  corners.forEach(([x0, y0], i) => {
    const [x1, y1] = corners[(i + 1) % corners.length];
    const next: Tile<Tag>[] = [];
    split(inside, (x, y) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0), outside, next);
    inside = next;
  });
  for (const t of inside) mark(t.tag);
  return outside.concat(inside);
}

/** Smooth random hills between -1 and 1. The same spot always gives the same height. */
export function hills(seed: number, size: number): Field {
  const at = (x: number, y: number): number => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
  };
  return (x, y) => {
    const u = x / size;
    const v = y / size;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const s = (u - i) * (u - i) * (3 - 2 * (u - i));
    const t = (v - j) * (v - j) * (3 - 2 * (v - j));
    const top = at(i, j) * (1 - s) + at(i + 1, j) * s;
    const low = at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s;
    return top * (1 - t) + low * t;
  };
}

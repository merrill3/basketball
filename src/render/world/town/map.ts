import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace, UnsignedByteType, Vector4 } from 'three';
import { Rng } from '../../../sim/rng.ts';
import { DIRT, GREENS, lawnAt, OWN_LAWN } from '../lawn.ts';
import type { At, Street, TownPlan, Way } from './plan.ts';
import { along, doorPaths, EYE, FEET, frame, inside, lineOf, nearness, outline, pieces, WIDE, yardPaths } from './plan.ts';

/** What a sheet shows, and how finely. */
interface Cut {
  /** Pixels across and down. */
  wide: number;
  high: number;
  /** 1 looks up to the towers, -1 the other way, and it reaches so many degrees to both sides of that. */
  facing: 1 | -1;
  reach: number;
  /** Meters from our eyes to where it begins and ends. */
  near: number;
  far: number;
  /** Nearer than about this many meters every meter gets the same share of it. */
  even: number;
  /** In play it is also laid on land beyond its two edges: there it repeats its last column, so that has to be plain grass. */
  ends?: boolean;
}

const DEG = 180 / Math.PI;

/**
 * The map is laid out the way the court lies in the town, by direction and by distance: near and far get the same sharpness, for the eyes on
 * the court and for a camera that comes down to it, and small pictures are enough.
 */
export class Sheet {
  readonly cut: Cut;
  private readonly deep: number;
  constructor(cut: Cut) {
    this.cut = cut;
    this.deep = Math.log((cut.far + cut.even) / (cut.near + cut.even));
  }

  /** The same sheet with more pixels. */
  finer(k: number): Sheet { return new Sheet({ ...this.cut, wide: this.cut.wide * k, high: this.cut.high * k }); }

  /** Where a place comes to lie. Right behind the sheet's back it would have two: `side` says which, 1 for the one on the right of the court. */
  at([x, z]: At, side = 0): [u: number, v: number] {
    const { wide, high, facing, reach, near, even } = this.cut;
    const [dx, dz] = [(x - EYE[0]) * facing, (z - EYE[1]) * facing];
    let turn = Math.atan2(dx, -dz) * DEG;
    if (side && Math.abs(dx) < 1e-6) turn = Math.abs(turn) * side * facing;
    return [(turn / (2 * reach) + 0.5) * wide, (Math.log((Math.max(1, Math.hypot(dx, dz)) + even) / (near + even)) / this.deep) * high];
  }

  /** Pixels for one meter at a place, across and down. */
  scale([x, z]: At): [across: number, down: number] {
    const { wide, high, reach, even } = this.cut;
    const away = Math.max(1, Math.hypot(x - EYE[0], z - EYE[1]));
    return [(wide / (2 * reach)) * (DEG / away), high / this.deep / (away + even)];
  }

  /** An outline may run around behind the sheet's back, where its two ends are. Then it comes in two halves. */
  halves(ring: readonly At[]): [ring: readonly At[], side: number][] {
    const { facing } = this.cut;
    const behind = ([, z]: At): boolean => (z - EYE[1]) * facing > 0;
    const through = ring.some((a, i) => {
      const b = ring[(i + 1) % ring.length];
      if (a[0] > EYE[0] === b[0] > EYE[0]) return false;
      const k = (EYE[0] - a[0]) / (b[0] - a[0]);
      return behind([EYE[0], a[1] + (b[1] - a[1]) * k]);
    });
    if (!through) return [[ring, 0]];
    return [1, -1].map((side) => {
      const half: At[] = [];
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const [p, q] = [(a[0] - EYE[0]) * side, (b[0] - EYE[0]) * side];
        if (p >= 0) half.push(a);
        if (p > 0 !== q > 0 && p !== q) half.push([EYE[0], a[1] + ((b[1] - a[1]) * p) / (p - q)]);
      });
      return [half, side];
    });
  }

  get uniform(): Vector4 { const { facing, reach, near, even } = this.cut; return new Vector4(facing, 0.5 / reach, near + even, 1 / this.deep); }
}

/** What the court sees: a little wider than any camera looks in play. */
export const FROM_COURT = new Sheet({ wide: 1152, high: 512, facing: 1, reach: 73, near: 84, far: 570, even: 0, ends: true });
/** Everything around it: behind us, and far out on both sides. Only the camera that comes down from the sky sees it. */
export const AROUND = new Sheet({ wide: 1536, high: 768, facing: -1, reach: 109, near: 0, far: 640, even: 30 });
/** Sets `vMap` from `vPlace`. `sheet` and `even` belong to the sheet. */
export const ON_SHEET = /* glsl */ `
  vec2 fromEye = (vPlace.xz - vec2(${EYE[0].toFixed(1)}, ${EYE[1].toFixed(1)})) * sheet.x;
  vMap = vec2(degrees(atan(fromEye.x, -fromEye.y)) * sheet.y + 0.5, log((max(length(fromEye), 1.0) + even) / sheet.z) * sheet.w);`;

const css = (hex: number): string => `#${hex.toString(16).padStart(6, '0')}`;
const mixed = (a: number, b: number, k: number): number => [16, 8, 0].reduce((sum, at) => sum | (Math.round(((a >> at) & 255) * (1 - k) + ((b >> at) & 255) * k) << at), 0);
const PAVING = 0xcbbfa8;
/** The old road: two tracks of pale gravel, and grass between them. */
const GRAVEL = 0xe0d2ab;
const TUFTS = 0xaeab78;
const ROAD = { avenue: 0x86807a, street: 0x8b857e, lane: 0x99928a, path: 0xd6c49c };
const PATCH = { grass: 0x8fae5a, meadow: 0xa4aa5b, paving: 0xc2b8a6, sand: 0xdcc48e, plots: 0xa58d62, wood: 0x5c7a3c, water: 0x7fa3ad };

/** Where people cross: the middle of each crossing, the way the street runs there, and how wide it is. */
function* crossings(plan: TownPlan): Generator<undefined, [at: At, way: At, wide: number][]> {
  const widthOf = (s: Street): number => s.wide ?? WIDE[s.kind];
  const big = plan.streets.filter((s) => s.kind === 'street' || s.kind === 'avenue');
  const lines = new Map(plan.streets.map((s) => [s, along(lineOf(s), 1, 0)]));
  const out: [At, At, number][] = [];
  for (const a of big) for (const b of plan.streets) {
    if (b === plan.streets[0]) yield;
    if (a === b || (b.kind !== 'street' && b.kind !== 'avenue' && !b.over)) continue;
    const mine = lines.get(a)!;
    const other = lines.get(b)!;
    // Only the last two meters count, so nine are far: and from there it takes at least seven steps of one meter to come near.
    const apart = mine.map(() => 9);
    for (let i = 0; i < mine.length; i += apart[i] < 9 ? 1 : 7) apart[i] = nearness(other, mine[i].at, 1, 9);
    apart.forEach((d, i) => {
      if (d > 1 || d > (apart[i - 1] ?? 9) || d >= (apart[i + 1] ?? 9)) return;
      // Two ends that meet are one street that goes on.
      const [first, last] = [other[0].at, other[other.length - 1].at];
      const ends = (line: typeof mine, k: number): boolean => k < 3 || k > line.length - 4;
      if (ends(mine, i) && Math.min(Math.hypot(first[0] - mine[i].at[0], first[1] - mine[i].at[1]), Math.hypot(last[0] - mine[i].at[0], last[1] - mine[i].at[1])) < 3) return;
      for (const side of [-1, 1]) {
        const k = i + side * Math.round(widthOf(b) / 2 + 5);
        if (k <= 1 || k >= mine.length - 2) continue;
        const { at, way } = mine[k];
        // One crossing serves all who want to get over the same road near there.
        const near = out.some(([q, w]) => Math.hypot(q[0] - at[0], q[1] - at[1]) < 18 && Math.abs(w[0] * way[0] + w[1] * way[1]) > 0.6);
        if (!near) out.push([at, way, widthOf(a)]);
      }
    });
  }
  return out;
}

/** Trees and bushes under the windows of the long houses, as people have planted them. They are painted and cost nothing. */
function* yardTrees(plan: TownPlan, ways: readonly Way[], page: Painter, rng: Rng): Generator<undefined, void> {
  const roads = plan.streets.map((s) => ({ half: (s.wide ?? WIDE[s.kind]) / 2 + (s.kind === 'street' || s.kind === 'avenue' ? 4.5 : 2), points: along(lineOf(s), 3, 0) }));
  const paths = ways.map(({ line, wide }) => ({ room: wide / 2 + 1.75, points: along(line, 2, 0) }));
  const rings = plan.houses.map((h) => { const { left, right } = outline(h); return [...left, ...[...right].reverse()]; });
  const things = plan.things.map((t) => ({ at: t.at, far: t.what === 'court' ? 19 : t.what === 'parking' ? (t.long ?? 30) / 2 + 3 : t.what === 'garages' ? (t.long ?? 30) / 2 + 2 : 12 }));
  const free = ([x, z]: At): boolean => !rings.some((r) => inside(r, [x, z])) && !roads.some(({ half, points }) => nearness(points, [x, z], 3, half) < half) && !paths.some(({ room, points }) => nearness(points, [x, z], 2, room) < room) && !things.some(({ at, far }) => Math.hypot(at[0] - x, at[1] - z) < far) && !plan.patches.some((q) => q.what !== 'grass' && inside(q.ring, [x, z]));
  const crown = (at: At, size: number): void => {
    const ring = (dx: number, dz: number, k: number): At[] => Array.from({ length: 7 }, (_, i): At => [at[0] + dx + Math.cos(i * 0.9) * size * k, at[1] + dz + Math.sin(i * 0.9) * size * k]);
    page.fill(ring(0.9, 0.9, 1.05), css(0x6d8244));
    page.fill(ring(0, 0, 1), css([0x58793a, 0x648741, 0x4f6f35, 0x6f9148][Math.floor(rng.next() * 4)]));
  };
  for (const t of plan.trees) if (t.flat) crown(t.at, t.size);
  for (const [i, h] of plan.houses.entries()) {
    if (h.roof !== undefined) continue;
    yield;
    for (const { ring: [l0, l1, r1, r0] } of pieces(h, () => 0, i)) for (const [a, b, o] of [[l0, l1, r0], [r0, r1, l0]] as const) {
      const deep = Math.hypot(a[0] - o[0], a[1] - o[1]);
      const out: At = [(a[0] - o[0]) / deep, (a[1] - o[1]) / deep];
      for (const t of [0.12, 0.34, 0.66, 0.88]) for (const [off, chance] of [[5.5, 0.62], [11.5, 0.4], [18, 0.26]]) {
        const spot: At = [a[0] + (b[0] - a[0]) * t + out[0] * (off + rng.range(-1.5, 1.5)) + rng.range(-1.6, 1.6), a[1] + (b[1] - a[1]) * t + out[1] * (off + rng.range(-1.5, 1.5)) + rng.range(-1.6, 1.6)];
        const size = rng.range(1.3, 2.9);
        if (rng.chance(chance) && free(spot)) crown(spot, size);
      }
    }
  }
}

/** Paints places in the town onto all sheets that show them. Their alpha will hold the light of the street lamps, which is painted apart. */
class Painter {
  readonly pages: { sheet: Sheet; g: CanvasRenderingContext2D }[];
  constructor(sheets: readonly Sheet[], ground: string) {
    this.pages = sheets.map((sheet) => {
      const canvas = document.createElement('canvas');
      canvas.width = sheet.cut.wide;
      canvas.height = sheet.cut.high;
      const g = canvas.getContext('2d', { willReadFrequently: true })!;
      g.fillStyle = ground;
      g.fillRect(0, 0, canvas.width, canvas.height);
      return { sheet, g };
    });
  }
  /** Straight edges on the ground are bent here, so they go down in short pieces. False if nothing of it lies on this sheet. */
  private outline(sheet: Sheet, g: CanvasRenderingContext2D, ring: readonly At[]): boolean {
    const { wide, high } = sheet.cut;
    let shows = false;
    g.beginPath();
    for (const [half, side] of sheet.halves(ring)) {
      const spots = half.map((q) => sheet.at(q, side));
      const out = (k: 0 | 1, end: number): boolean => spots.every((q) => q[k] < -60) || spots.every((q) => q[k] > end + 60);
      if (!spots.length || out(0, wide) || out(1, high)) continue;
      shows = true;
      half.forEach((a, i) => {
        const b = half[(i + 1) % half.length];
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.min(6, 1.5 + 0.06 * Math.hypot(a[0] - EYE[0], a[1] - EYE[1]))));
        for (let k = 0; k < n; k++) {
          const [u, v] = k ? sheet.at([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], side) : spots[i];
          if (i || k) g.lineTo(u, v); else g.moveTo(u, v);
        }
      });
      g.closePath();
    }
    return shows;
  }
  /** With `over` a shape covers a little more than its own place, so that no seam shows to the next one. */
  fill(ring: readonly At[], color: string, over = false): void {
    for (const { sheet, g } of this.pages) {
      if (!this.outline(sheet, g, ring)) continue;
      g.fillStyle = color;
      g.fill();
      if (!over) continue;
      g.strokeStyle = color;
      g.lineWidth = 0.7;
      g.stroke();
    }
  }
  /** Until it is taken back with `open`, only what lies in this ring gets painted. */
  only(ring: readonly At[]): void { for (const { sheet, g } of this.pages) { g.save(); this.outline(sheet, g, ring); g.clip(); } }
  open(): void { for (const { g } of this.pages) g.restore(); }
  stroke(line: readonly At[], color: string, wide: number): void {
    const half = wide / 2;
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, nz] = [(-(b[1] - a[1]) / long) * half, ((b[0] - a[0]) / long) * half];
      this.fill([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], color);
    }
    if (wide > 1.5) for (const p of line) this.fill(Array.from({ length: 10 }, (_, k): At => [p[0] + Math.cos((k / 10) * Math.PI * 2) * half, p[1] + Math.sin((k / 10) * Math.PI * 2) * half]), color);
  }
  /** Has the browser draw now what it was only told so far, or all of it would come due in one long frame at the end. */
  settle(): undefined { for (const { g } of this.pages) g.getImageData(0, 0, 1, 1); }
  glow(p: At, far: number, strong: number): void {
    for (const { sheet, g } of this.pages) {
      const [across, down] = sheet.scale(p);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.translate(...sheet.at(p));
      g.scale(far * across, far * down);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      r.addColorStop(0, `rgba(255,255,255,${strong})`);
      r.addColorStop(0.35, `rgba(255,255,255,${strong * 0.45})`);
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
  }
}

/** The town's ground from above, drawn once and in small portions: streets, yards, gardens. */
export function* paintMap(plan: TownPlan, sheets: readonly Sheet[]): Generator<undefined, DataTexture[]> {
  const rng = new Rng(77);
  const page = new Painter(sheets, css(GREENS[0]));
  const fill = (ring: readonly At[], color: number): void => page.fill(ring, css(color));
  const stroke = (line: readonly At[], color: number, wide: number): void => page.stroke(line, css(color), wide);

  // Grass in broad facets, like the lawn of our own yard.
  const CELL = 26;
  const spots = new Map<string, At>();
  const at = (i: number, j: number): At => {
    const key = `${i},${j}`;
    if (!spots.has(key)) spots.set(key, [(i + rng.range(-0.3, 0.3)) * CELL, (j + rng.range(-0.3, 0.3)) * CELL]);
    return spots.get(key)!;
  };
  for (let i = -26; i <= 26; i++) for (let j = -26; j <= 25; j++) for (const t of [[at(i, j), at(i + 1, j), at(i + 1, j + 1)], [at(i, j), at(i + 1, j + 1), at(i, j + 1)]]) {
    if (j === -26) yield i % 4 ? undefined : page.settle();
    let color = GREENS[Math.floor(rng.next() * GREENS.length)];
    const chance = rng.next();
    const { own, dirt } = lawnAt((t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3, chance);
    color = mixed(mixed(color, OWN_LAWN, own), DIRT, dirt);
    page.fill(t, css(color), true);
  }
  // A wood from above: crown beside crown.
  const crowns = (ring: readonly At[]): void => {
    const [xs, zs] = [ring.map((q) => q[0]), ring.map((q) => q[1])];
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 5.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 5.5) {
      const at: At = [x + rng.range(-4.5, 4.5), z + rng.range(-4.5, 4.5)];
      const size = rng.range(1.5, 4.6);
      if (!inside(ring, at)) continue;
      const turn = rng.range(0, 1);
      const crown = (dx: number, k: number): At[] => Array.from({ length: 9 }, (_, i): At => { const r = size * k * (1 + 0.14 * Math.sin(i * 2.6 + turn * 9)); return [at[0] + dx + Math.cos(i * 0.698 + turn) * r, at[1] + dx + Math.sin(i * 0.698 + turn) * r]; });
      fill(crown(0.9, 1.08), 0x46632f);
      fill(crown(0, 1), [0x547538, 0x587a3a, 0x5f813e, 0x50703a][Math.floor(rng.next() * 4)]);
    }
  };
  for (const p of plan.patches) {
    yield page.settle();
    fill(p.ring, PATCH[p.what]);
    if (p.what === 'wood') crowns(p.ring);
    // Tall grass does not end at a line: it thins out, and there are tufts of it in the lawn.
    if (p.what === 'meadow') for (const { at: q } of along([...p.ring, p.ring[0]], 3.2)) {
      const [c, r]: [At, number] = [[q[0] + rng.range(-5, 5), q[1] + rng.range(-5, 5)], rng.range(1.2, 4.2)];
      fill(Array.from({ length: 7 }, (_, i): At => { const far = r * (1 + 0.22 * Math.sin(i * 2.4 + r * 5)); return [c[0] + Math.cos(i * 0.898) * far, c[1] + Math.sin(i * 0.898) * far]; }), rng.chance(0.5) ? PATCH.meadow : GREENS[Math.floor(rng.next() * GREENS.length)]);
    }
    if (p.what !== 'plots') continue;
    // Vegetable gardens: bed beside bed, each as long and as wide as somebody wanted it.
    page.only(p.ring);
    const [xs, zs] = [p.ring.map((q) => q[0]), p.ring.map((q) => q[1])];
    for (let z = Math.min(...zs); z < Math.max(...zs); z += 15) for (let x = Math.min(...xs), wide = 0; x < Math.max(...xs); x += wide + 0.9) {
      wide = rng.range(2.4, 6.5);
      fill([[x, z + rng.range(0, 1.5)], [x + wide, z + rng.range(0, 1.5)], [x + wide, z + 13.6], [x, z + 13.6]], [0x7d9148, 0x93895a, 0x6f8a44, 0xa39562, 0x86984f][Math.floor(rng.next() * 5)]);
    }
    page.open();
  }
  for (const w of plan.woods) { yield page.settle(); fill(w.ring, PATCH.wood); crowns(w.ring); }
  yield page.settle();
  // Around every small house some grass is left between its walls and the beds.
  for (const [i, h] of plan.houses.entries()) {
    if (h.roof === undefined) continue;
    const { left, right } = outline(h);
    const ring = [...left, ...[...right].reverse()];
    stroke([...ring, ring[0]], GREENS[2], 5);
    fill(ring, GREENS[2]);
    if (i % 12 === 0) yield page.settle();
  }
  yield page.settle();
  const ways: Way[] = [...(yield* doorPaths(plan)).map((line) => ({ line, wide: FEET })), ...(yield* yardPaths(plan))];
  yield* yardTrees(plan, ways, page, rng);
  yield page.settle();

  const widthOf = (s: Street): number => s.wide ?? WIDE[s.kind];
  for (const [i, { line, wide }] of ways.entries()) { if (wide === FEET) stroke(line, ROAD.path, wide); if (i % 30 === 0) yield page.settle(); }
  yield page.settle();
  // Sidewalks under all the roads first, so that crossings stay open.
  for (const s of plan.streets) if (s.kind === 'street' || s.kind === 'avenue') { stroke(lineOf(s), PAVING, widthOf(s) + 6); yield page.settle(); }
  for (const s of plan.streets) if (s.kind === 'lane') { stroke(lineOf(s), PAVING, widthOf(s) + 1.6); yield; }
  yield page.settle();
  const drives = ways.filter(({ wide }) => wide !== FEET);
  for (const { line, wide } of drives) stroke(line, PAVING, wide + 1.2);
  const roads = function* (kind: Street['kind']): Generator<undefined, void> { for (const s of plan.streets) if (s.kind === kind && !s.over) { stroke(lineOf(s), ROAD[kind], widthOf(s)); yield; } yield page.settle(); };
  yield* roads('path');
  for (const { line, wide } of drives) stroke(line, ROAD.lane, wide);
  yield* roads('lane');
  // The old road was there before the streets, and where they cross it their asphalt goes over it.
  for (const s of plan.streets) if (s.over) { stroke(lineOf(s), GRAVEL, widthOf(s)); stroke(lineOf(s), TUFTS, 1.1); yield page.settle(); }
  yield* roads('street');
  yield* roads('avenue');
  // Bridges: a stone rail on both sides, and its shadow on the water.
  const water = plan.patches.filter((p) => p.what === 'water').map((p) => p.ring);
  for (const s of plan.streets) if (s.kind !== 'path' || s.over) {
    yield;
    const rail = widthOf(s) / 2 + (s.kind === 'street' || s.kind === 'avenue' ? 3.2 : 0.9);
    for (const side of [1, -1]) for (const { at: [x, z], way } of along(lineOf(s), 2)) {
      const part = (off: number): At[] => [-1.15, 1.15].map((t): At => [x - way[1] * off * side + way[0] * t, z + way[0] * off * side + way[1] * t]);
      if (!water.some((ring) => inside(ring, part(rail)[0]))) continue;
      if (way[0] * side - way[1] * side > 0) stroke(part(rail + 1.7), 0x5d808c, 2.4);
      stroke(part(rail), 0xe9e1cd, 1.1);
    }
  }
  yield page.settle();
  for (const s of plan.streets) if (s.kind === 'avenue') for (const { at: p, way } of along(lineOf(s), 11)) stroke([[p[0] - way[0] * 2.5, p[1] - way[1] * 2.5], [p[0] + way[0] * 2.5, p[1] + way[1] * 2.5]], 0xe6dfd0, 0.7);

  for (const [at, way, wide] of yield* crossings(plan)) for (let k = -wide / 2 + 0.6; k < wide / 2; k += 1.15) {
    const q = (along: number): At => [at[0] - way[1] * k + way[0] * along, at[1] + way[0] * k + way[1] * along];
    stroke([q(-1.6), q(1.6)], 0xece4d4, 0.55);
  }

  yield page.settle();
  const light = new Painter(sheets, '#000');
  for (const s of plan.streets) {
    const narrow = s.kind === 'path' || s.kind === 'lane';
    if (s.lamps) yield light.settle();
    if (s.lamps) for (const { at: p } of along(lineOf(s), s.lamps)) light.glow(p, narrow ? 12 : 20, s.kind === 'avenue' ? 0.85 : 0.65);
  }

  yield light.settle();
  for (const t of plan.things) {
    const here = frame(t.at, -(t.turn ?? 0));
    const block = (r0: number, a0: number, r1: number, a1: number): At[] => [here(r0, a0), here(r1, a0), here(r1, a1), here(r0, a1)];
    const half = (t.long ?? 30) / 2;
    if (t.what === 'court') {
      fill(block(-16, -9.5, 16, 9.5), 0xb3a692);
      fill(block(-14, -7.5, 14, 7.5), t.color ?? 0x4f7f78);
      for (const s of [-1, 1]) fill(block(s * 14, -2.4, s * 8.2, 2.4), 0xb5573c);
      stroke([...block(-14, -7.5, 14, 7.5), here(-14, -7.5)], 0xf2ecdc, 0.5);
      stroke([here(0, -7.5), here(0, 7.5)], 0xf2ecdc, 0.5);
      if (t.lit) light.glow(t.at, 26, 0.95);
    }
    if (t.what === 'playground') {
      // No two yards have the same: swings on sand, a little football pitch, a round place with a ring of benches.
      const nth = plan.things.filter((o) => o.what === 'playground').indexOf(t);
      const kind = t.sort ?? nth % 3;
      // Nor the same size, nor the same way round.
      const k = [1, 0.82, 1.2, 0.92, 1.1][nth % 5];
      const m = nth % 2 ? -k : k;
      const paint = (i: number): number => [0xb9614a, 0x5f88a0, 0xd0a04c, 0x7c8f5a, 0x8c6f8f][(nth + i) % 5];
      if (kind === 0) {
        fill(nth % 4 < 2 ? block(-9 * k, -7 * k, 9 * k, 7 * k) : Array.from({ length: 12 }, (_, i) => here(Math.cos(i * 0.5236) * 9.5 * k * (1 + 0.1 * Math.sin(i * 2.1 + nth)), Math.sin(i * 0.5236) * 7.4 * k)), 0xd6c092);
        fill(block(-6.4 * m, -4 * k, -2.8 * m, -0.4 * k), paint(0));
        fill(block(1 * m, 0.8 * k, 5.4 * m, 3.6 * k), paint(1));
        if (nth % 3) fill(block(1.6 * m, -4.4 * k, 3.4 * m, -2 * k), paint(2));
      }
      if (kind === 1) { fill(block(-10 * k, -6 * k, 10 * k, 6 * k), 0x7fa05a); stroke([...block(-9.4 * k, -5.4 * k, 9.4 * k, 5.4 * k), here(-9.4 * k, -5.4 * k)], 0xe9e6d2, 0.45); stroke([here(0, -5.4 * k), here(0, 5.4 * k)], 0xe9e6d2, 0.45); }
      if (kind === 2) {
        const round = (r: number, n = 16): At[] => Array.from({ length: n }, (_, i) => here(Math.cos((i / n) * Math.PI * 2 + 0.4) * r * k, Math.sin((i / n) * Math.PI * 2 + 0.4) * r * k));
        const corners = nth % 2 ? 16 : 6;
        fill(round(8, corners), 0xc2b8a6);
        fill(round(5.6, corners), 0x8fae5a);
        if (nth % 4 < 2) fill(round(2.4), 0xd6c092); else for (const a of [0.4, 1.97]) stroke([here(Math.cos(a) * 5.6 * k, Math.sin(a) * 5.6 * k), here(-Math.cos(a) * 5.6 * k, -Math.sin(a) * 5.6 * k)], 0xc2b8a6, 1.3);
      }
      if (t.lit) light.glow(t.at, 20, 0.8);
    }
    if (t.what === 'parking') {
      fill(block(-half, -6, half, 6), 0x99928a);
      for (let r = -half; r <= half; r += 2.7) stroke([here(r, 1.4), here(r, 6)], 0xe6dfd0, 0.3);
      // Cars that nobody ever sees from the court are only painted.
      if (t.flat) for (let r = -half + 1.35; r < half; r += 2.7) if (rng.chance(0.62)) { fill(block(r - 0.9, 1.7, r + 0.9, 5.7), [0xb9473a, 0xe6e0d2, 0x4d6f86, 0x8a8f8c, 0xd2a13e, 0x5a6b4b][Math.floor(rng.next() * 6)]); fill(block(r - 0.75, 2.9, r + 0.75, 4.6), 0x3c4147); }
    }
    if (t.what === 'garages') fill(block(-half - 1, -9, half + 1, 4), 0xa69d90);
  }
  yield page.settle();
  // A darker foot around every house, as from rain that runs off the walls.
  for (const [i, h] of plan.houses.entries()) {
    if (i % 6 === 0) yield page.settle();
    const rings = pieces(h, plan.hill, i).map((q) => q.ring);
    for (const ring of rings) stroke([...ring, ring[0]], 0xa79c86, 2.4);
    for (const ring of rings) fill(ring, 0x8d857a);
  }

  const out: DataTexture[] = [];
  for (const [i, { sheet: { cut: { wide, high, ends } }, g }] of page.pages.entries()) {
    yield page.settle();
    const lit = light.pages[i].g;
    g.fillStyle = css(GREENS[0]);
    lit.fillStyle = '#000';
    if (ends) for (const x of [0, wide - 4]) { g.fillRect(x, 0, 4, high); lit.fillRect(x, 0, 4, high); }
    const color = g.getImageData(0, 0, wide, high).data;
    yield;
    const lamps = lit.getImageData(0, 0, wide, high).data;
    yield;
    const data = new Uint8Array(color.buffer);
    for (let k = 3; k < data.length; k += 4) data[k] = lamps[k - 3];
    const map = new DataTexture(data, wide, high, RGBAFormat, UnsignedByteType);
    map.colorSpace = SRGBColorSpace;
    map.generateMipmaps = true;
    map.minFilter = LinearMipmapLinearFilter;
    map.magFilter = LinearFilter;
    map.anisotropy = 4;
    map.needsUpdate = true;
    out.push(map);
  }
  return out;
}

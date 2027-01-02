import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, MathUtils, Vector3 } from 'three';
import { Rng } from '../../../sim/rng.ts';
import { GREENS } from '../lawn.ts';
import type { At, House, TownPlan } from './plan.ts';
import { along, EYE, frame, inside, lineOf, nearness, outline, pieces, whole, WIDE } from './plan.ts';

type P = readonly [number, number, number];
/** What a surface shows: its own color; a front with windows; the bare end of a house; a front with shops below; the land; a street lamp; a picture on a wall with lamps in front of it. */
export const KIND = { plain: 0, front: 1, end: 2, shops: 3, land: 4, glow: 5, lit: 6 } as const;

const CAR = [0xb9473a, 0xe6e0d2, 0x4d6f86, 0x8a8f8c, 0xd2a13e, 0x5a6b4b, 0x9a4f63];
const LEAVES = [0x5f8444, 0x6a8f49, 0x54773d, 0x769650];
const DARK = [0x4d7040, 0x587a42, 0x476a3c];
const POPLAR = [0x6b7a38, 0x748340, 0x5f7236];
const DOORS = [0x6f9a97, 0xb96a3f, 0x7c8a5c, 0x8a6f86, 0xc09a4f, 0x5f7f96];
export const FLOOR = 2.85;

/** In play the camera moves ten meters to either side and up to six high. */
export const ON_COURT: readonly P[] = [-11, 0, 11].map((x): P => [EYE[0] + x, 7, EYE[1]]);

/** Collects triangles that look at one of its eyes. All others go to whoever looks from somewhere else, or are left out. */
export class Shapes {
  readonly position: number[] = [];
  readonly color: number[] = [];
  readonly wall: number[] = [];
  /** What is drawn in play only. It comes last, so that it can be cut off. */
  readonly last: (() => void)[] = [];
  /** So many corners come before that. */
  solid = 0;
  private readonly mixer = new Color();
  private readonly eyes: readonly P[];
  private readonly others: Shapes | null;
  constructor(eyes: readonly P[] = ON_COURT, others: Shapes | null = null) { this.eyes = eyes; this.others = others; }

  tri(a: P, b: P, c: P, color: number, k = 1, wall: readonly (readonly [number, number])[] = [[0, 0], [0, 0], [0, 0]], own = 0, kind: number = KIND.plain, always = false): void {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (!always && !this.eyes.some((eye) => n[0] * (eye[0] - a[0]) + n[1] * (eye[1] - a[1]) + n[2] * (eye[2] - a[2]) > 0)) {
      this.others?.tri(a, b, c, color, k, wall, own, kind);
      return;
    }
    this.mixer.set(color).multiplyScalar(k);
    for (const [i, p] of [a, b, c].entries()) {
      this.position.push(p[0], p[1], p[2]);
      this.color.push(this.mixer.r, this.mixer.g, this.mixer.b);
      this.wall.push(wall[i][0], wall[i][1], own, kind);
    }
  }

  quad(a: P, b: P, c: P, d: P, color: number, k = 1, wide = 0, low = 0, tall = 0, own = 0, kind: number = KIND.plain): void {
    this.tri(a, b, c, color, k, [[0, low], [wide, low], [wide, tall]], own, kind);
    this.tri(a, c, d, color, k, [[0, low], [wide, tall], [0, tall]], own, kind);
  }

  /** A box on a foot: the middle of its floor, turned by `turn` degrees. */
  box(at: At, foot: number, turn: number, wide: number, deep: number, tall: number, color: number, top = color, side = color, low = 0): void {
    const here = frame(at, turn);
    const p = (r: number, a: number, y: number): P => { const [x, z] = here(r, a); return [x, foot + y, z]; };
    const [w, d] = [wide / 2, deep / 2];
    this.quad(p(-w, -d, low), p(w, -d, low), p(w, -d, tall), p(-w, -d, tall), color);
    this.quad(p(w, d, low), p(-w, d, low), p(-w, d, tall), p(w, d, tall), color, 0.94);
    this.quad(p(w, -d, low), p(w, d, low), p(w, d, tall), p(w, -d, tall), side, 0.97);
    this.quad(p(-w, d, low), p(-w, -d, low), p(-w, -d, tall), p(-w, d, tall), side, 0.97);
    this.quad(p(-w, -d, tall), p(w, -d, tall), p(w, d, tall), p(-w, d, tall), top);
  }

  /** Nothing more comes but what is drawn in play only. */
  close(): void {
    this.solid = this.position.length / 3;
    for (const put of this.last) put();
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.color), 3));
    g.setAttribute('wall', new BufferAttribute(new Float32Array(this.wall), 4));
    return g;
  }
}

/** In play the town is painted this far to both sides, in degrees from straight behind the hoop. The other sheet begins there. */
export const SEAM = 72.5;
/** Directions of the land's facets, in degrees: fine where the court looks, coarse at the sides. */
const TURNS = [-112, -92, -SEAM, -60, -50, -43, -38, -34, -30.5, -27.5, -24, -20.5, -17, -13.5, -10, -6.5, -3, 0.5, 4, 7.5, 11, 14.5, 18, 21.5, 25, 29, 34, 40, 47, 54, 61, 68, SEAM, 84, 98, 112];
/** And their distances. */
const DEPTHS = [84, 104, 126, 148, 170, 194, 220, 248, 278, 310, 346, 386, 422, 446, 480, 545];

const placeOf = (plan: TownPlan, turn: number, away: number): P => {
  const t = (turn * Math.PI) / 180;
  const [x, z] = [EYE[0] + Math.sin(t) * away, EYE[1] - Math.cos(t) * away];
  return [x, away > DEPTHS[0] ? plan.hill(x, z) : -0.03, z];
};

/** Two facets between two rows, cut now one way and now the other. */
function facets(a: P, b: P, c: P, d: P, other: boolean, tone: () => number, put: (a: P, b: P, c: P, k: number) => void): void {
  if (other) { put(a, b, c, tone()); put(a, c, d, tone()); } else { put(a, b, d, tone()); put(b, c, d, tone()); }
}

/** The land that the court looks at. Beyond the painted part there is plain grass, for play only. Returns its corners, row by row. */
export function land(s: Shapes, plan: TownPlan, rng: Rng): P[][] {
  const rows = DEPTHS.map((away, k) => TURNS.map((turn, i): P => {
    const inner = k > 0 && i > 0 && i < TURNS.length - 1;
    const slip = inner ? rng.range(-0.8, 0.8) : 0;
    return placeOf(plan, turn + (Math.abs(turn) === SEAM ? 0 : slip), away + (k ? rng.range(-6, 6) * (away > 400 ? 0.4 : 1) : 0));
  }));
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i + 1 < TURNS.length; i++) {
    const beside = Math.max(Math.abs(TURNS[i]), Math.abs(TURNS[i + 1])) > SEAM;
    facets(rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i], (i + k) % 2 === 1, () => rng.range(0.93, 1.05), (a, b, c, tone) => {
      const put = (): void => s.tri(a, b, c, 0xffffff, tone, undefined, 0, KIND.land, true);
      if (beside) s.last.push(put); else put();
    });
  }
  return rows;
}

/** What the camera sees of our own yard is the yard's own ground. Behind it the town's begins. */
const OWN: readonly At[] = [[-27, -57], [-27, 17], [30, 17], [30, 8], [112, -16], [112, -57]];
/** The land goes on this far beyond the painted part, in meters from our eyes: fields and woods, until the haze takes them. */
const FARTHER = [640, 760, 930, 1150, 1450, 1850, 2400];
const FIELDS = [GREENS[0], GREENS[1], GREENS[2], GREENS[3], 0x9aa85a, 0xa4a65c, 0xb0a262, 0x7d9148];
const FAR_WOOD = 0x5c7a3c;
const FAR_ROAD = 0x8f897f;
const FAR_PAVING = 0xc1b69e;
const FAR_TRACK = 0xd4c8a2;
const FAR_WATER = 0x7fa3ad;

/** How high the land lies at one of the rows. Behind the crest the hill falls into a valley, and from there on the country is nearly level. */
function heightAt(plan: TownPlan, turn: number, away: number): number {
  const [x, , z] = placeOf(plan, turn, Math.min(away, FARTHER[0]));
  const low = plan.hill(x, z);
  const t = (turn * Math.PI) / 180;
  const roll = 14 * Math.sin(2 * t + away / 260) * Math.sin(3 * t - away / 410);
  return away <= FARTHER[0] ? low : low + (roll - low) * MathUtils.smoothstep(away, FARTHER[0], 1300);
}

/** And between the rows, where the facets are. */
function lie(plan: TownPlan, [x, z]: At): number {
  const [dx, dz] = [x - EYE[0], EYE[1] - z];
  const [turn, away] = [(Math.atan2(dx, dz) * 180) / Math.PI, Math.hypot(dx, dz)];
  const rows = [...DEPTHS, ...FARTHER];
  const k = Math.min(Math.max(1, rows.findIndex((r) => r >= away)), rows.length - 1);
  return MathUtils.lerp(heightAt(plan, turn, rows[k - 1]), heightAt(plan, turn, rows[k]), (away - rows[k - 1]) / (rows[k] - rows[k - 1]));
}

/** A street or a river on its way out of the town, as a narrow strip just above the fields. It bends a little, as they do. */
function wayOut(s: Shapes, plan: TownPlan, from: At, heading: number, wide: number, color: number, lift = 3): void {
  const LONG = 75;
  let [[x, z], turn] = [from, heading];
  const across = (): [P, P] => [-1, 1].map((side): P => { const at: At = [x - Math.sin(turn) * side * wide / 2, z + Math.cos(turn) * side * wide / 2]; return [at[0], lie(plan, at) + lift, at[1]]; }) as [P, P];
  let [a, b] = across();
  for (let i = 0; i < 22; i++) {
    turn = heading + 0.3 * Math.sin((i * LONG) / 310 + from[0]);
    x += Math.cos(turn) * LONG;
    z += Math.sin(turn) * LONG;
    const [c, d] = across();
    s.tri(a, d, c, color, 1, undefined, 0, KIND.plain, true);
    s.tri(a, b, d, color, 1, undefined, 0, KIND.plain, true);
    [a, b] = [c, d];
  }
}

/** The rest of the land: behind us, at both sides, and behind the crest of the hill. `rows` are the corners of the part before. */
function landAround(s: Shapes, plan: TownPlan, rows: readonly P[][], rng: Rng): void {
  const tone = (): number => rng.range(0.93, 1.05);
  const grass = (a: P, b: P, c: P, k: number): void => s.tri(a, b, c, GREENS[1], k, undefined, 0, KIND.plain, true);
  const mapped = (a: P, b: P, c: P, k: number): void => s.tri(a, b, c, 0xffffff, k, undefined, 0, KIND.land, true);
  const [right, left] = [TURNS.indexOf(SEAM), TURNS.indexOf(-SEAM)];
  const COLUMNS = 30;
  const wide = (360 - 2 * SEAM) / COLUMNS;
  // From the right edge of the part before, once around behind us, to its left edge.
  const around = [...DEPTHS, FARTHER[0]].map((away, k) => Array.from({ length: COLUMNS + 1 }, (_, i): P => {
    const edge = i === 0 ? right : i === COLUMNS ? left : -1;
    if (edge >= 0 && rows[k]) return rows[k][edge];
    const loose = edge < 0 && k > 0 ? 1 : 0;
    return placeOf(plan, SEAM + i * wide + loose * rng.range(-1.5, 1.5), away + loose * rng.range(-6, 6));
  }));
  for (let k = 0; k + 1 < around.length; k++) for (let i = 0; i < COLUMNS; i++) facets(around[k][i], around[k][i + 1], around[k + 1][i + 1], around[k + 1][i], (i + k) % 2 === 1, tone, mapped);
  // Behind the crest, and the last ring all around.
  const far = (turn: number, away: number): P => { const [x, , z] = placeOf(plan, turn, away); return [x, heightAt(plan, turn, away), z]; };
  const over = rows[rows.length - 1].slice(left, right + 1);
  const turns = TURNS.slice(left, right + 1);
  const crest = turns.map((turn) => far(turn, FARTHER[0]));
  const back = around[DEPTHS.length];
  crest[0] = back[COLUMNS];
  crest[crest.length - 1] = back[0];
  for (let i = 0; i + 1 < crest.length; i++) facets(over[i], over[i + 1], crest[i + 1], crest[i], i % 2 === 1, tone, grass);
  // The country: one field is some columns wide and one row deep.
  for (let i = 1; i <= COLUMNS; i++) turns.push(SEAM + i * wide);
  let ring = [...crest, ...back.slice(1)];
  for (const away of FARTHER.slice(1)) {
    // No ring may look like one, so every field ends somewhere else. The first ones are grass like that of the town.
    const ends = turns.map(() => away * rng.range(0.93, 1.07));
    ends[ends.length - 1] = ends[0];
    const next = turns.map((turn, i) => far(turn, ends[i]));
    const sown = away > FARTHER[1];
    let [color, left] = [0, 0];
    for (let i = 0; i + 1 < ring.length; i++) {
      left -= ((turns[i + 1] - turns[i]) * away) / 57;
      if (left <= 0) [color, left] = [sown && rng.chance(0.2) ? FAR_WOOD : FIELDS[Math.floor(rng.next() * (sown ? FIELDS.length : 4))], rng.range(90, 330)];
      const field = color;
      facets(ring[i], ring[i + 1], next[i + 1], next[i], i % 2 === 1, () => rng.range(0.97, 1.03), (a, b, c, k) => s.tri(a, b, c, field, k, undefined, 0, KIND.plain, true));
    }
    ring = next;
  }
  // The river and the streets that leave the town go on between them.
  for (const { what, ring: bank } of plan.patches) if (what === 'water') {
    const half = bank.length / 2;
    const middle = (i: number): At => { const [a, b] = [bank[i], bank[bank.length - 1 - i]]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    const wide = Math.hypot(bank[0][0] - bank[bank.length - 1][0], bank[0][1] - bank[bank.length - 1][1]);
    for (const [end, before] of [[middle(0), middle(2)], [middle(half - 1), middle(half - 3)]]) if (Math.hypot(...end) > 400) wayOut(s, plan, end, Math.atan2(end[1] - before[1], end[0] - before[0]), wide, FAR_WATER);
  }
  const out: { at: At; heading: number; wide: number; color: number }[] = [];
  for (const street of plan.streets) if (street.kind === 'street' || street.kind === 'avenue' || street.over) {
    const line = lineOf(street);
    for (const [[x, z], [fromX, fromZ]] of [[line[0], line[1]], [line[line.length - 1], line[line.length - 2]]]) {
      const [away, heading] = [Math.hypot(x, z - EYE[1]), Math.atan2(z - fromZ, x - fromX)];
      if (away < (street.over ? 380 : 430) || (x * Math.cos(heading) + (z - EYE[1]) * Math.sin(heading)) / away < 0.6) continue;
      // Of streets that end side by side one goes on, and both halves of the boulevard become one road.
      const beside = out.find(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 90);
      if (!beside) out.push({ at: [x, z], heading, wide: street.wide ?? WIDE[street.kind], color: street.over ? FAR_TRACK : FAR_ROAD });
      else if (Math.hypot(beside.at[0] - x, beside.at[1] - z) < 30) beside.at = [(beside.at[0] + x) / 2, (beside.at[1] + z) / 2];
    }
  }
  for (const { at, heading, wide, color } of out) {
    if (color === FAR_ROAD) wayOut(s, plan, at, heading, wide + 5, FAR_PAVING, 2.6);
    wayOut(s, plan, at, heading, wide, color);
  }

  // Close behind us: squares, small ones only where the edge of our yard needs them.
  const where = ([x, z]: At): boolean => Math.hypot(x - EYE[0], z - EYE[1]) < 88 && Math.abs((Math.atan2(x - EYE[0], EYE[1] - z) * 180) / Math.PI) > SEAM && !inside(OWN, [x, z]);
  const square = (x: number, z: number, size: number): void => {
    const spots = [0, 0.25, 0.5, 0.75, 1].flatMap((i) => [0, 0.25, 0.5, 0.75, 1].map((j) => where([x + i * size, z + j * size])));
    if (!spots.includes(true)) return;
    if (spots.includes(false) && size > 3) { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) square(x + (i * size) / 2, z + (j * size) / 2, size / 2); return; }
    if (!where([x + size / 2, z + size / 2])) return;
    const q = (i: number, j: number): P => [x + i * size, -0.04, z + j * size];
    mapped(q(1, 1), q(1, 0), q(0, 0), 0.99);
    mapped(q(0, 1), q(1, 1), q(0, 0), 0.99);
  };
  for (let x = -96; x < 96; x += 24) for (let z = -24; z < 120; z += 24) square(x, z, 24);
}

/** Roofs of our own yard that nobody on the court sees: of the two towers, and the far side of the pitched one on our right block. */
function ownRoofs(s: Shapes): void {
  for (const x of [-37, 37]) s.quad([x - 8.5, 31.6, -126], [x + 8.5, 31.6, -126], [x + 8.5, 31.6, -138], [x - 8.5, 31.6, -138], x < 0 ? 0xd9952f : 0xc8452f);
  s.quad([40.6, 16.15, -23.4], [40.6, 16.15, -55.6], [34, 19.55, -50.6], [34, 19.55, -28.4], 0x6a615a);
  s.tri([27.4, 16.15, -55.6], [34, 19.55, -50.6], [40.6, 16.15, -55.6], 0x55504b);
}

function house(s: Shapes, plan: TownPlan, h: House, own: number, rng: Rng): void {
  const n = h.line.length;
  const tall = h.floors * FLOOR + (h.roof === undefined ? 0.9 : 0.3);
  const front = h.shops ? KIND.shops : KIND.front;
  const parts = pieces(h, plan.hill, own);
  const p = ([x, z]: At, foot: number, y: number): P => [x, foot + y, z];
  parts.forEach(({ ring: [l0, l1, r1, r0], foot, under, first, last }, i) => {
    const wall = (a: At, b: At, color: number, kind: number): void => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // Whole windows only, none cut by a corner.
      const wide = Math.max(1, Math.round(long / 3.2)) * 3.2;
      s.quad(p(a, foot, under), p(b, foot, under), p(b, foot, 0), p(a, foot, 0), color, 0.72);
      s.quad(p(a, foot, 0), p(b, foot, 0), p(b, foot, tall), p(a, foot, tall), color, 1, wide, 0, tall, 1 + ((own * 7 + i * 3) % 89), kind);
    };
    wall(l1, l0, h.wall, front);
    wall(r0, r1, h.wall, front);
    // Between two sections only a strip of the wall shows, where one is higher or stands out.
    const same = (q?: (typeof parts)[number]): boolean => !!q && q.foot === foot;
    if (first) wall(l0, r0, h.end ?? h.wall, KIND.end);
    else if (h.roof === undefined && !(same(parts[i - 1]) && near(parts[i - 1].ring[1], l0))) s.quad(p(l0, foot, 0), p(r0, foot, 0), p(r0, foot, tall), p(l0, foot, tall), h.wall, 0.94);
    if (last) wall(r1, l1, h.end ?? h.wall, KIND.end);
    else if (h.roof === undefined && !(same(parts[i + 1]) && near(parts[i + 1].ring[0], l1))) s.quad(p(r1, foot, 0), p(l1, foot, 0), p(l1, foot, tall), p(r1, foot, tall), h.wall, 0.94);
    if (h.roof !== undefined) return;
    s.quad(p(l1, foot, tall), p(l0, foot, tall), p(r0, foot, tall), p(r1, foot, tall), 0x9b948a, 1);
    // The staircase stands out above the roof.
    if (h.floors > 3) s.box([(l0[0] + r1[0]) / 2, (l0[1] + r1[1]) / 2], foot + tall, MathUtils.radToDeg(Math.atan2(l1[1] - l0[1], l1[0] - l0[0])), 4, 4.4, 2.2, h.wall, 0x8d877e, h.wall);
  });
  const foot = parts[0].foot;
  if (h.roof !== undefined) {
    const { left, right } = outline(h);
    const rise = ((h.deep ?? 12) / 2) * 0.72;
    const ridge = h.line.map((q, i): P => {
      // A hip at both ends.
      if (i > 0 && i < n - 1) return p(q, foot, tall + rise);
      const o = i ? h.line[n - 2] : h.line[1];
      const long = Math.hypot(o[0] - q[0], o[1] - q[1]);
      const k = Math.min(0.4, 3.4 / long);
      return p([q[0] + (o[0] - q[0]) * k, q[1] + (o[1] - q[1]) * k], foot, tall + rise);
    });
    for (let i = 0; i + 1 < n; i++) {
      s.quad(p(left[i + 1], foot, tall), p(left[i], foot, tall), ridge[i], ridge[i + 1], h.roof, 1);
      s.quad(p(right[i], foot, tall), p(right[i + 1], foot, tall), ridge[i + 1], ridge[i], h.roof, 0.96);
    }
    s.tri(p(left[0], foot, tall), p(right[0], foot, tall), ridge[0], h.roof, 1.06);
    s.tri(p(right[n - 1], foot, tall), p(left[n - 1], foot, tall), ridge[n - 1], h.roof, 1.06);
    for (const { at } of along(h.line, 15, 6)) s.box(at, foot + tall + rise * 0.55, 0, 1.1, 1.1, rise * 0.45 + 1.6, 0xa5664c);
    return;
  }
  if (h.floors > 7 && rng.chance(0.6)) { const [x, z] = h.line[0]; s.box([x, z], foot + tall, 0, 0.35, 0.35, 5.5, 0x6d6a68); }
}
const near = (a: At, b: At): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.1;

/** How high above the ground the corners of a leaf stand: the light of a street lamp only reaches the lower ones. */
const high = (foot: number, ...corners: P[]): [number, number][] => corners.map((q) => [0, Math.max(0, q[1] - foot)]);
const leaf = new Vector3();
const BALL = new IcosahedronGeometry(1, 0).getAttribute('position');
export function tree(s: Shapes, rng: Rng, x: number, z: number, foot: number, size: number, tall: number, colors = LEAVES): void {
  const color = colors[Math.floor(rng.next() * colors.length)];
  const turn = rng.range(0, 3);
  const [c, q] = [Math.cos(turn), Math.sin(turn)];
  const corner = (i: number): P => {
    leaf.fromBufferAttribute(BALL, i);
    return [x + (leaf.x * c + leaf.z * q) * size, foot + tall * 0.56 + leaf.y * tall * 0.46, z + (leaf.z * c - leaf.x * q) * size];
  };
  for (let i = 0; i < BALL.count; i += 3) {
    const [a, b, d] = [corner(i), corner(i + 1), corner(i + 2)];
    s.tri(a, b, d, color, rng.range(0.9, 1.08), high(foot, a, b, d));
  }
}

export function poplar(s: Shapes, rng: Rng, x: number, z: number, foot: number, tall: number): void {
  const color = POPLAR[Math.floor(rng.next() * POPLAR.length)];
  const N = 5;
  const turn = rng.range(0, 1.2);
  const wide = tall * rng.range(0.066, 0.08);
  const LEVELS = [[0.04, 0.3], [0.36, 1], [0.72, 0.8], [1, 0]].map(([y, r]) => [y * tall, r * wide]);
  const rim = (i: number, j: number): P => { const a = turn + j * 0.5 + (i / N) * Math.PI * 2; return [x + Math.cos(a) * LEVELS[j][1], foot + LEVELS[j][0], z + Math.sin(a) * LEVELS[j][1]]; };
  for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) {
    const k = rng.range(0.88, 1.08) * (j ? 1 : 0.9);
    const [a, b, c, d] = [rim(i + 1, j), rim(i, j), rim(i, j + 1), rim(i + 1, j + 1)];
    s.tri(a, b, c, color, k, high(foot, a, b, c));
    if (j < 2) s.tri(a, c, d, color, k * 0.97, high(foot, a, c, d));
  }
}

function car(s: Shapes, at: At, foot: number, turn: number, rng: Rng): void {
  const color = CAR[Math.floor(rng.next() * CAR.length)];
  s.box(at, foot + 0.35, turn, 1.8, 4.2, 0.75, color);
  s.box(at, foot + 1.1, turn, 1.6, 2.1, 0.6, 0x3c4147, color);
}

function* streets(s: Shapes, plan: TownPlan, rng: Rng, asked: (one: object) => boolean): Generator<undefined, void> {
  const rings = plan.houses.map((h) => { const { left, right } = outline(h); return [...left, ...[...right].reverse()]; });
  const water = plan.patches.filter((p) => p.what === 'water').map((p) => p.ring);
  /** `room` is for a crown: it reaches into no window either. */
  const free = ([x, z]: At, room = 0): boolean => !water.some((ring) => inside(ring, [x, z])) && ![[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]].some(([dx, dz]) => rings.some((ring) => inside(ring, [x + dx, z + dz])));
  const roads = plan.streets.filter((o) => o.kind !== 'path' || o.over).map((o) => ({ of: o, room: (o.wide ?? WIDE[o.kind]) / 2 + 1.5, row: along(lineOf(o), 3, 0) }));
  for (const street of plan.streets) {
    if (!asked(street)) continue;
    yield;
    const line = lineOf(street);
    const wide = street.wide ?? WIDE[street.kind];
    const beside = (gap: number, off: number, from: number, put: (at: At, way: At, side: number, i: number) => void, loose = 0): void => {
      for (const side of [-1, 1]) along(line, gap, from + (side > 0 ? gap * 0.3 : 0)).forEach(({ at, way }, i) => {
        const slip = loose ? rng.range(-loose, loose) * gap : 0;
        const spot: At = [at[0] - way[1] * off * side + way[0] * slip, at[1] + way[0] * off * side + way[1] * slip];
        // Crossings stay open.
        const crosses = roads.some(({ of, room, row }) => of !== street && nearness(row, spot, 3, room) < room);
        if (!crosses && free(spot, off > wide / 2 ? 3 : 0)) put(spot, way, side, i);
      });
    };
    if (street.lamps) {
      const narrow = street.kind === 'path' || street.kind === 'lane';
      along(line, street.lamps).forEach(({ at, way }, i) => {
        const side = i % 2 ? 1 : -1;
        const off = wide / 2 + 0.8;
        const [x, z] = [at[0] - way[1] * off * side, at[1] + way[0] * off * side];
        const foot = plan.hill(x, z);
        const tall = narrow ? 5 : 8.5;
        s.quad([x - 0.1, foot, z], [x + 0.1, foot, z], [x + 0.1, foot + tall, z], [x - 0.1, foot + tall, z], 0x6b6862);
        const [r, h] = narrow ? [0.34, 0.5] : [0.62, 0.42];
        s.quad([x - r, foot + tall, z + 0.1], [x + r, foot + tall, z + 0.1], [x + r * 0.7, foot + tall + h, z + 0.1], [x - r * 0.7, foot + tall + h, z + 0.1], 0xb9b4a6, 1, 0, 0, 0, 0, KIND.glow);
      });
    }
    // Nobody planted them with a ruler, and here and there one is gone.
    if (street.trees) beside(street.trees, wide / 2 + 2.4, 4, ([x, z]) => {
      if (rng.chance(street.poplars ? 0.05 : 0.24)) return;
      const foot = plan.hill(x, z);
      if (street.poplars) poplar(s, rng, x, z, foot, rng.range(13, 18));
      else { const size = rng.range(1.9, 3.3); tree(s, rng, x, z, foot, size, size * rng.range(2.2, 2.8)); }
    }, street.poplars ? 0.08 : 0.3);
    // Trees and cars stand on no bridge either.
    if (street.cars) beside(street.cars, wide / 2 - 1.1, 9, ([x, z], way) => { if (rng.chance(0.72)) car(s, [x, z], plan.hill(x, z), MathUtils.radToDeg(Math.atan2(way[0], -way[1])), rng); });
  }
}

function things(s: Shapes, plan: TownPlan, rng: Rng, asked: (one: object) => boolean): void {
  for (const t of plan.things) {
    if (t.flat || !asked(t)) continue;
    const turn = -(t.turn ?? 0);
    const here = frame(t.at, turn);
    const foot = plan.hill(...t.at);
    const at = (r: number, a: number, y: number): P => { const [x, z] = here(r, a); return [x, plan.hill(x, z) + y, z]; };
    if (t.what === 'garages') {
      const long = t.long ?? 30;
      const n = Math.round(long / 3.3);
      s.box(t.at, foot, turn, long, 6, 2.5, 0xb7aa96, 0x8f877c, 0xb7aa96, -3);
      for (let i = 0; i < n; i++) {
        const r = -long / 2 + (i + 0.5) * (long / n);
        const q = (dr: number, y: number): P => { const [x, z] = here(r + dr, -3.1); return [x, foot + y, z]; };
        s.quad(q(-1.3, 0), q(1.3, 0), q(1.3, 2.1), q(-1.3, 2.1), t.color ?? DOORS[Math.floor(rng.next() * DOORS.length)]);
      }
    }
    if (t.what === 'court') {
      for (const side of [-1, 1]) {
        const [x, z] = here(side * 13.4, 0);
        s.box([x, z], plan.hill(x, z), turn, 0.25, 0.25, 3.4, 0x6f6a64);
        s.box(here(side * 12.9, 0), plan.hill(x, z) + 2.9, turn, 0.12, 1.9, 1.15, 0xf2ecdc);
      }
      if (t.lit) {
        const p = at(-17, 6, 0);
        s.quad([p[0] - 0.14, p[1], p[2]], [p[0] + 0.14, p[1], p[2]], [p[0] + 0.14, p[1] + 11, p[2]], [p[0] - 0.14, p[1] + 11, p[2]], 0x6b6862);
        s.quad([p[0] - 1, p[1] + 10.4, p[2] + 0.1], [p[0] + 1, p[1] + 10.4, p[2] + 0.1], [p[0] + 1, p[1] + 11.6, p[2] + 0.1], [p[0] - 1, p[1] + 11.6, p[2] + 0.1], 0xe2dccb, 1, 0, 0, 0, 0, KIND.glow);
      }
    }
    if (t.what === 'playground') {
      s.box(here(-5, -2), plan.hill(...here(-5, -2)), turn + 20, 1.6, 1.6, 2.6, 0xc8563e, 0xe0b04a);
      s.box(here(3.5, 2), plan.hill(...here(3.5, 2)), turn, 5, 0.3, 2.3, 0x4f86a0);
    }
    if (t.what === 'parking') {
      const half = (t.long ?? 30) / 2;
      for (let r = -half + 1.35; r < half; r += 2.7) if (rng.chance(0.62)) { const q = here(r, 3.8); car(s, q, plan.hill(...q), turn, rng); }
    }
    if (t.what === 'stalls') {
      // A market in two rows, each stall under a cloth of its own color. None has the color of the ball.
      const long = t.long ?? 30;
      const CLOTH = [0x4f86a0, 0xe9e2d2, 0x8f3f4a, 0x7c9a6a, 0xe3c56a, 0x6f5f86];
      for (const row of [-3.6, 3.6]) for (let r = -long / 2 + 2; r < long / 2; r += 4.6) {
        const q = here(r + rng.range(-0.4, 0.4), row);
        const y = plan.hill(...q);
        const color = CLOTH[Math.floor(rng.next() * CLOTH.length)];
        s.box(q, y, turn, 3, 2, 1, 0x9a8f80);
        s.box(q, y + 2.1, turn, 3.6, 2.8, 0.45, color, color);
      }
    }
    if (t.what === 'stop') {
      // A roof to wait under, and a bus that has just come.
      const q = here(0, 0);
      s.box(q, plan.hill(...q) + 2.3, turn, 1.8, 5, 0.25, 0x6f9a97, 0x6f9a97);
      s.box(here(0.8, 0), plan.hill(...q), turn, 0.15, 4.6, 2.3, 0xaebfbd);
      const b = here(-3.7, 4);
      const y = plan.hill(...b) + 0.45;
      s.box(b, y, turn, 2.5, 11, 1.15, t.color ?? 0xd9c27a);
      s.box(b, y + 1.15, turn, 2.44, 10.8, 1, 0x3c4a52);
      s.box(b, y + 2.15, turn, 2.5, 11, 0.4, 0xeee6d2, 0xeee6d2);
    }
    if (t.what === 'chimney') {
      const tall = t.long ?? 34;
      const PARTS = 6;
      for (let j = 0; j < PARTS; j++) {
        const [y0, y1] = [(j / PARTS) * tall, ((j + 1) / PARTS) * tall];
        const [r0, r1] = [1.9 * (1 - 0.42 * (j / PARTS)), 1.9 * (1 - 0.42 * ((j + 1) / PARTS))];
        const color = j < 3 ? 0xb3a796 : j % 2 ? 0xb4543c : 0xe9e0d0;
        for (let i = 0; i < 6; i++) {
          const [a, b] = [(i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2];
          const [x, z] = t.at;
          s.quad([x + Math.cos(b) * r0, foot + y0, z + Math.sin(b) * r0], [x + Math.cos(a) * r0, foot + y0, z + Math.sin(a) * r0], [x + Math.cos(a) * r1, foot + y1, z + Math.sin(a) * r1], [x + Math.cos(b) * r1, foot + y1, z + Math.sin(b) * r1], color);
        }
      }
    }
    if (t.what === 'watertower') {
      const tall = t.long ?? 24;
      const ringOf = (y: number, r: number, i: number): P => { const a = (i / 8) * Math.PI * 2; return [t.at[0] + Math.cos(a) * r, foot + y, t.at[1] + Math.sin(a) * r]; };
      const LEVELS: [number, number, number][] = [[0, 2.6, 0xb98f72], [tall * 0.66, 2.1, 0xb98f72], [tall * 0.74, 4.6, 0xa87c60], [tall * 0.95, 4.6, 0xa87c60], [tall * 1.16, 0.3, 0x7f8f8c]];
      for (let j = 0; j + 1 < LEVELS.length; j++) for (let i = 0; i < 8; i++) {
        const [[y0, r0], [y1, r1, color]] = [LEVELS[j], LEVELS[j + 1]];
        s.quad(ringOf(y0, r0, i + 1), ringOf(y0, r0, i), ringOf(y1, r1, i), ringOf(y1, r1, i + 1), color);
      }
    }
  }
}

/**
 * Builds the town in small portions: first what the court sees, then into `around` all that only shows from the sky. `plan` is the whole
 * town, and begins with what is in sight.
 */
export function* raiseTown(seen: TownPlan, plan: TownPlan, s: Shapes, around: Shapes | null): Generator<undefined, void> {
  const near = new Set<object>([...seen.houses, ...seen.streets, ...seen.things, ...seen.trees, ...seen.woods]);
  const rng = new Rng(404);
  const rows = land(s, seen, rng);
  yield;
  yield* raise(s, plan, rng, (one) => near.has(one));
  seen.extra?.(s, rng);
  s.close();
  yield;
  if (!around) return;
  const dice = new Rng(405);
  landAround(around, plan, rows, dice);
  ownRoofs(around);
  yield;
  yield* raise(around, plan, dice, (one) => !near.has(one));
}

function* raise(s: Shapes, plan: TownPlan, rng: Rng, asked: (one: object) => boolean): Generator<undefined, void> {
  for (const [i, h] of plan.houses.entries()) if (asked(h)) { house(s, plan, h, i, rng); yield; }
  yield* streets(s, plan, rng, asked);
  things(s, plan, rng, asked);
  yield;
  for (const t of plan.trees) {
    if (t.flat || !asked(t)) continue;
    const foot = plan.hill(...t.at);
    if (t.poplar) poplar(s, rng, t.at[0], t.at[1], foot, t.tall ?? t.size);
    else tree(s, rng, t.at[0], t.at[1], foot, t.size, t.tall ?? t.size * 2.3);
  }
  yield;
  const taken = [...plan.houses.map((h) => { const { left, right } = outline(h); return [...left, ...[...right].reverse()]; })];
  const roads = plan.streets.map((o) => ({ half: (o.wide ?? WIDE[o.kind]) / 2 + 2.5, points: along(lineOf(o), 4, 0) }));
  const open = (q: At): boolean => !taken.some((ring) => inside(ring, q)) && !roads.some(({ half, points }) => nearness(points, q, 4, half) < half);
  for (const w of plan.woods) {
    if (!asked(w)) continue;
    yield;
    const xs = w.ring.map((q) => q[0]);
    const zs = w.ring.map((q) => q[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += w.gap) for (let z = Math.min(...zs); z < Math.max(...zs); z += w.gap) {
      const at: At = [x + rng.range(-0.4, 0.4) * w.gap, z + rng.range(-0.4, 0.4) * w.gap];
      if (!inside(w.ring, at) || !open(at)) continue;
      const size = w.size * rng.range(0.8, 1.2);
      tree(s, rng, at[0], at[1], plan.hill(...at), size, size * rng.range(1.9, 2.5), DARK);
    }
  }
}

/** All of it at once. */
export function buildTown(seen: TownPlan, plan = seen, around: Shapes | null = null): Shapes {
  const s = new Shapes(ON_COURT, around);
  whole(raiseTown(seen, plan, s, around));
  return s;
}

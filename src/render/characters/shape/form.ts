import { clamp01, smooth } from '../../../sim/vec.ts';
import { BONE, limbBone } from '../bones.ts';
import type { Corner, Skin } from './sculpt.ts';

/** One height of a body: half its width, how far it reaches to the front and to the back, and how square it is, 1 is an ellipse. */
export interface Girth {
  y: number;
  width: number;
  front: number;
  back: number;
  square?: number;
  /** How far its middle sits to the back. */
  z?: number;
}

/** A soft hill or hollow on a body, given for the right side: its middle, how far it stands out, and how far it runs. In meters. */
export type Hill = readonly [x: number, y: number, z: number, rise: number, wide: number, high: number, deep: number];

export const hills = (all: readonly Hill[]) => (x: number, y: number, z: number): number => {
  let sum = 0;
  for (const [cx, cy, cz, rise, wide, high, deep] of all) {
    const far = ((Math.abs(x) - cx) / wide) ** 2 + ((y - cy) / high) ** 2 + ((z - cz) / deep) ** 2;
    if (far < 9) sum += rise * Math.exp(-far);
  }
  return sum;
};

const power = (v: number, k: number): number => Math.sign(v) * Math.abs(v) ** k;

/**
 * The body itself, from the hips to the neck, or a head: one surface that can be asked for a point at any height and all the way
 * around. Skin and clothes are both taken from it, so cloth lies where the body is instead of being a tube of its own.
 */
export class Form {
  private readonly girths: readonly Girth[];
  private readonly relief: (x: number, y: number, z: number) => number;
  private readonly bones: (turn: number, y: number) => Skin;

  constructor(girths: readonly Girth[], relief: (x: number, y: number, z: number) => number, bones: (turn: number, y: number) => Skin) {
    this.girths = girths;
    this.relief = relief;
    this.bones = bones;
  }

  /** `turn` is the angle from the front, to the right, in radians. `off` is how far above the skin. */
  at(turn: number, y: number, off = 0): Corner {
    const { width, front, back, square, z: middle } = this.girth(y);
    const [s, c] = [power(Math.sin(turn), square), power(Math.cos(turn), square)];
    const x = s * width;
    const z = -c * (c > 0 ? front : back);
    // Straight away from the skin, as seen from above.
    const deep = c > 0 ? front : back;
    const [nx, nz] = [Math.sin(turn) / width, -Math.cos(turn) / deep];
    const size = Math.hypot(nx, nz) || 1;
    const out = this.relief(x, y, middle + z) + off;
    return { x: x + (nx / size) * out, y, z: middle + z + (nz / size) * out, skin: this.bones(turn, y) };
  }

  /** The turn at which the surface has this distance from the middle, in front or behind. At most the side of the body. */
  turnAt(x: number, y: number, behind = false): number {
    let [low, high] = [0, Math.PI / 2];
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (Math.abs(this.at(behind ? Math.PI - mid : mid, y).x) < Math.abs(x)) low = mid;
      else high = mid;
    }
    const turn = behind ? Math.PI - low : low;
    return x < 0 ? -turn : turn;
  }

  /** Where the ridge from the neck to the shoulder has this distance from the middle. */
  ridgeAt(x: number, low: number, high: number): number {
    let [from, to] = [low, high];
    for (let i = 0; i < 24; i++) {
      const mid = (from + to) / 2;
      if (this.at(Math.PI / 2, mid).x > x) from = mid;
      else to = mid;
    }
    return from;
  }

  private girth(y: number): Required<Girth> {
    const { girths: g } = this;
    const i = Math.min(g.length - 2, Math.max(0, g.findIndex((_, k) => k + 1 < g.length && g[k + 1].y >= y)));
    const [p, a, b, q] = [g[Math.max(0, i - 1)], g[i], g[i + 1], g[Math.min(g.length - 1, i + 2)]];
    const t = clamp01((y - a.y) / (b.y - a.y));
    const on = (of: (r: Girth) => number): number => {
      const step = b.y - a.y;
      const from = p === a ? of(b) - of(a) : ((of(b) - of(p)) / (b.y - p.y)) * step;
      const to = q === b ? of(b) - of(a) : ((of(q) - of(a)) / (q.y - a.y)) * step;
      const [t2, t3] = [t * t, t * t * t];
      return of(a) * (2 * t3 - 3 * t2 + 1) + from * (t3 - 2 * t2 + t) + of(b) * (3 * t2 - 2 * t3) + to * (t3 - t2);
    };
    return { y, width: on((r) => r.width), front: on((r) => r.front), back: on((r) => r.back), square: on((r) => r.square ?? 0.92), z: on((r) => r.z ?? 0) };
  }
}

/** Heights at which the bones of the trunk hand over to each other, with the share of each. The shoulder blades take their part on top. */
const SPINE: readonly (readonly [y: number, hips: number, waist: number, chest: number, neck: number, head: number])[] = [
  [0.96, 1, 0, 0, 0, 0],
  [1.02, 0.9, 0.1, 0, 0, 0],
  [1.095, 0.45, 0.55, 0, 0, 0],
  [1.19, 0, 0.7, 0.3, 0, 0],
  [1.28, 0, 0.25, 0.75, 0, 0],
  [1.36, 0, 0, 1, 0, 0],
  [1.6, 0, 0, 1, 0, 0],
  [1.642, 0, 0, 0.4, 0.6, 0],
  [1.662, 0, 0, 0.15, 0.85, 0],
  [1.69, 0, 0, 0, 1, 0],
  [1.735, 0, 0, 0, 0.4, 0.6],
  [1.78, 0, 0, 0, 0, 1],
];
const SPINE_BONES = [BONE.hips, BONE.waist, BONE.chest, BONE.neck, BONE.head];
/** How much of the shoulder follows the shoulder blade: heights and shares at the side of the body. */
const GIRDLE = [[1.42, 0], [1.525, 0.38], [1.592, 0.8], [1.62, 0.55], [1.645, 0.2], [1.67, 0]] as const;

/** The bones of a trunk at one of its points. */
export function trunkBones(turn: number, y: number): Skin {
  const i = Math.min(SPINE.length - 2, Math.max(0, SPINE.findIndex((_, k) => k + 1 < SPINE.length && SPINE[k + 1][0] >= y)));
  const t = clamp01((y - SPINE[i][0]) / (SPINE[i + 1][0] - SPINE[i][0]));
  const k = Math.max(1, GIRDLE.findIndex(([h]) => h >= y));
  const inside = y > GIRDLE[0][0] && y < GIRDLE[GIRDLE.length - 1][0];
  const [low, high] = [GIRDLE[k - 1], GIRDLE[k]];
  const reach = inside ? low[1] + ((high[1] - low[1]) * (y - low[0])) / (high[0] - low[0]) : 0;
  const blade = reach * smooth((Math.abs(Math.sin(turn)) - 0.12) / 0.75);
  const all: [number, number][] = SPINE_BONES.map((bone, b) => [bone, (SPINE[i][b + 1] * (1 - t) + SPINE[i + 1][b + 1] * t) * (1 - blade)]);
  if (blade > 0) all.push([limbBone(turn > 0 ? 1 : 0, 'girdle'), blade]);
  // The strongest first, and no more than a corner can have.
  const most = all.sort((a, b) => b[1] - a[1]).slice(0, 4);
  const total = most.reduce((sum, [, share]) => sum + share, 0);
  return most.filter(([, share]) => share > 0.001).map(([bone, share]) => [bone, share / total] as const);
}

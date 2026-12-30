import type { Vector3 } from 'three';
import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, Matrix4 } from 'three';

/** Bones that move a corner, with their shares. They add up to 1. */
export type Skin = readonly (readonly [bone: number, share: number])[];

/** A corner of the body: where it rests and which bones move it. */
export interface Corner {
  x: number;
  y: number;
  z: number;
  skin: Skin;
  /** Loose cloth is drawn this far in front, in meters, so what it covers cannot poke through. */
  over?: number;
  /** A second paint on this corner: red, green, blue, and its share. */
  dye?: readonly [r: number, g: number, b: number, share: number];
}

/** A cross-section, as points around its middle: x to the right, z to the back, sizes around 1. */
export type Outline = readonly (readonly [x: number, z: number])[];

export interface Ring {
  x?: number;
  y: number;
  z?: number;
  /** Half the width, and how far it reaches to the front and to the back. */
  width: number;
  front: number;
  back?: number;
  skin: Skin | ((column: number) => Skin);
  over?: number;
  /** Color of the band from this ring to the next one. */
  paint: Paint;
  /** Moves single points up or down, for collars and hairlines. */
  lift?: (column: number) => number;
}

export interface Ends {
  start?: boolean;
  end?: boolean;
}

/** What only the finer chisel can do, see `fine.ts`. The simple figure ignores it. `turn` is the place around the ring, 0..1. */
export interface Detail {
  /** Finer columns for each column, and meters between finer rings. */
  across?: number;
  every?: number;
  /** 0 shows every facet, 1 none. */
  soft?: number;
  /** Raises or sinks the surface, in meters: muscles, folds, brows. */
  relief?: (at: Readonly<Corner>, turn: number) => number;
  /** Lightens or darkens the paint, 1 is as it is. */
  tone?: (at: Readonly<Corner>, turn: number) => number;
  /** How much paint gathers in the hollows, 1 as on skin. */
  hollows?: number;
  /** How much blood shows through the skin, 0..1. */
  flush?: (at: Readonly<Corner>) => number;
  /** A second paint that runs over into the first, as a beard does on a cheek: how much of it there is, 0..1. */
  dye?: { color: number; share: (at: Readonly<Corner>) => number };
}

/** One color, or one for each face around the band. */
export type Paint = number | ((column: number) => number);

/** An even outline with one point at the front. */
export const round = (points: number): Outline =>
  Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2;
    return [Math.sin(a), -Math.cos(a)] as const;
  });

const color = new Color();
/** How much lighter or darker single faces get, so big flat areas do not look like plastic. */
const VARY = 0.02;
/** What blood under the skin takes away from its color. */
const FLUSH = { green: 0.2, blue: 0.24 };

/** Collects painted faces and turns them into one skinned shape. */
export class Sculpt {
  /** A rough version has half the rings and no details. Enough for a flat outline. */
  readonly rough: boolean;
  /** Rounded, with muscles and folds. */
  readonly fine: boolean = false;
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly bones: number[] = [];
  private readonly shares: number[] = [];
  private readonly overs: number[] = [];

  constructor(rough = false) {
    this.rough = rough;
  }

  get triangles(): number {
    return this.positions.length / 9;
  }

  triangle(a: Corner, b: Corner, c: Corner, paint: number): void {
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vy = c.y - a.y;
    const vz = c.z - a.z;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const size = Math.hypot(nx, ny, nz);
    if (size < 1e-9) return;
    this.mix(paint);
    for (const p of [a, b, c]) this.corner(p, nx / size, ny / size, nz / size);
  }

  /** Gets the paint for the next face ready. */
  protected mix(paint: number): void {
    const noise = Math.abs((Math.sin(this.triangles * 12.9898) * 43758.5453) % 1);
    color.set(paint).multiplyScalar(1 + VARY * (noise * 2 - 1));
  }

  protected corner(p: Corner, nx: number, ny: number, nz: number, tone = 1, flush = 0): void {
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(nx, ny, nz);
    const [r, g, b, share] = p.dye ?? [0, 0, 0, 0];
    const mix = (from: number, to: number): number => (from + (to - from) * share) * tone;
    this.colors.push(mix(color.r, r), mix(color.g, g) * (1 - FLUSH.green * flush), mix(color.b, b) * (1 - FLUSH.blue * flush));
    this.overs.push(p.over ?? 0);
    for (let i = 0; i < 4; i++) {
      this.bones.push(p.skin[i]?.[0] ?? 0);
      this.shares.push(p.skin[i]?.[1] ?? 0);
    }
  }

  /** The points of one ring, starting at the front and going round by the right side. */
  ring(outline: Outline, r: Ring): Corner[] {
    return outline.map(([x, z], i) => ({
      x: (r.x ?? 0) + x * r.width,
      y: r.y + (r.lift?.(i) ?? 0),
      z: (r.z ?? 0) + z * (z < 0 ? r.front : (r.back ?? r.front)),
      skin: typeof r.skin === 'function' ? r.skin(i) : r.skin,
      over: r.over,
    }));
  }

  /** Stretches a surface over a row of rings, as in a paper lantern. */
  loft(outline: Outline, rings: readonly Ring[], ends: Ends & Detail = {}): readonly Corner[][] {
    return this.skin(
      rings.map((r) => this.ring(outline, r)),
      rings.map((r) => r.paint),
      ends,
    );
  }

  /** The same for rings whose corners are already in place. Returns the surface as it was drawn. */
  skin(allRings: readonly Corner[][], allPaints: readonly Paint[], ends: Ends & Detail = {}): readonly Corner[][] {
    const kept = <T>(all: readonly T[]): readonly T[] =>
      this.rough ? all.filter((_, i) => i % 2 === 0 || i === all.length - 1) : all;
    const rings = kept(allRings);
    const paints = kept(allPaints);
    const faces: [Corner, Corner, Corner, number][] = [];
    const middles = rings.map(middleOf);
    for (let i = 0; i + 1 < rings.length; i++) {
      const lower = rings[i];
      const upper = rings[i + 1];
      const paint = paints[i];
      for (let j = 0; j < lower.length; j++) {
        const k = (j + 1) % lower.length;
        const [a, b, c, d] = [lower[j], lower[k], upper[k], upper[j]];
        const shade = typeof paint === 'function' ? paint(j) : paint;
        // Fold each patch along the line that makes it bulge outward, not inward.
        if (spread(a, c, middles[i], middles[i + 1]) >= spread(b, d, middles[i], middles[i + 1])) {
          faces.push([a, b, c, shade], [a, c, d, shade]);
        } else {
          faces.push([a, b, d, shade], [b, c, d, shade]);
        }
      }
    }
    // Whichever way round the rings were given, the faces look away from the middle.
    let outside = 0;
    for (const [a, b, c] of faces) outside += facing(a, b, c, middles);
    const close = (corners: Corner[], tip: Corner, paint: Paint, first: boolean): void => {
      for (let j = 0; j < corners.length; j++) {
        const k = (j + 1) % corners.length;
        const shade = typeof paint === 'function' ? paint(j) : paint;
        faces.push(first ? [corners[k], corners[j], tip, shade] : [corners[j], corners[k], tip, shade]);
      }
    };
    const last = rings.length - 1;
    if (ends.start) close(rings[0], middles[0], paints[0], true);
    if (ends.end) close(rings[last], middles[last], paints[last], false);
    for (const [a, b, c, shade] of faces) {
      if (outside >= 0) this.triangle(a, b, c, shade);
      else this.triangle(a, c, b, shade);
    }
    return rings;
  }

  /** A flat patch with three or more corners, seen from the side it is `toward`. */
  patch(corners: readonly Corner[], paint: number, toward: Readonly<Vector3>): void {
    for (let i = 1; i + 1 < corners.length; i++) {
      const [a, b, c] = [corners[0], corners[i], corners[i + 1]];
      const [nx, ny, nz] = cross(a, b, c);
      if (nx * toward.x + ny * toward.y + nz * toward.z >= 0) this.triangle(a, b, c, paint);
      else this.triangle(a, c, b, paint);
    }
  }

  /** A faceted ball, squeezed and turned by `placed`. Detail 0 has 20 faces. */
  lump(placed: Matrix4, detail: number, paint: Paint, skin: Skin): void {
    const g = new IcosahedronGeometry(1, detail).applyMatrix4(placed);
    const p = g.getAttribute('position');
    const corner = (i: number): Corner => ({ x: p.getX(i), y: p.getY(i), z: p.getZ(i), skin });
    for (let i = 0; i < p.count; i += 3) {
      this.triangle(corner(i), corner(i + 1), corner(i + 2), typeof paint === 'function' ? paint(i / 3) : paint);
    }
    g.dispose();
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    g.setAttribute('over', new BufferAttribute(new Float32Array(this.overs), 1));
    g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(this.bones), 4));
    g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(this.shares), 4));
    return g;
  }
}

export function middleOf(ring: readonly Corner[]): Corner {
  const m: Corner = { x: 0, y: 0, z: 0, skin: ring[0].skin };
  for (const c of ring) {
    m.x += c.x / ring.length;
    m.y += c.y / ring.length;
    m.z += c.z / ring.length;
  }
  return m;
}

const cross = (a: Corner, b: Corner, c: Corner): [number, number, number] => [
  (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y),
  (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z),
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x),
];

/** How far the middle of the line from p to q is from the middle of the limb. */
function spread(p: Corner, q: Corner, from: Corner, to: Corner): number {
  return Math.hypot(
    (p.x + q.x - from.x - to.x) / 2,
    (p.y + q.y - from.y - to.y) / 2,
    (p.z + q.z - from.z - to.z) / 2,
  );
}

function facing(a: Corner, b: Corner, c: Corner, middles: readonly Corner[]): number {
  const x = (a.x + b.x + c.x) / 3;
  const y = (a.y + b.y + c.y) / 3;
  const z = (a.z + b.z + c.z) / 3;
  let near = middles[0];
  let best = Infinity;
  for (const m of middles) {
    const d = (m.x - x) ** 2 + (m.y - y) ** 2 + (m.z - z) ** 2;
    if (d < best) {
      best = d;
      near = m;
    }
  }
  const [nx, ny, nz] = cross(a, b, c);
  return nx * (x - near.x) + ny * (y - near.y) + nz * (z - near.z);
}

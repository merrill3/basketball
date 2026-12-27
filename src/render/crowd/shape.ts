import { BufferAttribute, BufferGeometry, Color } from 'three';
import { Rng } from '../../sim/rng.ts';

/** Each face is up to this much lighter or darker than its paint, so cloth does not look like plastic. */
const VARY = 0.045;

/** A bone and how strongly it pulls on a corner. The shares of one corner add up to 1. */
export type Tie = readonly [bone: number, share: number];
export type Ties = readonly Tie[];

export const on = (bone: number): Ties => [[bone, 1]];
export const between = (a: number, b: number, shareOfB: number): Ties => [
  [a, 1 - shareOfB],
  [b, shareOfB],
];

export type Point = readonly [x: number, y: number, z: number];

/** One ring of corners around an upright tube. */
export interface Ring {
  y: number;
  /** Half the width and half the depth. */
  w: number;
  d: number;
  x?: number;
  z?: number;
  /** Raises the front of the ring and lowers its back by this much. */
  tilt?: number;
  /** What it moves with. As a function it gets the side of each corner, from -1 (left) to 1 (right). */
  ties: Ties | ((side: number) => Ties);
  /** Below 1 the corners are darker, as if less light got there. */
  shade?: number;
}

/** One color, or a color for each face. Face 0 is the front, then around to the right. */
export type Paint = number | ((face: number, band: number) => number);

export interface LoftOptions {
  /** Corners around each ring, evenly spread, or the angle of each corner in degrees from the front. */
  sides: number | readonly number[];
  /** 2 is an ellipse, higher is closer to a box. */
  square?: number;
  /** Closes the first or the last ring. */
  bottom?: boolean;
  top?: boolean;
  /** Leaves out some faces, for example the opening of a hood. */
  open?: (face: number, band: number) => boolean;
  /** Draws the inside as well. */
  lined?: boolean;
  /** Lays the tube down, so that it runs toward -z. A ring's `y` then counts forward and its `z` counts up. */
  lying?: boolean;
}

interface Corner {
  x: number;
  y: number;
  z: number;
  ties: Ties;
  shade: number;
}

/**
 * Collects the flat faces of many figures into one mesh. Every corner knows
 * the bones it hangs on, so one draw call can move them all separately.
 */
export class Shape {
  /** Added to every bone number, so each figure gets its own bones. */
  firstBone = 0;
  /** Fewer corners and no small details, for people far away. */
  coarse = false;

  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly bones: number[] = [];
  private readonly shares: number[] = [];
  private readonly rng = new Rng(11);
  private readonly paint = new Color();

  get triangles(): number {
    return this.positions.length / 9;
  }

  /** A tube through rings that are listed from the bottom up. */
  loft(rings: readonly Ring[], paint: Paint, o: LoftOptions): void {
    const full = typeof o.sides === 'number' ? o.sides : o.sides.length;
    const n = this.coarse ? Math.max(4, full - 3) : full;
    const angles = typeof o.sides === 'number' || this.coarse ? evenly(n) : o.sides;
    const rows = rings.map((ring) => corners(ring, angles, o.square ?? 2.4));
    if (o.lying) for (const p of rows.flat()) [p.y, p.z] = [p.z, -p.y];
    const colorOf = (face: number, band: number): number =>
      typeof paint === 'number' ? paint : paint(Math.round((face * full) / n) % full, band);
    for (let band = 0; band + 1 < rows.length; band++) {
      const low = rows[band]!;
      const high = rows[band + 1]!;
      for (let k = 0; k < n; k++) {
        if (o.open?.(Math.round((k * full) / n) % full, band)) continue;
        const next = (k + 1) % n;
        this.quad(low[k]!, high[k]!, high[next]!, low[next]!, colorOf(k, band));
        if (o.lined) this.quad(low[next]!, high[next]!, high[k]!, low[k]!, colorOf(k, band));
      }
    }
    if (o.bottom) this.cap(rows[0]!, colorOf(0, 0), true);
    if (o.top) this.cap(rows[rows.length - 1]!, colorOf(0, rows.length - 2), false);
  }

  private cap(row: Corner[], paint: number, down: boolean): void {
    this.setPaint(paint);
    for (let k = 1; k + 1 < row.length; k++) {
      if (down) this.triangle(row[0]!, row[k]!, row[k + 1]!);
      else this.triangle(row[0]!, row[k + 1]!, row[k]!);
    }
  }

  private quad(a: Corner, b: Corner, c: Corner, d: Corner, paint: number): void {
    this.setPaint(paint);
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }

  /** A single flat face, its corners listed clockwise as seen from outside. The ties can differ by corner. */
  patch(points: readonly Point[], paint: number, ties: Ties | ((corner: number) => Ties)): void {
    const row = points.map(([x, y, z], i): Corner => ({
      x,
      y,
      z,
      ties: typeof ties === 'function' ? ties(i) : ties,
      shade: 1,
    }));
    this.setPaint(paint);
    for (let i = 1; i + 1 < row.length; i++) this.triangle(row[0]!, row[i]!, row[i + 1]!);
  }

  /** Adds a painted low-poly shape that moves with one bone. The shape is used up. */
  part(shape: BufferGeometry, bone: number): void {
    const position = shape.getAttribute('position');
    const color = shape.getAttribute('color');
    for (let i = 0; i < position.count; i++) {
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.colors.push(color.getX(i), color.getY(i), color.getZ(i));
      this.tie(on(bone));
    }
    shape.dispose();
  }

  private setPaint(paint: number): void {
    this.paint.set(paint).multiplyScalar(1 + VARY * (this.rng.next() * 2 - 1));
  }

  private triangle(a: Corner, b: Corner, c: Corner): void {
    for (const p of [a, b, c]) {
      this.positions.push(p.x, p.y, p.z);
      this.colors.push(this.paint.r * p.shade, this.paint.g * p.shade, this.paint.b * p.shade);
      this.tie(p.ties);
    }
  }

  private tie(ties: Ties): void {
    for (let i = 0; i < 4; i++) {
      this.bones.push(this.firstBone + (ties[i]?.[0] ?? 0));
      this.shares.push(ties[i]?.[1] ?? 0);
    }
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(this.bones), 4));
    g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(this.shares), 4));
    return g;
  }
}

/** The corners sit half a step off, so a flat face looks straight ahead. */
const evenly = (sides: number): number[] =>
  Array.from({ length: sides }, (_, k) => ((k - 0.5) * 360) / sides);

function corners(ring: Ring, angles: readonly number[], square: number): Corner[] {
  const { y, w, d, x = 0, z = 0, tilt = 0, ties, shade = 1 } = ring;
  return angles.map((angle) => {
    const s = Math.sin((angle * Math.PI) / 180);
    const c = Math.cos((angle * Math.PI) / 180);
    const r = (Math.abs(s) ** square + Math.abs(c) ** square) ** (-1 / square);
    return {
      x: x + s * r * w,
      y: y + c * r * tilt,
      z: z - c * r * d,
      ties: typeof ties === 'function' ? ties(s) : ties,
      shade,
    };
  });
}

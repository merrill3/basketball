import type { ColorRepresentation } from 'three';
import { BufferAttribute, BufferGeometry, Color } from 'three';
import { NO_LAMP } from './lamps.ts';

/** Light on the four corners of a face: bottom left, bottom right, top right, top left. */
export interface Shine {
  lamp: number;
  share: readonly [number, number, number, number];
}

/** The same share of a lamp on all corners, or one share below and another above. */
export const shine = (lamp: number, below: number, above = below): Shine => ({
  lamp,
  share: [below, below, above, above],
});

/** A color made lighter (above 1) or darker. */
export const shade = (color: ColorRepresentation, k: number): Color => new Color(color).multiplyScalar(k);

/** Right along the wall, up from its foot, out toward the viewer. */
export type Spot = readonly [right: number, up: number, out: number];

/**
 * Builds walls face by face. Everything is measured on the wall you stand in
 * front of, so the same code draws a facade that looks at the court and one
 * that stands along it.
 */
export class Faces {
  private readonly position: number[] = [];
  private readonly color: number[] = [];
  private readonly lamp: number[] = [];
  private readonly mixer = new Color();
  private x = 0;
  private y = 0;
  private z = 0;
  private cos = 1;
  private sin = 0;
  private side = 1;

  /**
   * Moves on to another wall. `turn` 0 looks toward the camera (+z), a quarter
   * turn toward +x. `side` -1 mirrors it.
   */
  wall(x: number, y: number, z: number, turn = 0, side: 1 | -1 = 1): this {
    this.x = x;
    this.y = y;
    this.z = z;
    this.cos = Math.cos(turn);
    this.sin = Math.sin(turn);
    this.side = side;
    return this;
  }

  private corner(p: Spot, lamp: number, share: number): void {
    const right = p[0] * this.side;
    this.position.push(
      this.x + right * this.cos + p[2] * this.sin,
      this.y + p[1],
      this.z - right * this.sin + p[2] * this.cos,
    );
    this.color.push(this.mixer.r, this.mixer.g, this.mixer.b);
    this.lamp.push(lamp, share);
  }

  /** Four corners, counterclockwise as seen from the front. */
  quad(a: Spot, b: Spot, c: Spot, d: Spot, color: ColorRepresentation, light?: Shine): this {
    this.mixer.set(color);
    const lamp = light?.lamp ?? NO_LAMP;
    const [sa, sb, sc, sd] = light?.share ?? [0, 0, 0, 0];
    const p = [a, b, c, d];
    const s = [sa, sb, sc, sd];
    for (const i of this.side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) this.corner(p[i], lamp, s[i]);
    return this;
  }

  /** Three corners, counterclockwise as seen from the front. */
  tri(a: Spot, b: Spot, c: Spot, color: ColorRepresentation, light?: { lamp: number; share: readonly [number, number, number] }): this {
    this.mixer.set(color);
    const lamp = light?.lamp ?? NO_LAMP;
    const p = [a, b, c];
    for (const i of this.side > 0 ? [0, 1, 2] : [0, 2, 1]) this.corner(p[i], lamp, light?.share[i] ?? 0);
    return this;
  }

  /** A flat rectangle that looks at you. */
  rect(r0: number, u0: number, r1: number, u1: number, out: number, color: ColorRepresentation, light?: Shine): this {
    return this.quad([r0, u0, out], [r1, u0, out], [r1, u1, out], [r0, u1, out], color, light);
  }

  /** A block that sticks out of the wall. The back stays open. */
  block(
    r0: number,
    u0: number,
    o0: number,
    r1: number,
    u1: number,
    o1: number,
    color: ColorRepresentation,
    light?: Shine,
  ): this {
    this.rect(r0, u0, r1, u1, o1, color, light);
    this.quad([r1, u0, o1], [r1, u0, o0], [r1, u1, o0], [r1, u1, o1], color, light);
    this.quad([r0, u0, o0], [r0, u0, o1], [r0, u1, o1], [r0, u1, o0], color, light);
    this.quad([r0, u1, o1], [r1, u1, o1], [r1, u1, o0], [r0, u1, o0], color);
    this.quad([r0, u0, o0], [r1, u0, o0], [r1, u0, o1], [r0, u0, o1], color, light);
    return this;
  }

  /** Adds shapes made with lowpoly.ts where they stand in the yard. */
  add(shape: BufferGeometry, light?: Shine): this {
    const from = shape.getAttribute('position');
    const paint = shape.getAttribute('color');
    for (let i = 0; i < from.count; i++) {
      this.position.push(from.getX(i), from.getY(i), from.getZ(i));
      this.color.push(paint.getX(i), paint.getY(i), paint.getZ(i));
      this.lamp.push(light?.lamp ?? NO_LAMP, light?.share[0] ?? 0);
    }
    shape.dispose();
    return this;
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.color), 3));
    g.setAttribute('lamp', new BufferAttribute(new Float32Array(this.lamp), 2));
    return g;
  }
}

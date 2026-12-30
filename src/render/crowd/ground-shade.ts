import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial } from 'three';
import { LAMP_AT } from '../daylight/sunlit.ts';
import { GROUND } from './furniture.ts';

/** Darkness right under the feet, and at the start of the long shadow away from the lamp. */
const UNDER = 0.5;
const STREAK = 0.34;
/** Length of the long shadow in meters. The real one would be longer, but fades out in the dark. */
const LENGTH = 1.9;
const SIDES = 7;

/**
 * Soft dark patches that tie people and benches to the ground. They stand in
 * for shadows, which the crowd does not cast.
 */
export class GroundShade {
  private readonly positions: number[] = [];
  private readonly alphas: number[] = [];

  /** A patch under something of this size, stretched away from the lamp by its height. */
  add(x: number, z: number, radius: number, height = 1): void {
    const y = GROUND + 0.008;
    const dx = x - LAMP_AT.x;
    const dz = z - LAMP_AT.z;
    const far = Math.hypot(dx, dz);
    const [ux, uz] = [dx / far, dz / far];
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * Math.PI * 2;
      const b = ((i + 1) / SIDES) * Math.PI * 2;
      this.corner(x, y, z, UNDER);
      this.corner(x + Math.cos(b) * radius, y, z - Math.sin(b) * radius * 0.8, 0);
      this.corner(x + Math.cos(a) * radius, y, z - Math.sin(a) * radius * 0.8, 0);
    }
    const w = radius * 0.62;
    const reach = LENGTH * height;
    const left = [x + uz * w, z - ux * w] as const;
    const right = [x - uz * w, z + ux * w] as const;
    const tip = [x + ux * reach, z + uz * reach] as const;
    this.corner(x, y, z, STREAK);
    this.corner(left[0], y, left[1], 0);
    this.corner(tip[0], y, tip[1], 0);
    this.corner(x, y, z, STREAK);
    this.corner(tip[0], y, tip[1], 0);
    this.corner(right[0], y, right[1], 0);
  }

  private corner(x: number, y: number, z: number, alpha: number): void {
    this.positions.push(x, y, z);
    this.alphas.push(0.03, 0.022, 0.02, alpha);
  }

  mesh(): Mesh {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.alphas), 4));
    return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  }
}

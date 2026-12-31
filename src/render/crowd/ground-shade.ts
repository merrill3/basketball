import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial } from 'three';
import { LAMP_AT, sun } from '../daylight/sunlit.ts';
import { GROUND } from './furniture.ts';

/** Darkness right under the feet, and at the start of the long shadow away from the light. */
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
  /** How far a corner lies from its spot, along the shadow and across it. */
  private readonly lean: number[] = [];

  /** A patch under something of this size, stretched away from the light by its height. */
  add(x: number, z: number, radius: number, height = 1): void {
    const y = GROUND + 0.008;
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * Math.PI * 2;
      const b = ((i + 1) / SIDES) * Math.PI * 2;
      this.corner(x, y, z, UNDER);
      this.corner(x + Math.cos(b) * radius, y, z - Math.sin(b) * radius * 0.8, 0);
      this.corner(x + Math.cos(a) * radius, y, z - Math.sin(a) * radius * 0.8, 0);
    }
    const w = radius * 0.62;
    const reach = LENGTH * height;
    this.corner(x, y, z, STREAK);
    this.corner(x, y, z, 0, 0, w);
    this.corner(x, y, z, 0, reach);
    this.corner(x, y, z, STREAK);
    this.corner(x, y, z, 0, reach);
    this.corner(x, y, z, 0, 0, -w);
  }

  private corner(x: number, y: number, z: number, alpha: number, along = 0, across = 0): void {
    this.positions.push(x, y, z);
    this.lean.push(along, across);
    this.alphas.push(0.03, 0.022, 0.02, alpha);
  }

  mesh(): Mesh {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.alphas), 4));
    g.setAttribute('lean', new BufferAttribute(new Float32Array(this.lean), 2));
    const material = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { sunAt: sun.at, lampShare: sun.lampShare });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 lean;\nuniform vec3 sunAt;\nuniform float lampShare;')
        .replace('#include <begin_vertex>', /* glsl */ `
          #include <begin_vertex>
          vec2 away = normalize(lampShare > 0.5 ? position.xz - vec2(${LAMP_AT.x.toFixed(2)}, ${LAMP_AT.z.toFixed(2)}) : -sunAt.xz);
          transformed.xz += away * lean.x + vec2(away.y, -away.x) * lean.y;`);
    };
    return new Mesh(g, material);
  }
}

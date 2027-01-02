import type { ColorRepresentation } from 'three';
import { BufferAttribute, BufferGeometry, Color, Mesh, MeshLambertMaterial } from 'three';
import { sun } from '../daylight/sunlit.ts';

/** Extra width on both sides, so a thin strip still has pixels to fade out on when it is far away. */
const MARGIN = 0.09;

/** One corner of a strip: x, z, and half its width there. */
export type StripPoint = [x: number, z: number, half: number];

/**
 * Thin lines lying on the ground: cracks, tar seams, chalk. Like the painted
 * lines they know how much of a pixel they cover, so they fade with distance
 * instead of flickering.
 */
export class Strips {
  private readonly position: number[] = [];
  private readonly color: number[] = [];
  private readonly reach: number[] = [];
  private readonly tint = new Color();

  /** Adds a line through the points. `strength` is how much it covers what lies below. */
  add(points: StripPoint[], paintColor: ColorRepresentation, strength: number, closed = false): void {
    this.tint.set(paintColor);
    const count = points.length;
    const left: number[][] = [];
    const right: number[][] = [];
    points.forEach(([x, z, half], i) => {
      const before = points[closed ? (i + count - 1) % count : Math.max(0, i - 1)];
      const after = points[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
      const d0 = Math.hypot(x - before[0], z - before[1]) || 1;
      const d1 = Math.hypot(after[0] - x, after[1] - z) || 1;
      // Sideways at a corner is halfway between the sideways of both parts.
      let sx = -((z - before[1]) / d0 + (after[1] - z) / d1);
      let sz = (x - before[0]) / d0 + (after[0] - x) / d1;
      const length = Math.hypot(sx, sz) || 1;
      const ends = !closed && (i === 0 || i === count - 1);
      // Corners reach out farther, so the line keeps its width around the bend.
      const stretch = ends ? 1 / length : 2 / (length * length);
      sx *= stretch;
      sz *= stretch;
      const w = half + MARGIN;
      left.push([x + sx * w, z + sz * w, w, half]);
      right.push([x - sx * w, z - sz * w, -w, half]);
    });
    const last = closed ? count : count - 1;
    for (let i = 0; i < last; i++) {
      const j = (i + 1) % count;
      for (const corner of [right[i], left[i], left[j], right[i], left[j], right[j]]) this.corner(corner, strength);
    }
  }

  private corner([x, z, side, half]: number[], strength: number): void {
    this.position.push(x, 0, z);
    this.color.push(this.tint.r, this.tint.g, this.tint.b);
    this.reach.push(side, half, strength);
  }

  build(): Mesh {
    const g = new BufferGeometry();
    const up = new Float32Array(this.position.length);
    for (let i = 1; i < up.length; i += 3) up[i] = 1;
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new BufferAttribute(up, 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.color), 3));
    g.setAttribute('reach', new BufferAttribute(new Float32Array(this.reach), 3));
    const mesh = new Mesh(g, stripMaterial());
    mesh.receiveShadow = true;
    return mesh;
  }
}

function stripMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.even = sun.even;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 reach;\nvarying vec3 vReach;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvReach = reach;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vReach;\nuniform vec3 even;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        diffuseColor.rgb *= even;
        float px = max(fwidth(vReach.x), 0.0001);
        float covered = clamp(vReach.x + 0.5 * px, -vReach.y, vReach.y) - clamp(vReach.x - 0.5 * px, -vReach.y, vReach.y);
        diffuseColor.a *= vReach.z * covered / px;
        `,
      );
  };
  return material;
}

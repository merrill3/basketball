import type { BufferGeometry } from 'three';
import { BufferAttribute, DoubleSide, MeshLambertMaterial } from 'three';

/**
 * The evening wind. Trees and washing are one merged mesh; each corner knows
 * how far the wind can push it, so all of them move without any work per frame.
 */
export class Breeze {
  readonly material = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide });
  private readonly time = { value: 0 };

  constructor() {
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.time = this.time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 sway;\nuniform float time;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float beat = time * sway.z + sway.y;
          transformed.x += sway.x * (sin(beat) + 0.45 * sin(beat * 2.3 + 1.0));
          transformed.z += sway.x * 0.5 * cos(beat * 0.7);`,
        );
    };
  }

  update(dt: number): void {
    this.time.value += dt;
  }
}

/**
 * Lets the wind move a shape. `reach` gives the push in meters at a height,
 * `phase` sets it apart from its neighbors and `speed` is in radians per second.
 */
export function loosen(
  shape: BufferGeometry,
  reach: (x: number, y: number, z: number) => number,
  phase: number,
  speed: number,
): BufferGeometry {
  const at = shape.getAttribute('position');
  const data = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    data[i * 3] = reach(at.getX(i), at.getY(i), at.getZ(i));
    data[i * 3 + 1] = phase;
    data[i * 3 + 2] = speed;
  }
  shape.setAttribute('sway', new BufferAttribute(data, 3));
  return shape;
}

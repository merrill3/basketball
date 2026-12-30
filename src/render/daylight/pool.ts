import type { Vector3Like } from 'three';
import { CanvasTexture, MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { MIDDLE } from './sunlit.ts';

/** How long and how slanted the lamp's way is to the farthest corner of our half: meters / sine of the angle. */
const SPREAD = 63;

/** The light of the lamp as it lies on the ground: bright on our half, gone at the ends of the full court. */
export function pool(lamp: Vector3Like, angle: number): CanvasTexture {
  const W = 192;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = W;
  const c = canvas.getContext('2d')!;
  const image = c.createImageData(W, W);
  const eye = new PerspectiveCamera((angle * 360) / Math.PI, 1, 1, 60);
  eye.position.copy(lamp);
  eye.lookAt(MIDDLE);
  eye.updateMatrixWorld();
  const ray = new Vector3();
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      ray.set(((i + 0.5) / W) * 2 - 1, 1 - ((j + 0.5) / W) * 2, 0.5).unproject(eye).sub(eye.position).normalize();
      let k = 0.05;
      if (ray.y < -0.02) {
        const t = -eye.position.y / ray.y;
        const x = eye.position.x + ray.x * t;
        const z = eye.position.z + ray.z * t;
        const far = Math.hypot((x - 0.1) / 13, (z - 3.1) / 13.6);
        // It thins out toward the edge, and the edge itself is soft.
        k = Math.max(0.05, MathUtils.smoothstep(1.12 - far, 0, 0.62) * Math.min(1, 1.2 - 0.5 * far));
        // One lamp would light its own corner best. Its glass spreads the light, so that the hoop gets as much.
        k *= Math.min(1, (t / (-ray.y * SPREAD)) ** 0.75);
      }
      const at = (j * W + i) * 4;
      image.data[at] = image.data[at + 1] = image.data[at + 2] = Math.round(255 * k ** (1 / 2.2));
      image.data[at + 3] = 255;
    }
  }
  c.putImageData(image, 0, 0);
  const t = new CanvasTexture(canvas);
  t.colorSpace = 'srgb';
  return t;
}

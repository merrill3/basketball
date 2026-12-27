import type { Scene } from 'three';
import { DirectionalLight, HemisphereLight, SpotLight } from 'three';
import { PALETTE } from './palette.ts';

/** Where the one lamp that lights the court hangs. Its pole stands in the yard at the same spot. */
export const FLOODLIGHT = { x: -11.4, y: 9.4, z: 5.2 };

/** One warm lamp with long shadows, and soft light around it so nobody disappears in the dark. */
export function addLights(scene: Scene): void {
  const lamp = new SpotLight(PALETTE.floodlight, 62, 0, 1.12, 0.55, 1);
  lamp.position.set(FLOODLIGHT.x, FLOODLIGHT.y, FLOODLIGHT.z);
  lamp.target.position.set(0.8, 0, 3.6);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 3;
  lamp.shadow.camera.far = 30;
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.025;
  lamp.shadow.radius = 2.5;

  const ambient = new HemisphereLight(PALETTE.ambientSky, PALETTE.ambientGround, 1.9);
  // A weak cool light from behind the camera, so faces turned to you keep their shape.
  const fill = new DirectionalLight(PALETTE.fill, 1.35);
  fill.position.set(6, 5, 14);
  // The last of the sun, low behind the blocks, draws a warm edge on everyone.
  const afterglow = new DirectionalLight(PALETTE.afterglow, 1.15);
  afterglow.position.set(3, 5, -16);
  scene.add(lamp, lamp.target, ambient, fill, fill.target, afterglow, afterglow.target);
}

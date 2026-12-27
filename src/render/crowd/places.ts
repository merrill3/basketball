import type { BufferGeometry } from 'three';
import { merge } from '../lowpoly.ts';
import { bench, bicycle, lowWall, put, spoolTable, stool, toolbox } from './furniture.ts';
import type { GroundShade } from './ground-shade.ts';

const RAD = Math.PI / 180;

/** A spot in the yard. `face` is in degrees from facing the camera, and positive turns toward +x. */
export interface Place {
  x: number;
  z: number;
  face: number;
}

/** Things that people sit on or gather around. They face the way their users look. */
export const PLACES = {
  wall: { x: -7.7, z: -4.85, face: 6 },
  oldBench: { x: -4.0, z: -4.85, face: 10 },
  farBench: { x: 3.95, z: -6.35, face: -4 },
  leftBench: { x: -11.1, z: 1.4, face: 88 },
  rightBench: { x: 11.05, z: 3.2, face: -90 },
  dominoes: { x: 7.55, z: -4.95, face: 0 },
  leftStool: { x: 6.98, z: -4.98, face: 14 },
  rightStool: { x: 8.15, z: -4.98, face: -16 },
  bicycle: { x: -10.1, z: -5.0, face: 74 },
  toolbox: { x: 11.1, z: 0.2, face: -70 },
} satisfies Record<string, Place>;

export const yawOfFace = (face: number): number => Math.PI + face * RAD;

/** A place on a bench or a wall, `along` meters from its middle toward its left end as the camera sees it. */
export function at(name: 'wall' | 'oldBench' | 'farBench' | 'leftBench' | 'rightBench', along: number): Place {
  const { x, z, face } = PLACES[name];
  return { x: x + Math.cos(face * RAD) * along, z: z - Math.sin(face * RAD) * along, face };
}

/** Everything people brought down or found in the yard, as one shape. */
export function furnish(shade: GroundShade): BufferGeometry {
  const parts: BufferGeometry[] = [];
  /** `size` is the radius of the dark patch under it. */
  const add = (thing: BufferGeometry[], { x, z, face }: Place, size: number): void => {
    parts.push(...put(thing, x, z, yawOfFace(face)));
    shade.add(x, z, size, 0.3);
  };
  add(lowWall(2.5), PLACES.wall, 1.2);
  for (const place of [PLACES.oldBench, PLACES.farBench, PLACES.leftBench, PLACES.rightBench]) {
    add(bench(1.95), place, 0.9);
  }
  add(spoolTable(), PLACES.dominoes, 0.6);
  add(stool(0x5d6052), PLACES.leftStool, 0.3);
  add(stool(0x6b4c38), PLACES.rightStool, 0.3);
  add(bicycle(0x5a6b62), PLACES.bicycle, 0.7);
  add(toolbox(), PLACES.toolbox, 0.3);
  return merge(parts);
}

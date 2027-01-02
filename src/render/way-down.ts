import { Vector3 } from 'three';
import { CAMERA } from '../config.ts';
import { lerp } from '../sim/vec.ts';

const DEG = Math.PI / 180;
const { far, turns, tilt, at, pace } = CAMERA.sky;
const END = Math.exp(-pace);

/** How far the camera still is from where the game begins, in meters. In the same time it always covers the same share of what is left. */
export const leftAt = (gone: number): number => (far * (Math.exp(-pace * gone) - END)) / (1 - END);

/** A soft line through what `turns` asks for: it starts at the first, ends at the last, and is drawn toward those between. */
function turnAt(gone: number): number {
  let list: readonly number[] = turns;
  while (list.length > 1) list = list.slice(1).map((to, i) => lerp(list[i], to, gone));
  return list[0];
}

/**
 * The way from the sky down to the court, `gone` 0..1. `end` is where the camera stands when the game begins. It comes along the old road,
 * as people do: over the river, over the boulevard, and into our yard. `above` is how many meters farther up on the same line it still is.
 */
export function wayDown(gone: number, above: number, end: Vector3, out: Vector3): Vector3 {
  const left = leftAt(gone) + above;
  const turn = turnAt(gone) * DEG;
  const along = Math.cos(tilt * DEG) * left;
  return out.set(end.x + Math.sin(turn) * along, end.y + Math.sin(tilt * DEG) * left, end.z + Math.cos(turn) * along);
}

/** What it looks at on the way: first the town around the yard, then more and more what it looks at in the game. */
export const lookDown = (gone: number, end: Vector3, out: Vector3): Vector3 => out.set(...at).lerp(end, 1 - leftAt(gone) / far);

/** About where the camera stands when a game begins, and what it looks at. */
export const LANDS = new Vector3(0, 4.2, 16);
export const SEES = new Vector3(0, 2.6, 4);

/** Places on that way. What looks away from all of them is never built. */
export const EYES: readonly (readonly [number, number, number])[] = [0, 0.3, 0.6, 0.85].map((gone) => wayDown(gone, 0, LANDS, new Vector3()).toArray());

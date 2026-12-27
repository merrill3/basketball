import { Vector3 } from 'three';
import { clamp } from '../../../sim/vec.ts';

/** An arm or a leg: three joints and the directions between them. */
export class Limb {
  readonly root = new Vector3();
  /** Elbow or knee. */
  readonly middle = new Vector3();
  /** Wrist or ankle. */
  readonly end = new Vector3();
  /** Where the elbow or knee sticks out. It turns slowly around the limb, so it never flips over. */
  readonly bulge = new Vector3(0, 0, 1);
  /** Axis the elbow or knee turns around. Points to the right in the resting body. */
  readonly hinge = new Vector3(1, 0, 0);
  /** From the middle joint back to the first one, and from the end back to the middle one. */
  readonly upper = new Vector3(0, 1, 0);
  readonly lower = new Vector3(0, 1, 0);
}

export interface Build {
  first: number;
  second: number;
  /** Longest distance from root to end. A little less than the bones, so joints never lock. */
  reach: number;
  /** How early a stretching limb slows down before it is straight. */
  soft: number;
  /** Elbows bend one way and knees the other. */
  bends: 1 | -1;
}

/** How fast an elbow or knee swings around its limb: rate in 1/seconds and top speed in radians per second. */
const SWIVEL = { rate: 26, top: 16 };

const way = new Vector3();
const wanted = new Vector3();
const across = new Vector3();

/**
 * Bends a limb from `limb.root` so that its end reaches the goal, with the
 * middle joint turning toward `pole`. `dt` of Infinity puts it there at once.
 */
export function bendLimb(limb: Limb, build: Build, goal: Vector3, pole: Vector3, dt: number): void {
  const { first, second, reach, soft } = build;
  way.copy(goal).sub(limb.root);
  const distance = Math.max(1e-4, way.length());
  way.divideScalar(distance);

  const easy = reach - soft;
  let d = distance;
  if (d > easy) d = easy + soft * (1 - Math.exp(-(d - easy) / soft));
  d = Math.max(d, 0.14);
  limb.end.copy(limb.root).addScaledVector(way, d);

  swivel(limb.bulge, pole, dt);
  const cos = clamp((first * first + d * d - second * second) / (2 * first * d), -1, 1);
  limb.middle
    .copy(limb.root)
    .addScaledVector(way, first * cos)
    .addScaledVector(limb.bulge, first * Math.sqrt(1 - cos * cos));

  limb.upper.copy(limb.root).sub(limb.middle).normalize();
  limb.lower.copy(limb.middle).sub(limb.end).normalize();
  limb.hinge.crossVectors(limb.bulge, way).multiplyScalar(build.bends).normalize();
}

/** Turns the bulge around the limb toward the pole. A pole along the limb says nothing, so it is ignored. */
function swivel(bulge: Vector3, pole: Vector3, dt: number): void {
  wanted.copy(pole).addScaledVector(way, -pole.dot(way));
  const clear = wanted.length() / Math.max(1e-6, pole.length());
  bulge.addScaledVector(way, -bulge.dot(way));
  if (dt === Infinity || bulge.lengthSq() < 1e-6) {
    bulge.copy(clear > 1e-3 ? wanted : across.set(way.y, -way.x, 0.01)).normalize();
    return;
  }
  bulge.normalize();
  across.crossVectors(way, bulge);
  const angle = Math.atan2(wanted.dot(across), wanted.dot(bulge));
  const share = 1 - Math.exp(-SWIVEL.rate * Math.min(1, clear * 1.6) * dt);
  const step = clamp(angle * share, -SWIVEL.top * dt, SWIVEL.top * dt);
  bulge.multiplyScalar(Math.cos(step)).addScaledVector(across, Math.sin(step));
}

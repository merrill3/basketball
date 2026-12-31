import { BALL, COURT, HOOP } from '../config.ts';
import type { Vec3 } from './vec.ts';

export const RIM_CENTER: Vec3 = { x: 0, y: HOOP.rimHeight, z: 0 };

/**
 * Some part of a ball with its middle here lies in the ring or over it, so it may still drop in. No hand takes it from there: it would
 * come down through the hoop with the hand, and not count. A ball that comes up through the net never gets this high.
 */
export function isOverRing(x: number, y: number, z: number): boolean {
  const ring = HOOP.rimRadius + HOOP.rimTube;
  if (y <= HOOP.rimHeight - BALL.radius) return false;
  return Math.hypot(x, z) < (y > HOOP.rimHeight ? ring + BALL.radius : ring);
}

/** Distance along the ground from a point to the spot under the hoop. */
export const hoopDistance = (p: Vec3): number => Math.hypot(p.x, p.z);

/** Outside the arc, where shots are worth 2 and a rebound counts as taken back. */
export function isBeyondArc(x: number, z: number): boolean {
  const straightUntil = Math.sqrt(COURT.arcRadius ** 2 - COURT.cornerX ** 2);
  if (z < straightUntil) return Math.abs(x) > COURT.cornerX;
  return Math.hypot(x, z) > COURT.arcRadius;
}

export function isInBounds(x: number, z: number): boolean {
  return Math.abs(x) <= COURT.halfWidth && z >= COURT.baselineZ && z <= COURT.topZ;
}

/** How far to the sides people run, and whatever they have in their hands. The fence there may stand farther out. */
export const FEET_X = COURT.halfWidth + COURT.fenceMargin;

/** The fence. Nothing gets past it. */
export const FENCE = {
  x: COURT.halfWidth + COURT.sideMargin,
  minZ: COURT.baselineZ - COURT.fenceMargin,
  maxZ: COURT.topZ + COURT.fenceMargin,
};

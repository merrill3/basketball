import { REBOUND } from '../config.ts';
import type { BallState, Phase, ShotFlight } from './types.ts';

/** A shot is over for its shooter as soon as it has hit something. */
export const hasHit = (shot: ShotFlight | null): boolean =>
  shot === null || shot.touchedRim || shot.touchedBoard || shot.touchedFloor || shot.blocked;

/** Nobody has the ball, and there is no shot left to block. */
export function isUpForGrabs(phase: Phase, ball: BallState): boolean {
  if (phase !== 'live' || ball.owner !== null || ball.inNet) return false;
  if (hasHit(ball.shot)) return true;
  // On its way from the hands through the ring a dunk is nobody's rebound yet.
  return ball.shot?.kind !== 'dunk' && (ball.pos.y > REBOUND.overHands || ball.vel.y < 0);
}

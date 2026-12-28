import { CONTEST } from '../config.ts';
import { behindOf, coverOf } from '../sim/shooting.ts';
import { clamp01, lerp } from '../sim/vec.ts';
import type { GameView } from './view.ts';

export const BEHIND = 'You were behind them';

/** Height at which a raised hand counts in full: see contestLevel in src/sim/shooting.ts. */
const HAND_COUNTS = 0.4;

/** What you should see at a glance while the neighbor has the ball. */
export function guardOf(view: GameView): { covered: boolean; goesUp: boolean } {
  const [you, foe] = view.players;
  if (view.phase !== 'live' || view.ball.owner !== 1) return { covered: false, goesUp: false };
  const { near, front } = coverOf(foe.x, foe.z, you.x, you.z);
  // From here a jump would smother the shot. Off balance or reaching, it would not.
  const ready = you.action !== 'stumble' && you.action !== 'steal';
  const covered = ready && near * front >= CONTEST.smotheredAt;
  return { covered, goesUp: covered && foe.shotKind !== null && !foe.released && !you.airborne };
}

/** The one thing that kept your defense from counting more, in the moment the ball leaves their hands. */
export function missingFrom(view: GameView): string {
  const [you, foe] = view.players;
  const { near, front } = coverOf(foe.x, foe.z, you.x, you.z, behindOf(foe.shotKind, you.airborne));
  if (you.action === 'stumble') return 'Off balance';
  const hands = lerp(CONTEST.standing, 1, you.airborne ? clamp01(you.y / HAND_COUNTS) : 0);
  if (Math.min(near, hands) >= front) return BEHIND;
  if (near <= hands) return 'Too far away';
  if (!you.airborne) return you.action === 'land' ? 'Jumped too early' : 'No hand up';
  return you.vy > 0 ? 'Jumped too late' : 'Jumped too early';
}

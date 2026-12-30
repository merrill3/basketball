import { BLOCK, CALL, CONTEST, HANDS_UP, JUMP, SHOT } from '../config.ts';
import { overTheTop } from '../sim/body.ts';
import { isPractice } from '../sim/rules.ts';
import { behindOf, coverOf } from '../sim/shooting.ts';
import { clamp01, lerp } from '../sim/vec.ts';
import type { GameView } from './view.ts';

export const BEHIND = 'You were behind them';

/** The step into it gets you this much closer to the ball while you reach. */
const LUNGE = 0.25;

/** A jump at a shot carries you toward it, at least this far: see leapAtBall in src/sim/game.ts. */
const LEAP = 0.4;
/** Height at which a raised hand counts in full: see contestLevel in src/sim/shooting.ts. */
const HAND_COUNTS = 0.4;

/** What you should see at a glance while the neighbor has the ball. `went` says whether the call to go up was already on. */
export function guardOf(view: GameView, went = false): { covered: boolean; goesUp: boolean } {
  const [you, foe] = view.players;
  if (view.phase !== 'live' || view.ball.owner !== 1) return { covered: false, goesUp: false };
  const gap = Math.hypot(you.x - foe.x, you.z - foe.z);
  const left = gap < BLOCK.leapRange ? Math.min(1, Math.max(BLOCK.leapGap, gap - LEAP) / Math.max(0.01, gap)) : 1;
  const { near, front } = coverOf(foe.x, foe.z, lerp(foe.x, you.x, left), lerp(foe.z, you.z, left));
  // A fake looks like a jump shot for as long as it goes up, to you as well as to an opponent.
  const fakes = foe.action === 'fake' && foe.actionTime < SHOT.fakeTime / 2;
  const kind = fakes ? 'jumper' : foe.shotKind;
  const shoots = kind !== null && (fakes || !foe.released);
  // Off balance, reaching, or with your feet still on the ground too late, a jump does nothing.
  const late = shoots && !fakes && !you.airborne && foe.shotProgress >= (went ? CALL.until : CALL.from);
  const ready = you.action !== 'stumble' && you.action !== 'steal' && !late;
  const covered = ready && near * front * overTheTop(foe.body, you.body) >= CONTEST.smotheredAt;
  // Go now: by the time your feet leave the ground, a jump would carry you to the ball.
  const soon = CALL.thumb + JUMP.gather * lerp(1, HANDS_UP.bend, you.hands * you.high);
  const then = Math.hypot(you.x - foe.x + (you.vx - foe.vx) * soon, you.z - foe.z + (you.vz - foe.vz) * soon);
  const reaches = then < BLOCK.leapRange && (kind !== 'jumper' || front >= CALL.front);
  return { covered, goesUp: ready && !you.airborne && shoots && reaches };
}

/** The ring under you says when to jump only while you practice. In a game you read it off the shooter. */
export const callsYou = (view: GameView, goesUp: boolean): boolean => goesUp && isPractice(view.rules);

/** There is a dribble close enough to reach for, and the dribbler is not expecting it. A ball in both hands or in a shot cannot be stolen. */
export function canReachFor(view: GameView): boolean {
  const [you, foe] = view.players;
  const { ball } = view;
  if (view.phase !== 'live' || !foe.dribbling || foe.alert || foe.shotKind !== null) return false;
  return Math.hypot(ball.x - you.x, ball.z - you.z) < you.body.poke + LUNGE;
}

/** A jump that was no answer to a shot still explains one that comes this many seconds later. */
const EXPLAINS = 1.7;

/** Remembers why you went up when there was no shot yet. By the time the ball leaves their hands you have long landed. */
export class LastJump {
  private up = false;
  private ago = Infinity;
  private why: string | null = null;

  watch(view: GameView, dt: number): void {
    const [you, foe] = view.players;
    this.ago += dt;
    const up = you.airborne || you.action === 'gather';
    if (up && !this.up) {
      this.ago = 0;
      const near = Math.hypot(you.x - foe.x, you.z - foe.z) < BLOCK.leapRange;
      const early = view.phase === 'live' && foe.hasBall && foe.shotKind === null && near;
      this.why = early ? 'Jumped too early' : null;
    }
    if (up && you.bit) this.why = 'Fell for the fake';
    this.up = up;
  }

  get explains(): string | null {
    return this.ago < EXPLAINS ? this.why : null;
  }
}

/** The one thing that kept your defense from counting more, in the moment the ball leaves their hands. */
export function missingFrom(view: GameView, lastJump: string | null = null): string {
  const [you, foe] = view.players;
  const { near, front } = coverOf(foe.x, foe.z, you.x, you.z, behindOf(foe.shotKind, you.airborne));
  if (you.action === 'stumble') return 'Off balance';
  if (you.bit && you.airborne) return 'Fell for the fake';
  if (lastJump) return lastJump;
  const hands = lerp(CONTEST.standing, 1, you.airborne ? clamp01(you.y / HAND_COUNTS) : 0);
  if (Math.min(near, hands) >= front) return BEHIND;
  const gap = Math.hypot(you.x - foe.x, you.z - foe.z);
  if (you.action === 'gather' && gap < BLOCK.leapRange) return 'Jumped too late';
  if (near <= hands) return 'Too far away';
  if (!you.airborne) return you.action === 'land' ? 'Jumped too early' : 'No hand up';
  return you.vy > 0 ? 'Jumped too late' : 'Jumped too early';
}

/**
 * Fires shots through the real ball physics and counts what goes in.
 * Used by the balance report and by the tests.
 */
import { JUMP, SHOT } from '../src/config.ts';
import { stepLooseBall } from '../src/sim/ball.ts';
import { STEP } from '../src/sim/game.ts';
import { Rng } from '../src/sim/rng.ts';
import { apexTimeOf, shotVelocity } from '../src/sim/shooting.ts';
import type { BallState, ShotKind } from '../src/sim/types.ts';
import { set, vec } from '../src/sim/vec.ts';

export interface LabShot {
  kind?: ShotKind;
  /** Distance from the hoop in meters. */
  distance: number;
  /** Degrees around the hoop: 0 is straight on, 90 is along the baseline. */
  angle?: number;
  /** Seconds before (-) or after (+) the top of the jump. */
  timingError?: number;
  /** 0 open .. 1 smothered. */
  contest?: number;
}

export function makeLabBall(): BallState {
  return {
    pos: vec(),
    vel: vec(),
    spin: vec(),
    owner: null,
    lastTouch: 0,
    shot: null,
    inNet: false,
    freeTime: 0,
    carryFrom: vec(),
    carryTime: 0,
    carryLength: 0,
    carryArc: 0,
  };
}

export interface FlightResult {
  made: boolean;
  /** Went in without touching ring or board. */
  clean: boolean;
  hitRim: boolean;
}

/** Follows a loose ball until it drops through the ring or reaches the floor. */
export function follow(ball: BallState): FlightResult {
  let made = false;
  let touched = false;
  let hitRim = false;
  let floor = false;
  const listener = {
    onContact(surface: string) {
      if (surface === 'floor') floor = true;
      else touched = true;
      if (surface === 'rim') hitRim = true;
    },
    onThrough() {
      made = true;
    },
  };
  for (let i = 0; i < 1200 && !made && !floor; i++) stepLooseBall(ball, STEP, listener);
  return { made, clean: made && !touched, hitRim };
}

export function fire(shot: LabShot, rng: Rng): FlightResult {
  const { kind = 'jumper', distance, angle = 0, timingError = 0, contest = 0 } = shot;
  const a = (angle * Math.PI) / 180;
  const ball = makeLabBall();
  // Height of the feet at the moment of release.
  const t = Math.max(0, apexTimeOf(JUMP.speed) + timingError);
  const feet = Math.max(0, JUMP.speed * t - 0.5 * 9.81 * t * t);
  const reach = distance - 0.27;
  set(ball.pos, Math.sin(a) * reach, feet + SHOT.releaseHeight, Math.cos(a) * reach);
  const v = shotVelocity(ball.pos, kind, distance, timingError, contest, rng);
  set(ball.vel, v.x, v.y, v.z);
  const flat = Math.hypot(ball.pos.x, ball.pos.z);
  const spin = 2.2 * Math.PI * 2;
  set(ball.spin, (ball.pos.z / flat) * spin, 0, (-ball.pos.x / flat) * spin);
  return follow(ball);
}

export function percentage(shot: LabShot, count: number, seed = 1): number {
  const rng = new Rng(seed);
  let made = 0;
  for (let i = 0; i < count; i++) if (fire(shot, rng).made) made++;
  return (100 * made) / count;
}

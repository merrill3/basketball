import { BALL, CROSSOVER, DRIBBLE, FINISH, JUMP, MOVE, SHOT } from '../config.ts';
import { RIM_CENTER } from './court.ts';
import { speedOf } from './movement.ts';
import type { BallState, PlayerState } from './types.ts';
import type { Vec3 } from './vec.ts';
import {
  clamp01,
  forwardX,
  forwardZ,
  lerp,
  rightX,
  rightZ,
  set,
  smooth,
  vec,
} from './vec.ts';

/** How far the ball is from the dribbling hand: 0 in the hand, 1 on the floor. */
export const exposure = (p: PlayerState): number => 1 - Math.abs(2 * p.dribblePhase - 1);

/** Seconds for one bounce of the dribble. Faster feet, faster dribble. */
export const dribblePeriod = (p: PlayerState): number =>
  lerp(DRIBBLE.periodStanding, DRIBBLE.periodSprinting, clamp01(speedOf(p) / MOVE.sprintSpeed));

const target = vec();

/** Starts a smooth change from wherever the ball is now into the next hold. */
export function beginCarry(ball: BallState, p: PlayerState, length: number, arc = 0): void {
  set(ball.carryFrom, ball.pos.x - p.pos.x, ball.pos.y - p.pos.y, ball.pos.z - p.pos.z);
  ball.carryTime = 0;
  ball.carryLength = length;
  ball.carryArc = arc;
}

/** Puts a held ball where the player's hands have it, and gives it their speed. */
export function carryBall(ball: BallState, p: PlayerState, dt: number): void {
  const oldX = ball.pos.x;
  const oldY = ball.pos.y;
  const oldZ = ball.pos.z;
  holdOffset(p, target);
  ball.carryTime += dt;
  if (ball.carryTime < ball.carryLength) {
    const t = ball.carryTime / ball.carryLength;
    const k = smooth(t);
    target.x = lerp(ball.carryFrom.x, target.x, k);
    target.y = lerp(ball.carryFrom.y, target.y, k) + ball.carryArc * 4 * t * (1 - t);
    target.z = lerp(ball.carryFrom.z, target.z, k);
  }
  set(
    ball.pos,
    p.pos.x + target.x,
    Math.max(BALL.radius, p.pos.y + target.y),
    p.pos.z + target.z,
  );
  if (p.shot?.kind === 'dunk' && p.shot.slam && p.airborne) {
    // Over the front of the ring, then down onto the slam point.
    const k = smooth((p.actionTime / p.shot.apexTime - 0.5) / 0.5);
    ball.pos.x = lerp(ball.pos.x, p.shot.slam.x, k);
    ball.pos.y = lerp(ball.pos.y, p.shot.slam.y, k);
    ball.pos.z = lerp(ball.pos.z, p.shot.slam.z, k);
  }
  set(ball.vel, (ball.pos.x - oldX) / dt, (ball.pos.y - oldY) / dt, (ball.pos.z - oldZ) / dt);
}

/** Where the hands hold the ball, relative to the feet. */
function holdOffset(p: PlayerState, out: Vec3): Vec3 {
  let forward: number;
  let side: number;
  let up: number;

  if (p.shot) {
    const total = JUMP.gather + p.shot.apexTime;
    const t = (p.action === 'gather' ? p.actionTime : JUMP.gather + p.actionTime) / total;
    if (p.shot.kind === 'jumper') {
      forward = lerp(0.3, 0.27, clamp01(t));
      side = 0.07 * p.ballHand;
      up = lerp(1.15, SHOT.releaseHeight, smooth((t - 0.12) / 0.72));
    } else if (p.shot.kind === 'layup') {
      forward = 0.24;
      side = 0.14 * p.ballHand;
      up = lerp(1.2, SHOT.releaseHeight + 0.1, smooth((t - 0.1) / 0.75));
    } else {
      forward = 0.2;
      side = 0.16 * p.ballHand;
      up = lerp(1.25, 2.5, smooth((t - 0.05) / 0.6));
    }
  } else if (p.action === 'jump' || p.action === 'land' || p.action === 'stumble') {
    // Pulled down with both hands after a catch.
    forward = 0.3;
    side = 0;
    up = p.airborne ? 1.95 : 1.2;
  } else {
    const s = exposure(p);
    const speed = clamp01(speedOf(p) / MOVE.sprintSpeed);
    const top = p.action === 'crossover' ? DRIBBLE.lowHeight : lerp(0.98, 0.9, speed);
    forward = lerp(DRIBBLE.forwardStanding, DRIBBLE.forwardSprinting, speed);
    side = DRIBBLE.side * p.handSide;
    up = BALL.radius + (top - BALL.radius) * (1 - s * s);
  }

  return set(
    out,
    forwardX(p.facing) * forward + rightX(p.facing) * side,
    up,
    forwardZ(p.facing) * forward + rightZ(p.facing) * side,
  );
}

/** Advances the dribble. Returns true on the step where the ball hits the floor. */
export function dribble(p: PlayerState, dt: number): boolean {
  const before = p.dribblePhase;
  if (p.action === 'crossover') {
    // One low bounce, halfway across.
    const t = clamp01(p.actionTime / CROSSOVER.time);
    p.dribblePhase = 0.1 + 0.8 * t;
    p.handSide = lerp(-p.ballHand, p.ballHand, smooth(t));
  } else {
    p.dribblePhase += dt / dribblePeriod(p);
    if (p.dribblePhase >= 1) p.dribblePhase -= 1;
    const step = dt / 0.16;
    if (p.handSide < p.ballHand) p.handSide = Math.min(p.ballHand, p.handSide + step);
    else if (p.handSide > p.ballHand) p.handSide = Math.max(p.ballHand, p.handSide - step);
  }
  return before < 0.5 && p.dribblePhase >= 0.5;
}

/** The point above the ring where a dunk lets the ball go. */
export function slamPoint(errorX: number, errorZ: number): Vec3 {
  return { x: RIM_CENTER.x + errorX, y: RIM_CENTER.y + 0.2, z: RIM_CENTER.z + errorZ };
}

/** The middle of a jumping defender's raised hand. */
export function blockingHand(p: PlayerState, forward: number, out: Vec3): Vec3 {
  return set(
    out,
    p.pos.x + forwardX(p.facing) * forward,
    p.pos.y + JUMP.reach - 0.06,
    p.pos.z + forwardZ(p.facing) * forward,
  );
}

export const layupGapOf = (kind: 'layup' | 'dunk'): number =>
  kind === 'dunk' ? FINISH.dunkGap : FINISH.layupGap;

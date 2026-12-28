import { BALL, CROSSOVER, DRIBBLE, FINISH, HOOP, JUMP, MOVE, SHOT, STEAL } from '../config.ts';
import { FENCE, RIM_CENTER } from './court.ts';
import { speedOf } from './movement.ts';
import type { BallState, PlayerState } from './types.ts';
import type { Vec3 } from './vec.ts';
import {
  clamp,
  clamp01,
  copy,
  distance,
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

/** The ball is on the bounce, not held in the hands. */
export const isDribbling = (p: PlayerState): boolean =>
  !p.holding && !p.shot && !p.airborne && (p.action === 'free' || p.action === 'crossover');

/** Seconds for one bounce of the dribble. Faster feet, faster dribble. */
export const dribblePeriod = (p: PlayerState): number =>
  lerp(DRIBBLE.periodStanding, DRIBBLE.periodSprinting, clamp01(speedOf(p) / MOVE.sprintSpeed));

/** The hands never move the ball farther than this in one step, so a bigger change is a new hold. */
const NEW_HOLD = 0.12;
/** Hands need at least this many seconds per meter to bring the ball somewhere else. */
const HAND_PACE = 0.12;
/** And nothing they do moves it faster than this, in meters per second. */
const HAND_SPEED = 15;

/** A place on the ground. */
interface Flat {
  x: number;
  z: number;
}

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
  const change = distance(target, ball.hold);
  if (change > NEW_HOLD && ball.carryTime > 0) {
    beginCarry(ball, p, clamp(0.06 + change * 0.16, 0.08, 0.2));
  }
  if (ball.carryTime === 0) {
    ball.carryLength = Math.max(ball.carryLength, distance(target, ball.carryFrom) * HAND_PACE);
  }
  copy(ball.hold, target);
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
    clamp(p.pos.x + target.x, -FENCE.x + BALL.radius, FENCE.x - BALL.radius),
    Math.max(BALL.radius, p.pos.y + target.y),
    clamp(p.pos.z + target.z, FENCE.minZ + BALL.radius, FENCE.maxZ - BALL.radius),
  );
  if (p.shot?.kind === 'dunk' && p.shot.slam && p.airborne) {
    // Over the front of the ring, then down onto the slam point.
    const k = smooth((p.actionTime / p.shot.apexTime - 0.5) / 0.5);
    ball.pos.x = lerp(ball.pos.x, p.shot.slam.x, k);
    ball.pos.y = lerp(ball.pos.y, p.shot.slam.y, k);
    ball.pos.z = lerp(ball.pos.z, p.shot.slam.z, k);
  }
  keepOffBoard(ball.pos, oldY, oldZ);
  const speed = Math.hypot(ball.pos.x - oldX, ball.pos.y - oldY, ball.pos.z - oldZ) / dt;
  if (speed > HAND_SPEED) {
    const k = HAND_SPEED / speed;
    set(ball.pos, lerp(oldX, ball.pos.x, k), lerp(oldY, ball.pos.y, k), lerp(oldZ, ball.pos.z, k));
    // The shorter way must not cut a corner of the board either.
    keepOffBoard(ball.pos, oldY, oldZ);
  }
  set(ball.vel, (ball.pos.x - oldX) / dt, (ball.pos.y - oldY) / dt, (ball.pos.z - oldZ) / dt);
}

/** Hands cannot pull the ball through the backboard: it stays on the side it came from, or below it. */
function keepOffBoard(pos: Vec3, oldY: number, oldZ: number): void {
  const bottom = HOOP.boardBottom - BALL.radius;
  if (Math.abs(pos.x) > HOOP.boardHalfWidth || pos.y < bottom || pos.y > HOOP.boardTop) return;
  const front = HOOP.boardFaceZ + BALL.radius;
  const back = HOOP.boardFaceZ - HOOP.boardThickness - BALL.radius;
  if (oldY <= bottom + 1e-6 && pos.z > back && pos.z < front) pos.y = bottom;
  else pos.z = oldZ > (front + back) / 2 ? Math.max(pos.z, front) : Math.min(pos.z, back);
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
  } else if (!isDribbling(p)) {
    // In both hands: pulled down after a catch, or waiting for play to start.
    forward = 0.3;
    side = 0;
    up = p.airborne ? 1.95 : 1.2;
  } else {
    const s = exposure(p);
    const speed = clamp01(speedOf(p) / MOVE.sprintSpeed);
    const top = p.action === 'crossover' ? DRIBBLE.lowHeight : lerp(0.98, 0.9, speed);
    const ahead = lerp(DRIBBLE.forwardStanding, DRIBBLE.forwardSprinting, speed);
    const tucked = lerp(ahead, DRIBBLE.forwardGuarded, p.guarded);
    // On its way to the other hand the ball passes in front of the body, never through it.
    forward = Math.max(tucked, lerp(0.36, tucked, Math.abs(p.handSide)));
    side = lerp(DRIBBLE.side, DRIBBLE.sideGuarded, p.guarded) * p.handSide;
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

/** On the way up to the rim the ball is about this far in front of the body, and this far to one side. */
const BALL_AHEAD = 0.24;
const BALL_ASIDE = 0.14;
/** A ball this far toward the baseline touches the glass. */
const PAST_BOARD = HOOP.boardFaceZ + BALL.radius + 0.02;
/** The ball is still low enough to pass under the board during this share of the way up. */
const LOW_SHARE = { layup: 0.5, dunk: 0.3 };

/**
 * Where the body should be at the top of a layup or a dunk: in front of the
 * board, on the side the player comes from.
 */
export function finishSpot(from: Vec3, kind: 'layup' | 'dunk', out: Vec3): Vec3 {
  const gap = kind === 'dunk' ? FINISH.dunkGap : FINISH.layupGap;
  const d = Math.max(0.05, Math.hypot(from.x, from.z));
  const z = Math.max(0.12, (from.z / d) * gap);
  return set(out, (from.x < 0 ? -1 : 1) * Math.sqrt(gap * gap - z * z), 0, z);
}

const spot = vec();

/** Whether the ball gets to the rim from here without going through the backboard: around it, or under it. */
export function hasWayToRim(from: Vec3, kind: 'layup' | 'dunk'): boolean {
  const d = Math.max(0.05, Math.hypot(from.x, from.z));
  const startZ = from.z * (1 - BALL_AHEAD / d) + BALL_ASIDE;
  if (startZ >= PAST_BOARD) return true;
  finishSpot(from, kind, spot);
  const kept = 1 - BALL_AHEAD / Math.hypot(spot.x, spot.z);
  const share = (PAST_BOARD - startZ) / (spot.z * kept + BALL_ASIDE - startZ);
  if (share < LOW_SHARE[kind]) return true;
  const x = lerp(from.x * (1 - BALL_AHEAD / d), spot.x * kept, share);
  return Math.abs(x) > HOOP.boardHalfWidth + BALL.radius;
}

/** The dribbler's body stands between a reaching hand and the ball. */
export function isShielded(from: Flat, ball: Flat, body: Flat): boolean {
  const dx = ball.x - from.x;
  const dz = ball.z - from.z;
  const bx = body.x - from.x;
  const bz = body.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return false;
  const along = (bx * dx + bz * dz) / d;
  return along > 0 && along < d && Math.abs(bx * dz - bz * dx) / d < STEAL.shield;
}

/** The backboard is between a player and something at the height of the ball. */
export function boardBetween(body: Vec3, ball: Vec3): boolean {
  if (ball.y < HOOP.boardBottom - BALL.radius || ball.y > HOOP.boardTop + BALL.radius) return false;
  const face = HOOP.boardFaceZ;
  if ((body.z - face) * (ball.z - face) >= 0) return false;
  const x = lerp(body.x, ball.x, (face - body.z) / (ball.z - body.z));
  return Math.abs(x) < HOOP.boardHalfWidth;
}

/** Under the board or behind it, where a jump shot must not drift into the glass. */
export const isBehindBoard = (p: Vec3): boolean =>
  p.z < PAST_BOARD - BALL_AHEAD * 0.5 && Math.abs(p.x) < HOOP.boardHalfWidth + BALL.radius;

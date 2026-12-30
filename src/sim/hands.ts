import { BALL, BLOCK, CROSSOVER, DRIBBLE, EURO, FINISH, HOOP, MOVE, POST, REVERSE, SHOT, SIM, SPIN, STEAL, STEP_BACK } from '../config.ts';
import { FEET_X, FENCE, RIM_CENTER } from './court.ts';
import { beginBounce, onLegs, flourishHeight, flourishPhase, flourishRise, flourishSide, flourishTime } from './flair.ts';
import { isHandMove, speedOf } from './movement.ts';
import type { BallState, BounceLeft, Cross, Form, PlayerState, ShotAttempt } from './types.ts';
import type { Vec3 } from './vec.ts';
import {
  clamp,
  clamp01,
  copy,
  distance,
  forwardX,
  forwardZ,
  lerp,
  radians,
  rightX,
  rightZ,
  set,
  smooth,
  vec,
  wrapAngle,
  yawOf,
} from './vec.ts';

/** How far the ball is from the dribbling hand at this point of a bounce: 0 in the hand, 1 on the floor. */
export const exposureAt = (phase: number): number =>
  phase < DRIBBLE.floorAt ? phase / DRIBBLE.floorAt : (1 - phase) / (1 - DRIBBLE.floorAt);

export const exposure = (p: PlayerState): number => exposureAt(p.dribblePhase);

/** The ball is on the bounce, not held in the hands. */
export const isDribbling = (p: PlayerState): boolean =>
  !p.holding && !p.shot && !p.airborne && (p.action === 'free' || p.action === 'shoulder' || p.sits || isHandMove(p));

/** How this bounce differs from an even one: 1 on the run and under pressure. */
const rhythmOf = (p: PlayerState): number => {
  const free = (1 - p.guarded) * (1 - clamp01(speedOf(p) / DRIBBLE.runsAt));
  return lerp(1, DRIBBLE.rhythm[p.bounces % DRIBBLE.rhythm.length], free);
};

/** Seconds for this bounce of the dribble: slow with time and room, in step with a run, quick next to a defender. */
export function dribblePeriod(p: PlayerState): number {
  if (p.flourish) return flourishTime(p, p.flourish) * pullOf(p, flourishTime(p, p.flourish) * flourishRise(p.flourish));
  const speed = speedOf(p);
  const run = lerp(DRIBBLE.periodRunning, DRIBBLE.periodSprinting, clamp01(speed / p.body.sprint));
  const free = lerp(DRIBBLE.periodStanding * rhythmOf(p), run, clamp01(speed / DRIBBLE.runsAt));
  const switches = p.handSide === p.ballHand ? 1 : DRIBBLE.switchPeriod;
  const period = lerp(free, DRIBBLE.periodGuarded, p.guarded) * switches * riseTo(p);
  return period * pullOf(p, period * (1 - DRIBBLE.floorAt));
}

/**
 * How much longer or shorter a bounce takes because of where the ball is coming from: off the floor it has about the
 * speed that it went down with. `time` is what the way up would take otherwise, in seconds.
 */
function pullOf(p: PlayerState, time: number): number {
  if (p.landed <= 0) return 1;
  if (p.dribblePhase < DRIBBLE.floorAt) {
    // From lower down it is on the floor sooner.
    return p.flourish ? 1 : Math.sqrt((dribbleTop(p) - BALL.radius) / (freeTop(p) - BALL.radius));
  }
  const speed = (2 * (dribbleTop(p) - BALL.radius)) / time;
  const [least, most] = DRIBBLE.comesUp;
  return clamp(speed / clamp(speed, least * p.landed, most * p.landed), 0.4, 2);
}

/** No hand is on the ball on its way up: it does not get higher than the floor throws it. */
function thrownTo(p: PlayerState): number {
  return p.landed > 0 ? BALL.radius + Math.max(0.3, (DRIBBLE.comesUp[1] * p.landed) ** 2 / (2 * SIM.gravity)) : Infinity;
}

/** On the way up to a flourish that starts low the ball is in the hand sooner, and for a high one later. */
function riseTo(p: PlayerState): number {
  if (!p.coming || p.dribblePhase < DRIBBLE.floorAt) return 1;
  return clamp(Math.sqrt((flourishHeight(p, p.coming) - BALL.radius) / (freeTop(p) - BALL.radius)), 0.75, 1.3);
}

/** 0..1: how far down on the ground somebody is who has lost what they leaned on. */
export const sitting = (p: PlayerState): number => {
  const t = p.actionTime / p.actionLength;
  return p.sits ? smooth(t / POST.downBy) * (1 - smooth((t - POST.upFrom) / (1 - POST.upFrom))) : 0;
};

/** Height of the ball in the hand. After a move has begun it is the old one until the ball is back in the hand. */
function dribbleTop(p: PlayerState): number {
  const left = p.bounceLeft;
  const own = ownTop(p);
  if (!left) return own;
  const old = p.actionTime < left.floorIn ? left.top : left.caught;
  return lerp(old, own, smooth((p.actionTime - left.handIn) / DRIBBLE.settle));
}

/** A short bounce is a low one: it needs the time to get up there. */
function ownTop(p: PlayerState): number {
  if (p.action === 'crossover') return onLegs(p, DRIBBLE.lowHeight);
  if (p.action === 'spin') return onLegs(p, DRIBBLE.spinHeight);
  if (p.action === 'hesitation') return onLegs(p, DRIBBLE.hangHeight);
  // Off the floor the ball already goes where the next bounce begins.
  const kind = p.dribblePhase < DRIBBLE.floorAt ? p.flourish : p.coming;
  // Only a hard push gets it over the head.
  return Math.min(kind ? flourishHeight(p, kind) : freeTop(p), kind === 'high' ? Infinity : thrownTo(p));
}

/** The same for a plain bounce. */
function freeTop(p: PlayerState): number {
  const free = lerp(DRIBBLE.heightStanding, DRIBBLE.heightSprinting, clamp01(speedOf(p) / p.body.sprint));
  const top = lerp(free, DRIBBLE.heightGuarded, p.guarded);
  const high = Math.min(DRIBBLE.highest, BALL.radius + (top - BALL.radius) * rhythmOf(p) ** 2);
  return onLegs(p, p.sits ? lerp(high, POST.sitHeight, sitting(p)) : high);
}

/**
 * The way of the ball to the other hand: how far in front of the body it passes the middle, how sharply it
 * turns around the body there, and when it is on the floor, as a share of the move.
 */
const WAYS: Record<Cross, { middle: number; bend: number; floorAt: number }> = {
  front: { middle: 0.38, bend: 2, floorAt: 0.5 },
  between: { middle: 0.06, bend: 0.8, floorAt: 0.5 },
  behind: { middle: -0.36, bend: 4, floorAt: 0.6 },
};

/** Played with in front of a stepping foot, the ball passes the middle this much farther ahead, in meters. */
const CLEAR_OF_FEET = 0.08;

/**
 * Through the legs the ball comes from in front and goes on under the front thigh: this far behind the middle of the body on the
 * other side, from this share of the way there. It is brought back to the front when the bounce is this far along, and with
 * more time for it when nobody has asked for the change of hands.
 */
const UNDER = { ahead: 0.32, behind: -0.13, from: 0.55, front: [0.7, 0.88], slowly: [0.62, 1] };

/** What is on its way of this bounce, for a move that begins now. */
export function bounceLeft(p: PlayerState, hurries: boolean): BounceLeft {
  const { floorAt, inHand, hurryDown, hurryUp, hurryMost } = DRIBBLE;
  const out = exposure(p);
  const top = dribbleTop(p);
  // The hand is still on it, or already.
  if (out < inHand) return { phase: 1 - out * (1 - floorAt), top, caught: top, floorIn: 0, handIn: 0.2 * out };
  const phase = p.dribblePhase;
  const period = dribblePeriod(p);
  const falls = phase < floorAt;
  const down = falls ? (floorAt - phase) * period : 0;
  const up = (1 - Math.max(phase, floorAt)) * period;
  if (!hurries) return { phase, top, caught: top, floorIn: down, handIn: down + up };
  const floorIn = Math.min(down, hurryDown);
  // One that is coming up already is not pulled: the hand goes down for it if it would take too long.
  const back = Math.min(up, falls ? hurryUp : hurryDown + hurryUp);
  // Where it would have to come up faster, the hand catches it lower and then lifts it.
  const caught = falls ? Math.min(top, BALL.radius + (hurryMost * back) / 2) : top;
  return { phase, top, caught, floorIn, handIn: floorIn + back };
}

/** A move has just begun: the ball goes on from where it is. `left` is what was on its way before. */
export function goOn(ball: BallState, p: PlayerState, left: BounceLeft): void {
  const { floorAt, inHand } = DRIBBLE;
  const out = exposureAt(left.phase);
  const pounds = p.action === 'stepBack' && out < inHand;
  if (pounds || (p.action === 'spin' && p.spinCross)) {
    // The move begins with a bounce of its own. A ball that is in the hand goes down again from there.
    left.floorIn = left.handIn = 0;
    if (out < inHand) left.phase = out * floorAt;
  }
  p.bounceLeft = left;
  p.dribblePhase = left.phase;
  carryOn(ball, p);
}

/** The bounce from before the move is still on its way. */
export const comesBack = (p: PlayerState): boolean => p.bounceLeft !== null && p.actionTime < p.bounceLeft.handIn;

/** Where the bounce is by then. */
function phaseBack({ phase, floorIn, handIn }: BounceLeft, t: number): number {
  const { floorAt } = DRIBBLE;
  return t < floorIn ? lerp(phase, floorAt, t / floorIn) : lerp(Math.max(phase, floorAt), 1, (t - floorIn) / (handIn - floorIn));
}

/** The share of a spin after which the ball goes to the other hand: not before it is in the first one. */
export const spinPulls = (p: PlayerState): number =>
  p.spinCross ? SPIN.pullUntil : Math.max(SPIN.pullUntil, (p.bounceLeft?.handIn ?? 0) / SPIN.time);

/** The way of the ball in a jump shot, by the share of the time to the top of the jump, in meters above and ahead of the feet. */
const JUMPER = {
  dip: { height: 0.86, forward: 0.33, until: 0.17 },
  set: { height: 1.99, forward: 0.25, from: 0.64, until: 0.72, pressed: 0.94 },
};

/** Points on the way of the ball in layups and dunks: share of the time to the top of the jump, then meters ahead of the feet, to the side and up. */
type Way = readonly (readonly [time: number, forward: number, side: number, up: number])[];
const FINISHES: Record<Exclude<Form, 'jumper'>, Way> = {
  lay: [[0, 0.34, 0.16, 1.05], [0.2, 0.33, 0.15, 1.2], [0.45, 0.28, 0.13, 1.76], [0.67, 0.24, 0.13, 2.2], [0.88, 0.25, 0.12, 2.38], [1, 0.25, 0.12, 2.4], [1.4, 0.25, 0.12, 2.4]],
  // From below, on a long arm past the hands of a defender.
  roll: [[0, 0.36, 0.2, 0.98], [0.2, 0.43, 0.24, 1.12], [0.45, 0.48, 0.22, 1.72], [0.67, 0.4, 0.18, 2.18], [0.88, 0.28, 0.13, 2.38], [1, 0.25, 0.12, 2.4], [1.4, 0.25, 0.12, 2.4]],
  // On the fingertips from the shoulder, up in front of the face.
  floater: [[0, 0.33, 0.15, 1.08], [0.2, 0.33, 0.16, 1.35], [0.45, 0.31, 0.15, 1.9], [0.7, 0.3, 0.13, 2.2], [1, 0.31, 0.12, 2.33], [1.5, 0.31, 0.12, 2.33]],
  // Up on the outside, as far from the defender as the arm goes.
  euro: [[0, 0.32, 0.24, 1.1], [0.2, 0.33, 0.28, 1.2], [0.45, 0.26, 0.32, 1.7], [0.67, 0.2, 0.32, 2.15], [0.88, 0.2, 0.3, 2.34], [1, 0.2, 0.29, 2.36], [1.4, 0.2, 0.29, 2.36]],
  // Low under the ring, then up on the far side of it, out to the side of the body.
  reverse: [[0, 0.34, 0.16, 1.05], [0.25, 0.32, 0.18, 1.15], [0.5, 0.28, 0.2, 1.35], [0.72, 0.17, 0.26, 1.55], [0.85, 0.1, 0.3, 1.78], [1, 0.07, 0.3, 2.34], [1.12, 0.07, 0.3, 2.4], [1.5, 0.07, 0.3, 2.4]],
  // Out to the side on a long arm, and over the head in a half circle.
  hook: [[0, 0.3, 0.26, 0.98], [0.2, 0.22, 0.4, 1.12], [0.42, 0.1, 0.56, 1.5], [0.62, 0.04, 0.5, 1.98], [0.82, 0.02, 0.28, 2.34], [1, 0.02, 0.1, 2.44], [1.5, 0.02, 0.06, 2.44]],
  // Straight up from the chin.
  power: [[0, 0.32, 0.05, 1.05], [0.22, 0.29, 0.04, 1.2], [0.45, 0.25, 0.05, 1.76], [0.67, 0.22, 0.06, 2.2], [0.88, 0.25, 0.07, 2.38], [1, 0.25, 0.07, 2.4], [1.4, 0.25, 0.07, 2.4]],
  // Behind the head first, and over the ring from there.
  one: [[0, 0.33, 0.16, 1.05], [0.18, 0.3, 0.18, 1.3], [0.38, 0.12, 0.2, 1.95], [0.56, -0.08, 0.19, 2.24], [0.72, 0, 0.17, 2.36], [1, 0.2, 0.12, 2.4]],
  two: [[0, 0.33, 0.04, 1.05], [0.18, 0.3, 0.03, 1.3], [0.38, 0.18, 0.02, 1.95], [0.56, 0.04, 0.01, 2.3], [0.72, 0.06, 0, 2.38], [1, 0.2, 0, 2.4]],
  // Cocked far behind the head, and over it like an axe.
  tomahawk: [[0, 0.33, 0.16, 1.05], [0.18, 0.3, 0.18, 1.38], [0.36, 0.02, 0.26, 1.92], [0.52, -0.38, 0.22, 1.92], [0.68, -0.44, 0.19, 1.84], [0.84, -0.06, 0.15, 2.32], [1, 0.2, 0.12, 2.4]],
  // Both hands up in front of the face and back over the head, to the ring behind it.
  behind: [[0, 0.33, 0.04, 1.05], [0.2, 0.33, 0.04, 1.3], [0.42, 0.3, 0.02, 1.8], [0.62, 0.14, 0, 2.28], [0.8, -0.08, 0, 2.4], [1, -0.26, 0, 2.36]],
  // Kept close while the body turns, and up with one hand when the ring comes into sight.
  around: [[0, 0.36, 0.12, 1.05], [0.2, 0.36, 0.1, 1.18], [0.46, 0.35, 0.12, 1.36], [0.62, 0.29, 0.22, 1.72], [0.8, 0.16, 0.18, 2.26], [1, 0.2, 0.12, 2.4]],
  // Down past the hip, out and all the way round.
  mill: [[0, 0.32, 0.2, 0.98], [0.16, 0.18, 0.34, 0.9], [0.3, -0.16, 0.46, 1.02], [0.43, -0.3, 0.54, 1.46], [0.56, -0.2, 0.42, 2.02], [0.7, 0, 0.24, 2.36], [1, 0.2, 0.12, 2.4]],
};

/** From this share of the flight on, a dunk leaves its way for the ring. Those that take the ball far around begin later than the others. */
const OVER_RING: Partial<Record<Form, number>> = { tomahawk: 0.62, around: 0.62 };

/** One number of a way at a time in between its points, without corners. */
function along(way: Way, part: 1 | 2 | 3, time: number): number {
  let i = 0;
  while (i + 2 < way.length && time > way[i + 1][0]) i++;
  const a = way[i];
  const b = way[i + 1];
  const length = b[0] - a[0];
  const t = clamp01((time - a[0]) / length);
  const slope = (k: number): number =>
    k <= 0 || k + 1 >= way.length ? 0 : (way[k + 1][part] - way[k - 1][part]) / (way[k + 1][0] - way[k - 1][0]);
  const rest = 1 - t;
  return (
    a[part] * (1 + 2 * t) * rest * rest + slope(i) * length * t * rest * rest +
    b[part] * t * t * (3 - 2 * t) - slope(i + 1) * length * t * t * rest
  );
}

/** The hands never move the ball farther than this in one step, so a bigger change is a new hold. */
const NEW_HOLD = 0.12;
/** Hands need at least this many seconds per meter to bring the ball somewhere else. */
const HAND_PACE = 0.12;
/** They give way with a ball that is still moving when they take it, up to this speed in meters per second. */
const GIVE = 4;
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
  const { carryVel: v } = ball;
  set(v, ball.vel.x - p.vel.x, ball.vel.y - p.vel.y, ball.vel.z - p.vel.z);
  const fast = Math.hypot(v.x, v.y, v.z);
  if (fast > GIVE) set(v, (v.x / fast) * GIVE, (v.y / fast) * GIVE, (v.z / fast) * GIVE);
  ball.carryTime = 0;
  ball.carryLength = length;
  ball.carryArc = arc;
  ball.carryOn = false;
}

/** The same for a ball that is on its way already and only has to go on. Whatever does not fit is made up for on the way. */
export function carryOn(ball: BallState, p: PlayerState): void {
  const settled = ball.carryTime >= ball.carryLength;
  const { hold } = ball;
  holdOffset(p, target);
  beginCarry(ball, p, 0.12);
  if (!settled || distance(target, hold) > NEW_HOLD) return;
  set(ball.carryVel, hold.x - target.x, hold.y - target.y, hold.z - target.z);
  copy(hold, target);
  ball.carryOn = true;
}

/** Picks it up without any hurry: all of `length` for the way into the hands. */
export function pickUp(ball: BallState, p: PlayerState, length: number): void {
  holdOffset(p, target);
  copy(ball.hold, target);
  beginCarry(ball, p, length);
}

/** Puts the ball straight into a player's hands, before a game begins. */
export function putInHands(ball: BallState, p: PlayerState): void {
  holdOffset(p, target);
  copy(ball.hold, target);
  set(ball.pos, p.pos.x + target.x, p.pos.y + target.y, p.pos.z + target.z);
  ball.carryTime = ball.carryLength;
}

/** Puts a held ball where the player's hands have it, and gives it their speed. */
export function carryBall(ball: BallState, p: PlayerState, dt: number): void {
  const oldX = ball.pos.x;
  const oldY = ball.pos.y;
  const oldZ = ball.pos.z;
  holdOffset(p, target);
  const change = distance(target, ball.hold);
  if (change > NEW_HOLD && ball.carryTime > 0) {
    beginCarry(ball, p, clamp(0.06 + change * 0.22, 0.08, 0.28));
  }
  if (ball.carryTime === 0 && !ball.carryOn) {
    ball.carryLength = Math.max(ball.carryLength, distance(target, ball.carryFrom) * HAND_PACE);
    ball.carrySide = shorterSide(ball.carryFrom, target, p);
  }
  copy(ball.hold, target);
  ball.carryTime += dt;
  if (ball.carryOn) {
    const rest = 1 - smooth(ball.carryTime / ball.carryLength);
    target.x += ball.carryVel.x * rest;
    target.y += ball.carryVel.y * rest;
    target.z += ball.carryVel.z * rest;
  } else if (ball.carryTime < ball.carryLength) {
    const t = ball.carryTime / ball.carryLength;
    const k = smooth(t);
    const give = t * (1 - t) * (1 - t) * ball.carryLength;
    target.x = lerp(ball.carryFrom.x, target.x, k) + ball.carryVel.x * give;
    target.y = lerp(ball.carryFrom.y, target.y, k) + ball.carryVel.y * give + ball.carryArc * 4 * t * (1 - t);
    target.z = lerp(ball.carryFrom.z, target.z, k) + ball.carryVel.z * give;
    if (!p.shot) {
      goAround(ball, ball.hold, k, target, p.body.size);
      passShoulders(target, p.body.size);
    } else gatherAround(ball, p, t, target);
  }
  strayFrom(ball, p, target, dt);
  set(
    ball.pos,
    clamp(p.pos.x + target.x, -FEET_X + BALL.radius, FEET_X - BALL.radius),
    Math.max(BALL.radius, p.pos.y + target.y),
    clamp(p.pos.z + target.z, FENCE.minZ + BALL.radius, FENCE.maxZ - BALL.radius),
  );
  if (p.shot?.kind === 'dunk' && p.shot.slam && p.airborne) {
    // Over the front of the ring, then down onto the slam point.
    const from = OVER_RING[p.shot.form] ?? 0.5;
    const k = smooth((p.actionTime / p.shot.apexTime - from) / (1 - from));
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

/** A ball that is brought from one side of the body to another passes its middle at this distance. */
const CLEAR_OF_CHEST = 0.38;

/** The side of the straight way from here to there on which the ball gets around the body sooner. */
function shorterSide(from: Vec3, to: Vec3, p: PlayerState): 1 | -1 {
  const nx = from.z - to.z;
  const nz = to.x - from.x;
  const beside = from.x * nx + from.z * nz;
  // Right through the middle: the hand with the ball decides.
  const near = Math.abs(beside) < 0.05 * Math.hypot(nx, nz);
  const way = near ? (rightX(p.facing) * nx + rightZ(p.facing) * nz) * p.ballHand : beside;
  return way < 0 ? -1 : 1;
}

/** Bends the way of a carried ball around the body. `k` is how far along the way it is. */
function goAround(ball: BallState, to: Vec3, k: number, at: Vec3, size: number): void {
  const { carryFrom: from, carrySide: side } = ball;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.05) return;
  // The share of the way after which the straight line is closest to the body. Near its ends there is nothing to go around.
  const middle = clamp01(-(from.x * dx + from.z * dz) / (length * length));
  const between = smooth((Math.min(middle, 1 - middle) * length) / 0.3);
  if (between <= 0) return;
  const nx = -dz / length;
  const nz = dx / length;
  const missing = CLEAR_OF_CHEST * size - (from.x * nx + from.z * nz) * side;
  if (missing <= 0) return;
  const bend = smooth(k < middle ? k / middle : (1 - k) / (1 - middle)) * missing * between * side;
  at.x += nx * bend;
  at.z += nz * bend;
}

/**
 * Into a shot the ball goes the short way, unless it is behind the back or under the body just then: that way goes
 * through the hips. From behind it is brought around the side, and from between the legs to the front first and then up.
 */
function gatherAround(ball: BallState, p: PlayerState, t: number, at: Vec3): void {
  const { carryFrom: from } = ball;
  const ahead = from.x * forwardX(p.facing) + from.z * forwardZ(p.facing);
  const aside = Math.abs(from.x * rightX(p.facing) + from.z * rightZ(p.facing));
  if (ahead < 0.1) goAround(ball, ball.hold, smooth(t), at, p.body.size);
  const under = (1 - smooth((aside - 0.1) / 0.15)) * (1 - smooth((ahead - 0.05) / 0.15)) * (1 - smooth((from.y - 0.45) / 0.25));
  at.y = lerp(at.y, lerp(from.y, ball.hold.y, smooth((t - 0.4) / 0.6)), under);
}

/** At this height the arms need the most room: the ball is that far from the middle of the body. */
const SHOULDERS = { height: 1.42, spread: 0.45, room: 0.5 };

/** A ball on its way down from a rebound, or up from the floor, swings out in front of the shoulders. */
function passShoulders(at: Vec3, size: number): void {
  const room = SHOULDERS.room * size * (1 - smooth(Math.abs(at.y - SHOULDERS.height * size) / (SHOULDERS.spread * size)));
  const far = Math.hypot(at.x, at.z);
  if (far >= room || far < 0.02) return;
  at.x *= room / far;
  at.z *= room / far;
}

/** Closer than this to the middle of the body, a dribble would go through the legs. */
const CLEAR_OF_LEGS = 0.3;

/**
 * Once it has left the hand, the ball does not know that the dribbler starts, stops or cuts. It
 * goes on as it was going, and the hand has to lead it back. Moves `at`, which is relative to the feet.
 */
function strayFrom(ball: BallState, p: PlayerState, at: Vec3, dt: number): void {
  const { stray, strayVel, ledBy } = ball;
  const bounces = isDribbling(p) && !isHandMove(p);
  const out = bounces ? smooth(exposure(p) / 0.6) : 0;
  const rate = lerp(DRIBBLE.leadHand, DRIBBLE.leadFloor, out);
  const fade = Math.exp(-rate * dt);
  for (const k of ['x', 'z'] as const) {
    strayVel[k] -= (p.vel[k] - ledBy[k]) * out;
    const push = strayVel[k] + rate * stray[k];
    stray[k] = (stray[k] + push * dt) * fade;
    strayVel[k] = (strayVel[k] - rate * push * dt) * fade;
    ledBy[k] = p.vel[k];
  }
  const far = Math.hypot(stray.x, stray.z);
  if (far < 1e-4) return;
  // The farther it is, the less it goes on: it never gets farther than an arm can lead it.
  const share = DRIBBLE.strayMost / (DRIBBLE.strayMost + far);
  const before = Math.hypot(at.x, at.z);
  at.x += stray.x * share;
  at.z += stray.z * share;
  const after = Math.hypot(at.x, at.z);
  const least = Math.min(before, CLEAR_OF_LEGS * p.body.size);
  if (after < least && after > 1e-6) {
    at.x *= least / after;
    at.z *= least / after;
  }
}

/** Hands cannot pull the ball through the backboard: it stays on the side it came from, or below it. */
function keepOffBoard(pos: Vec3, oldY: number, oldZ: number): void {
  const bottom = HOOP.boardBottom - BALL.radius;
  const beyond = Math.max(0, Math.abs(pos.x) - HOOP.boardHalfWidth);
  if (beyond >= BALL.radius || pos.y < bottom || pos.y > HOOP.boardTop) return;
  // Around the edge the ball rolls, so it needs less room there.
  const room = Math.sqrt(BALL.radius ** 2 - beyond ** 2);
  const front = HOOP.boardFaceZ + room;
  const back = HOOP.boardFaceZ - HOOP.boardThickness - room;
  if (oldY <= bottom + 1e-6 && pos.z > back && pos.z < front) pos.y = bottom;
  else pos.z = oldZ > (front + back) / 2 ? Math.max(pos.z, front) : Math.min(pos.z, back);
}

/** Where the hands hold the ball, relative to the feet. On a taller body everything is that much longer. */
function holdOffset(p: PlayerState, out: Vec3): Vec3 {
  const { size } = p.body;
  let forward: number;
  let side: number;
  let up: number;

  if (p.shot) {
    const { bend, form, steps } = p.shot;
    const total = bend + p.shot.apexTime;
    const t = (p.action === 'gather' ? Math.max(0, p.actionTime - steps) : bend + p.actionTime) / total;
    if (form === 'jumper') {
      // Down with the knees, up in front of the forehead with the push of the legs, and the arm does the rest at the top.
      const { dip, set: rest } = JUMPER;
      const press = smooth((t - rest.until) / (rest.pressed - rest.until));
      const lift = smooth((t - dip.until) / (rest.from - dip.until));
      forward = lerp(lerp(dip.forward, rest.forward, lift), 0.29, press);
      side = 0.07 * p.ballHand;
      up = lerp(lerp(dip.height, rest.height, lift), SHOT.releaseHeight, press);
    } else {
      const way = FINISHES[form];
      forward = along(way, 1, t);
      side = along(way, 2, t) * p.ballHand;
      up = along(way, 3, t);
      if (form === 'euro' && p.action === 'gather' && p.actionTime < steps) {
        // Shown on the one side, then swung over to the other with the long step.
        const shown = smooth(p.actionTime / EURO.turn) * (1 - smooth((p.actionTime - EURO.turn) / (steps - EURO.turn)));
        side = lerp(side, -side, shown);
        up -= 0.1 * Math.sin(Math.PI * clamp01((p.actionTime - EURO.turn) / (steps - EURO.turn)));
        forward += 0.06 * (1 - shown);
      }
    }
  } else if (p.action === 'fake') {
    // Up to the forehead as for a shot, and down again.
    const t = clamp01(p.actionTime / p.actionLength);
    const shown = smooth(t / 0.4) * (1 - smooth((t - 0.55) / 0.45));
    forward = lerp(0.33, 0.29, shown);
    side = 0.07 * p.ballHand;
    up = lerp(1, SHOT.fakeHeight, shown);
  } else if (!isDribbling(p)) {
    // In both hands: pulled down in front of the belly after a catch, or waiting for play to start.
    // A rebound is caught high and ripped down to the chin on the way to the ground.
    forward = p.airborne ? lerp(0.37, 0.3, clamp01(p.pos.y / 0.7)) : 0.37;
    side = 0;
    up = p.airborne ? lerp(1.1, 1.95, clamp01(p.pos.y / 0.7)) : 1.1;
  } else {
    const s = exposure(p);
    // On a step back the ball comes along, it does not run ahead.
    const speed = p.action === 'stepBack' ? 0 : clamp01(speedOf(p) / p.body.sprint);
    const ahead = lerp(DRIBBLE.forwardStanding, DRIBBLE.forwardSprinting, speed);
    const tucked = lerp(ahead, DRIBBLE.forwardGuarded, p.guarded);
    // On its way to the other hand the ball passes the body, never through it.
    const { bend } = WAYS[p.cross];
    const middle = WAYS[p.cross].middle + (p.flourish === 'front' ? CLEAR_OF_FEET : 0);
    const between = lerp(middle, tucked, Math.abs(p.handSide) ** bend);
    const there = p.handSide * p.ballHand;
    const plays = p.flourish === 'between' || comesBack(p);
    if (p.cross === 'between' && (there < 1 || plays)) {
      const [low, high] = plays ? UNDER.slowly : UNDER.front;
      const up = p.action === 'crossover' ? 0 : smooth((p.dribblePhase - low) / (high - low));
      forward =
        there < 0
          ? lerp(middle, Math.max(tucked, UNDER.ahead), (-there) ** bend)
          : lerp(lerp(middle, UNDER.behind, smooth(there / UNDER.from)), tucked, up);
    } else forward = middle > 0 ? Math.max(tucked, between) : between;
    side = lerp(DRIBBLE.side, DRIBBLE.sideGuarded, p.guarded) * p.handSide;
    if (p.post > 0 && p.action !== 'spin') {
      // With the back to the defender the far side of the body is the front.
      const turned = smooth(p.post);
      forward = lerp(forward, Math.max(forward, POST.forward), turned);
      side = lerp(side, POST.side * p.handSide, turned);
    }
    if (p.sits) {
      const down = sitting(p);
      forward = lerp(forward, POST.sitForward, down);
      side = lerp(side, POST.sitSide * p.handSide, down);
    }
    if (p.action === 'spin') {
      const t = p.actionTime / SPIN.time;
      const pulls = spinPulls(p);
      const back = !p.spinCross && comesBack(p);
      const from = p.spinCross ? SPIN.crossUntil * 0.75 : (p.bounceLeft?.floorIn ?? 0) / SPIN.time;
      const holds = smooth((t - from) / 0.2) * (1 - smooth((t - pulls) / (1 - pulls)));
      forward = lerp(forward, SPIN.hip.forward, holds);
      side = lerp(side, SPIN.hip.side * p.handSide, holds);
      // A bounce lands ahead of the feet, not on them, and is out there before it gets down to the knees.
      const crosses = p.spinCross && t < SPIN.crossUntil ? 1 - Math.abs(p.handSide) ** 4 : 0;
      forward = lerp(forward, Math.max(forward, SPIN.bounceAhead), back ? 0 : Math.max(smooth(s / 0.65), crosses));
    }
    // The height of a bounce is that of the hand already.
    up = (BALL.radius + (dribbleTop(p) - BALL.radius) * (1 - s * s)) / size;
  }

  return set(
    out,
    (forwardX(p.facing) * forward + rightX(p.facing) * side) * size,
    up * size,
    (forwardZ(p.facing) * forward + rightZ(p.facing) * side) * size,
  );
}

/** To the other hand the ball goes through the floor as well, not through the air. */
function leadAcross(p: PlayerState, dt: number): void {
  const across = p.dribblePhase >= 1 ? 1 : smooth((p.dribblePhase - 0.02) / 0.86);
  const side = lerp(-p.ballHand, p.ballHand, across);
  if ((side - p.handSide) * p.ballHand > 0) p.handSide = side;
  // Still out past the hand after an in-and-out that something interrupted.
  else if (p.handSide * p.ballHand > 1) p.handSide = p.ballHand * Math.max(1, p.handSide * p.ballHand - dt * 1.5);
}

/** Advances the dribble. Returns true on the step where the ball hits the floor. */
/** A crossover toward the side that has the ball already. */
export const keepsHand = (p: PlayerState): boolean => p.crossFrom * p.ballHand > 0;

export function dribble(p: PlayerState, dt: number): boolean {
  const { floorAt } = DRIBBLE;
  const before = p.dribblePhase;
  const left = p.bounceLeft;
  if (left && comesBack(p)) {
    p.dribblePhase = phaseBack(left, p.actionTime);
    if (exposureAt(left.phase) < DRIBBLE.inHand) p.handSide += (p.ballHand - p.handSide) * Math.min(1, dt * 14);
    else leadAcross(p, dt);
  } else if (p.action === 'crossover') {
    // One low bounce on the way across.
    const t = clamp01(p.actionTime / CROSSOVER.time);
    const down = WAYS[p.cross].floorAt;
    p.dribblePhase = t < down ? lerp(0.1, floorAt, t / down) : lerp(floorAt, 0.92, (t - down) / (1 - down));
    p.handSide = lerp(p.crossFrom, p.ballHand, smooth(t));
    // Away from the free hand it stays in the same one: in, over the front, and out again.
    if (keepsHand(p)) p.handSide -= p.ballHand * CROSSOVER.keepsIn * Math.sin(Math.PI * t);
  } else if (p.action === 'spin') {
    // Pulled along in one hand, and then across with one low bounce.
    const first = p.actionTime / SPIN.time / SPIN.crossUntil;
    const crosses = p.spinCross && first < 1;
    const pulls = spinPulls(p);
    const t = crosses ? first : (p.actionTime / SPIN.time - pulls) / (1 - pulls);
    const from = crosses && left ? left.phase : 0.05;
    // Off the floor already it goes straight on into the other hand.
    if (from > floorAt) p.dribblePhase = lerp(from, 0.95, t);
    else {
      // One that is nearly down does not wait there.
      const down = Math.max(0.02, (0.5 * (floorAt - from)) / (floorAt - 0.05));
      p.dribblePhase = t < 0 ? 0 : t < down ? lerp(from, floorAt, t / down) : lerp(floorAt, 0.95, Math.min(1, (t - down) / (1 - down)));
    }
    p.handSide = t < 0 ? p.ballHand : lerp(-p.ballHand, p.ballHand, smooth(t));
  } else if (p.action === 'stepBack') {
    // One hard bounce that comes along. If there was one on its way, that is the one.
    const t = clamp01(p.actionTime / STEP_BACK.time);
    if (left && left.handIn > 0) p.dribblePhase = 0;
    else p.dribblePhase = t < 0.45 ? lerp(left?.phase ?? 0.05, floorAt, t / 0.45) : lerp(floorAt, 0.95, (t - 0.45) / 0.55);
    p.handSide += (p.ballHand - p.handSide) * Math.min(1, dt * 14);
  } else if (p.action === 'hesitation') {
    // The ball hangs in the hand.
    p.dribblePhase = 0;
    p.handSide += (p.ballHand - p.handSide) * Math.min(1, dt * 14);
  } else if (p.flourish) {
    p.flourishFor = Math.min(1, p.flourishFor + dt / dribblePeriod(p));
    p.dribblePhase = Math.max(p.dribblePhase, flourishPhase(p.flourish, p.flourishFor));
    p.handSide = flourishSide(p.flourish, p.flourishFor) * p.ballHand;
    if (p.flourishFor >= 1) {
      p.dribblePhase = 0;
      beginBounce(p);
    }
  } else {
    p.dribblePhase += dt / dribblePeriod(p);
    leadAcross(p, dt);
    if (p.dribblePhase >= 1) {
      p.dribblePhase -= 1;
      beginBounce(p);
    }
  }
  const lands = before < floorAt && p.dribblePhase >= floorAt;
  if (lands) p.bounces++;
  return lands;
}

/** The ball is in the hand and on its way down again: from here a bounce can take it to the other side. */
export const canSwitch = (p: PlayerState): boolean => p.dribblePhase < 0.12;

/** The point where a dunk lets the ball go: above the ring, or as near to it as the arm gets. */
export function slamPoint(p: PlayerState, errorX: number, errorZ: number): Vec3 {
  const x = RIM_CENTER.x + errorX - p.pos.x;
  const z = RIM_CENTER.z + errorZ - p.pos.z;
  const k = Math.min(1, (FINISH.dunkReach * p.body.size) / Math.max(1e-6, Math.hypot(x, z)));
  return { x: p.pos.x + x * k, y: RIM_CENTER.y + 0.2, z: p.pos.z + z * k };
}

/** How far the arm of a jumping defender is out: up with the jump, and down again well before the landing. */
function armOut(p: PlayerState): number {
  const [from, to] = BLOCK.armUp;
  return Math.min(Math.max(p.hands * p.high, smooth(p.actionTime / from)), 1 - smooth((p.actionTime - to) / BLOCK.armDown));
}

/** The middle of a jumping defender's hand. It goes for the ball, as far as the arm gets and in front of the body. */
export function blockingHand(p: PlayerState, ball: Vec3, out: Vec3): Vec3 {
  let x = ball.x - p.pos.x;
  let z = ball.z - p.pos.z;
  const y = Math.max(BLOCK.lowest * p.body.size, ball.y - p.pos.y - p.body.shoulder);
  const away = Math.hypot(x, z);
  const most = radians(BLOCK.aside);
  const angle = away > 1e-6 ? wrapAngle(yawOf(x, z) - p.facing) : 0;
  if (Math.abs(angle) > most) {
    // Straight up it does not matter where the body faces. The farther out, the more it does.
    const turned = clamp(angle, -most, most);
    const far = away * Math.max(0, Math.cos(angle - turned));
    const k = smooth((away - 0.15) / 0.2);
    x = lerp(x, forwardX(p.facing + turned) * far, k);
    z = lerp(z, forwardZ(p.facing + turned) * far, k);
  }
  const k = Math.min(1, (p.body.arm * armOut(p)) / Math.hypot(x, y, z));
  return set(out, p.pos.x + x * k, p.pos.y + p.body.shoulder + y * k, p.pos.z + z * k);
}

/** Whether the shooter's head or shoulders are between a defender's shoulder and the ball. */
export function bodyBetween(p: PlayerState, ball: Vec3, shooter: PlayerState): boolean {
  const dx = ball.x - p.pos.x;
  const dz = ball.z - p.pos.z;
  const length = dx * dx + dz * dz;
  if (length < 1e-6) return false;
  const bx = shooter.pos.x - p.pos.x;
  const bz = shooter.pos.z - p.pos.z;
  const t = (bx * dx + bz * dz) / length;
  if (t <= 0 || t >= 1 || Math.hypot(bx - dx * t, bz - dz * t) > 0.2) return false;
  return lerp(p.pos.y + p.body.shoulder, ball.y, t) < shooter.pos.y + shooter.body.height - 0.05;
}

/** The ring and the net hang between a hand and the ball: nobody reaches through them. */
export function netBetween(p: PlayerState, ball: Vec3): boolean {
  const dx = ball.x - p.pos.x;
  const dz = ball.z - p.pos.z;
  const length = dx * dx + dz * dz;
  if (length < 1e-6) return false;
  const t = -(p.pos.x * dx + p.pos.z * dz) / length;
  if (t <= 0 || t >= 1 || Math.hypot(p.pos.x + dx * t, p.pos.z + dz * t) > HOOP.rimRadius) return false;
  const y = lerp(p.pos.y + p.body.shoulder, ball.y, t);
  return y > HOOP.rimHeight - HOOP.netLength && y < HOOP.rimHeight + HOOP.rimTube;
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

/** Where the body is going to be at the top of this layup or dunk. */
export function bodyGoal(p: PlayerState, shot: ShotAttempt, out: Vec3): Vec3 {
  if (shot.form === 'reverse') return set(out, shot.sideX * REVERSE.past, 0, REVERSE.out);
  if (shot.form === 'euro') {
    // Around them all the way: the body comes to the ring from the side it stepped to.
    set(out, p.pos.x + shot.sideX * EURO.around, 0, Math.max(0.3, p.pos.z + shot.sideZ * EURO.around));
    return finishSpot(out, 'layup', out);
  }
  return finishSpot(p.pos, shot.kind === 'dunk' ? 'dunk' : 'layup', out);
}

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

/** The dribbler's body, which is this wide, stands between a reaching hand and the ball. */
export function isShielded(from: Flat, ball: Flat, body: Flat, cover: number, radius: number): boolean {
  const dx = ball.x - from.x;
  const dz = ball.z - from.z;
  const bx = body.x - from.x;
  const bz = body.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return false;
  const along = (bx * dx + bz * dz) / d;
  return along > 0 && along < d && Math.abs(bx * dz - bz * dx) / d < lerp(STEAL.shield, STEAL.guardedShield, cover) * (radius / MOVE.bodyRadius);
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

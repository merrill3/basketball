import { FIRST_STEP, FLAIR } from '../config.ts';
import { hoopDistance } from './court.ts';
import { speedOf } from './movement.ts';
import type { PlayerInput, PlayerState } from './types.ts';
import { clamp, clamp01, lerp, rightX, rightZ } from './vec.ts';

/**
 * The first step to the side, out of a slow dribble with a defender near. It is the same step whether a drive follows or a
 * crossover back the other way: nobody can see which, because nothing in here knows it.
 */

type Way = { x: number; z: number };
type Push = Pick<PlayerInput, 'moveX' | 'moveZ'>;

/** -1..1: how much of the push goes across, seen facing the hoop. `axis` points to the right. */
export function acrossOf(input: Push, axis: Way): number {
  const pushed = Math.hypot(input.moveX, input.moveZ);
  return pushed < 0.2 ? 0 : (input.moveX * axis.x + input.moveZ * axis.z) / pushed;
}


/** The direction across the court from here, as seen facing the hoop: to the right. */
export function acrossAxis(p: PlayerState): Way {
  const d = Math.max(0.01, hoopDistance(p.pos));
  return { x: p.pos.z / d, z: -p.pos.x / d };
}

/** They have just made one and do not run the other way yet: a crossover now goes back against it. */
export function hasStepped(p: PlayerState, axis: Way = acrossAxis(p)): boolean {
  return p.stepSide !== 0 && p.stepFor < FIRST_STEP.fake && (p.vel.x * axis.x + p.vel.z * axis.z) * p.stepSide > -FIRST_STEP.from;
}

/**
 * Where a crossover goes, 1 to the right as seen facing the hoop: back against the first step, or else against the way they
 * run, or against the push, and from a standstill toward the free hand.
 */
export function cutSide(p: PlayerState, input: Push, axis: Way = acrossAxis(p)): 1 | -1 {
  if (hasStepped(p, axis)) return p.stepSide > 0 ? -1 : 1;
  const runs = p.vel.x * axis.x + p.vel.z * axis.z;
  if (Math.abs(runs) > FIRST_STEP.from) return runs > 0 ? -1 : 1;
  const pushed = acrossOf(input, axis);
  if (Math.abs(pushed) > FIRST_STEP.aside) return pushed > 0 ? -1 : 1;
  // A ball on its way across is not in the other hand yet.
  const holds = p.handSide * p.ballHand < 0 ? -p.ballHand : p.ballHand;
  return holds * (rightX(p.facing) * axis.x + rightZ(p.facing) * axis.z >= 0 ? 1 : -1) > 0 ? -1 : 1;
}

const mayStep = (p: PlayerState): boolean =>
  p.action === 'free' && !p.winded && !p.leans && !p.backTurned && p.post === 0 && p.stepRest <= 0 && p.sinceSlow < FIRST_STEP.fresh;

/** Notices a first step, and lets the body go into it and out again. `gap` is the distance to the defender, Infinity without the ball in play. */
export function stepAside(p: PlayerState, input: PlayerInput, axis: Way, gap: number, dt: number): void {
  const pushed = Math.hypot(input.moveX, input.moveZ);
  p.sinceSlow = speedOf(p) < FIRST_STEP.from ? 0 : p.sinceSlow + dt;
  p.stepRest = Math.max(0, p.stepRest - dt);
  p.stepFor += dt;
  const across = acrossOf(input, axis);
  const firm = pushed > FIRST_STEP.firm && Math.abs(across) > FIRST_STEP.aside ? Math.sign(across) : 0;
  p.firmFor = firm === p.firmSide ? p.firmFor + dt : 0;
  p.firmSide = firm;
  if (firm !== 0 && gap < FIRST_STEP.near && p.firmFor < FIRST_STEP.fresh && mayStep(p)) {
    p.stepSide = across > 0 ? 1 : -1;
    p.stepFor = 0;
    p.steps++;
    p.stepRest = FIRST_STEP.rest;
  }
  const goesOn = p.action === 'free' && gap < Infinity && p.stepFor < FIRST_STEP.lasts && across * p.stepSide > FIRST_STEP.aside / 2;
  if (goesOn) swing(p, p.stepSide, FIRST_STEP.rise / p.body.dash, dt);
  else if (p.action === 'crossover' && p.stepBack) {
    // The way out of the step is the crossover itself: the weight goes over to the other foot.
    if (p.actionTime > FIRST_STEP.stays) swing(p, -p.stepSide * FIRST_STEP.over, FIRST_STEP.turns / p.body.dash, dt);
  } else swing(p, 0, FIRST_STEP.fall / p.body.dash, dt);
}

/** Moves the weight toward `to`. All the way from the middle to one side takes `time`. */
export function swing(p: PlayerState, to: number, time: number, dt: number): void {
  p.firstStep += clamp(to - p.firstStep, -dt / time, dt / time);
}

/**
 * 0..1: how much a defender is going along with a step that was a fake. Whoever stays where they are has nothing to make up
 * for. Eyes and legs are late, so it counts until the time to read the crossover is over, not only when it begins.
 */
export function boughtBy(foe: PlayerState, gap: number): number {
  if (foe.airborne) return 0;
  const goes = foe.vel.x * foe.cutX + foe.vel.z * foe.cutZ;
  const [from, to] = FIRST_STEP.bought;
  const near = 1 - clamp01((gap - FLAIR.full) / (FLAIR.none - FLAIR.full));
  return near * clamp01((goes - from) / (to - from)) * lerp(1, FLAIR.least, foe.wary);
}

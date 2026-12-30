import type { Flourish, Handle } from '../config.ts';
import { BALL, DRIBBLE, FLAIR, HANDLES, STEAL } from '../config.ts';
import { isHandMove, speedOf } from './movement.ts';
import type { Rng } from './rng.ts';
import type { PlayerState } from './types.ts';
import { clamp, clamp01, lerp, smooth } from './vec.ts';

/** Playing with the ball: which bounce is more than a bounce, and where the ball is on the way. */

export const handleOf = (p: PlayerState): Handle => HANDLES[p.handle];

const changesHands = (kind: Flourish): kind is 'between' | 'behind' | 'front' =>
  kind === 'between' || kind === 'behind' || kind === 'front';

/** Seconds that this one takes. On a jog it goes with the steps, and next to a defender it has to be quick. */
export function flourishTime(p: PlayerState, kind: Flourish): number {
  const time = FLAIR.kinds[kind].time * handleOf(p).pace;
  const jogs = lerp(time, DRIBBLE.periodRunning, 0.5 * clamp01(speedOf(p) / DRIBBLE.runsAt));
  return lerp(jogs, Math.min(jogs, DRIBBLE.periodGuarded), p.guarded);
}

/** A height of the ball in the hand for somebody this tall: long legs bounce it higher. */
export const onLegs = (p: PlayerState, height: number): number => height + (height - BALL.radius) * (p.body.size - 1);

/** Height of the ball in the hand before it. */
export function flourishHeight(p: PlayerState, kind: Flourish): number {
  const low = FLAIR.kinds[kind].height * handleOf(p).height;
  // On a jog nobody is down there: the ball has to come up to the hand.
  const height = lerp(low, Math.max(low, FLAIR.jogging), clamp01((speedOf(p) - 0.8) / (DRIBBLE.runsAt - 0.8)));
  return onLegs(p, lerp(height, Math.min(height, DRIBBLE.heightGuarded), p.guarded));
}

/** Up to here the bounce has only begun: the hand has the ball. */
const IN_HAND = 0.06;

/** How far the bounce itself is, 0..1, when the whole thing is this far along. */
export function flourishPhase(kind: Flourish, t: number): number {
  const { carry } = FLAIR.kinds[kind];
  return t < carry ? IN_HAND * (t / carry) : lerp(IN_HAND, 1, (t - carry) / (1 - carry));
}

/** The share of its time in which the ball comes up off the floor. */
export const flourishRise = (kind: Flourish): number => ((1 - FLAIR.kinds[kind].carry) * (1 - DRIBBLE.floorAt)) / (1 - IN_HAND);

/** An in-and-out: in to this share of the way to the side, out past it, and back. */
const IN_AND_OUT = { in: 0.28, out: 1.28, turns: 0.36, lands: 0.7 };

/** Which side of the body the ball is on then: 1 where the hand is that has it in the end, -1 on the other side. */
export function flourishSide(kind: Flourish, t: number): number {
  if (changesHands(kind)) return lerp(-1, 1, smooth((t - 0.02) / 0.88));
  if (kind !== 'inOut') return 1;
  const { in: inside, out, turns, lands } = IN_AND_OUT;
  if (t < turns) return lerp(1, inside, smooth(t / turns));
  return t < lands ? lerp(inside, out, smooth((t - turns) / (lands - turns))) : lerp(out, 1, smooth((t - lands) / (1 - lands)));
}

/** Nobody's ball is easier to get at than this, and nobody's safer. */
const LOOSE = { least: 0.62, most: 0.92, tight: 0.95 };

/** From here on a hand can get at the ball: 0 in the dribbler's hand, 1 on the floor. Sooner with a high dribble, later with a careful one. */
export function looseFrom(p: PlayerState): number {
  const [from, guarded] = p.flourish
    ? [FLAIR.kinds[p.flourish].loose, STEAL.playingAt]
    : isHandMove(p)
      ? [STEAL.exposedAt, STEAL.crossingAt]
      : [STEAL.exposedAt, STEAL.guardedAt];
  const loose = Math.min(LOOSE.tight, lerp(from, guarded, p.cover));
  return clamp(loose / p.body.exposed, Math.min(loose, LOOSE.least), Math.max(loose, LOOSE.most));
}

/**
 * How well a dribbler minds the ball with a defender in front: 1 as usual, less in the middle of a move, out of breath
 * or after a while on the same spot, and more for a moment after a hand came for it.
 */
export function careOf(p: PlayerState): number {
  const [from, to] = STEAL.idle;
  const idle = lerp(1, STEAL.idleCare, clamp01((p.idle - from) / (to - from)));
  const move = isHandMove(p) ? STEAL.moving : 1;
  // Both hands are busy finding the ground.
  if (p.sits) return STEAL.idleCare;
  // A scare does not help somebody who goes on standing there.
  return p.alert > 0 ? STEAL.alertCare * idle : Math.min(move, idle, p.winded ? STEAL.windedCare : 1);
}

/** Chance to keep the ball although the hand of `by` is on it. */
export const holdsOn = (p: PlayerState, by: PlayerState): number =>
  Math.min(STEAL.mostHeld, (STEAL.held * careOf(p)) / (p.body.exposed * by.body.hands));

/** There is no time for it, or no need. `gap` is the distance to the defender. */
const mayPlay = (p: PlayerState): boolean =>
  p.action === 'free' && !p.holding && !p.sprinting && !p.winded && !p.backTurned && !p.leans && p.post === 0 && p.burst <= 0;

const fits = (p: PlayerState, kind: Flourish, gap: number): boolean =>
  speedOf(p) < FLAIR.kinds[kind].most && gap > FLAIR.kinds[kind].room;

/** So much closer than planned, in meters, may the defender have come since the ball was on the floor. */
const LEEWAY = 0.2;

function rest(p: PlayerState, rng: Rng): void {
  const [least, most] = handleOf(p).rest;
  p.routine = [];
  p.routineDone = 0;
  p.plain = least + Math.floor(rng.next() * (most - least + 1)) + (speedOf(p) > DRIBBLE.runsAt ? FLAIR.running : 0);
}

/** The ball is on the floor: decides what the next bounce is going to be. */
export function planBounce(p: PlayerState, gap: number, rng: Rng): void {
  const may = mayPlay(p);
  p.coming = null;
  if (p.routine.length > 0) {
    const next = p.routine[p.routineDone];
    if (next && may && fits(p, next, gap)) {
      p.coming = next;
      p.routineDone++;
    } else rest(p, rng);
    return;
  }
  if (p.plain > 0) p.plain--;
  if (p.plain > 0 || !may) return;
  const ready = handleOf(p).routines.filter(([first]) => fits(p, first, gap));
  if (ready.length === 0) return;
  p.routine = ready[Math.floor(rng.next() * ready.length)];
  p.routineDone = 1;
  p.coming = p.routine[0];
}

/** The ball is in the hand again: the next bounce begins. What was planned has to make sense still. */
export function beginBounce(p: PlayerState): void {
  const { coming } = p;
  if (coming && !(mayPlay(p) && fits(p, coming, p.foeAt + LEEWAY))) stopPlaying(p);
  p.flourish = p.coming;
  p.flourishFor = 0;
  p.coming = null;
  if (p.flourish === null) return;
  p.awayTime = 0;
  p.cross = changesHands(p.flourish) ? p.flourish : 'front';
  if (changesHands(p.flourish)) p.ballHand = p.ballHand > 0 ? -1 : 1;
}

/** Whether the ball that has just hit the floor comes out from somewhere: a crossover from there is on the beat. */
export const comesOut = (p: PlayerState): boolean =>
  p.flourish === 'inOut' || (p.cross !== 'front' && p.handSide * p.ballHand < 0.95);

/** 0..1: how far such a bounce has got on its way to the floor. */
export const beatAhead = (p: PlayerState): number =>
  p.flourish === 'inOut' || p.flourish === 'between' || p.flourish === 'behind' ? 0.99 * clamp01(p.dribblePhase / 0.5) : 0;

/** Something else has begun, or the ball is gone. */
export function stopPlaying(p: PlayerState): void {
  p.flourish = p.coming = null;
  p.flourishFor = 0;
  if (p.routine.length > 0) {
    p.routine = [];
    p.plain = handleOf(p).rest[0];
  }
}

/** 0..1: how much a crossover on the beat catches this defender. */
export function caughtBy(foe: PlayerState, gap: number): number {
  if (foe.airborne) return 0;
  const near = 1 - clamp01((gap - FLAIR.full) / (FLAIR.none - FLAIR.full));
  const feet = foe.setFor > FLAIR.setAfter ? FLAIR.set : 1;
  return near * feet * lerp(1, FLAIR.least, foe.wary);
}

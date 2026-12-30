import { BLOCK, BODY, BUILDS, FINISH, HOOP, JUMP, MOVE, REBOUND, REBOUND_HELP, SHOT, SIM, STEAL, USUAL } from '../config.ts';
import type { Build, Who } from '../config.ts';
import { clamp, lerp } from './vec.ts';

/**
 * What height, weight and talent come to on the court, worked out once per player. Everything is in meters, seconds
 * and kilograms, or a factor to the numbers in config.ts, which are those of a player of the usual size.
 */
export interface Body {
  readonly height: number;
  readonly mass: number;
  /** Compared to the usual height. Everything that is as long as the body goes with it. */
  readonly size: number;
  /** Half the width: two bodies cannot stand closer than the sum of both. */
  readonly radius: number;
  /** Height of the shoulder, and length of the arm from there to the middle of the palm. */
  readonly shoulder: number;
  readonly arm: number;
  /** How high the hands get with the feet on the ground, and with bent knees. */
  readonly reach: number;
  readonly scoop: number;
  /** Height at which they plan to meet a loose ball: a bit less than they could. */
  readonly catches: number;
  /** Height of the ball when a jump shot leaves the hands, above the feet. */
  readonly release: number;
  /** Top speeds, and factors for getting going and for stopping and turning. */
  readonly run: number;
  readonly sprint: number;
  readonly start: number;
  readonly stop: number;
  /** Factor for the quick steps of a crossover, a spin or a step back. */
  readonly dash: number;
  /** Take-off speeds. */
  readonly jump: number;
  readonly dunkJump: number;
  /** Factor for all take-off speeds. */
  readonly spring: number;
  /** Height of the feet while the hands are on the ring. */
  readonly hang: number;
  /** The hand gets high enough for a dunk. */
  readonly dunks: boolean;
  /** What stands behind a push, compared to the usual body. */
  readonly strength: number;
  /** Factor for what a sprint or a jump costs in breath. */
  readonly effort: number;
  /** How open the dribble is to a hand: a tall player bounces the ball higher. */
  readonly exposed: number;
  /** How quick the hands are at somebody else's dribble. */
  readonly hands: number;
  readonly snatch: number;
  /** Reach of a hand that goes for a dribble, and of hands that go for a loose ball, on the ground and in the air. */
  readonly poke: number;
  readonly grab: number;
  readonly airGrab: number;
  /** Plays with the back to the basket. */
  readonly posts: boolean;
}

/** A talent between 0 and 1 as a factor: 1 in the middle, `most` between the two ends. */
const talent = (value: number, most: number): number => 1 + (value - 0.5) * most;

export function bodyOf(build: Build): Body {
  const size = build.height / USUAL.height;
  const heavy = build.mass / USUAL.mass;
  /** How much of the weight the height does not explain. */
  const stout = heavy / size ** 2;
  const rises = heavy ** BODY.jumpMass * Math.max(1, stout) ** BODY.jumpStout * talent(build.spring, BODY.spring);
  const spring = Math.sqrt(rises);
  const speed = clamp(heavy ** BODY.speedMass * talent(build.quick, BODY.quickSpeed), 1 - BODY.mostSpeed, 1 + BODY.mostSpeed);
  const quick = talent(build.quick, BODY.quickStart);
  /** Longer arms begin at the same shoulder. */
  const longer = (JUMP.reach - BLOCK.shoulder) * size * (build.arms - 1);
  const reach = JUMP.reach * size + longer;
  const span = size * build.arms;
  const dunkJump = JUMP.dunkSpeed * spring;
  const start = heavy ** BODY.startMass * quick;
  return {
    height: build.height,
    mass: build.mass,
    size,
    radius: MOVE.bodyRadius * Math.sqrt(heavy / size),
    shoulder: BLOCK.shoulder * size,
    arm: BLOCK.arm * span,
    reach,
    scoop: REBOUND.scoop * size,
    catches: REBOUND_HELP.hands + (reach - JUMP.reach),
    release: SHOT.releaseHeight * size,
    run: MOVE.runSpeed * speed,
    sprint: MOVE.sprintSpeed * speed,
    start,
    stop: heavy ** BODY.stopMass * quick,
    dash: Math.sqrt(start),
    jump: JUMP.speed * spring,
    dunkJump,
    spring,
    hang: FINISH.hangHeight - (HOOP.rimHeight - FINISH.hangHeight) * (size - 1),
    dunks: reach + dunkJump ** 2 / (2 * SIM.gravity) >= FINISH.dunkTouch,
    strength: heavy * talent(build.strength, BODY.strength),
    effort: heavy ** BODY.effortMass * talent(1 - build.engine, BODY.engine),
    exposed: size ** 2 * talent(1 - build.handling, BODY.handling),
    hands: talent(build.hands, BODY.hands),
    snatch: talent(build.hands, BODY.snatch),
    poke: STEAL.reach * lerp(1, span, BODY.poke),
    grab: REBOUND.reach * span,
    airGrab: REBOUND.airReach * span,
    posts: build.posts === true,
  };
}

/** The body everything was tuned for. */
export const USUAL_BODY = bodyOf(USUAL);

/** Everybody's own. */
export const BODIES = Object.fromEntries(Object.entries(BUILDS).map(([who, build]) => [who, bodyOf(build)])) as Record<Who, Body>;

/** How much more or less a hand counts in front of a shooter, by how far it gets above the ball: 1 for two of the same size. */
export function overTheTop(shooter: Body, defender: Body): number {
  const above = defender.reach - JUMP.reach - (shooter.release - SHOT.releaseHeight);
  return clamp(1 + above * BODY.overTheTop, 1 - BODY.overTheTopMost, 1 + BODY.overTheTopMost);
}

/** How much farther or less far a shoulder moves somebody. */
export const shoveOf = (pusher: Body, pushed: Body): number =>
  clamp(Math.sqrt(pusher.strength / pushed.strength), BODY.shoveLeast, BODY.shoveMost);

/** How much farther apart, or closer, these two stand chest to chest than two of the usual width. */
export const girth = (a: Body, b: Body): number => a.radius + b.radius - 2 * MOVE.bodyRadius;

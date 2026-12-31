import { BALL, JUMP, REBOUND, REBOUND_HELP, SIM } from '../config.ts';
import { isInBounds, isOverRing } from './court.ts';
import { STEP } from './game.ts';
import type { PlayerState } from './types.ts';

/** A ball in flight, as somebody sees it. */
export interface Flight {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface Meeting {
  /** Where the ball is when the hands get to it, or where it goes out. */
  x: number;
  y: number;
  z: number;
  /** Seconds until then. Null when it goes out before anybody is there. */
  wait: number | null;
}

/** Seconds a jump of this player needs to get the hands up to `y`, or null for more than their jump gives. */
export function riseTime({ body }: PlayerState, y: number): number | null {
  const height = y - body.catches;
  if (height <= 0) return 0;
  const left = body.jump ** 2 - 2 * SIM.gravity * height;
  return left < 0 ? null : (body.jump - Math.sqrt(left)) / SIM.gravity;
}

/** Seconds until the ball at this place is within reach. */
function runTime(me: PlayerState, x: number, z: number): number {
  const dx = x - me.pos.x;
  const dz = z - me.pos.z;
  const gap = Math.hypot(dx, dz);
  const close = REBOUND_HELP.close * (me.body.grab / REBOUND.reach);
  if (gap < close) return 0;
  const toward = (me.vel.x * dx + me.vel.z * dz) / gap;
  return (gap - close) / me.body.sprint + ((me.body.sprint - toward) * REBOUND_HELP.start) / me.body.start;
}

/**
 * Finds the first place where this player can get their hands on a loose ball, bounces included.
 * `old` says how many seconds ago the ball was seen like this.
 */
export function meetBall(me: PlayerState, ball: Flight, old = 0): Meeting {
  let { x, y, z, vx, vy, vz } = ball;
  const step = 2 * STEP;
  for (let t = -old; t < REBOUND_HELP.ahead; t += step) {
    const rise = riseTime(me, y);
    if (t >= 0 && !isOverRing(x, y, z) && rise !== null && (rise === 0 || t >= rise + JUMP.gather) && runTime(me, x, z) <= t) return { x, y, z, wait: t };
    vy -= SIM.gravity * step;
    x += vx * step;
    y += vy * step;
    z += vz * step;
    if (y < BALL.radius) {
      if (!isInBounds(x, z)) return { x, y, z, wait: null };
      y = BALL.radius;
      vy = Math.abs(vy) * BALL.floorBounce;
      vx *= REBOUND_HELP.bounceKeeps;
      vz *= REBOUND_HELP.bounceKeeps;
    }
  }
  return { x, y, z, wait: REBOUND_HELP.ahead };
}

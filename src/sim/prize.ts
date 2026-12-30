import { BALL, PRIZE, RULES, SIM } from '../config.ts';
import type { PrizeKind } from '../config.ts';
import { FENCE } from './court.ts';
import type { BallState, PlayerId, PlayerInput, PlayerState } from './types.ts';
import { lerp, rightX, rightZ, smooth, yawOf } from './vec.ts';

export interface Prize {
  readonly by: PlayerId;
  readonly kind: PrizeKind;
  /** On the way to the ball, back to the middle with it, doing their thing, or through with it. */
  stage: 'fetch' | 'bring' | 'show' | 'done';
  /** Where they do it. */
  readonly spot: { x: number; z: number };
  /** The ball is on its way over the fence. */
  kicked: boolean;
  /** Seconds in this stage. */
  time: number;
  /** Where the ball was when the last stage began, seen from the winner: right, up, forward, in meters. */
  readonly from: [right: number, up: number, forward: number];
}

type Place = [right: number, up: number, forward: number];
const place: Place = [0, 0, 0];

export const createPrize = (by: PlayerId, kind: PrizeKind, has: boolean): Prize => ({
  by, kind, stage: has ? 'bring' : 'fetch', spot: { x: 0, z: 0 }, kicked: false, time: 0, from: [0, 0, 0],
});

/** The next stage begins, with the ball where it is. */
export function goTo(prize: Prize, stage: Prize['stage'], ball: BallState, p: PlayerState): void {
  prize.stage = stage;
  prize.time = 0;
  const x = ball.pos.x - p.pos.x;
  const z = ball.pos.z - p.pos.z;
  prize.from[0] = x * rightX(p.facing) + z * rightZ(p.facing);
  prize.from[1] = ball.pos.y - p.pos.y;
  prize.from[2] = x * rightZ(p.facing) - z * rightX(p.facing);
}

/** Which way they look. Pi is toward the camera. */
export function facingFor(prize: Prize, p: PlayerState, ball: BallState): number {
  const walks = Math.hypot(p.vel.x, p.vel.z) > 0.5;
  if (prize.stage === 'fetch') return walks ? yawOf(p.vel.x, p.vel.z) : yawOf(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z);
  if (prize.stage === 'done' && !prize.kicked) return Math.PI;
  if (prize.stage === 'bring' && prize.time < PRIZE.picks) return p.facing;
  if (prize.stage === 'bring') return walks ? yawOf(p.vel.x, p.vel.z) : prize.kind === 'punt' ? KICKS : Math.PI;
  switch (prize.kind) {
    case 'wheel':
      return walks ? yawOf(p.vel.x, p.vel.z) : lapOf(prize.time) < 0.1 ? p.facing : Math.PI;
    case 'punt':
      return prize.kicked && prize.time > PRIZE.punt.strikes + 1.2 ? Math.PI : KICKS;
    default:
      return Math.PI;
  }
}
const KICKS = yawOf(PRIZE.punt.speed[0], PRIZE.punt.speed[2]);

/** 0..1: how far around the lap they are. It ends where it began, and after a stop there is another one. */
export const lapOf = (t: number): number => smooth((t % (PRIZE.wheel.lap + PRIZE.wheel.stop)) / PRIZE.wheel.lap);

/** How far a wheel is turned, in radians: into the bend on the lap, and to and fro at the stop. */
export function wheelAt(t: number): number {
  const { lap, stop } = PRIZE.wheel;
  const now = t % (lap + stop);
  if (now < lap) return -1.05 * smooth(now / 0.7) * smooth((lap - now) / 0.7) - 0.25 * Math.sin(now * 3.1) * smooth(now / 0.7) * smooth((lap - now) / 0.7);
  return 0.9 * Math.sin((now - lap) * 5) * smooth((lap + stop - now) / 0.4) * smooth((now - lap) / 0.3);
}

/** Around in a circle that begins and ends at the spot and leads away from the camera. */
export function steerLap(prize: Prize, p: PlayerState, top: number, out: PlayerInput): void {
  const { radius, aside, lap } = PRIZE.wheel;
  const at = (t: number): readonly [number, number] => {
    const a = aside - lapOf(t) * Math.PI * 2;
    return [prize.spot.x + (Math.sin(aside) - Math.sin(a)) * radius, prize.spot.z - (Math.cos(aside) - Math.cos(a)) * radius];
  };
  const t = prize.time % (lap + PRIZE.wheel.stop);
  const [x, z] = at(t);
  const [nextX, nextZ] = at(Math.min(lap, t + 0.05));
  const drives = t < lap ? 1 : 0;
  out.moveX = (((nextX - x) / 0.05) * drives + (x - p.pos.x) * 3) / top;
  out.moveZ = (((nextZ - z) / 0.05) * drives + (z - p.pos.z) * 3) / top;
}

/** The speed with which the ball leaves the hands or the foot, as soon as it does. */
export function leaves({ kind, time }: Prize): readonly [number, number, number] | null {
  if (kind === 'throw' && time >= PRIZE.throw.lets) return RULES.winnersThrow as [number, number, number];
  if (kind === 'punt' && time >= PRIZE.punt.strikes) return PRIZE.punt.speed;
  return null;
}

/** Puts the ball where their thing has it by now. */
export function placeBall(prize: Prize, ball: BallState, p: PlayerState, dt: number): void {
  const { time: t, from } = prize;
  const s = p.body.size;
  let ease: number = PRIZE.takes;
  let aside = 0;
  let falls = false;
  switch (prize.kind) {
    case 'spin': {
      const { twists, low, high } = PRIZE.spin;
      const over = smooth((t - twists) / (landsAt(s) - twists));
      put(p.ballHand * lerp(low[0], high[0], over) * s, tossed(t, s), lerp(low[2], high[2], over) * s);
      break;
    }
    case 'foot':
      put(PRIZE.foot.right * s, BALL.radius, PRIZE.foot.ahead * s);
      falls = true;
      break;
    case 'seat':
      put(0, BALL.radius, -PRIZE.seat.behind * s);
      ease = PRIZE.seat.takes;
      // Around the body, not through it.
      aside = p.ballHand * PRIZE.seat.around * s;
      break;
    case 'wheel':
      put(0, PRIZE.wheel.up * s, PRIZE.wheel.ahead * s);
      break;
    case 'palm': {
      const up = palmLifts(t);
      const [low, high] = PRIZE.palm.places;
      put(p.ballHand * lerp(low[0], high[0], up) * s, lerp(low[1], high[1], up) * s, lerp(low[2], high[2], up) * s);
      break;
    }
    case 'throw': {
      const { dips, lets, low, high } = PRIZE.throw;
      const up = smooth((t - dips) / (lets - dips));
      ease = dips;
      put(0, lerp(low[1], high[1], up) * s, lerp(low[2], high[2], up) * s);
      break;
    }
    default:
      put(0, PRIZE.punt.up * s, PRIZE.punt.ahead * s);
      if (t > PRIZE.punt.drops) place[1] = Math.max(BALL.radius, place[1] - 0.5 * SIM.gravity * (t - PRIZE.punt.drops) ** 2);
  }
  const k = smooth(t / ease);
  const right = lerp(from[0], place[0], k) + aside * Math.sin(Math.PI * k);
  const ahead = lerp(from[2], place[2], k);
  const up = falls ? Math.max(BALL.radius, from[1] - 0.5 * SIM.gravity * t * t) : lerp(from[1], place[1], k);
  const { pos, vel } = ball;
  const x = clampTo(FENCE.x, p.pos.x + right * rightX(p.facing) + ahead * rightZ(p.facing));
  const z = p.pos.z + right * rightZ(p.facing) - ahead * rightX(p.facing);
  vel.x = (x - pos.x) / dt;
  vel.y = (p.pos.y + up - pos.y) / dt;
  vel.z = (z - pos.z) / dt;
  pos.x = x;
  pos.y = p.pos.y + up;
  pos.z = z;
}

/** When a ball that was tossed up comes down on the finger of somebody of this size. */
export function landsAt(size: number): number {
  const { twists, lets, rise, low, high } = PRIZE.spin;
  const climb = (high[1] - low[1]) * size - (rise * (lets - twists)) / 2;
  return lets + (rise + Math.sqrt(Math.max(0, rise * rise - 2 * SIM.gravity * climb))) / SIM.gravity;
}

/** Height of the ball: in both hands, on its way up and down through the air, and on a finger that gives a little. */
function tossed(t: number, size: number): number {
  const { twists, lets, rise, low, high } = PRIZE.spin;
  const pushed = Math.min(lets - twists, Math.max(0, t - twists));
  const flies = Math.max(0, t - lets);
  const since = t - landsAt(size);
  if (since < 0) return low[1] * size + (rise * pushed * pushed) / 2 / (lets - twists) + rise * flies - (SIM.gravity * flies * flies) / 2;
  const fell = SIM.gravity * (landsAt(size) - lets) - rise;
  return high[1] * size - fell * since * Math.exp(-since / 0.06);
}

/** 0..1: how far the other hand is through its brush along the ball, less than 0 on its way there. Null while it leaves it alone. */
export function brushOf(t: number): number | null {
  const { lets, every, brush, reaches } = PRIZE.spin;
  const now = t - lets - every + reaches;
  const k = ((now % every) - reaches) / brush;
  return now >= 0 && k < 1 ? k : null;
}

/** How fast the ball turns on the finger, in radians per second. */
export function turnsAt(t: number): number {
  const { twists, lets, turns, tires, every, brush } = PRIZE.spin;
  if (t < lets) return turns * smooth((t - twists) / (lets - twists));
  const tired = (since: number): number => Math.exp(-tires * since);
  const now = (t - lets) % every;
  return turns * (t - lets < every || now > brush ? tired(now) : lerp(tired(every), tired(now), smooth(now / brush)));
}

/** 0 the ball is held out for you, 1 it is up where you do not get it. */
export const palmLifts = (t: number): number => {
  const { offers, lifts } = PRIZE.palm;
  const now = Math.max(0, t - PRIZE.takes) % (offers + lifts);
  return smooth((now - offers) / 0.3) * smooth((offers + lifts - now) / 0.45);
};

/** The way a kicked ball goes: up, over the fence, and down behind it. Nothing is in its way. */
export function stepKicked(ball: BallState, dt: number): void {
  const { pos, vel } = ball;
  if (pos.y <= BALL.radius && vel.y <= 0) {
    vel.x = vel.y = vel.z = 0;
    return;
  }
  vel.y -= SIM.gravity * dt;
  pos.x += vel.x * dt;
  pos.y = Math.max(BALL.radius, pos.y + vel.y * dt);
  pos.z += vel.z * dt;
}

function put(right: number, up: number, ahead: number): void {
  place[0] = right;
  place[1] = up;
  place[2] = ahead;
}

const clampTo = (most: number, x: number): number => Math.min(most - BALL.radius, Math.max(-most + BALL.radius, x));

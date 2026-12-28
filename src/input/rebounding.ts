import { BALL, COURT, JUMP, MOVE, REBOUND_HELP, SIM } from '../config.ts';
import { isInBounds } from '../sim/court.ts';
import { STEP } from '../sim/game.ts';
import { hasHit, isUpForGrabs } from '../sim/loose.ts';
import type { BallState, Phase, PlayerId, PlayerInput, PlayerState } from '../sim/types.ts';
import { other } from '../sim/types.ts';
import { clamp } from '../sim/vec.ts';

interface Spot {
  x: number;
  y: number;
  z: number;
}

interface Scene {
  readonly phase: Phase;
  readonly ball: BallState;
  readonly players: readonly PlayerState[];
}

/** Seconds a jump needs to raise the hands this much, or null for more than a jump gives. */
function riseTime(height: number): number | null {
  if (height <= 0) return 0;
  const left = JUMP.speed ** 2 - 2 * SIM.gravity * height;
  return left < 0 ? null : (JUMP.speed - Math.sqrt(left)) / SIM.gravity;
}

/**
 * The rebound button. Press it once while nobody has the ball: you run to where your hands can meet
 * it first, and go up for it in time. It presses only what you could press as well. The rules, the
 * speeds and the reach stay the same for both players, and so does the other one's head start.
 */
export class Rebounding {
  private readonly me: PlayerId;
  private going = false;
  /** The press was meant for the ball, so it is no shot and no jump once somebody has it. */
  private spent = false;
  private was = false;
  /** Seconds since the ball came off the ring, or loose. */
  private seen = 0;
  /** Seconds that the thumb has pulled the other way. */
  private away = 0;
  private readonly spot: Spot = { x: 0, y: 0, z: 0 };

  constructor(me: PlayerId) {
    this.me = me;
  }

  /** You are on your way to the ball. */
  get active(): boolean {
    return this.going;
  }

  /** Turns the press into a run to the ball and a jump. */
  help(game: Scene, input: PlayerInput): void {
    const pressed = input.shoot && !this.was;
    this.was = input.shoot;
    if (!input.shoot) this.spent = false;
    const loose = isUpForGrabs(game.phase, game.ball);
    if (!loose) this.going = false;
    else if (pressed) {
      this.going = this.spent = true;
      this.away = 0;
    }
    if (this.spent) input.shoot = false;
    this.seen = loose && hasHit(game.ball.shot) ? this.seen + STEP : 0;
    if (!this.going) return;

    const me = game.players[this.me];
    if (me.airborne || (me.action !== 'free' && me.action !== 'land')) return;
    const pushed = Math.hypot(input.moveX, input.moveZ);
    const { ball } = game;
    if (this.seen < REBOUND_HELP.eyes) {
      // Knocked loose, it lies anywhere but at the ring. Your eyes need a moment to find it.
      if (ball.shot === null || ball.shot.blocked) return;
      // Still on its way to the ring: hold your place, or take the far side, where most of them come down.
      if (pushed > 0.2) return;
      const flat = Math.max(0.5, Math.hypot(ball.vel.x, ball.vel.z));
      this.runTo(me, input, clamp((ball.vel.x / flat) * REBOUND_HELP.farSide, -1.3, 1.3), REBOUND_HELP.inFront);
      return;
    }

    const wait = this.meet(me, ball);
    const dx = this.spot.x - me.pos.x;
    const dz = this.spot.z - me.pos.z;
    // Whoever keeps pulling away from the ball wants something else.
    this.away = pushed > 0.7 && input.moveX * dx + input.moveZ * dz < -0.5 * pushed * Math.hypot(dx, dz) ? this.away + STEP : 0;
    if (this.away > REBOUND_HELP.letGo) {
      this.going = false;
      return;
    }
    if (wait === null && ball.lastTouch === other(this.me)) {
      // It goes out off them, and then it is yours: hands off.
      input.moveX = input.moveZ = 0;
      return;
    }
    this.runTo(me, input, this.spot.x, this.spot.z, wait ?? 0);
    const rise = riseTime(this.spot.y - REBOUND_HELP.hands);
    if (wait !== null && rise !== null && rise > 0 && wait <= rise + JUMP.gather + STEP) input.shoot = true;
  }

  /** Finds the first place where you can get your hands on the ball. Returns the seconds until then, null if it goes out before. */
  private meet(me: PlayerState, ball: BallState): number | null {
    const { spot } = this;
    let { x, y, z } = ball.pos;
    let { x: vx, y: vy, z: vz } = ball.vel;
    const step = 2 * STEP;
    for (let t = 0; t < REBOUND_HELP.ahead; t += step) {
      spot.x = x;
      spot.y = y;
      spot.z = z;
      const rise = riseTime(y - REBOUND_HELP.hands);
      if (rise !== null && (rise === 0 || t >= rise + JUMP.gather) && this.runTime(me, x, z) <= t) return t;
      vy -= SIM.gravity * step;
      x += vx * step;
      y += vy * step;
      z += vz * step;
      if (y < BALL.radius) {
        if (!isInBounds(x, z)) return null;
        y = BALL.radius;
        vy = Math.abs(vy) * BALL.floorBounce;
        vx *= REBOUND_HELP.bounceKeeps;
        vz *= REBOUND_HELP.bounceKeeps;
      }
    }
    return REBOUND_HELP.ahead;
  }

  /** Seconds until the ball at this place is within reach. */
  private runTime(me: PlayerState, x: number, z: number): number {
    const dx = x - me.pos.x;
    const dz = z - me.pos.z;
    const gap = Math.hypot(dx, dz);
    if (gap < REBOUND_HELP.close) return 0;
    const toward = (me.vel.x * dx + me.vel.z * dz) / gap;
    return (gap - REBOUND_HELP.close) / MOVE.sprintSpeed + (MOVE.sprintSpeed - toward) * REBOUND_HELP.start;
  }

  /** Gets there in `wait` seconds and no sooner: a jump goes on as fast as the run before it, past the ball if need be. */
  private runTo(me: PlayerState, input: PlayerInput, x: number, z: number, wait = 0): void {
    const dx = clamp(x, -COURT.halfWidth, COURT.halfWidth) - me.pos.x;
    const dz = clamp(z, COURT.baselineZ, COURT.topZ) - me.pos.z;
    const gap = Math.hypot(dx, dz);
    const pace = Math.min(gap / REBOUND_HELP.brake, gap / Math.max(0.05, wait) / MOVE.runSpeed);
    const push = Math.min(1, pace) / Math.max(1e-6, gap);
    input.moveX = dx * push;
    input.moveZ = dz * push;
    input.sprint = pace > 1;
  }
}

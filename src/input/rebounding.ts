import { COURT, JUMP, MOVE, REBOUND_HELP } from '../config.ts';
import { STEP } from '../sim/game.ts';
import { meetBall, riseTime } from '../sim/intercept.ts';
import { hasHit, isUpForGrabs } from '../sim/loose.ts';
import type { BallState, Phase, PlayerId, PlayerInput, PlayerState } from '../sim/types.ts';
import { other } from '../sim/types.ts';
import { clamp } from '../sim/vec.ts';

interface Scene {
  readonly phase: Phase;
  readonly ball: BallState;
  readonly players: readonly PlayerState[];
}

/** You knocked it loose yourself, off a shot or out of their hand, and it has hit nothing but the ground since. */
const isMyKnock = ({ lastTouch, shot }: BallState, me: PlayerId): boolean =>
  lastTouch === me && (shot === null || (shot.blocked && !shot.touchedRim));

/**
 * The rebound button. Press it once while nobody has the ball: you run to where your hands can meet
 * it first, and go up for it in time. It presses only what you could press as well. The rules, the
 * speeds and the reach stay the same for both players, and so does the other one's head start.
 *
 * After your own block or poke you go by yourself: you know where you hit it, and nobody can turn a
 * thumb around that fast.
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
  /** This is the ball you knocked loose. */
  private mine = false;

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
    const mine = loose && isMyKnock(game.ball, this.me);
    if (mine && !this.mine) {
      this.going = true;
      this.away = 0;
    }
    this.mine = mine;
    this.seen = loose && hasHit(game.ball.shot) ? this.seen + STEP : 0;
    if (!this.going) return;

    const me = game.players[this.me];
    if (me.airborne || (me.action !== 'free' && me.action !== 'land')) return;
    const pushed = Math.hypot(input.moveX, input.moveZ);
    const { ball } = game;
    if (this.seen < (mine ? REBOUND_HELP.eyesOnMine : REBOUND_HELP.eyes)) {
      // Knocked loose, it lies anywhere but at the ring. Your eyes need a moment to find it.
      if (ball.shot === null || ball.shot.blocked) return;
      // Still on its way to the ring: hold your place, or take the far side, where most of them come down.
      if (pushed > 0.2) return;
      const flat = Math.max(0.5, Math.hypot(ball.vel.x, ball.vel.z));
      this.runTo(me, input, clamp((ball.vel.x / flat) * REBOUND_HELP.farSide, -1.3, 1.3), REBOUND_HELP.inFront);
      return;
    }

    const { pos, vel } = ball;
    const { x, y, z, wait } = meetBall(me, { x: pos.x, y: pos.y, z: pos.z, vx: vel.x, vy: vel.y, vz: vel.z });
    const dx = x - me.pos.x;
    const dz = z - me.pos.z;
    // Whoever keeps pulling away from the ball wants something else.
    this.away = pushed > 0.7 && input.moveX * dx + input.moveZ * dz < -0.5 * pushed * Math.hypot(dx, dz) ? this.away + STEP : 0;
    if (this.away > (mine ? REBOUND_HELP.letGoOfMine : REBOUND_HELP.letGo)) {
      this.going = false;
      return;
    }
    // It goes out off them, and then it is yours: no need to run. Your own push still counts.
    if (wait === null && ball.lastTouch === other(this.me)) return;
    this.runTo(me, input, x, z, wait ?? 0);
    const rise = riseTime(y - REBOUND_HELP.hands);
    if (wait !== null && rise !== null && rise > 0 && wait <= rise + JUMP.gather + STEP) input.shoot = true;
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

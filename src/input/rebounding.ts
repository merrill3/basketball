import { COURT, JUMP, REBOUND_HELP } from '../config.ts';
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
 * it first, and go up for it in time. It presses only what you could press as well. The rules stay the
 * same for both players, your speed and reach are your own, and the other one keeps their head start.
 *
 * After your own block or poke you go by yourself: you know where you hit it, and nobody can turn a
 * thumb around that fast. A press at their shot asks for the rebound as well. Without any press, a
 * thumb that points roughly the right way still runs to the right place, but does not jump.
 *
 * Turned off, nothing happens to what you press: you run there and jump yourself.
 */
export class Rebounding {
  on = true;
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
  /** You pressed at their shot, or before it was up for grabs: you want what comes off the ring as well. */
  private asked = false;
  /** Nobody had the ball the last time. */
  private loose = false;

  constructor(me: PlayerId) {
    this.me = me;
  }

  /** You are on your way to the ball. */
  get active(): boolean {
    return this.going;
  }

  /** Turns the press into a run to the ball and a jump. */
  help(game: Scene, input: PlayerInput): void {
    if (!this.on) {
      this.going = this.spent = this.mine = this.asked = this.loose = false;
      this.seen = this.away = 0;
      // A button that is down when it is turned on again is no new press.
      this.was = input.shoot;
      return;
    }
    const { ball } = game;
    const pressed = input.shoot && !this.was;
    // With the hands up, letting go is what sends you up at their shot.
    const letGo = !input.shoot && this.was;
    this.was = input.shoot;
    if (!input.shoot) this.spent = false;
    const loose = isUpForGrabs(game.phase, ball);
    const shot = game.phase === 'live' && (ball.owner === null ? ball.shot : game.players[other(this.me)].shot) !== null;
    this.asked = shot && (this.asked || pressed || letGo);
    const mine = loose && isMyKnock(ball, this.me);
    if (!loose) this.going = false;
    else if (pressed || (mine && !this.mine) || (this.asked && !this.loose)) {
      this.going = true;
      this.away = 0;
      if (pressed) this.spent = true;
    }
    if (this.spent) input.shoot = false;
    this.mine = mine;
    this.loose = loose;
    this.seen = loose && hasHit(ball.shot) ? this.seen + STEP : 0;
    if (!loose) return;

    const me = game.players[this.me];
    if (me.airborne || (me.action !== 'free' && me.action !== 'land')) return;
    const { going } = this;
    const pushed = Math.hypot(input.moveX, input.moveZ);
    /** From 1, straight to that place, to -1, straight away from it. */
    const toward = (x: number, z: number): number => {
      const dx = x - me.pos.x;
      const dz = z - me.pos.z;
      return (input.moveX * dx + input.moveZ * dz) / Math.max(1e-6, pushed * Math.hypot(dx, dz));
    };
    const points = (x: number, z: number, well = REBOUND_HELP.points): boolean => pushed > REBOUND_HELP.push && toward(x, z) > well;
    if (this.seen < (mine ? REBOUND_HELP.eyesOnMine : REBOUND_HELP.eyes)) {
      // Knocked loose, it lies anywhere but at the ring. Your eyes need a moment to find it.
      if (ball.shot === null || ball.shot.blocked) return;
      // Still on its way to the ring: hold your place, or take the far side, where most of them come down.
      const flat = Math.max(0.5, Math.hypot(ball.vel.x, ball.vel.z));
      const x = clamp((ball.vel.x / flat) * REBOUND_HELP.farSide, -1.3, 1.3);
      if (points(x, REBOUND_HELP.inFront, REBOUND_HELP.pointsEarly) || (going && pushed <= REBOUND_HELP.push)) this.runTo(me, input, x, REBOUND_HELP.inFront);
      return;
    }

    const { pos, vel } = ball;
    const { x, y, z, wait } = meetBall(me, { x: pos.x, y: pos.y, z: pos.z, vx: vel.x, vy: vel.y, vz: vel.z });
    // Whoever keeps pulling away from the ball wants something else.
    this.away = pushed > 0.7 && toward(x, z) < -0.5 ? this.away + STEP : 0;
    if (this.away > (mine ? REBOUND_HELP.letGoOfMine : REBOUND_HELP.letGo)) this.going = false;
    if (!this.going && !points(x, z)) return;
    // It goes out off them, and then it is yours: no need to run. Your own push still counts.
    if (wait === null && ball.lastTouch === other(this.me)) return;
    this.runTo(me, input, x, z, wait ?? 0);
    const rise = riseTime(me, y);
    if (this.going && wait !== null && rise !== null && rise > 0 && wait <= rise + JUMP.gather + STEP) input.shoot = true;
  }

  /** Gets there in `wait` seconds and no sooner: a jump goes on as fast as the run before it, past the ball if need be. */
  private runTo(me: PlayerState, input: PlayerInput, x: number, z: number, wait = 0): void {
    const dx = clamp(x, -COURT.halfWidth, COURT.halfWidth) - me.pos.x;
    const dz = clamp(z, COURT.baselineZ, COURT.topZ) - me.pos.z;
    const gap = Math.hypot(dx, dz);
    const pace = Math.min(gap / REBOUND_HELP.brake, gap / Math.max(0.05, wait) / me.body.run);
    const push = Math.min(1, pace) / Math.max(1e-6, gap);
    input.moveX = dx * push;
    input.moveZ = dz * push;
    input.sprint = pace > 1;
  }
}

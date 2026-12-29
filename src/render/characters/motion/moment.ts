import { Vector3 } from 'three';
import { clamp01, lerp, rightX, rightZ } from '../../../sim/vec.ts';
import type { BallView, GameView, PlayerView } from '../../view.ts';
import type { Side } from '../bones.ts';
import { Spring } from './spring.ts';
import type { Units } from './units.ts';
import { unitsFor } from './units.ts';

const v = new Vector3();

/**
 * The body leans into the speed it wants before it has it: radians per missing meter per second,
 * and at most. It is there at once and lets go slowly, both in 1/seconds.
 */
export const LEAN = { perSpeed: 0.095, most: 0.42, in: 27, out: 8 };
/** Between the plays nobody is in a hurry. */
const CALM = 0.6;
/**
 * Feet brake sooner than the rest: the upper body goes on, tips over them, swings back and comes to rest.
 * Radians per second for every meter per second the feet lose, how fast and how loosely it comes back, and at most.
 */
const GO_ON = { share: 2.3, rate: 8, loose: 0.42, most: 0.8 };
/** Chest to chest nobody can lean any farther into the other one than this. */
const LEAN_ON = 0.12;
/**
 * A body that still swings sees the other one coming this many seconds before and holds back this fast, in 1/seconds.
 * In the meantime it may lean this much too far, in radians.
 */
const HOLD_BACK = { ahead: 0.12, rate: 40, slack: 0.2 };
/** The ball has to be this far over on the other side before the other hand is the nearer one. */
const OVER = 0.12;

/**
 * The game as one player sees it: everything is measured from their feet,
 * x to their right, y up, z to their back, and in the lengths of the figure: see units.ts.
 */
export class Moment {
  units!: Units;
  readonly me = {} as PlayerView;
  readonly foe = {} as PlayerView;
  readonly view = {} as GameView;
  dt = 0;
  /** Direction the figure faces in the world. */
  yaw = 0;

  readonly ball = new Vector3();
  readonly foeAt = new Vector3();
  readonly ring = new Vector3();
  /** Speed over the ground, and how hard it changes. */
  readonly velocity = new Vector3();
  readonly push = new Vector3();
  /** Speed the player asked for, and the lean of the whole body into it: radians toward x and z. */
  readonly want = new Vector3();
  readonly lean = new Vector3();
  /** The same lean in the world. */
  leanX = 0;
  leanZ = 0;
  /** How far the upper body has gone on after the feet braked: radians toward x and z. */
  readonly onward = new Vector3();
  /** Seconds until the feet are back on the ground. 0 when they are. */
  toLanding = 0;
  /** Seconds since leaving the ground. */
  inAir = 0;
  /** The hand on the side of the ball. Whoever jumps or reaches for it with one hand stays with that hand. */
  near: Side = 1;

  private readonly seenBall = {} as BallView;
  private readonly worldPush = new Vector3();
  private pullX = 0;
  private pullZ = 0;
  private readonly tiltX = new Spring();
  private readonly tiltZ = new Spring();
  private readonly onwardX = new Spring();
  private readonly onwardZ = new Spring();
  private readonly heldBack = new Spring();
  private lastVx = 0;
  private lastVz = 0;

  read(me: PlayerView, foe: PlayerView, view: GameView, turn: number, dt: number): void {
    if (this.me.body !== me.body || this.foe.body !== foe.body) this.units = unitsFor(me.body, foe.body);
    this.measure(me, foe, view);
    ({ me, foe, view } = this);
    this.dt = dt;
    this.yaw = me.yaw + turn;
    this.toMe(view.ball.x, view.ball.y, view.ball.z, this.ball);
    this.toMe(foe.x, foe.y, foe.z, this.foeAt);
    this.toMe(0, this.units.ringHeight, 0, this.ring);
    this.turnToMe(me.vx, me.vz, this.velocity);
    this.turnToMe(me.wantX, me.wantZ, this.want);
    this.leanInto(dt);
    if (!me.airborne && me.action !== 'steal' && Math.abs(this.ball.x) > OVER) this.near = this.ball.x > 0 ? 1 : 0;

    if (dt > 0) {
      this.goOn(me.vx - this.lastVx, me.vz - this.lastVz, dt);
      const k = 1 - Math.exp(-dt / 0.05);
      this.worldPush.x += ((me.vx - this.lastVx) / dt - this.worldPush.x) * k;
      this.worldPush.z += ((me.vz - this.lastVz) / dt - this.worldPush.z) * k;
      this.lastVx = me.vx;
      this.lastVz = me.vz;
      this.inAir = me.airborne ? this.inAir + dt : 0;
    }
    this.turnToMe(this.worldPush.x, this.worldPush.z, this.push);
    const g = this.units.gravity;
    this.toLanding = me.airborne ? (me.vy + Math.sqrt(Math.max(0, me.vy * me.vy + 2 * g * me.y))) / g : 0;
  }

  /** Copies what is in the picture, in the lengths of this figure. */
  private measure(me: PlayerView, foe: PlayerView, view: GameView): void {
    const { scale } = this.units;
    Object.assign(this.view, view);
    this.view.ball = Object.assign(this.seenBall, view.ball);
    this.view.players = me.id === 0 ? [Object.assign(this.me, me), Object.assign(this.foe, foe)] : [Object.assign(this.foe, foe), Object.assign(this.me, me)];
    for (const p of [this.me, this.foe]) {
      for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'speed', 'wantX', 'wantZ'] as const) p[k] /= scale;
    }
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) this.seenBall[k] /= scale;
  }

  private leanInto(dt: number): void {
    const { me } = this;
    const calm = this.view.phase === 'live' ? 1 : CALM;
    const perSpeed = me.airborne ? 0 : LEAN.perSpeed * this.units.scale * calm;
    const far = LEAN.most * calm;
    let x = (me.wantX - me.vx) * perSpeed;
    let z = (me.wantZ - me.vz) * perSpeed;
    const wanted = Math.hypot(x, z);
    if (wanted > far) {
      x *= far / wanted;
      z *= far / wanted;
    }
    // Someone in the way is leaned on, not walked through.
    const less = this.intoFoe(x, z, LEAN_ON, LEAN.most, 0);
    x -= (this.foe.x - me.x) * less;
    z -= (this.foe.z - me.z) * less;
    if (dt > 0) {
      const now = Math.hypot(this.tiltX.value, this.tiltZ.value);
      const fresh = clamp01((Math.hypot(x, z) / Math.max(0.05, now) - 0.25) / 0.6);
      const rate = lerp(LEAN.out, LEAN.in, fresh);
      // The muscles need a moment to pull: without it every lean would start with a jerk.
      const pull = 1 - Math.exp(-rate * dt);
      this.pullX += (x - this.pullX) * pull;
      this.pullZ += (z - this.pullZ) * pull;
      this.leanX = this.tiltX.update(this.pullX, rate, dt);
      this.leanZ = this.tiltZ.update(this.pullZ, rate, dt);
    }
    this.turnToMe(this.leanX, this.leanZ, this.lean);
  }

  /**
   * The share of the way to the other one that has to come off a lean, so that nobody leans into a body. Allowed is
   * `least` at arm's length and `most` a step away, by where both will be `ahead` seconds from now.
   */
  private intoFoe(x: number, z: number, least: number, most: number, ahead: number): number {
    const toFoeX = this.foe.x - this.me.x;
    const toFoeZ = this.foe.z - this.me.z;
    const gap = Math.hypot(toFoeX, toFoeZ);
    if (gap < 1e-3) return 0;
    const closing = ((this.me.vx - this.foe.vx) * toFoeX + (this.me.vz - this.foe.vz) * toFoeZ) / gap;
    const then = gap - Math.max(0, closing) * ahead;
    if (then > 1.4) return 0;
    const allowed = lerp(least, most, clamp01((then - this.units.touching * 1.1) / 0.6));
    return Math.max(0, (x * toFoeX + z * toFoeZ) / gap - allowed) / gap;
  }

  private goOn(changeX: number, changeZ: number, dt: number): void {
    const speed = Math.hypot(this.lastVx, this.lastVz);
    const lost = speed > 0.05 && !this.me.airborne ? Math.max(0, -(changeX * this.lastVx + changeZ * this.lastVz) / speed) : 0;
    const kick = speed > 0.05 ? (Math.min(lost, speed) / speed) * GO_ON.share * this.units.scale : 0;
    this.onwardX.speed += this.lastVx * kick;
    this.onwardZ.speed += this.lastVz * kick;
    this.onwardX.sway(0, GO_ON.rate, GO_ON.loose, dt);
    this.onwardZ.sway(0, GO_ON.rate, GO_ON.loose, dt);
    const { value: x } = this.onwardX;
    const { value: z } = this.onwardZ;
    const held = this.heldBack.update(this.intoFoe(x, z, LEAN_ON / 2, GO_ON.most, HOLD_BACK.ahead), HOLD_BACK.rate, dt);
    const less = Math.max(held, this.intoFoe(x, z, LEAN_ON / 2 + HOLD_BACK.slack, GO_ON.most, 0));
    this.turnToMe(x - (this.foe.x - this.me.x) * less, z - (this.foe.z - this.me.z) * less, this.onward);
    this.onward.multiplyScalar(GO_ON.most / (GO_ON.most + this.onward.length()));
  }

  /** Forgets how the player moved before a cut to another place. */
  cut(): void {
    this.pullX = 0;
    this.pullZ = 0;
    this.tiltX.reset();
    this.tiltZ.reset();
    this.onwardX.reset();
    this.onwardZ.reset();
    this.heldBack.reset();
    this.onward.set(0, 0, 0);
    this.leanX = 0;
    this.leanZ = 0;
    this.lean.set(0, 0, 0);
    this.lastVx = this.me.vx;
    this.lastVz = this.me.vz;
    this.worldPush.set(0, 0, 0);
  }

  /** A point in the world, seen from the feet. */
  toMe(x: number, y: number, z: number, out: Vector3): Vector3 {
    this.turnToMe(x - this.me.x, z - this.me.z, out);
    out.y = y - this.me.y;
    return out;
  }

  /** A direction along the ground, turned into the player's own right and back. */
  turnToMe(x: number, z: number, out: Vector3): Vector3 {
    const c = rightX(this.yaw);
    const s = rightZ(this.yaw);
    return out.set(x * c + z * s, 0, z * c - x * s);
  }

  /** Distance along the ground to something given by `toMe`. */
  static flat(p: Vector3): number {
    return v.copy(p).setY(0).length();
  }
}

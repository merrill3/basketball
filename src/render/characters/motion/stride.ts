import type { Units } from './units.ts';
import { clamp, clamp01, forwardX, forwardZ, lerp, rightX, rightZ, smooth, wrapAngle } from '../../../sim/vec.ts';
import type { Footfall } from '../../view.ts';
import { SIDES, signOf } from '../bones.ts';
import type { Side } from '../bones.ts';
import { LEAN } from './moment.ts';

/** How feet move at a walk, at a run, at a full sprint, and in a defensive slide. */
interface Gait {
  /** Meters covered by one left and one right step together. */
  length: number;
  /** Share of that distance each foot stands on the ground. Below 0.5 there is a moment in the air. */
  ground: number;
  /** Height of the swinging foot. */
  lift: number;
  /** How far the heel has lifted when the foot leaves the ground, and at most in the air. */
  push: number;
  kick: number;
}
const WALK: Gait = { length: 1.25, ground: 0.6, lift: 0.05, push: 0.5, kick: 0.6 };
const RUN: Gait = { length: 2.6, ground: 0.33, lift: 0.19, push: 0.85, kick: 1.3 };
const SPRINT: Gait = { length: 3.5, ground: 0.25, lift: 0.33, push: 0.98, kick: 1.75 };
const SLOW_SLIDE: Gait = { length: 0.95, ground: 0.5, lift: 0.035, push: 0.25, kick: 0.25 };
const FAST_SLIDE: Gait = { length: 1.75, ground: 0.38, lift: 0.06, push: 0.4, kick: 0.45 };

/**
 * The shuffle of a defender, sideways. The back foot pushes, the front foot reaches out, and the back foot is drawn in
 * after it but comes down before it gets there, so the feet never meet. In meters along the way: how far the body gets
 * with one shuffle (at a creep, more per meter per second, and at most), and for both feet how far ahead of its place
 * under the hip it lands and how long it stays down. What is left over is spent in the air.
 */
const SHUFFLE = { length: [0.4, 0.27, 1.3], front: { lands: 0.24, stays: 0.31 }, back: { lands: 0.05, stays: 0.38 } };

/** Slower than this the feet stand, and only step to get back under the body. */
const STANDING = 0.5;
const WALKING = 1.4;
/** How fast legs and hips follow when the run turns around or stops, per second. */
const SOFTLY = 16;
/** Seconds for one of those small steps, and how far off a foot must be to take it. */
const SMALL_STEP = 0.2;
const LOOSE = { distance: 0.1, turn: 0.55 };
/** After a stop the feet stay as they came down, one ahead of the other, if they are no farther off than this, in meters. Seconds until they move closer. */
const STAGGER = { distance: 0.34, until: 0.45, over: 0.5 };
/** Least and most seconds a foot stays in the air, however the body moves. With something to push against it hurries. */
const SWING = { least: 0.12, most: 0.36, hurry: 0.16 };
/** Fastest a foot catches up with a new target: this much, plus this many times the speed of the body. */
const CHASE = { standing: 3.6, running: 1.7 };
/** Height of a fast foot above the ground at the very least, in meters per meter per second. */
const SKIM = 0.01;
/** The very first step of a run is this share of a full one. */
const FIRST_STEP = 0.3;
/** A leg that throws the body another way, or gets it going, stays on the ground until the hip is this far past it. */
const PUSH_OFF = 0.56;
/** A standing foot this far from its place under the hip is lifted early. */
const FARTHEST = 0.62;
/** The body turns over a standing foot up to this much; beyond that the foot pivots on its ball. */
const PIVOT = 0.7;
/** The ball of the foot stands this far in front of the hip, and the heel this far behind the ball. */
const BALL_AHEAD = 0.07;
export const HEEL = 0.165;
/**
 * A foot that has to push the body another way comes down on the far side, this many meters out per
 * radian of lean: ahead to stop, wide to cut, behind to get going. Toward the other leg only a share of that.
 */
const BRACE = 0.85;
const CROSS = 0.2;
/** Farthest a foot lands from its place under the hip. */
const REACH = 0.55;
/** Toes up when the heel comes down, in radians: at a run, and more when it digs in to stop. */
const STRIKE = { run: 0.14, stop: 0.3 };
/** A guard never stands still: one foot after the other is set down anew, at most this far away, every so many seconds. */
const RESET = { far: 0.1, every: [0.38, 0.8] };
/** And now and then the front foot jabs at the ball handler: this far, for this long, and this many seconds apart. */
const JAB = { far: 0.24, time: 0.27, every: [1.2, 3] };
/** A foot that must not touch a line comes down this far in front of it. */
const SHOE = 0.14;
/**
 * The last step before a jump: the foot that throws the body up comes down after this share of the time that is left,
 * a standing one does if the hip gets no farther past it than this, in meters. The other foot stays in the air at least this long, in seconds.
 */
const LAST_STEP = { down: 0.6, past: 0.5, up: 0.2 };
/** Feet that make room for the ball: a foot stays where it is if it is this share of the way out. */
const SPLIT = { enough: 0.3 };
/**
 * Running with the ball beside the body, a foot comes down this far from the way the ball takes, in meters, and moves over at most so
 * much for it. Closer to it than `over` it goes to the side of the body. Speeds from which and over which, in m/s.
 */
const TRACK = { apart: 0.2, most: 0.2, over: 0.05, from: 1, full: 1.5 };
/** Heel of the foot without weight, in radians. */
const LIGHT = 0.32;
/** Hips and arms are pulled into step with the feet: this fast, and in a run at most by this share of their own pace. The pull itself comes and goes this fast. */
const KEEP = { rate: 14, most: 0.6, eases: 24 };
/** While dribbling, the steps are pulled this hard into the rhythm of the ball, within these shares of a natural stride. */
const RHYTHM = { pull: 0.55, least: 0.78, most: 1.18 };

/** How fast a shoe without grip gets to its place under a sliding body, in 1/seconds. */
const SKID = 11;
/** The foot that is dragged behind a big step stays back by this share of it. */
const DRAGS = 0.45;

/** What the legs follow. Positions and yaw are in the world. */
export interface Ground {
  units: Units;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Direction of the hips. */
  yaw: number;
  /** Half the distance between the feet, left foot forward, toes out. */
  width: number;
  leftForward: number;
  toeOut: number;
  /** 1 while guarding: short quick steps that never cross. */
  slide: number;
  /** Lean of the body into a change of speed, in the world. */
  leanX: number;
  leanZ: number;
  /** Which foot carries the weight of someone who stands: -1 left, 1 right. */
  weight: number;
  /** Where the dribble wants the count of steps to be, and the meters covered in one bounce. 0 meters: no dribble. */
  beat: number;
  beatLength: number;
  /**
   * About to jump off one foot (1) or both (2), in this many seconds, and the side whose knee goes up if there is a choice.
   * 0: not about to jump.
   */
  takeOff: 0 | 1 | 2;
  takeOffIn: number;
  kneeSide: Side;
  /**
   * The ball goes through the legs: which foot is ahead then, 1 right or -1 left, how far apart they are, in meters, and in
   * how many seconds the ball is between them. 0: it does not.
   */
  split: -1 | 0 | 1;
  splitBy: number;
  splitIn: number;
  /** The foot that comes down next to throw the body another way, and in how many seconds. */
  cut: Side | null;
  cutIn: number;
  /** Somebody who was fooled steps too far out: with which foot, how far, in the world, and in how many seconds it is down. Or they slide. */
  lunge: Side | null;
  lungeX: number;
  lungeZ: number;
  lungeIn: number;
  skids: boolean;
  /** A ball on the bounce that stays with its hand: where it is, seen from the body, in the world. */
  beside: boolean;
  ballX: number;
  ballZ: number;
  /** Has the ball and does not mean to run over a sideline, or over the baseline or the far line: nobody steps on those then. */
  insideX: boolean;
  insideZ: boolean;
}

export class Foot {
  /** Ball of the foot, in the world, and its speed along the ground. */
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vz = 0;
  yaw = 0;
  /** Heel lifted above the toes, in radians. */
  pitch = 0;
  planted = true;
  /** 0..1 through a step in the air. */
  swing = 1;
  /** Meters the body covers before this foot comes down, or since it did. */
  left = 0;
  since = 0;
  liftedPitch = 0;

  lift(left: number): void {
    this.planted = false;
    this.swing = 0;
    this.left = left;
    this.vx = 0;
    this.vz = 0;
    this.liftedPitch = this.pitch;
  }

  plant(x: number, z: number, yaw: number, pitch = 0): void {
    this.x = x;
    this.z = z;
    this.vx = 0;
    this.vz = 0;
    this.yaw = yaw;
    this.tip(pitch);
    this.planted = true;
    this.swing = 1;
    this.since = 0;
  }

  /** Lifts the heel, or the toes when negative: then the foot stands on its heel. */
  tip(pitch: number): void {
    this.pitch = pitch;
    this.y = HEEL * Math.sin(Math.max(0, -pitch));
  }
}

/**
 * Decides where the feet go. A foot on the ground stays exactly where it was
 * put down; steps come from the distance the body covers, so feet never skate.
 */
export class Stride {
  readonly feet: readonly [Foot, Foot] = [new Foot(), new Foot()];
  /** 0..1 through a left and a right step. The left foot lands at 0, the right at 0.5. */
  cycle = 0;
  /** Speed, a little behind the real one, which shortens the first steps of a run. */
  pace = 0;
  /** Share of the cycle on the ground, for the gait of the moment. */
  ground = WALK.ground;
  /** How much the body moves the way the hips point: 1 forward, 0 sideways, -1 backward. Follows a moment later. */
  along = 1;
  /** Feet that came down in this frame, while moving. */
  readonly falls: Omit<Footfall, 'player'>[] = [];

  private going = false;
  /** 0..1: follows `going` a moment later, so a foot in the air does not drop when a turn passes through a standstill. */
  private flow = 0;
  /** How far the steps are behind the bounce of the ball, as a share of the stride. */
  private late = 0;
  /** How far the count of steps was off one picture ago, as a share of the stride. */
  private pulled = 0;
  /** And how much of that it makes up for in this one. It never starts to do so with a jerk. */
  private pull = 0;
  /** The run has begun, but not with a step yet. */
  private due = false;
  /** Seconds since the last stop. */
  private still = 9;
  /** Which knee goes up in a jump off one foot. */
  knee: Side = 1;
  private plan: 0 | 1 | 2 = 0;
  private parted: -1 | 0 | 1 = 0;
  private cut: Side | null = null;
  private lunge: Side | null = null;
  /** The feet have just come down from a jump. */
  private landed = false;
  private readonly gait: Gait = { ...WALK };
  private readonly home = { x: 0, z: 0, yaw: 0 };
  private readonly off = { x: 0, z: 0 };
  /** 0..1: how much the body needs something to push against, and how much of that is to stop. */
  private urgent = 0;
  private braking = 0;
  private speeding = 0;
  /** Direction of the run along the ground. */
  private dirX = 0;
  private dirZ = 0;
  /** 0..1: how much of a shuffle the steps are, which foot goes first in it, and how much of a full one it is. */
  private shuffle = 0;
  private front: Side = 0;
  private reach = 1;
  /** Seconds until a guard who stands sets a foot down anew, how often that was, and where the feet are now, seen from their place. */
  private rest = 0;
  private resets = 0;
  /** Seconds until the next jab, and whether the front foot is out there now. */
  private toJab = JAB.every[0];
  private out = false;
  /** 0..1: how far the body goes along with a jab. */
  jab = 0;
  private readonly set: readonly [{ out: number; ahead: number }, { out: number; ahead: number }] = [
    { out: 0, ahead: 0 },
    { out: 0, ahead: 0 },
  ];

  /** Stands both feet under the body at once. */
  reset(g: Ground): void {
    this.hover(g, 0, 0);
    this.pace = 0;
    this.going = false;
    this.flow = 0;
    this.late = 0;
    this.pulled = 0;
    this.pull = 0;
    this.along = 1;
    this.parted = 0;
  }

  update(g: Ground, dt: number): void {
    if (dt <= 0) return;
    const speed = Math.hypot(g.vx, g.vz);
    this.pace += (speed - this.pace) * (1 - Math.exp(-dt / 0.09));
    const going = speed > STANDING;
    this.dirX = going ? g.vx / speed : 0;
    this.dirZ = going ? g.vz / speed : 0;
    const across = this.dirX * rightX(g.yaw) + this.dirZ * rightZ(g.yaw);
    if (going) this.front = across > 0 ? 1 : 0;
    this.shuffle = g.slide * smooth((Math.abs(across) - 0.3) / 0.4);
    this.chooseGait(g);
    this.urgent = clamp01(Math.hypot(g.leanX, g.leanZ) / 0.25);
    const forth = (g.leanX * this.dirX + g.leanZ * this.dirZ) / 0.25;
    this.braking = clamp01(-forth);
    this.speeding = clamp01(forth);
    const along = going ? this.dirX * forwardX(g.yaw) + this.dirZ * forwardZ(g.yaw) : 1;
    const near = 1 - Math.exp(-dt * SOFTLY);
    this.along += (along - this.along) * near;
    this.flow += ((going ? 1 : 0) - this.flow) * near;
    if (going !== this.going) this.due = going;
    this.going = going;
    this.still = going ? 0 : this.still + dt;
    this.planJump(g, speed);
    this.partFeet(g);
    this.cutFoot(g, speed);
    this.lungeFoot(g, speed);
    if (this.due && this.plan === 0 && this.parted === 0) this.firstStep(g);
    this.landed = false;
    this.fidget(g, dt);

    const moved = going ? speed * dt : 0;
    for (const side of SIDES) {
      const foot = this.feet[side];
      if (foot.planted && (g.skids || (g.lunge !== null && (side !== g.lunge || g.lungeIn <= 0)))) {
        // Too fast to stop: the shoes slide on under the body, and the one behind is dragged along.
        this.skid(side, g, dt);
      } else if (foot.planted) {
        foot.since += moved;
        this.stand(side, g, dt);
      } else {
        foot.left -= moved;
        this.fly(side, g, speed, dt);
      }
    }
    this.keepCycle(moved, dt);
  }

  /** While falling, keeps both feet over the place where the body will come down. */
  hover(g: Ground, aheadX: number, aheadZ: number): void {
    for (const side of SIDES) {
      const h = this.homeOf(side, g);
      this.feet[side].plant(h.x + aheadX, h.z + aheadZ, h.yaw);
    }
  }

  /** The knee on the side of the ball should go up, so the other foot has to be the last one down. If it is too far behind, the feet change roles. */
  private planJump(g: Ground, speed: number): void {
    if (this.plan === g.takeOff) return;
    this.plan = g.takeOff;
    if (g.takeOff === 0) return;
    const good = g.kneeSide === 1 ? 0 : 1;
    const able = (side: Side): boolean => {
      const f = this.feet[side];
      if (!f.planted) return true;
      const past = (g.x - f.x) * this.dirX + (g.z - f.z) * this.dirZ + speed * g.takeOffIn;
      return past < LAST_STEP.past;
    };
    this.knee = able(good) || !able(g.kneeSide) ? g.kneeSide : good;
    for (const f of this.feet) if (!f.planted) f.left = speed * g.takeOffIn * LAST_STEP.down;
  }

  /** Gets the foot that has to push next into the air, unless it stands well already. */
  private cutFoot(g: Ground, speed: number): void {
    if (this.cut === g.cut) return;
    const first = this.cut === null;
    this.cut = g.cut;
    if (g.cut === null) return;
    const foot = this.feet[g.cut];
    const past = (g.x - foot.x) * this.dirX + (g.z - foot.z) * this.dirZ + speed * g.cutIn;
    if (foot.planted && !(first && past < LAST_STEP.past)) foot.lift(speed * g.cutIn);
  }

  /** A shoe slides along with the body, and to its place under it. */
  private skid(side: Side, g: Ground, dt: number): void {
    const foot = this.feet[side];
    foot.x += g.vx * dt;
    foot.z += g.vz * dt;
    const home = this.homeOf(side, g);
    const share = 1 - Math.exp(-dt * SKID);
    foot.x += (home.x - foot.x) * share;
    foot.z += (home.z - foot.z) * share;
    foot.yaw += wrapAngle(home.yaw - foot.yaw) * share;
    foot.tip(foot.pitch * (1 - share));
    keepInside(foot, g);
  }

  /** The foot on the wrong side goes out at once. */
  private lungeFoot(g: Ground, speed: number): void {
    if (this.lunge === g.lunge) return;
    this.lunge = g.lunge;
    if (g.lunge === null) return;
    const foot = this.feet[g.lunge];
    if (foot.planted && !g.skids) foot.lift(speed * g.lungeIn);
  }

  /** Makes room for a ball that goes through the legs: one foot steps ahead, the other one stays behind or gets there. */
  private partFeet(g: Ground): void {
    const split = this.plan === 0 ? g.split : 0;
    if (this.parted === split) return;
    this.parted = split;
    if (split === 0) {
      // Off again with the foot that is farther behind.
      const [left, right] = this.feet;
      if (!this.going || this.plan !== 0 || !left.planted || !right.planted) return;
      const behind = (f: Foot): number => (g.x - f.x) * this.dirX + (g.z - f.z) * this.dirZ;
      this.feet[behind(left) > behind(right) ? 0 : 1].lift(this.gait.length * FIRST_STEP);
      return;
    }
    for (const side of SIDES) {
      const foot = this.feet[side];
      if (!foot.planted) continue;
      const ahead = (foot.x - g.x - g.vx * g.splitIn) * forwardX(g.yaw) + (foot.z - g.z - g.vz * g.splitIn) * forwardZ(g.yaw);
      if (ahead * signOf(side) * split < g.splitBy * SPLIT.enough) foot.lift(1);
    }
  }

  /** The small steps of someone who guards and is ready to go. */
  private fidget(g: Ground, dt: number): void {
    const [left, right] = this.feet;
    if (this.going || g.slide < 0.6) {
      this.rest = RESET.every[0];
      this.out = false;
    }
    this.jab += ((this.out ? 1 : 0) - this.jab) * (1 - Math.exp(-dt * SOFTLY));
    if (this.going || g.slide < 0.6) return;
    this.rest -= dt;
    this.toJab -= dt;
    if (this.rest > 0 || !left.planted || !right.planted) return;
    const some = (n: number): number => ((this.resets * n) % 1) * 2 - 1;
    this.resets++;
    this.rest = lerp(RESET.every[0], RESET.every[1], some(0.618) * 0.5 + 0.5);
    const front = g.leftForward > 0 ? 0 : 1;
    if (this.out || this.toJab < 0) {
      this.out = !this.out;
      if (this.out) {
        this.rest = JAB.time;
        this.toJab = lerp(JAB.every[0], JAB.every[1], some(0.383) * 0.5 + 0.5);
      }
      this.set[front].ahead = this.out ? JAB.far : 0;
      this.feet[front].lift(0);
      return;
    }
    // The foot without weight.
    const side = g.weight > 0 ? 0 : 1;
    this.set[side].out = some(0.755) * RESET.far * 0.7;
    this.set[side].ahead = some(0.57) * RESET.far;
    this.feet[side].lift(0);
  }

  /** Starts the steps anew after a jump. */
  land(): void {
    this.going = false;
    this.landed = true;
    this.still = 9;
    this.parted = 0;
    this.cut = null;
    this.plan = 0;
  }

  private chooseGait(g: Ground): void {
    const { slide } = g;
    const { run: runs, sprint: sprints } = g.units;
    const run = clamp01((this.pace - WALKING) / (runs * 0.9 - WALKING));
    const sprint = clamp01((this.pace - runs) / (sprints - runs - 0.3));
    const rush = clamp01(this.pace / runs);
    for (const key of ['length', 'ground', 'lift', 'push', 'kick'] as const) {
      const upright = lerp(lerp(WALK[key], RUN[key], run), SPRINT[key], sprint);
      this.gait[key] = lerp(upright, lerp(SLOW_SLIDE[key], FAST_SLIDE[key], rush), slide);
    }
    const [creep, more, most] = SHUFFLE.length;
    this.gait.length = lerp(this.gait.length, Math.min(most, creep + more * this.pace), this.shuffle);
    // Slow ones are smaller: every foot needs time to get to its next place.
    this.reach = Math.min(1, (0.68 * this.gait.length) / SHUFFLE.back.stays);
    this.ground = this.gait.ground;
    if (g.beatLength > 0) {
      // One bounce goes with one left and one right step. Late steps get shorter until they are back in time.
      let late = g.beat - this.cycle - Math.round(g.beat - this.cycle);
      // Half a stride off, both ways are equally long. Then it stays with the one it chose.
      if (Math.abs(late) > 0.35 && late * this.late < 0) late -= Math.sign(late);
      this.late = late;
      const { length } = this.gait;
      const kept = clamp(g.beatLength * (1 - late * RHYTHM.pull), length * RHYTHM.least, length * RHYTHM.most);
      this.gait.length = lerp(length, kept, smooth((this.pace - 1.6) / 1.4));
    }
  }

  /** How far the body gets from the moment a foot lands ahead of its place until it passes over it, and until the foot leaves. */
  private lands(side: Side): number {
    const half = (this.gait.length * this.gait.ground) / 2;
    return lerp(half, SHUFFLE[side === this.front ? 'front' : 'back'].lands * this.reach, this.shuffle);
  }

  private stays(side: Side): number {
    return lerp(this.gait.length * this.gait.ground, SHUFFLE[side === this.front ? 'front' : 'back'].stays * this.reach, this.shuffle);
  }

  /** A foot comes down this far after the other one: half a stride in a run, soon after the front foot has left in a shuffle. */
  private after(side: Side): number {
    const { length } = this.gait;
    const { front, back } = SHUFFLE;
    const air = (length - (front.stays + back.stays) * this.reach) / 2;
    return lerp(length / 2, (side === this.front ? back : front).stays * this.reach + air, this.shuffle);
  }

  /** How hard a foot has to work against the way the body goes: all of the lean but the part that speeds it up. */
  private strainOf(g: Ground): number {
    const ahead = g.leanX * this.dirX + g.leanZ * this.dirZ;
    const aside = g.leanX * this.dirZ - g.leanZ * this.dirX;
    return clamp01(Math.hypot(Math.min(0, ahead), aside) / LEAN.most);
  }

  /** Where a foot lands, seen from its place under the hip: half a stance ahead, and out against a change of speed. */
  private landing(side: Side, g: Ground, ahead: number): { x: number; z: number } {
    const { off } = this;
    let x = -g.leanX * BRACE;
    let z = -g.leanZ * BRACE;
    const across = x * rightX(g.yaw) + z * rightZ(g.yaw);
    if (across * signOf(side) < 0) {
      x -= rightX(g.yaw) * across * (1 - CROSS);
      z -= rightZ(g.yaw) * across * (1 - CROSS);
    }
    x += this.dirX * ahead;
    z += this.dirZ * ahead;
    const far = Math.max(1, Math.hypot(x, z) / REACH);
    off.x = x / far;
    off.z = z / far;
    return off;
  }

  /** The body runs over a foot on the ground, and the ball beside it does too: moves the foot out of its way. */
  private clearTrack(g: Ground, speed: number, home: { x: number; z: number }): void {
    const [px, pz] = [-this.dirZ, this.dirX];
    const ball = g.ballX * px + g.ballZ * pz;
    const gap = (home.x - g.x) * px + (home.z - g.z) * pz - ball;
    const apart = TRACK.apart / g.units.scale;
    if (Math.abs(gap) >= apart) return;
    const way = Math.abs(gap) > TRACK.over ? Math.sign(gap) : -Math.sign(ball || 1);
    const move = clamp(way * apart - gap, -TRACK.most, TRACK.most) * smooth((speed - TRACK.from) / TRACK.full);
    home.x += px * move;
    home.z += pz * move;
  }

  /** Where a foot stands when the body is still. */
  private homeOf(side: Side, g: Ground): { x: number; z: number; yaw: number } {
    const stands = (1 - this.flow) * g.slide;
    const out = signOf(side) * (g.width + this.set[side].out * stands);
    const parted = this.parted === 0 ? 0 : (signOf(side) * this.parted * g.splitBy) / 2;
    const ahead = parted || BALL_AHEAD - signOf(side) * g.leftForward * 0.5 + this.set[side].ahead * stands;
    const { home } = this;
    home.x = g.x + rightX(g.yaw) * out + forwardX(g.yaw) * ahead;
    home.z = g.z + rightZ(g.yaw) * out + forwardZ(g.yaw) * ahead;
    if (side === g.lunge) {
      home.x += g.lungeX;
      home.z += g.lungeZ;
    } else if (g.lunge !== null && !g.skids) {
      home.x -= g.lungeX * DRAGS;
      home.z -= g.lungeZ * DRAGS;
    }
    home.yaw = g.yaw - signOf(side) * g.toeOut;
    keepInside(home, g);
    return home;
  }

  /** Starts with the foot that was left behind. In a slide, and out of a landing, with the one that leads: it has to catch the body. */
  private firstStep(g: Ground): void {
    const [left, right] = this.feet;
    const length = this.gait.length * FIRST_STEP;
    if (left.planted && right.planted) {
      const ahead = (f: Foot): number => (f.x - g.x) * this.dirX + (f.z - g.z) * this.dirZ;
      const leftAhead = ahead(left) > ahead(right);
      this.feet[leftAhead === (this.landed || g.slide > 0.5) ? 0 : 1].lift(length);
      this.due = false;
      return;
    }
    // A foot that was just taking a small step makes it a real one, unless it is almost down.
    const flying = left.planted ? right : left;
    if (flying.swing > 0.5) return;
    flying.left = length;
    this.due = false;
  }

  private stand(side: Side, g: Ground, dt: number): void {
    const foot = this.feet[side];
    const other = this.feet[side === 0 ? 1 : 0];
    const { gait } = this;
    const home = this.homeOf(side, g);
    const dx = home.x - foot.x;
    const dz = home.z - foot.z;
    const off = Math.hypot(dx, dz);
    const turn = wrapAngle(home.yaw - foot.yaw);
    if (Math.abs(turn) > PIVOT) foot.yaw = home.yaw - Math.sign(turn) * PIVOT;

    let pitch = 0;
    if (this.plan !== 0) {
      const raised = this.plan === 1 && side === this.knee;
      if ((raised && other.planted) || off > FARTHEST * 1.3) foot.lift(raised ? 1 : speedOf(g) * g.takeOffIn * LAST_STEP.down);
    } else if (this.cut !== null) {
      if (off > FARTHEST * 1.3) foot.lift(speedOf(g) * SWING.most);
    } else if (this.parted !== 0) {
      if (off > FARTHEST * 1.3) foot.lift(speedOf(g) * SWING.least);
    } else if (this.going) {
      // The heel comes up as the body passes over the foot.
      const behind = dx * this.dirX + dz * this.dirZ;
      pitch = gait.push * lerp(0.35, 1, clamp01(this.along)) * smooth((behind - 0.04) / 0.34);
      const long = this.stays(side) - this.lands(side);
      const due = behind >= lerp(long, Math.max(long, PUSH_OFF), this.speeding * (1 - g.slide)) || off > lerp(FARTHEST, FARTHEST * 1.2, this.speeding);
      const free = other.planted ? other.since > 0.04 : other.swing > 0.4;
      if ((due && free) || off > FARTHEST * 1.3) {
        const after = this.after(side);
        const rest = other.planted ? after - other.since : Math.max(0, other.left) + after;
        foot.lift(Math.max(rest, gait.length * FIRST_STEP));
      }
    } else if (other.planted) {
      // The heel of the light foot comes up while the weight is on the other one.
      pitch = LIGHT * Math.max(0, -g.weight * signOf(side)) * (1 - g.slide);
      const enough = lerp(STAGGER.distance, LOOSE.distance, Math.max(g.slide, smooth((this.still - STAGGER.until) / STAGGER.over)));
      const wrong = off / enough + Math.abs(turn) / LOOSE.turn;
      const h = this.homeOf(side === 0 ? 1 : 0, g);
      const theirs =
        Math.hypot(h.x - other.x, h.z - other.z) / enough +
        Math.abs(wrapAngle(h.yaw - other.yaw)) / LOOSE.turn;
      if (wrong > 1 && wrong >= theirs) foot.lift(0);
    }
    foot.tip(foot.pitch + (pitch - foot.pitch) * (1 - Math.exp(-dt * 30)));
  }

  private fly(side: Side, g: Ground, speed: number, dt: number): void {
    const foot = this.feet[side];
    const { gait, going } = this;
    const home = this.homeOf(side, g);
    // Come down when the body has covered the distance, but never in an instant and never too late.
    const latest = lerp(SWING.most, SWING.hurry, this.urgent);
    const pace = going
      ? clamp(((1 - foot.swing) * speed) / Math.max(0.01, foot.left), 1 / latest, 1 / SWING.least)
      : 1 / SMALL_STEP;
    let time = (1 - foot.swing) / pace;
    const raised = this.plan === 1 && side === this.knee;
    if (this.plan !== 0 && !raised) time = Math.min(time, Math.max(0.03, g.takeOffIn * LAST_STEP.down));
    if (side === g.lunge && g.lungeIn > 0) time = Math.max(0.001, g.lungeIn);
    if (this.cut !== null) time = side === this.cut ? Math.max(0.001, g.cutIn) : Math.max(time, g.cutIn + SWING.least);
    if (this.parted !== 0) {
      time = g.splitIn;
      home.x += g.vx * time;
      home.z += g.vz * time;
      keepInside(home, g);
    } else if (going) {
      const full = smooth((speed - STANDING * 0.6) / 1.2);
      const lead = Math.max(0, Math.min(foot.left, speed * time)) * full;
      const off = this.landing(side, g, this.lands(side) * full);
      home.x += this.dirX * lead + off.x;
      home.z += this.dirZ * lead + off.z;
      if (g.beside) this.clearTrack(g, speed, home);
      keepInside(home, g);
    }
    const strike = going ? -(STRIKE.run + STRIKE.stop * this.braking) * clamp01(this.along) * (1 - g.slide) : 0;
    const gapX = home.x - foot.x;
    const gapZ = home.z - foot.z;
    time = Math.max(time, Math.hypot(gapX, gapZ) / (CHASE.standing + CHASE.running * speed), raised ? LAST_STEP.up : 0);
    if (time <= dt) {
      foot.plant(home.x, home.z, home.yaw, strike);
      if (going) this.falls.push({ x: home.x, z: home.z, vx: g.vx, vz: g.vz, strain: this.strainOf(g) });
      return;
    }

    // The smoothest way from here to there in the time left. Works for a target that moves, too.
    const t = dt / time;
    const near = t * t * (3 - 2 * t);
    const carry = t * (1 - t) * (1 - t) * time;
    const slow = (3 * t - 1) * (t - 1);
    const hurry = (6 * t * (1 - t)) / time;
    foot.x += gapX * near + foot.vx * carry;
    foot.z += gapZ * near + foot.vz * carry;
    foot.vx = foot.vx * slow + gapX * hurry;
    foot.vz = foot.vz * slow + gapZ * hurry;
    foot.yaw += wrapAngle(home.yaw - foot.yaw) * near;
    foot.swing += ((1 - foot.swing) * dt) / time;

    const s = foot.swing;
    const kick = lerp(0.3, gait.kick * lerp(0.3, 1, clamp01(this.along)), this.flow);
    // Normally an arc. A foot that still has a way to go at the end stays off the ground until it is there.
    const clear = Math.min(0.06, Math.hypot(foot.vx, foot.vz) * SKIM);
    foot.tip(
      s < 0.4
        ? lerp(foot.liftedPitch, kick, smooth(s / 0.4))
        : lerp(kick, strike, smooth((s - 0.4) / 0.55)),
    );
    foot.y = Math.max(foot.y, clear, lerp(0.045, gait.lift, this.flow) * Math.sin(Math.PI * s ** 0.8));
  }

  /** Hips and arms follow this count. It runs with the distance and is pulled into step with the feet. */
  private keepCycle(moved: number, dt: number): void {
    const { length } = this.gait;
    const [left, right] = this.feet;
    // The left foot lands at 0, the right one half a stride later, or in a shuffle when its turn comes.
    const rightAt = this.front === 0 ? this.after(1) / length : 1 - this.after(0) / length;
    let beat: number;
    if (!left.planted || !right.planted) {
      const leftFirst = right.planted || (!left.planted && left.left < right.left);
      beat = (leftFirst ? 0 : rightAt) - (leftFirst ? left.left : right.left) / length;
    } else {
      const leftLast = left.since < right.since;
      beat = (leftLast ? 0 : rightAt) + Math.min(0.45, (leftLast ? left.since : right.since) / length);
    }
    const next = this.cycle + moved / length;
    let off = beat - next - Math.round(beat - next);
    // Half a stride off, both ways are equally long. Then it goes on the way it went, or the shoulders would shake.
    if (Math.abs(off) > 0.3 && off * this.pulled < 0) off -= Math.sign(off);
    this.pulled = off;
    // Standing still nobody sees a jump of the count. In a run it would shake the whole body.
    const most = lerp(1, (moved / length) * KEEP.most + dt * 0.3, clamp01(this.pace / 2.5));
    this.pull += (clamp(off * (1 - Math.exp(-dt * KEEP.rate)), -most, most) - this.pull) * (1 - Math.exp(-dt * KEEP.eases));
    this.cycle = (next + this.pull + 2) % 1;
  }
}

const speedOf = (g: Ground): number => Math.hypot(g.vx, g.vz);

/** Moves a place for a foot off the lines that nobody means to step on. */
function keepInside(at: { x: number; z: number }, g: Ground): void {
  const { halfWidth, baselineZ, topZ } = g.units;
  if (g.insideX && Math.abs(g.x) < halfWidth) at.x = clamp(at.x, SHOE - halfWidth, halfWidth - SHOE);
  if (g.insideZ && g.z > baselineZ && g.z < topZ) at.z = clamp(at.z, baselineZ + SHOE, topZ - SHOE);
}

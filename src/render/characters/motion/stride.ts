import { MOVE } from '../../../config.ts';
import { clamp, clamp01, forwardX, forwardZ, lerp, rightX, rightZ, smooth, wrapAngle } from '../../../sim/vec.ts';
import { SIDES, signOf } from '../bones.ts';
import type { Side } from '../bones.ts';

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
const RUN: Gait = { length: 2.3, ground: 0.36, lift: 0.17, push: 0.8, kick: 1.15 };
const SPRINT: Gait = { length: 3, ground: 0.27, lift: 0.31, push: 0.95, kick: 1.65 };
const SLOW_SLIDE: Gait = { length: 0.95, ground: 0.5, lift: 0.035, push: 0.25, kick: 0.25 };
const FAST_SLIDE: Gait = { length: 1.75, ground: 0.38, lift: 0.06, push: 0.4, kick: 0.45 };

/** Slower than this the feet stand, and only step to get back under the body. */
const STANDING = 0.5;
const WALKING = 1.4;
/** Seconds for one of those small steps, and how far off a foot must be to take it. */
const SMALL_STEP = 0.2;
const LOOSE = { distance: 0.1, turn: 0.55 };
/** Least and most seconds a foot stays in the air, however the body moves. */
const SWING = { least: 0.13, most: 0.36 };
/** Fastest a foot catches up with a new target: this much, plus this many times the speed of the body. */
const CHASE = { standing: 3.6, running: 1.7 };
/** Height of a fast foot above the ground at the very least, in meters per meter per second. */
const SKIM = 0.01;
/** The very first step of a run is this share of a full one. */
const FIRST_STEP = 0.3;
/** A standing foot this far from its place under the hip is lifted early. */
const FARTHEST = 0.62;
/** The body turns over a standing foot up to this much; beyond that the foot pivots on its ball. */
const PIVOT = 0.7;
/** The ball of the foot stands this far in front of the hip. */
const BALL_AHEAD = 0.07;

/** What the legs follow. Positions and yaw are in the world. */
export interface Ground {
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

  plant(x: number, z: number, yaw: number): void {
    this.x = x;
    this.z = z;
    this.y = 0;
    this.vx = 0;
    this.vz = 0;
    this.yaw = yaw;
    this.pitch = 0;
    this.planted = true;
    this.swing = 1;
    this.since = 0;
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
  /** How much the body moves the way the hips point: 1 forward, 0 sideways, -1 backward. */
  along = 1;

  private going = false;
  /** The run has begun, but not with a step yet. */
  private due = false;
  private readonly gait: Gait = { ...WALK };
  private readonly home = { x: 0, z: 0, yaw: 0 };
  /** Direction of the run along the ground. */
  private dirX = 0;
  private dirZ = 0;

  /** Stands both feet under the body at once. */
  reset(g: Ground): void {
    this.hover(g, 0, 0);
    this.pace = 0;
    this.going = false;
  }

  update(g: Ground, dt: number): void {
    if (dt <= 0) return;
    const speed = Math.hypot(g.vx, g.vz);
    this.pace += (speed - this.pace) * (1 - Math.exp(-dt / 0.09));
    this.chooseGait(g.slide);
    const going = speed > STANDING;
    this.dirX = going ? g.vx / speed : 0;
    this.dirZ = going ? g.vz / speed : 0;
    this.along = going ? this.dirX * forwardX(g.yaw) + this.dirZ * forwardZ(g.yaw) : 1;
    if (going !== this.going) this.due = going;
    this.going = going;
    if (this.due) this.firstStep(g);

    const moved = going ? speed * dt : 0;
    for (const side of SIDES) {
      const foot = this.feet[side];
      if (foot.planted) {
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

  /** Starts the steps anew after a jump. */
  land(): void {
    this.going = false;
  }

  private chooseGait(slide: number): void {
    const run = clamp01((this.pace - WALKING) / (MOVE.runSpeed * 0.9 - WALKING));
    const sprint = clamp01((this.pace - MOVE.runSpeed) / (MOVE.sprintSpeed - MOVE.runSpeed - 0.3));
    const rush = clamp01(this.pace / MOVE.runSpeed);
    for (const key of ['length', 'ground', 'lift', 'push', 'kick'] as const) {
      const upright = lerp(lerp(WALK[key], RUN[key], run), SPRINT[key], sprint);
      this.gait[key] = lerp(upright, lerp(SLOW_SLIDE[key], FAST_SLIDE[key], rush), slide);
    }
    this.ground = this.gait.ground;
  }

  /** Where a foot stands when the body is still. */
  private homeOf(side: Side, g: Ground): { x: number; z: number; yaw: number } {
    const out = signOf(side) * g.width;
    const ahead = BALL_AHEAD - signOf(side) * g.leftForward * 0.5;
    const { home } = this;
    home.x = g.x + rightX(g.yaw) * out + forwardX(g.yaw) * ahead;
    home.z = g.z + rightZ(g.yaw) * out + forwardZ(g.yaw) * ahead;
    home.yaw = g.yaw - signOf(side) * g.toeOut;
    return home;
  }

  /** Starts with the foot that was left behind, or in a slide with the one that leads. */
  private firstStep(g: Ground): void {
    const [left, right] = this.feet;
    const length = this.gait.length * FIRST_STEP;
    if (left.planted && right.planted) {
      const ahead = (f: Foot): number => (f.x - g.x) * this.dirX + (f.z - g.z) * this.dirZ;
      const leftAhead = ahead(left) > ahead(right);
      this.feet[leftAhead === g.slide > 0.5 ? 0 : 1].lift(length);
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
    if (this.going) {
      // The heel comes up as the body passes over the foot.
      const behind = dx * this.dirX + dz * this.dirZ;
      pitch = gait.push * lerp(0.35, 1, clamp01(this.along)) * smooth((behind - 0.04) / 0.34);
      const due = behind >= (gait.length * gait.ground) / 2 || off > FARTHEST;
      const free = other.planted ? other.since > 0.04 : other.swing > 0.4;
      if ((due && free) || off > FARTHEST * 1.3) {
        // Each foot comes down half a stride after the other one.
        const half = gait.length / 2;
        const rest = other.planted ? half - other.since : Math.max(0, other.left) + half;
        foot.lift(Math.max(rest, gait.length * FIRST_STEP));
      }
    } else if (other.planted) {
      const wrong = off / LOOSE.distance + Math.abs(turn) / LOOSE.turn;
      const h = this.homeOf(side === 0 ? 1 : 0, g);
      const theirs =
        Math.hypot(h.x - other.x, h.z - other.z) / LOOSE.distance +
        Math.abs(wrapAngle(h.yaw - other.yaw)) / LOOSE.turn;
      if (wrong > 1 && wrong >= theirs) foot.lift(0);
    }
    foot.pitch += (pitch - foot.pitch) * (1 - Math.exp(-dt * 30));
  }

  private fly(side: Side, g: Ground, speed: number, dt: number): void {
    const foot = this.feet[side];
    const { gait, going } = this;
    const home = this.homeOf(side, g);
    // Come down when the body has covered the distance, but never in an instant and never too late.
    const pace = going
      ? clamp(((1 - foot.swing) * speed) / Math.max(0.01, foot.left), 1 / SWING.most, 1 / SWING.least)
      : 1 / SMALL_STEP;
    let time = (1 - foot.swing) / pace;
    const lead = going
      ? (Math.max(0, Math.min(foot.left, speed * time)) + (gait.length * gait.ground) / 2) * smooth((speed - STANDING * 0.6) / 1.2)
      : 0;
    const toX = home.x + this.dirX * lead;
    const toZ = home.z + this.dirZ * lead;
    const gapX = toX - foot.x;
    const gapZ = toZ - foot.z;
    time = Math.max(time, Math.hypot(gapX, gapZ) / (CHASE.standing + CHASE.running * speed));
    if (time <= dt) {
      foot.plant(toX, toZ, home.yaw);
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
    const kick = going ? gait.kick * lerp(0.3, 1, clamp01(this.along)) : 0.3;
    // Normally an arc. A foot that still has a way to go at the end stays off the ground until it is there.
    const clear = Math.min(0.06, Math.hypot(foot.vx, foot.vz) * SKIM);
    foot.y = Math.max(clear, (going ? gait.lift : 0.045) * Math.sin(Math.PI * s ** 0.8));
    foot.pitch =
      s < 0.3
        ? lerp(foot.liftedPitch, kick, smooth(s / 0.3))
        : lerp(kick, 0, smooth((s - 0.3) / 0.62));
  }

  /** Hips and arms follow this count. It runs with the distance and is pulled into step with the feet. */
  private keepCycle(moved: number, dt: number): void {
    const { length } = this.gait;
    const [left, right] = this.feet;
    let beat: number;
    if (!left.planted || !right.planted) {
      const leftFirst = right.planted || (!left.planted && left.left < right.left);
      beat = (leftFirst ? 0 : 0.5) - (leftFirst ? left.left : right.left) / length;
    } else {
      const leftLast = left.since < right.since;
      beat = (leftLast ? 0 : 0.5) + Math.min(0.45, (leftLast ? left.since : right.since) / length);
    }
    const next = this.cycle + moved / length;
    const off = beat - next - Math.round(beat - next);
    this.cycle = (next + off * (1 - Math.exp(-dt * 14)) + 2) % 1;
  }
}

import type { GameEvent } from '../../../sim/types.ts';
import { clamp01, lerp, rightX, rightZ, smooth } from '../../../sim/vec.ts';
import type { Side } from '../bones.ts';
import type { Moment } from './moment.ts';
import type { Pose } from './pose.ts';
import { A, P, armAt } from './pose.ts';
import { Spring } from './spring.ts';

/** An arm that flies off: the wrist seen from the shoulder (out, up, forward), in meters, and how closed the hand is. */
type Flung = readonly [out: number, up: number, forward: number, curl: number];

/**
 * What it looks like when somebody fell for a fake or was caught by a crossover. Every number is for the wrong way: below 0 it
 * goes against it. Lengths in meters, angles in radians, times in seconds.
 */
export interface Fall {
  /** Until the body is all the way into it, how long it stays there, and until it is out of it again. */
  times: readonly [into: number, stays: number, back: number];
  hips: { shift: number; roll: number; down: number; /** Never farther down than this. */ lowest?: number };
  /** The chest hangs on the hips: how fast it follows, how loosely it swings past, and where it goes. */
  chest: { rate: number; loose: number; roll: number; turn: number; bow: number };
  /** How far the eyes go along, in meters beside the ball, and how much the head tips. */
  head: { eyes: number; tip: number };
  /** The arm on the wrong side, and the other one. */
  near: Flung;
  far: Flung;
  /** The foot on the wrong side comes down this much farther out. */
  step?: number;
  /** The feet do not step, they slide along under the body, and the hand on the other side goes to the ground. */
  slides?: true;
}

/** Ostap: too heavy to stop. One big step, all the weight over that knee, and then the whole wall has to come back. */
const lunge: Fall = {
  times: [0.2, 0.2, 0.36],
  hips: { shift: 0.27, roll: 0.16, down: 0.15 },
  chest: { rate: 13, loose: 0.25, roll: 0.62, turn: 0.3, bow: 0.42 },
  head: { eyes: 1.2, tip: 0.15 },
  near: [0.36, -0.4, 0.22, 0.3],
  far: [0.6, 0.05, -0.1, 0.25],
  step: 0.46,
};

/** Zlata: the shoes do not grip. They slide past, lean back against it and catch themselves with one hand. */
const slide: Fall = {
  times: [0.14, 0.24, 0.3],
  hips: { shift: -0.1, roll: -0.3, down: 0.27, lowest: 0.48 },
  chest: { rate: 20, loose: 0.1, roll: -0.88, turn: -0.15, bow: 0.3 },
  head: { eyes: 0, tip: 0.2 },
  near: [0.5, 0.3, 0.05, 0.1],
  far: [0.3, -0.5, 0, 0.1],
  step: 0.34,
  slides: true,
};

/** Vasyl: has seen it a thousand times, so the feet stay. Only head and shoulders still believe it, every time. */
const shoulders: Fall = {
  times: [0.13, 0.17, 0.34],
  hips: { shift: -0.04, roll: -0.08, down: -0.03 },
  chest: { rate: 19, loose: 0.5, roll: 0.46, turn: 0.95, bow: 0.14 },
  head: { eyes: 2.6, tip: 0.34 },
  near: [0.52, -0.08, 0.28, 0.15],
  far: [-0.02, -0.28, 0.42, 0.2],
};

export const FALLS = { lunge, slide, shoulders };

/** A crossover that caught less than this, 0..1, shows nothing, and the smallest one that does shows this much. */
const COUNTS = { from: 0.3, least: 0.55 };
/** From feet that are farther apart than this already, half of that in meters, the step gets shorter: legs only go so far. */
const STANCE = 0.17;
/** Whoever jumps, reaches or has the ball drops it this fast, in 1/seconds. */
const DROPS = 14;
/** The arms and the chest are taken over in this many seconds. */
const TAKES = 0.14;
/** So many seconds after the worst of it the arms are free for something else. */
const LETS_GO = 0.08;
/** Elbows of an arm that flies off: away from the body, down, back. */
const ELBOW = [0.7, -0.5, 0.5] as const;

/** Shows that somebody was fooled, each in their own way. Only the picture: how long the legs are heavy is up to the rules. */
export class Fooled {
  /** Side of the wrong way, seen from the body: 1 is their right. */
  way: 1 | -1 = 1;
  /** How far beside the ball they look, and how far the head tips to the right. */
  eyes = 0;
  head = 0;
  /** How far the body is into it, 0..1, and below 0 to the left. Where that and its hold on the arms were when it began. */
  private far = 0;
  private takes = 0;
  private farFrom = 0;
  private takesFrom = 0;
  private readonly fall: Fall;
  private time = Infinity;
  private stays = 0;
  private strength = 1;
  private alive = 1;
  private readonly chest = new Spring();

  constructor(fall: Fall) {
    this.fall = fall;
  }

  get on(): boolean {
    const [, , back] = this.fall.times;
    return this.time < this.stays + back * 1.6 && this.alive > 0.01;
  }

  /** The arms have nothing else to do yet. */
  get flails(): boolean {
    return this.on && this.time < this.stays + LETS_GO;
  }

  /** The hand that goes to the ground now. */
  get floor(): Side | null {
    const [into] = this.fall.times;
    return this.fall.slides && this.on && this.time > into * 0.3 && this.time < this.stays ? (this.way > 0 ? 0 : 1) : null;
  }

  /** The shoes have lost their grip. */
  get skids(): boolean {
    return this.fall.slides === true && this.on && this.time < this.stays;
  }

  /** The foot that steps too far out, how far in the world, and seconds until it is down. */
  step(ground: { lunge: Side | null; lungeX: number; lungeZ: number; lungeIn: number; readonly yaw: number; readonly width: number }): void {
    const far = Math.max(0, (this.fall.step ?? 0) * this.strength - Math.max(0, ground.width - STANCE));
    ground.lunge = far > 0 && this.on && this.time < this.stays ? (this.way > 0 ? 1 : 0) : null;
    ground.lungeX = rightX(ground.yaw) * this.way * far;
    ground.lungeZ = rightZ(ground.yaw) * this.way * far;
    ground.lungeIn = this.fall.times[0] - this.time;
  }

  reset(): void {
    this.time = Infinity;
    this.eyes = this.head = this.far = this.takes = this.farFrom = this.takesFrom = 0;
    this.alive = 1;
    this.chest.reset();
  }

  /** Notices that it happened. Comes before the feet are moved. */
  notice(m: Moment, events: readonly GameEvent[]): void {
    const { me, foe, dt } = m;
    const [into, stays] = this.fall.times;
    this.time += dt;
    const other = me.airborne || me.hasBall || me.action === 'steal' || me.action === 'jump' || me.action === 'gather' || m.view.phase !== 'live';
    this.alive += ((other ? 0 : 1) - this.alive) * (1 - Math.exp(-dt * DROPS));
    if (other) return;
    for (const e of events) {
      let strength = 0;
      if (e.type === 'crossover' && e.player === foe.id) strength = e.caught < COUNTS.from ? 0 : lerp(COUNTS.least, 1, (e.caught - COUNTS.from) / (1 - COUNTS.from));
      else if ((e.type === 'fooled' || (e.type === 'stumble' && e.cause === 'crossover')) && e.player === me.id) strength = 1;
      if (strength === 0) continue;
      const longer = e.type === 'stumble' ? e.length * 0.75 : 0;
      if (this.on && this.time < this.stays) {
        // One thing led to another: they only stay in it longer.
        this.stays = Math.max(this.stays, this.time + longer);
        continue;
      }
      // Fooled again on the way back: it goes on from there.
      if (!this.on) this.reset();
      this.farFrom = this.far;
      this.takesFrom = this.takes;
      this.time = 0;
      this.strength = strength;
      this.stays = Math.max(into + stays, longer);
      // Over their own feet, the way they run. Or the ball went to the side of the hand that has it now, and they the other way.
      const runs = e.type === 'stumble' && me.speed > 0.5;
      const x = runs ? me.vx : -rightX(foe.yaw) * foe.ballHand;
      const z = runs ? me.vz : -rightZ(foe.yaw) * foe.ballHand;
      this.way = x * rightX(m.yaw) + z * rightZ(m.yaw) < 0 ? -1 : 1;
    }
  }

  /** Lays it over a pose. */
  sway(m: Moment, pose: Pose): void {
    this.eyes = this.head = this.far = this.takes = 0;
    if (!this.on) return;
    const { fall, time: t } = this;
    const [into, , back] = fall.times;
    const far = lerp(this.farFrom, this.way * this.strength, smooth(t / into)) * (1 - smooth((t - this.stays) / back)) * this.alive;
    this.far = far;
    const chest = this.chest.sway(far, fall.chest.rate, fall.chest.loose, m.dt);
    // The chest and the arms are theirs until the spring has come to rest.
    const takes = lerp(this.takesFrom, 1, smooth(t / TAKES)) * (1 - smooth((t - this.stays - back * 0.5) / (back * 1.1))) * this.alive;
    this.takes = takes;

    pose[P.shiftX] += fall.hips.shift * far;
    pose[P.hipRoll] += fall.hips.roll * far;
    const low = pose[P.crouch] + fall.hips.down * Math.abs(far);
    pose[P.crouch] = lerp(low, Math.min(low, fall.hips.lowest ?? low), Math.abs(far));
    pose[P.chestRoll] = lerp(pose[P.chestRoll], fall.chest.roll * chest, takes);
    pose[P.chestYaw] = lerp(pose[P.chestYaw], pose[P.hipYaw] - fall.chest.turn * chest, takes);
    pose[P.chestPitch] = lerp(pose[P.chestPitch], Math.max(pose[P.chestPitch], fall.chest.bow * clamp01(Math.abs(chest))), takes);
    this.head = fall.head.tip * chest * takes;
    this.eyes = fall.head.eyes * far;
    const arms = clamp01(Math.abs(chest) * 1.4) * takes;
    for (const side of [0, 1] as const) {
      const [out, up, forward, curl] = (side === 1) === chest > 0 ? fall.near : fall.far;
      const at = armAt(side);
      const put = (i: number, value: number): void => {
        pose[at + i] = lerp(pose[at + i], value, arms);
      };
      put(A.out, out);
      put(A.up, up);
      put(A.forward, forward);
      put(A.elbowOut, ELBOW[0]);
      put(A.elbowUp, ELBOW[1]);
      put(A.elbowForward, -ELBOW[2]);
      put(A.curl, curl);
    }
  }
}

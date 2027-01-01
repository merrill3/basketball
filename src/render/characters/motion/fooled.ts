import type { Vector3 } from 'three';
import type { GameEvent } from '../../../sim/types.ts';
import { clamp01, lerp, rightX, rightZ, smooth } from '../../../sim/vec.ts';
import type { Side } from '../bones.ts';
import type { Moment } from './moment.ts';
import type { Pose } from './pose.ts';
import { A, P, armAt } from './pose.ts';
import { Spring } from './spring.ts';
import { HEEL } from './stride.ts';

/** An arm that flies off: the wrist seen from the shoulder (out, up, forward), in meters, and how closed the hand is. */
type Flung = readonly [out: number, up: number, forward: number, curl: number];

/**
 * Where a foot goes, seen from the middle of the body: to the wrong side, up, forward, in meters. Then how far its heel is up, or its
 * toes below 0, and how far it turns to the wrong side, in radians.
 */
type Put = readonly [out: number, up: number, forward: number, pitch: number, turn: number];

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
  /** The feet leave their steps and go here under the body: the one on the wrong side, and the other one. */
  feet?: { near: Put; far: Put };
  /** The hips turn this far to the wrong side. */
  faces?: number;
  /** The arms go round and round, this fast in radians per second. */
  mills?: number;
  /** Hops on the spot where the feet are, how high in meters and how long each takes. */
  hops?: readonly [high: number, long: number];
  /** They go once all the way around, in so many seconds. */
  spins?: number;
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

/** Tymko: nobody has told the legs yet how long they are. One ends up in front of the other, and the arms row for balance. */
const tangle: Fall = {
  times: [0.18, 0.28, 0.34],
  hips: { shift: 0.02, roll: -0.12, down: 0.04 },
  chest: { rate: 15, loose: 0.45, roll: 0.44, turn: 0.1, bow: 0.34 },
  head: { eyes: 0.5, tip: -0.2 },
  near: [0, 0, 0, 0.1],
  far: [0, 0, 0, 0.1],
  feet: { near: [-0.26, 0, -0.18, 0.6, 0.2], far: [0.36, 0, 0.18, 0, 0.1] },
  mills: 14,
};

/** Marko: too much spring to stop on two feet. Two hops on one leg, the other knee up. */
const hop: Fall = {
  times: [0.13, 0.42, 0.24],
  hips: { shift: 0.06, roll: -0.1, down: 0.08 },
  chest: { rate: 18, loose: 0.3, roll: -0.3, turn: 0.1, bow: 0.2 },
  head: { eyes: 0.3, tip: 0.1 },
  near: [0.55, 0.12, 0.05, 0.2],
  far: [0.6, -0.02, 0, 0.2],
  feet: { near: [0.1, 0, 0, 0.15, 0], far: [-0.16, 0.42, 0.2, 0.6, 0] },
  hops: [0.1, 0.27],
};

/** Lesia: nothing is wasted, not even a mistake. The wrong step becomes a full turn, low and tight, and they are back. */
const whirl: Fall = {
  times: [0.12, 0.34, 0.2],
  hips: { shift: 0, roll: 0, down: 0.06 },
  chest: { rate: 20, loose: 0.1, roll: 0.14, turn: 0.1, bow: 0.3 },
  head: { eyes: 0, tip: 0 },
  near: [0.1, -0.3, 0.26, 0.5],
  far: [0.02, -0.24, 0.3, 0.5],
  feet: { near: [0.04, 0, 0, 0.45, 0], far: [-0.16, 0.16, -0.12, 0.5, 0] },
  spins: 0.5,
};

/** Halyna: a trolley does not stop at once either. Heels into the ground, back against it, both hands on the wheel. */
const brake: Fall = {
  times: [0.17, 0.26, 0.34],
  hips: { shift: -0.16, roll: -0.18, down: 0.2, lowest: 0.34 },
  chest: { rate: 15, loose: 0.25, roll: -0.56, turn: 0.3, bow: 0 },
  head: { eyes: 1.5, tip: 0.25 },
  near: [-0.02, -0.06, 0.52, 0.85],
  far: [-0.02, -0.06, 0.52, 0.85],
  feet: { near: [0.44, 0, 0.16, -0.55, 0.9], far: [0.34, 0, -0.16, -0.55, 0.9] },
  faces: 0.9,
};

/** Ihor: a keeper who has guessed the wrong corner. All of the body goes there, with both hands. */
const dive: Fall = {
  times: [0.2, 0.22, 0.38],
  hips: { shift: 0.2, roll: 0.35, down: 0.26, lowest: 0.42 },
  chest: { rate: 17, loose: 0.15, roll: 0.95, turn: 0.1, bow: 0.15 },
  head: { eyes: 1.6, tip: 0.1 },
  near: [0.4, 0.62, 0.12, 0.05],
  far: [-0.16, 0.72, 0.2, 0.05],
  feet: { near: [0.4, 0, 0.04, 0, 0.5], far: [-0.46, 0, 0, 0.7, 0] },
};

export const FALLS = { lunge, slide, shoulders, tangle, hop, whirl, brake, dive };

/** A crossover that caught less than this, 0..1, shows nothing, and the smallest one that does shows this much. */
const COUNTS = { from: 0.3, least: 0.55 };
/** From feet that are farther apart than this already, half of that in meters, the step gets shorter: legs only go so far. */
const STANCE = 0.17;
/** Whoever jumps, reaches or has the ball drops it this fast, in 1/seconds. */
const DROPS = 14;
/** Straight from one side to the other takes longer by this much of the time it takes from the middle. */
const ACROSS = 1.6;
/** The arms and the chest are taken over in this many seconds. */
const TAKES = 0.14;
/** So many seconds after the worst of it the arms are free for something else. */
const LETS_GO = 0.08;
/** An arm that goes round: where its middle is and how big the circle, in meters, and how soon it comes to rest at the end, in seconds. */
const MILL = { out: 0.12, up: 0.02, far: 0.5, ahead: 0.16, ends: 0.12 };
/** Whoever is torn out of a turn gets to the nearer end of it this fast, in 1/seconds. */
const UNTURNS = 20;
/** A foot on its way back into its steps is lifted this high, in meters. */
const BACK_UP = 0.07;
/** Closer to the other player than `from`, in meters, nobody leans into them any more. At `to` they lean `back` from them instead, in radians. */
const CLOSE = { from: 1, to: 0.65, back: 0.2 };
/** Elbows of an arm that flies off: away from the body, down, back. */
const ELBOW = [0.7, -0.5, 0.5] as const;

/** Shows that somebody was fooled, each in their own way. Only the picture: how long the legs are heavy is up to the rules. */
export class Fooled {
  /** Side of the wrong way, seen from the body: 1 is their right. */
  way: 1 | -1 = 1;
  /** How far beside the ball they look, and how far the head tips to the right. */
  eyes = 0;
  head = 0;
  /** How far around they have turned, in radians. */
  spin = 0;
  /** How far the body is into it, 0..1, and below 0 to the left. Where that and its hold on the arms were when it began. */
  private far = 0;
  private takes = 0;
  private farFrom = 0;
  private takesFrom = 0;
  private readonly fall: Fall;
  private time = Infinity;
  /** Seconds until all the way into it, and until out of it again. */
  private into = 0;
  private stays = 0;
  private strength = 1;
  private alive = 1;
  /** How far the arms have gone round, in radians. */
  private round = 0;
  /** The side they were fooled to first, if it happened again since. */
  private first = 1;
  private readonly chest = new Spring();
  private readonly turned = new Spring();
  private readonly own = { share: 0, pitch: 0, yaw: 0, up: 0 };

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

  /** 0..1: how much the chest and the arms are in it. */
  get share(): number {
    return this.takes;
  }

  /** The hand that goes to the ground now. */
  get floor(): Side | null {
    return this.fall.slides && this.on && this.time > this.into * 0.3 && this.time < this.stays ? (this.way > 0 ? 0 : 1) : null;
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
    ground.lungeIn = this.into - this.time;
  }

  reset(): void {
    this.time = Infinity;
    this.round = 0;
    this.eyes = this.head = this.far = this.takes = this.farFrom = this.takesFrom = 0;
    this.alive = 1;
    this.chest.reset();
  }

  /** After a cut to somewhere else. */
  cut(): void {
    this.reset();
    this.spin = 0;
    this.turned.reset();
  }

  /** Goes on with the turn. Before anything else, since everything is seen from a body that has turned. */
  turn(dt: number): number {
    const { spins } = this.fall;
    if (!spins) return 0;
    const all = -this.way * Math.PI * 2;
    if (this.on && this.alive > 0.9 && this.time < spins) {
      this.spin = all * smooth((this.time + dt) / spins);
      this.turned.reset(this.spin);
    } else if (this.spin !== 0) {
      const end = Math.abs(this.spin) > Math.PI ? Math.sign(this.spin) * Math.PI * 2 : 0;
      this.spin = this.turned.update(end, UNTURNS, dt);
      if (Math.abs(this.spin - end) < 0.002) this.spin = 0;
    }
    return this.spin;
  }

  /** How high a hop has taken them. */
  private get hop(): number {
    const { hops, times } = this.fall;
    if (!hops || !this.on) return 0;
    const [high, long] = hops;
    const t = this.time - times[0] * 0.5;
    if (t <= 0 || t >= long * 2) return 0;
    const k = (t % long) / long;
    // The second one is smaller.
    return high * 4 * k * (1 - k) * (t < long ? 1 : 0.7) * this.alive;
  }

  /** Takes a foot out of its steps, `toes` is where it is seen from the body. Gives back how much, and how it is turned. */
  foot(side: Side, toes: Vector3): { share: number; pitch: number; yaw: number; up: number } {
    const { own, far, fall } = this;
    own.share = 0;
    if (!fall.feet || !this.on) return own;
    const way = far < 0 ? -1 : 1;
    const [out, up, forward, pitch, turn] = (side === 1) === way > 0 ? fall.feet.near : fall.feet.far;
    // Feet are there or they are not. Who was fooled only a little still puts them there, and bends less over them.
    const share = clamp01((Math.abs(far) / this.strength) * 1.08);
    const lifted = this.time > this.stays ? BACK_UP * 4 * share * (1 - share) : 0;
    toes.x += (way * out - toes.x) * share;
    toes.z += (-forward - toes.z) * share;
    toes.y = lerp(toes.y, up + this.hop + HEEL * Math.sin(Math.max(0, -pitch)), share) + lifted;
    own.share = share;
    own.pitch = pitch;
    own.yaw = -way * turn;
    own.up = up + this.hop + lifted;
    return own;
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
      // Over their own feet, the way they run. Or the ball went to the side of the hand that has it now, and they the other way.
      const runs = e.type === 'stumble' && me.speed > 0.5;
      const x = runs ? me.vx : -rightX(foe.yaw) * foe.ballHand;
      const z = runs ? me.vz : -rightZ(foe.yaw) * foe.ballHand;
      this.way = x * rightX(m.yaw) + z * rightZ(m.yaw) < 0 ? -1 : 1;
      if (this.farFrom === 0) this.first = this.way;
      // From one side all the way to the other is a longer way.
      this.into = into * (1 + Math.max(0, -this.way * this.farFrom) * ACROSS);
      this.stays = Math.max(this.into + stays, longer);
    }
  }

  /** What of the lean goes into the other player is left out, and the rest stays. */
  private keepOff(m: Moment, pose: Pose, takes: number): void {
    const { x, z } = m.foeAt;
    const away = Math.hypot(x, z) || 1;
    const into = (pose[P.chestRoll] * x - pose[P.chestPitch] * z) / away;
    const less = Math.max(0, into + CLOSE.back) * smooth((CLOSE.from - away) / (CLOSE.from - CLOSE.to)) * takes;
    pose[P.chestRoll] -= (less * x) / away;
    pose[P.chestPitch] += (less * z) / away;
  }

  /** Lays it over a pose. */
  sway(m: Moment, pose: Pose): void {
    this.eyes = this.head = this.far = this.takes = 0;
    if (!this.on) return;
    const { fall, time: t } = this;
    const back = fall.times[2];
    const far = lerp(this.farFrom, this.way * this.strength, smooth(t / this.into)) * (1 - smooth((t - this.stays) / back)) * this.alive;
    this.far = far;
    const chest = this.chest.sway(far, fall.chest.rate, fall.chest.loose, m.dt);
    // The chest and the arms are theirs until the spring has come to rest.
    const takes = lerp(this.takesFrom, 1, smooth(t / TAKES)) * (1 - smooth((t - this.stays - back * 0.5) / (back * 1.1))) * this.alive;
    this.takes = takes;

    pose[P.shiftX] += fall.hips.shift * far;
    pose[P.hipRoll] += fall.hips.roll * far;
    const low = pose[P.crouch] + fall.hips.down * Math.abs(far);
    pose[P.crouch] = lerp(low, Math.min(low, fall.hips.lowest ?? low), Math.abs(far));
    pose[P.crouch] -= this.hop * Math.abs(far);
    if (fall.faces) pose[P.hipYaw] = lerp(pose[P.hipYaw], -fall.faces * far, Math.abs(far));
    pose[P.chestRoll] = lerp(pose[P.chestRoll], fall.chest.roll * chest, takes);
    pose[P.chestYaw] = lerp(pose[P.chestYaw], pose[P.hipYaw] - fall.chest.turn * chest, takes);
    pose[P.chestPitch] = lerp(pose[P.chestPitch], Math.max(pose[P.chestPitch], fall.chest.bow * clamp01(Math.abs(chest))), takes);
    this.keepOff(m, pose, takes);
    this.head = fall.head.tip * chest * takes;
    this.eyes = fall.head.eyes * far;
    // From one side straight to the other the arms stay out, and each of them takes over from the other one on the way.
    const across = this.farFrom * this.way < 0 ? smooth(t / TAKES) * (1 - smooth((t - this.stays) / back)) : 0;
    const arms = Math.max(clamp01(Math.abs(chest) * 1.4), across) * takes;
    // Fooled once more, they go on from where they are.
    this.round += (fall.mills ?? 0) * Math.exp(-Math.max(0, t - this.stays) / MILL.ends) * m.dt;
    for (const side of [0, 1] as const) {
      const nearer = side === 1 ? chest : -chest;
      const near = lerp(nearer > 0 ? 1 : 0, smooth(0.5 + nearer * 0.7), across);
      const to = (i: 0 | 1 | 2 | 3): number => lerp(fall.far[i], fall.near[i], near);
      let [out, up, forward] = [to(0), to(1), to(2)];
      if (fall.mills) {
        const a = this.round + ((side === 1) === this.first > 0 ? 0 : Math.PI * 0.8);
        out = MILL.out + MILL.far * Math.max(-0.2, Math.cos(a));
        up = MILL.up + MILL.far * Math.sin(a);
        forward = MILL.ahead;
      }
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
      put(A.curl, to(3));
    }
  }
}

import type { Vector3 } from 'three';
import type { GameEvent } from '../../../sim/types.ts';
import { clamp, clamp01, forwardX, forwardZ, lerp, rightX, rightZ, smooth, wrapAngle } from '../../../sim/vec.ts';
import type { Side } from '../bones.ts';
import type { Moment } from './moment.ts';
import type { Pose } from './pose.ts';
import { A, P, armAt } from './pose.ts';
import { Spring } from './spring.ts';
import type { Foot } from './stride.ts';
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
  /** The hand on the other side goes to the ground. */
  sits?: true;
  /** The feet leave their steps and go here: the one on the wrong side, and the other one. What is down stays where it came down. */
  feet?: { near: Put; far: Put };
  /** The hips turn this far to the wrong side. */
  faces?: number;
  /** The arms go round and round, this fast in radians per second. */
  mills?: number;
  /** Two hops on the foot that is down, how high in meters and how long each takes. */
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

/** Zlata: one foot goes far out against it, they lean back so far that they nearly sit, and catch themselves with one hand. */
const slide: Fall = {
  times: [0.14, 0.24, 0.32],
  hips: { shift: -0.1, roll: -0.3, down: 0.27, lowest: 0.48 },
  chest: { rate: 20, loose: 0.1, roll: -0.88, turn: -0.15, bow: 0.3 },
  head: { eyes: 0, tip: 0.2 },
  near: [0.5, 0.3, 0.05, 0.1],
  far: [0.3, -0.5, 0, 0.1],
  step: 0.34,
  sits: true,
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
  times: [0.1, 0.48, 0.22],
  hips: { shift: 0.06, roll: -0.1, down: 0.08 },
  chest: { rate: 18, loose: 0.3, roll: -0.3, turn: 0.1, bow: 0.2 },
  head: { eyes: 0.3, tip: 0.1 },
  near: [0.55, 0.12, 0.05, 0.2],
  far: [0.6, -0.02, 0, 0.2],
  feet: { near: [0.1, 0, 0, 0.15, 0], far: [-0.16, 0.42, 0.2, 0.6, 0] },
  hops: [0.1, 0.24],
};

/** Lesia: nothing is wasted, not even a mistake. The wrong step becomes a full turn, low and tight, and they are back. */
const whirl: Fall = {
  times: [0.12, 0.34, 0.2],
  hips: { shift: 0.08, roll: 0, down: 0.06 },
  chest: { rate: 20, loose: 0.1, roll: 0.26, turn: 0.1, bow: 0.3 },
  head: { eyes: 0.6, tip: 0.12 },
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
  feet: { near: [0.52, 0, 0.16, -0.55, 0.9], far: [0.42, 0, -0.16, -0.55, 0.9] },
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
const COUNTS = { from: 0.3, least: 0.4, most: 0.66 };
/** A step that was only a fake, or feet that were lost for a moment, show this much. Head and chest go, the feet and the guard stay. */
const SMALL = 0.68;
/** Only feet that are lost for longer than this, in seconds, are a real trip: then all of it shows. */
const TRIPS = 0.3;
/** So much of the chest is taken over when it is not a trip, so much of the way down the hips go, and how fast it grows into one and back, in 1/seconds. */
const GROWS = { chest: 0.78, hips: 0.6, rate: 18, back: 8 };
/** A foot that is down stays there until the body is this far past it, or so far away that the leg would not reach, in meters. It comes down this many seconds ahead of the body. */
const PLANT = { far: 0.42, reach: 0.66, ahead: 0.08, lift: 0.07 };
/** A foot in the air covers this many meters a second. On its way back into the steps it is there between the first and the last of these, in seconds. */
const PACE = { out: 7, back: 5, least: 0.17, most: 0.3, soonest: 0.1 };
/** The foot is on the ground this long before every hop, in seconds. */
const BETWEEN = 0.05;
/** From feet that are farther apart than this already, half of that in meters, the step gets shorter: legs only go so far. */
const STANCE = 0.17;
/** Whoever jumps, reaches or has the ball drops it this fast, in 1/seconds. */
const DROPS = 14;
/** Straight from one side to the other takes longer by this much of the time it takes from the middle. */
const ACROSS = 1.6;
/** All of it shows at most once in so many seconds. */
const ONCE = 1.1;
/** Faster than this, in meters per second, they have found their feet again. */
const RUNS_ON = 2;
/** The arms and the chest are taken over in this many seconds. */
const TAKES = 0.14;
/** So many seconds after the worst of it the arms are free for something else. */
const LETS_GO = 0.08;
/** An arm that goes round: where its middle is and how big the circle, in meters, and how soon it comes to rest at the end, in seconds. */
const MILL = { out: 0.12, up: 0.02, far: 0.5, ahead: 0.16, ends: 0.12 };
/** Whoever is torn out of a turn gets to the nearer end of it this fast, in 1/seconds. */
const UNTURNS = 20;
/** Closer to the other player than `from`, in meters, nobody leans into them any more. At `to` they lean `back` from them instead, in radians. */
const CLOSE = { from: 1, to: 0.65, back: 0.2 };
/** Elbows of an arm that flies off: away from the body, down, back. */
const ELBOW = [0.7, -0.5, 0.5] as const;

/** A foot that has left its steps: where it is on the court, where it was when it was lifted, and how long it is in the air. */
interface Own {
  does: 'steps' | 'goes' | 'stands' | 'back';
  /** It still has to go to its place. */
  due: boolean;
  /** It is turned the way it should be already. */
  turned: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  fromX: number;
  fromY: number;
  fromZ: number;
  time: number;
  long: number;
  high: number;
  /** How far the foot of the steps was through its swing. */
  swing: number;
}

const steps = (): Own => ({ does: 'steps', due: false, turned: false, x: 0, y: 0, z: 0, yaw: 0, fromX: 0, fromY: 0, fromZ: 0, time: 0, long: 1, high: 0, swing: 1 });
const lift = (f: Own, does: 'goes' | 'back', long: number, high: number): void => {
  Object.assign(f, { does, long, high, time: 0, fromX: f.x, fromY: f.y, fromZ: f.z });
};
const goBack = (f: Own, to: Foot): void => lift(f, 'back', clamp(Math.hypot(to.x - f.x, to.z - f.z) / PACE.back, PACE.least, PACE.most), PLANT.lift);
/** The second hop is smaller. */
const highOf = (high: number, n: number): number => (n === 0 ? 0 : n === 1 ? high : high * 0.7);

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
  /** They lost their feet: everything shows. And how much of that is there by now, 0..1. */
  private trips = false;
  private grown = 0;
  private hopped = 0;
  /** Seconds since they lost their feet. */
  private since = Infinity;
  /** When the last hop began, and how long it takes. */
  private hopFrom = 0;
  private hopLong = 1;
  private alive = 1;
  /** How far the arms have gone round, in radians. */
  private round = 0;
  /** The side they were fooled to first, if it happened again since. */
  private first = 1;
  private readonly chest = new Spring();
  private readonly turned = new Spring();
  private readonly feet: readonly [Own, Own] = [steps(), steps()];
  private readonly own = { share: 0, pitch: 0, yaw: 0, down: false };

  constructor(fall: Fall) {
    this.fall = fall;
  }

  get on(): boolean {
    const [, , back] = this.fall.times;
    return this.time < this.stays + back * 1.6 && this.alive > 0.01;
  }

  /** The arms have nothing else to do yet. */
  get flails(): boolean {
    return this.trips && this.on && this.time < this.stays + LETS_GO;
  }

  /** 0..1: how much the chest and the arms are in it. */
  get share(): number {
    return this.takes;
  }

  /** The hand that goes to the ground now. */
  get floor(): Side | null {
    return this.fall.sits && this.trips && this.on && this.time > this.into * 0.3 && this.time < this.stays ? (this.way > 0 ? 0 : 1) : null;
  }

  /** The foot that steps too far out, how far in the world, and seconds until it is down. */
  step(ground: { lunge: Side | null; lungeX: number; lungeZ: number; lungeIn: number; readonly yaw: number; readonly width: number }): void {
    const far = Math.max(0, (this.fall.step ?? 0) * this.strength - Math.max(0, ground.width - STANCE));
    ground.lunge = far > 0 && this.trips && this.on && this.time < this.stays ? (this.way > 0 ? 1 : 0) : null;
    ground.lungeX = rightX(ground.yaw) * this.way * far;
    ground.lungeZ = rightZ(ground.yaw) * this.way * far;
    ground.lungeIn = this.into - this.time;
  }

  reset(): void {
    this.time = Infinity;
    this.round = this.grown = this.hopped = 0;
    this.trips = false;
    this.eyes = this.head = this.far = this.takes = this.farFrom = this.takesFrom = 0;
    this.alive = 1;
    this.chest.reset();
  }

  /** After a cut to somewhere else. */
  cut(): void {
    this.reset();
    for (const f of this.feet) Object.assign(f, { does: 'steps', due: false });
    this.spin = 0;
    this.turned.reset();
  }

  /** Goes on with the turn. Before anything else, since everything is seen from a body that has turned. */
  turn(dt: number): number {
    const { spins } = this.fall;
    if (!spins) return 0;
    const all = -this.way * Math.PI * 2;
    if (this.trips && this.on && this.alive > 0.9 && this.time < spins) {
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
    const { hops } = this.fall;
    if (!hops || this.hopped === 0 || !this.on) return 0;
    const k = clamp01((this.time - this.hopFrom) / this.hopLong);
    return highOf(hops[0], this.hopped) * 4 * k * (1 - k) * this.alive;
  }

  /** Moves the feet that have left their steps. Comes after the steps. What is down stays where it is on the court. */
  place(m: Moment, steps: readonly [Foot, Foot]): void {
    const { fall, feet, time } = this;
    if (!fall.feet) return;
    const ends = !this.trips || this.time > this.stays || this.alive < 0.9;
    for (const side of [0, 1] as const) {
      const f = feet[side];
      const near = (side === 1) === this.way > 0;
      const [out, up, forward, , turn] = near ? fall.feet.near : fall.feet.far;
      const { swing } = steps[side];
      // The foot of the steps comes down soon: then this one has to be back in it by then, or it would slide the rest of the way.
      const soon = f.does === 'back' && swing > f.swing ? ((f.long - f.time) * (swing - f.swing)) / (1 - f.swing) : 0;
      f.swing = swing;
      f.time += Math.max(m.dt, Math.min(soon, (m.dt * f.long) / PACE.soonest));
      if (f.does === 'back' && f.time >= f.long) f.does = 'steps';
      if (ends) {
        f.due = false;
        if (f.does === 'goes' || f.does === 'stands') goBack(f, steps[side]);
        continue;
      }
      // One after the other. And only once: after that the body has run on, and the legs after it.
      if (f.due && time >= this.into * (near ? 0.25 : 0)) {
        const still = f.does === 'steps' ? 0 : f.does === 'back' ? 1 - smooth(f.time / f.long) : 1;
        const s = steps[side];
        Object.assign(f, { due: false, turned: still > 0.9, x: lerp(s.x, f.x, still), y: lerp(s.y, f.y, still), z: lerp(s.z, f.z, still) });
        lift(f, 'goes', Math.max(0.08, this.into - time), up > 0 ? 0 : PLANT.lift);
        // The body runs on meanwhile, and the foot has to overtake it.
        const far = Math.hypot(m.me.x + m.me.vx * f.long + rightX(m.yaw) * this.way * out - f.x, m.me.z + m.me.vz * f.long + rightZ(m.yaw) * this.way * out - f.z);
        f.long = Math.max(f.long, far / PACE.out);
        if (fall.hops && up === 0) this.hops(f, fall.hops);
      }
      if (f.does === 'steps' || f.does === 'back') continue;
      // Its place as seen from the body, where that will be when the foot is down.
      const left = f.does === 'goes' ? f.long - f.time + (up > 0 ? 0 : PLANT.ahead) : 0;
      const x = m.me.x + m.me.vx * left + rightX(m.yaw) * this.way * out + forwardX(m.yaw) * forward;
      const z = m.me.z + m.me.vz * left + rightZ(m.yaw) * this.way * out + forwardZ(m.yaw) * forward;
      const yaw = m.yaw - this.way * turn;
      if (f.does === 'goes') {
        const k = clamp01(f.time / f.long);
        const there = smooth(k);
        f.x = lerp(f.fromX, x, there);
        f.z = lerp(f.fromZ, z, there);
        f.y = lerp(f.fromY, up > 0 ? up + this.hop : 0, there) + f.high * 4 * k * (1 - k);
        f.yaw = yaw;
        if (k === 1) {
          f.does = 'stands';
          f.turned = true;
        }
      } else if (up > 0) {
        // This one hangs in the air and goes along.
        Object.assign(f, { x, y: up + this.hop, z, yaw });
      } else {
        // On the ball of the foot they turn on the spot.
        if (fall.spins) f.yaw = yaw;
        if (fall.hops && this.hopped < 2 && f.time >= f.long + BETWEEN) {
          lift(f, 'goes', fall.hops[1], 0);
          this.hops(f, fall.hops);
        } else if (Math.hypot(x - f.x, z - f.z) > PLANT.far || Math.hypot(m.me.x - f.x, m.me.z - f.z) > PLANT.reach) goBack(f, steps[side]);
      }
    }
  }

  /** The whole body goes up with a foot that hops. */
  private hops(f: Own, [high, long]: readonly [number, number]): void {
    this.hopped++;
    f.long = Math.max(f.long, long);
    f.high = highOf(high, this.hopped);
    this.hopFrom = this.time;
    this.hopLong = f.long;
  }

  /** Takes a foot out of its steps, `toes` is where it is seen from the body. Gives back how much, and how it is turned. */
  foot(side: Side, m: Moment, toes: Vector3): { share: number; pitch: number; yaw: number; down: boolean } {
    const { own, fall } = this;
    const f = this.feet[side];
    own.share = 0;
    if (!fall.feet || f.does === 'steps') return own;
    const put = (side === 1) === this.way > 0 ? fall.feet.near : fall.feet.far;
    const k = f.does === 'stands' ? 1 : clamp01(f.time / f.long);
    own.share = f.does === 'goes' && !f.turned ? smooth(k) : f.does === 'back' ? 1 - smooth(k) : 1;
    own.pitch = put[3];
    own.yaw = wrapAngle(f.yaw - m.yaw);
    own.down = f.does === 'stands' && put[1] === 0;
    const { x, y, z } = toes;
    m.toMe(f.x, f.y, f.z, toes);
    if (f.does === 'back') {
      toes.set(lerp(x, toes.x, own.share), lerp(y, toes.y, own.share) + f.high * 4 * k * (1 - k), lerp(z, toes.z, own.share));
    }
    toes.y += HEEL * Math.sin(Math.max(0, -own.pitch)) * own.share;
    return own;
  }

  /** Notices that it happened. Comes before the feet are moved. */
  notice(m: Moment, events: readonly GameEvent[]): void {
    const { me, foe, dt } = m;
    const [into, stays] = this.fall.times;
    this.time += dt;
    this.since += dt;
    this.grown += ((this.trips ? 1 : 0) - this.grown) * (1 - Math.exp(-dt * (this.trips ? GROWS.rate : GROWS.back)));
    const other = me.airborne || me.hasBall || me.action === 'steal' || me.action === 'jump' || me.action === 'gather' || m.view.phase !== 'live';
    this.alive += ((other ? 0 : 1) - this.alive) * (1 - Math.exp(-dt * DROPS));
    if (other) return;
    // Whoever runs again is on the way out of it.
    if (this.trips && me.action === 'free' && me.speed > RUNS_ON && !this.fall.hops) this.stays = Math.min(this.stays, Math.max(this.into, this.time));
    for (const e of events) {
      let strength = 0;
      if (e.type === 'crossover' && e.player === foe.id) strength = e.caught < COUNTS.from ? 0 : lerp(COUNTS.least, COUNTS.most, (e.caught - COUNTS.from) / (1 - COUNTS.from));
      else if (e.type === 'fooled' && e.player === me.id) strength = SMALL;
      else if (e.type === 'stumble' && e.cause === 'crossover' && e.player === me.id) strength = e.length > TRIPS ? 1 : SMALL;
      if (strength === 0) continue;
      const trips = strength === 1 && (this.since > ONCE || (this.trips && this.time < this.stays));
      const longer = trips && e.type === 'stumble' ? e.length * 0.75 : 0;
      if (this.on && this.time < this.stays && (this.trips || !trips)) {
        // One thing led to another: they only stay in it longer.
        this.stays = Math.max(this.stays, this.time + longer);
        continue;
      }
      // Fooled again on the way back: it goes on from there.
      if (!this.on) this.reset();
      this.trips = trips;
      if (trips) this.since = 0;
      this.hopped = 0;
      for (const f of this.feet) f.due = trips;
      this.farFrom = this.far;
      this.takesFrom = this.takes;
      this.time = 0;
      this.strength = trips ? 1 : Math.min(strength, SMALL);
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
    const { fall, time: t, grown } = this;
    const back = fall.times[2];
    const far = lerp(this.farFrom, this.way * this.strength, smooth(t / this.into)) * (1 - smooth((t - this.stays) / back)) * this.alive;
    this.far = far;
    const chest = this.chest.sway(far, fall.chest.rate, fall.chest.loose, m.dt);
    // The chest and the arms are theirs until the spring has come to rest.
    const takes = lerp(this.takesFrom, 1, smooth(t / TAKES)) * (1 - smooth((t - this.stays - back * 0.5) / (back * 1.1))) * this.alive;
    this.takes = takes;
    const chests = takes * lerp(GROWS.chest, 1, grown);

    pose[P.shiftX] += fall.hips.shift * far;
    pose[P.hipRoll] += fall.hips.roll * far;
    const low = pose[P.crouch] + fall.hips.down * Math.abs(far) * lerp(GROWS.hips, 1, grown);
    pose[P.crouch] = lerp(low, Math.min(low, fall.hips.lowest ?? low), Math.abs(far));
    pose[P.crouch] -= this.hop;
    if (fall.faces) pose[P.hipYaw] = lerp(pose[P.hipYaw], -fall.faces * far, Math.abs(far) * grown);
    pose[P.chestRoll] = lerp(pose[P.chestRoll], fall.chest.roll * chest, chests);
    pose[P.chestYaw] = lerp(pose[P.chestYaw], pose[P.hipYaw] - fall.chest.turn * chest, chests);
    pose[P.chestPitch] = lerp(pose[P.chestPitch], Math.max(pose[P.chestPitch], fall.chest.bow * clamp01(Math.abs(chest))), chests);
    this.keepOff(m, pose, chests);
    this.head = fall.head.tip * chest * chests;
    this.eyes = fall.head.eyes * far;
    // From one side straight to the other the arms stay out, and each of them takes over from the other one on the way.
    const across = this.farFrom * this.way < 0 ? smooth(t / TAKES) * (1 - smooth((t - this.stays) / back)) : 0;
    const arms = Math.max(clamp01(Math.abs(chest) * 1.4), across) * takes * grown;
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

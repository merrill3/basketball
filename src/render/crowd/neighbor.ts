import { Vector3 } from 'three';
import { Rng } from '../../sim/rng.ts';
import type { PlayerId } from '../../sim/types.ts';
import type { Vec3 } from '../../sim/vec.ts';
import { clamp, clamp01, lerp, smooth, wrapAngle, yawOf } from '../../sim/vec.ts';
import type { Frame } from './frame.ts';
import { Mood } from './mood.ts';
import type { Gesture, GestureName, Habit, Stance } from './poses.ts';
import { GESTURES, HABITS, STANCES } from './poses.ts';
import type { ArmPose, FootPose, Pose, Rig } from './rig.ts';
import { standingPose } from './rig.ts';
import { Spring } from './spring.ts';

/** How far a person turns to follow the ball: the share of the hips and the chest, and the limits in radians. */
const FOLLOW = { hips: 0.1, chest: 0.26, side: 1.35, up: 0.75, down: 0.45 };
/** Hands that rest on something keep the body from turning, except for this share. */
const GRIP = 0.2;
const GRIPPING: readonly Stance[] = [
  'fence',
  'fenceLow',
  'rail',
  'handlebar',
  'broom',
  'knees',
  'elbowsOnKnees',
  'caneSeated',
  'aroundFriend',
];
/** Sideways weight shift in meters, and the shortest and longest time on one leg. */
const SHIFT = { size: 0.034, shortest: 2.5, longest: 7 };
/** Seconds of quiet between two small habits. */
const HABIT = { shortest: 5, longest: 16 };
/** Share of a hop spent on the ground, bending the knees and pushing off. */
const PUSH = 0.35;
const GRAVITY = 9.8;
/** A hand that holds something joins the big gestures only this much. */
const BUSY = 0.12;
/** Share of the raised hands while everyone holds their breath. */
const HOLD = 0.35;

/** How one person stands or sits, and how they show what they feel. */
export interface Temper {
  stance: Stance;
  cheer: GestureName;
  slump: GestureName;
  gasp: GestureName;
  /** Height of the hops in meters. 0 stays on the ground. */
  hop: number;
  habit?: Habit;
  /** Hands that hold something. */
  busy?: 'right' | 'left' | 'both';
  /** Height of the seat. Without it the person stands. */
  seat?: number;
  /** Jumps up from the seat to cheer. */
  rises?: boolean;
  /** The feet hang free, as on a wall. */
  dangling?: boolean;
}

export interface NeighborOptions {
  /** Already standing in its place. */
  rig: Rig;
  temper: Temper;
  side: PlayerId;
  facing: number;
  seed: number;
}

const eye = new Vector3();

/** One neighbor: watches the ball, chats, shifts from foot to foot, and reacts. */
export class Neighbor {
  readonly mood = new Mood();
  readonly rig: Rig;
  readonly side: PlayerId;
  /** Someone next to them to chat with. */
  friend: Neighbor | null = null;
  /** A child on their shoulders, who moves along with them. */
  rider: Neighbor | null = null;

  private readonly frame: Frame;
  private readonly temper: Temper;
  private readonly facing: number;
  private readonly rng: Rng;
  private readonly pose: Pose;
  private readonly freeRight: number;
  private readonly freeLeft: number;
  private readonly bodyTurn: number;

  private clock: number;
  private readonly lookSide = new Spring();
  private readonly lookUp = new Spring();
  private readonly weight = new Spring();
  private readonly habit = new Spring();
  private readonly mouth = new Spring();
  private readonly rise = new Spring();
  private hopTime = 0;
  private leg = 1;
  private shiftAt = 0;
  private habitAt = 0;
  private habitUntil = 0;
  private chatUntil = 0;
  private talking = false;

  constructor(o: NeighborOptions) {
    this.rig = o.rig;
    this.frame = o.rig.frame;
    this.temper = o.temper;
    this.side = o.side;
    this.facing = o.facing;
    this.rng = new Rng(o.seed);
    this.pose = standingPose(o.rig.frame);
    this.freeRight = o.temper.busy === 'right' || o.temper.busy === 'both' ? BUSY : 1;
    this.freeLeft = o.temper.busy === 'left' || o.temper.busy === 'both' ? BUSY : 1;
    this.bodyTurn = GRIPPING.includes(o.temper.stance) ? GRIP : 1;
    // Everyone starts at another moment, so no two people move in step.
    this.clock = this.rng.range(20, 60);
    this.shiftAt = this.clock + this.rng.range(0, SHIFT.longest);
    this.habitAt = this.clock + this.rng.range(0, HABIT.longest);
  }

  /** Turns to the friend for a while. One talks, the other listens. */
  chat(seconds: number, talking: boolean): void {
    this.chatUntil = this.clock + seconds;
    this.talking = talking;
  }

  get chatting(): boolean {
    return this.clock < this.chatUntil && this.friend !== null;
  }

  update(dt: number, ball: Vec3): void {
    const { pose: p, mood } = this;
    this.clock += dt;
    const t = this.clock;
    mood.advance(dt);
    const cheer = mood.level('cheer');
    const slump = mood.level('slump');
    const gasp = mood.level('gasp');

    this.look(dt, ball, slump);
    this.gesture();
    this.moveHands(dt, t);
    this.shiftWeight(dt, t);
    this.place(dt, t, cheer);

    p.lean += Math.sin(t * 1.7) * 0.012 + mood.level('tense') * 0.07;
    p.headTurn += Math.sin(t * 6.5) * 0.22 * slump + Math.sin(t * 4) * 0.08 * gasp;
    const talk = this.chatting && this.talking ? Math.abs(Math.sin(t * 9) * Math.sin(t * 2.3)) * 0.4 : 0;
    p.mouth = this.mouth.follow(Math.min(1, cheer * 0.95 + gasp * 0.8 + talk), 18, dt);
    p.frown = Math.min(1, slump * 1.2 + gasp + mood.level('tense') * 0.45);

    this.rig.apply(p);
    if (this.rider) {
      this.rider.rig.root.copy(this.rig.shoulders);
      this.rider.update(dt, ball);
    }
  }

  /** Head, shoulders and hips follow the ball, or the friend during a chat. */
  private look(dt: number, ball: Vec3, slump: number): void {
    const { pose: p } = this;
    eye.setFromMatrixPosition(this.rig.head);
    let { x, y, z } = ball;
    if (this.chatting) {
      const e = this.friend!.rig.head.elements;
      x = e[12]!;
      y = e[13]! + 0.1;
      z = e[14]!;
    }
    const dx = x - eye.x;
    const dz = z - eye.z;
    const side = clamp(wrapAngle(yawOf(dx, dz) - this.facing), -FOLLOW.side, FOLLOW.side);
    const up = clamp(Math.atan2(y - eye.y - 0.1, Math.hypot(dx, dz)), -FOLLOW.down, FOLLOW.up);
    const interest = 1 - 0.65 * slump;
    const turn = this.lookSide.follow(side * interest, 9, dt);
    const raise = this.lookUp.follow(up * interest, 9, dt);
    p.hipTurn = turn * FOLLOW.hips * this.bodyTurn;
    p.turn = turn * FOLLOW.chest * this.bodyTurn;
    p.headTurn = turn - p.hipTurn - p.turn;
    p.headNod = -raise * 0.85;
    p.lean = -raise * 0.15;
  }

  /** Mixes the quiet stance with the gestures of everything they feel. */
  private gesture(): void {
    const { pose: p, mood, temper } = this;
    const cheer = mood.level('cheer');
    const clap = mood.level('clap');
    const slump = mood.level('slump');
    const gasp = mood.level('gasp');
    const hold = mood.level('tense') * HOLD;
    // When one feeling hands over to the next, both count for a moment.
    const total = cheer + clap + slump + gasp + hold;
    const share = 1 / Math.max(1, total);
    const busy = Math.min(1, total);

    const stance = STANCES[temper.stance];
    p.lean += stance.lean * (1 - busy);
    p.headNod += stance.nod * (1 - busy);
    setArm(p.right, stance.right, 1 - busy * this.freeRight);
    setArm(p.left, stance.left, 1 - busy * this.freeLeft);
    this.add(GESTURES[temper.cheer], cheer * share);
    this.add(GESTURES.clap, clap * share);
    this.add(GESTURES[temper.slump], slump * share);
    this.add(GESTURES[temper.gasp], gasp * share);
    this.add(GESTURES.hold, hold * share);
  }

  private add(g: Gesture, level: number): void {
    if (level < 0.001) return;
    const { pose: p } = this;
    p.lean += g.lean * level;
    p.headNod += g.nod * level;
    addArm(p.right, g.right, level * this.freeRight);
    addArm(p.left, g.left, level * this.freeLeft);
  }

  /** Waving, clapping, and small habits with a free hand. */
  private moveHands(dt: number, t: number): void {
    const { pose: p, mood, temper, rng } = this;
    const cheer = mood.level('cheer');
    const claps = temper.cheer === 'clap' || temper.cheer === 'clapHigh';
    const wave = claps ? 0 : 0.13 * cheer;
    const beat = (0.21 + 0.21 * Math.sin(t * 25)) * (mood.level('clap') + (claps ? cheer : 0));
    p.right.swing += Math.sin(t * 9) * wave * this.freeRight;
    p.left.swing += Math.sin(t * 9 + 0.9) * wave * this.freeLeft;
    p.right.twist -= beat * this.freeRight;
    p.left.twist -= beat * this.freeLeft;

    if (t > this.habitAt) {
      this.habitUntil = t + rng.range(1, 2.4);
      this.habitAt = this.habitUntil + rng.range(HABIT.shortest, HABIT.longest);
    }
    const talks = this.chatting && this.talking;
    const active = talks || (temper.habit !== undefined && t < this.habitUntil);
    const level = this.habit.follow(active && mood.calm ? 1 : 0, 7, dt);
    if (level < 0.002 || temper.busy === 'both') return;
    const arm = temper.busy === 'right' && talks ? p.left : p.right;
    const habit = HABITS[talks ? 'talk' : (temper.habit ?? 'talk')];
    arm.swing = lerp(arm.swing, habit.swing, level);
    arm.out = lerp(arm.out, habit.out, level);
    arm.twist = lerp(arm.twist, habit.twist, level);
    arm.bend = lerp(arm.bend, habit.bend + (talks ? Math.sin(t * 5) * 0.3 : 0), level);
  }

  /** From one leg to the other, every few seconds. */
  private shiftWeight(dt: number, t: number): void {
    const { pose: p, rng } = this;
    if (t > this.shiftAt) {
      this.leg = -Math.sign(this.leg) * rng.range(0.5, 1);
      this.shiftAt = t + rng.range(SHIFT.shortest, SHIFT.longest);
    }
    const side = this.weight.follow(this.leg, 2.6, dt);
    p.hipX = side * SHIFT.size * this.frame.size * (this.temper.seat === undefined ? 1 : 0.35);
    p.hipTip = -side * 0.05;
    p.tip = side * 0.075;
    p.headTip = -side * 0.05 + Math.sin(t * 0.53) * 0.04;
  }

  /** Puts the hips and feet where standing, sitting or hopping needs them. */
  private place(dt: number, t: number, cheer: number): void {
    const { pose: p, temper, frame: f } = this;
    let hop = 0;
    if (temper.hop > 0 && cheer > 0.02) {
      const flight = Math.sqrt((8 * temper.hop) / GRAVITY);
      this.hopTime += (dt * (1 - PUSH)) / flight;
      hop = hopHeight(this.hopTime % 1) * temper.hop * cheer;
    } else {
      this.hopTime = 0;
    }
    const lift = Math.max(0, hop);
    p.hipY = hop - 0.012 * f.size;
    p.hipZ = 0;
    placeFoot(p.footR, f.hipX * 1.15, lift, 0);
    placeFoot(p.footL, -f.hipX * 1.15, lift, 0);
    if (temper.seat !== undefined) this.sit(dt, t, temper.seat, hop, cheer);
  }

  /** On a seat, or on the way up from it. Then the feet stay in front, and the hips move over them. */
  private sit(dt: number, t: number, seat: number, hop: number, cheer: number): void {
    const { pose: p, temper, frame: f } = this;
    const wantsUp = temper.rises && cheer > 0.35;
    const rise = this.rise.follow(wantsUp ? 1 : 0, wantsUp ? 9 : 5, dt);
    const up = smooth(rise);
    const thigh = f.hipY - f.kneeY;
    const lift = Math.max(0, hop);
    p.hipY = lerp(seat + 0.09 * f.size - f.hipY + lift * 0.4, hop, up);
    p.hipZ = -thigh * 0.9 * up;
    p.lean += Math.sin(Math.PI * clamp01(rise)) * 0.35;
    p.knees = 0.28;
    if (temper.dangling) {
      const height = seat - (f.kneeY - f.ankleY) - 0.03;
      const kick = Math.sin(t * 2.6);
      placeFoot(p.footR, f.hipX * 1.35, height + kick * 0.02, -thigh - kick * 0.07);
      placeFoot(p.footL, -f.hipX * 1.35, height - kick * 0.02, -thigh + kick * 0.07);
      p.footR.point = p.footL.point = 0.35;
    } else {
      placeFoot(p.footR, f.hipX * 1.35, lift * up, -thigh);
      placeFoot(p.footL, -f.hipX * 1.35, lift * up, -thigh);
    }
  }
}

/** One hop: down and up again on the ground, then a flight. The speed never jumps. */
function hopHeight(phase: number): number {
  if (phase < PUSH) {
    const depth = (4 * PUSH) / (Math.PI * (1 - PUSH));
    return -depth * Math.sin((Math.PI * phase) / PUSH);
  }
  const flight = (phase - PUSH) / (1 - PUSH);
  return 4 * flight * (1 - flight);
}

function placeFoot(foot: FootPose, x: number, y: number, z: number): void {
  foot.x = x;
  foot.y = y;
  foot.z = z;
  // Toes point down in the air.
  foot.point = Math.min(0.7, y * 5);
}

function setArm(out: ArmPose, a: ArmPose, k: number): void {
  out.swing = a.swing * k;
  out.out = a.out * k;
  out.twist = a.twist * k;
  out.bend = a.bend * k;
}

function addArm(out: ArmPose, a: ArmPose, k: number): void {
  out.swing += a.swing * k;
  out.out += a.out * k;
  out.twist += a.twist * k;
  out.bend += a.bend * k;
}

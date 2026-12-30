import { Vector3 } from 'three';
import { FINISH, DRIBBLE, SHOT } from '../../../config.ts';
import { clamp, clamp01, forwardX, forwardZ, lerp, rightX, rightZ, smooth, wrapAngle } from '../../../sim/vec.ts';
import type { Cross, Form } from '../../../sim/types.ts';
import type { Side } from '../bones.ts';
import type { Moment } from './moment.ts';
import { Moment as Seen } from './moment.ts';
import type { Mood } from './mood.ts';
import type { Pose, Stances } from './pose.ts';
import { A, L, P, POSE_SIZE, armAt, blend, legAt } from './pose.ts';
import { settle, sway } from './spring.ts';
import { STANCES } from './stances.ts';
import type { Stride } from './stride.ts';
import type { Style } from './style.ts';

/** How fast the body changes from one stance to the next, in 1/seconds. */
const RATE = { calm: 8, move: 14, quick: 24, snap: 26, jump: 46 };
/** The spring runs this far behind a moving target, so jumps are read this far ahead. */
const JUMP_LEAD = 2 / RATE.jump;

/**
 * Nothing in a body arrives at the same time. The hips go first, the chest follows,
 * and the arms come last and swing a little past where they are going.
 */
const PARTS = [
  { from: P.crouch, to: P.chestYaw, quick: 1.25, loose: 0 },
  { from: P.chestYaw, to: P.feetWidth, quick: 1, loose: 0.22 },
  { from: P.feetWidth, to: armAt(0), quick: 1.25, loose: 0 },
  { from: armAt(0), to: legAt(0), quick: 0.85, loose: 0.42 },
  { from: legAt(0), to: POSE_SIZE, quick: 1, loose: 0 },
];

/** How far the chest turns toward a loose ball or a pass, in radians. */
const CATCH = { most: 0.75 };

/** Someone who stands right in front of the one who falls holds them up: this much of the lean is left, and the knees take over, in meters. */
const HELD_UP = { near: 0.8, far: 1.5, lean: 0.22, knees: 0.1 };

/** A stumble at its worst: lean in radians, how far the hips are carried off the feet, and how deep they sink. It is over this many seconds before the end. */
/**
 * With the back to somebody: every push goes through the back while the ball goes down. The hips go toward them by this
 * many meters, the chest by so many radians, and the knees stretch by so many meters, once they have leaned this long.
 */
const LEAN = { hips: 0.1, chest: 0.2, knees: 0.06, after: 0.12 };
/** Sitting down where nobody is any more: down by this share of the time, and back up from this one on. */
const SIT = { down: 0.3, up: 0.6 };
const FALL = { lean: 0.8, shift: 0.17, drop: 0.1, over: 0.12 };

/** A guard gets into the deep stance over these last meters to the ball handler: all of it at `deep`, none at `loose`. */
const DEPTH = { deep: 1.5, loose: 3.4 };
/**
 * Nobody slides this fast for long: after a few shuffles the hips open and the legs run, the chest and the eyes stay
 * with the ball handler. Sideways speeds in m/s from which that counts and below which the hips square up again,
 * seconds until it happens, how fast in 1/seconds, and how much of a run trunk and arms take over.
 */
const OPEN = { from: 3.5, stay: 2.7, after: 0.24, rate: 11, trunk: 0.62, arms: 0.45 };
/** Whoever reaches for a ball below this height, in meters, goes down for it: over so many meters this much deeper and more bent. */
const LOW_BALL = { from: 1, over: 0.7, crouch: 0.12, bend: 0.4 };
/** A slide leans into the way it goes, in radians at full pace, and the hand on that side reaches ahead, in meters. */
const INTO = { hips: 0.05, chest: 0.08, hand: 0.12, pace: 2.6 };
/**
 * Hands up: the arms go first and fast, and are up after about 0.2 s. The hand toward the ball leads by this share of the way.
 * Once up they are not stiff: in meters, how far they go along with the ball to the side, and how much every step shakes them.
 */
const HANDS_UP = { quick: 1.75, loose: 0.2, lead: 0.3, along: 0.13, step: 0.05, roll: 0.05 };
/** Numbers in a pose that belong to one arm. */
const ARM = legAt(0) - armAt(1);
/**
 * Arms out wide: sliding to a side, that arm goes out ahead of the body and lower by so many meters, and the other one comes in a little.
 * The hands never hang still: they feel for the ball by this much, so many times a second.
 */
const WIDE = { ahead: 0.05, lower: 0.12, back: 0.08, pace: 2.6, feel: 0.035, rate: 1.9 };
/** One arm goes up in front of a shooter this close, this fast, and stays up this long after the ball has left. Meters, 1/seconds, seconds. */
const RAISE = { from: 2.3, to: 3, rate: 13, after: 0.4 };
/** This close to a shooter the arm goes up beside the own head, seen from the shoulder in meters, and this share of the chest's lean is gone. */
const CLOSE = { from: 0.7, to: 1.3, forward: 0.02, up: 0.56, upright: 0.7 };

/** A dribbler is wide awake with the defender this close, and at ease this far away, in meters. */
const ALERT = { full: 2.4, none: 4.6 };
/** The off arm keeps a defender away: this far from the shoulder, up to this far around to the side and across, in meters and radians. */
const BAR = { far: 0.37, aside: 1.5, across: 0.35 };
/** After a crossover a dribbler stays down for this many seconds, by this share. */
const STAY_LOW = { time: 0.32, share: 0.75 };
const CROSSES = { front: STANCES.cross, between: STANCES.between, behind: STANCES.behind };
const MOVES = { spin: STANCES.spin, stepBack: STANCES.stepBack, hesitation: STANCES.hesitate };
type Moves = keyof typeof MOVES;
/** Playing with the ball, the body goes down into the change of hands before the ball does, by this share, and comes back up from this point on. */
const PLAY = { before: 0.55, up: 0.7 };
const isCross = (kind: string | null): kind is Cross => kind !== null && kind in CROSSES;
const isMove = (action: string): action is Moves => action in MOVES;

type Track = readonly (readonly [time: number, stance: Stances])[];
/** Jumps, by shotProgress: 1 is the top. The body is longest exactly there. */
const JUMPER: Track = [
  [0.21, STANCES.dip],
  [0.5, STANCES.rise],
  [0.72, STANCES.rise],
  [1, STANCES.peak],
  [1.06, STANCES.peak],
  [1.42, STANCES.late],
];
/** After the release, in seconds: the hand that only steadied the ball does not stay up. */
const RELEASED: Track = [
  [0.13, STANCES.followThrough],
  [0.45, STANCES.watchIt],
];
/**
 * Nobody shoots the same way every time. Off a run the feet get ahead and the body leans back against it: radians and meters
 * at this speed in m/s. With a defender this near, in meters, the trunk falls away from the hands, and the knee on the side of the ball comes up.
 */
const PULL_UP = { from: 1.6, full: 5, lean: 0.2, hips: 0.13 };
const FADE = { near: 1.05, far: 1.55, chest: 0.21, hips: 0.1, knee: STANCES.fade };
/** Up and down again without a jump, by the share of the time it takes. */
const FAKE: Track = [
  [0, STANCES.dip],
  [0.36, STANCES.show],
  [0.68, STANCES.show],
  [1, STANCES.secure],
];
const LAYUP: Track = [
  [0.14, STANCES.gather],
  [0.55, STANCES.layup],
  [1, STANCES.layup],
  [1.3, STANCES.laidUp],
  [1.65, STANCES.drop],
];
const ROLL: Track = [
  [0.14, STANCES.gather],
  [0.5, STANCES.roll],
  [0.95, STANCES.layup],
  [1.05, STANCES.layup],
  [1.35, STANCES.laidUp],
  [1.65, STANCES.drop],
];
const POWER: Track = [
  [0.16, STANCES.dip],
  [0.42, STANCES.power],
  [1, STANCES.power],
  [1.3, STANCES.laidUp],
  [1.65, STANCES.drop],
];
const FLOATER: Track = [
  [0.12, STANCES.gather],
  [0.55, STANCES.float],
  [1.1, STANCES.float],
  [1.5, STANCES.floated],
  [1.85, STANCES.drop],
];
const REVERSE: Track = [
  [0.14, STANCES.gather],
  [0.5, STANCES.under],
  [0.72, STANCES.under],
  [0.98, STANCES.reverse],
  [1.15, STANCES.reverse],
  [1.65, STANCES.drop],
];
const ONE: Track = [
  [0.13, STANCES.gather],
  [0.42, STANCES.soar],
  [0.68, STANCES.soar],
  [0.98, STANCES.slam],
];
const TWO: Track = [
  [0.13, STANCES.gather],
  [0.42, STANCES.soarTwo],
  [0.68, STANCES.soarTwo],
  [0.98, STANCES.slamTwo],
];
const MILL: Track = [
  [0.1, STANCES.gather],
  [0.36, STANCES.wind],
  [0.52, STANCES.wind],
  [0.7, STANCES.soar],
  [0.98, STANCES.slam],
];
const TOMAHAWK: Track = [
  [0.12, STANCES.gather],
  [0.42, STANCES.cocked],
  [0.74, STANCES.cocked],
  [0.98, STANCES.slam],
];
const BEHIND: Track = [
  [0.13, STANCES.gather],
  [0.42, STANCES.tuck],
  [0.66, STANCES.overBack],
  [0.98, STANCES.slamBack],
];
const AROUND: Track = [
  [0.12, STANCES.gather],
  [0.36, STANCES.tuck],
  [0.56, STANCES.tuck],
  [0.78, STANCES.soar],
  [0.98, STANCES.slam],
];
const HOOK: Track = [
  [0.16, STANCES.hookStep],
  [0.44, STANCES.hookReach],
  [0.92, STANCES.hookOver],
  [1.15, STANCES.hookOver],
  [1.6, STANCES.drop],
];
const FINISHES: Record<Exclude<Form, 'jumper'>, Track> = { lay: LAYUP, roll: ROLL, power: POWER, floater: FLOATER, euro: LAYUP, reverse: REVERSE, hook: HOOK, one: ONE, two: TWO, mill: MILL, tomahawk: TOMAHAWK, behind: BEHIND, around: AROUND };
/**
 * Holding on to the ring: speed in m/s from which the swing grows, how far the body swings in radians, seconds for once
 * there and back, the legs a moment later and farther, and how long it goes on without holding on.
 */
const SWING = { from: 1.5, least: 0.2, most: 0.95, period: 2.2, late: 0.08, legs: 1.3, grip: 20, drop: 7 };
/** After a dunk: hanging on the ring, then arms down for the landing. */
const DUNKED: Track = [
  [1, STANCES.slam],
  [1.15, STANCES.hang],
  [1.6, STANCES.hang],
  [1.85, STANCES.drop],
];
const DUNKED_TWO: Track = [
  [1, STANCES.slamTwo],
  [1.15, STANCES.hangTwo],
  [1.6, STANCES.hangTwo],
  [1.85, STANCES.drop],
];
/** With the back to the ring: hanging from hands behind the head. */
const DUNKED_BEHIND: Track = [
  [1, STANCES.slamBack],
  [1.15, STANCES.hangBack],
  [1.6, STANCES.hangBack],
  [1.85, STANCES.drop],
];
const AFTER_DUNK: Partial<Record<Form, Track>> = { two: DUNKED_TWO, behind: DUNKED_BEHIND };
/** Jumps without the ball, by seconds since the feet left the ground. */
const BLOCK: Track = [
  [-0.03, STANCES.load],
  [0.17, STANCES.block],
  [0.55, STANCES.block],
  [0.83, STANCES.drop],
];
/** The same for a goalkeeper: everything goes apart, and stays that way until late. */
const STAR: Track = [
  [-0.03, STANCES.load],
  [0.15, STANCES.star],
  [0.56, STANCES.star],
  [0.83, STANCES.drop],
];
/** Only the arms, in a jump out of raised hands: they are up already, and stay there until the ball is past. */
const FROM_HANDS_UP: Track = [
  [0, STANCES.handsUp],
  [0.14, STANCES.aloft],
  [0.44, STANCES.aloft],
  [0.6, STANCES.apart],
  [0.83, STANCES.drop],
];
const REBOUND: Track = [
  [-0.03, STANCES.load],
  [0.15, STANCES.rebound],
  [0.47, STANCES.rebound],
  [0.69, STANCES.drop],
];
/**
 * The legs throw the body up: over these last seconds before a jump they stretch evenly faster, until the hips have
 * the speed of the jump, at most this far up on the toes, in meters. How fast the body gets longer after that, in 1/seconds.
 */
const PUSH = { time: 0.1, toes: 0.06, stretch: 12 };

const low: Pose = new Float64Array(POSE_SIZE);
const against = new Vector3();

function follow(pose: Pose, track: Track, time: number, hand: Side): void {
  pose.set(track[0][1][hand]);
  for (let i = 0; i + 1 < track.length && time > track[i][0]; i++) {
    const [from, a] = track[i];
    const [to, b] = track[i + 1];
    pose.set(a[hand]);
    blend(pose, b[hand], smooth((time - from) / (to - from)));
  }
}

/** Decides how the body is held right now and moves it there. */
export class Posture {
  readonly pose: Pose = STANCES.stand[1].slice();
  /** 1 while sliding in front of the ball handler. */
  guard = 0;
  /** 1 when a guard has opened the hips and runs beside the ball handler, and for how long they have been that fast. */
  open = 0;
  private rushing = 0;
  /** 1 while one arm is up in front of a shooter, with the feet on the ground. */
  raised = 0;
  private sinceRelease = 9;
  /** 0..1: how close a dribbler feels the defender, and 1..0 in the moments after a crossover. */
  alert = 0;
  private stays = 0;
  /** 1 while the shooting hand stays up after a jump shot, and seconds since the ball left it. */
  held = 0;
  private sinceShot = 0;
  /** 0..1: how much of a pull-up and of a fadeaway this jump shot is, and which way the run went, in the world. */
  private pull = 0;
  private fades = 0;
  /** The knees bend for a jump shot, and the run into it has been seen. */
  private loading = false;
  private runX = 0;
  private runZ = 0;

  /** This jump goes off one foot. */
  offOne = false;
  /** Speed at the start of a dunk, 0..1. */
  private arrival = 0;
  /** 0..1: how much the body hangs on the ring, and for how many seconds it has. */
  private holds = 0;
  private swung = 0;

  private readonly style: Style;
  private readonly aim: Pose = this.pose.slice();
  private readonly speeds: Pose = new Float64Array(this.pose.length);
  private backward = false;
  /** 0..1: how far a jumper has rolled up onto the toes, and how much bend the legs still had when the push began and ended. */
  toes = 0;
  spring = 0;
  private from = 0;
  private pushing = false;
  /** Way the body falls in a stumble, in the world. */
  private fallX = 0;
  private fallZ = 0;
  private falling = false;

  constructor(style: Style) {
    this.style = style;
  }

  reset(): void {
    this.pose.set(STANCES.stand[1]);
    this.speeds.fill(0);
    this.pull = this.fades = this.holds = this.swung = 0;
    this.loading = false;
  }

  update(m: Moment, stride: Stride, mood: Mood): void {
    if (m.dt <= 0) return;
    const { aim } = this;
    const { me } = m;
    this.guard += (this.wantGuard(m) - this.guard) * (1 - Math.exp(-m.dt * 9));
    const aside = Math.abs(m.velocity.x + m.want.x) / 2;
    if (this.guard < 0.2 || aside < OPEN.stay) this.rushing = 0;
    else if (aside > OPEN.from || this.rushing > OPEN.after) this.rushing += m.dt;
    this.open += ((this.rushing > OPEN.after ? 1 : 0) - this.open) * (1 - Math.exp(-m.dt * OPEN.rate));
    this.raised += (this.wantArm(m) - this.raised) * (1 - Math.exp(-m.dt * RAISE.rate));
    const near = m.view.phase === 'live' ? 1 - smooth((Seen.flat(m.foeAt) - ALERT.full) / (ALERT.none - ALERT.full)) : 0;
    this.alert += (near - this.alert) * (1 - Math.exp(-m.dt * 6));
    this.stays = me.action === 'crossover' ? 1 : Math.max(0, this.stays - m.dt / STAY_LOW.time);
    // Once the hands let go the body swings no farther, and the legs come down under it.
    if (me.hang > 0) this.swung = this.holds < 0.01 ? m.dt : this.swung + m.dt;
    const hangs = me.hang > 0 ? 1 : 0;
    this.holds += (hangs - this.holds) * (1 - Math.exp(-m.dt * (hangs ? SWING.grip : SWING.drop)));
    if (me.action !== 'gather') this.loading = false;
    if (me.shotKind === 'dunk' && !me.airborne) this.arrival = clamp01((me.speed - SWING.from) / (m.units.sprint - SWING.from));
    this.sinceShot = me.shotKind !== null && !me.released ? 0 : this.sinceShot + m.dt;
    const hand: Side = me.ballHand > 0 ? 1 : 0;
    let rate = RATE.move;
    if (me.action !== 'stumble') this.falling = false;

    if (me.action === 'gather' || me.airborne) {
      this.jump(m, hand, stride.knee);
      rate = RATE.jump;
    } else if (me.action === 'steal') {
      aim.set(STANCES.reach[m.near]);
      // Down to a ball near the floor.
      const low = clamp01((LOW_BALL.from - m.ball.y) / LOW_BALL.over);
      aim[P.crouch] += LOW_BALL.crouch * low;
      aim[P.hipPitch] += LOW_BALL.bend * low;
      rate = RATE.quick;
    } else if (me.sits) {
      this.sitDown(m, hand);
      rate = RATE.quick;
    } else if (me.action === 'stumble') {
      this.topple(m);
      rate = RATE.quick;
    } else if (me.action === 'fake') {
      follow(aim, FAKE, (me.actionTime + JUMP_LEAD) / me.actionLength, hand);
      rate = RATE.jump;
    } else {
      this.move(m, stride, hand);
      const { style } = this;
      aim[P.crouch] += style.low * clamp01(aim[P.crouch] / 0.1);
      aim[P.chestPitch] += style.slouch;
      aim[P.feetWidth] += style.wide;
      rate = me.action === 'crossover' || me.action === 'shoulder' || isMove(me.action) || me.flourish || me.coming || me.hands > 0 ? RATE.snap : RATE.move;
      if (mood.apply(aim, m)) rate = RATE.calm;
    }
    const deep = this.pose[P.crouch];
    const sinking = this.speeds[P.crouch];
    if (rate === RATE.jump) settle(this.pose, this.speeds, aim, rate, m.dt);
    else {
      for (const { from, to, quick, loose } of PARTS) {
        const raises = from === armAt(0) && me.hands > 0;
        if (raises) sway(this.pose, this.speeds, aim, rate * HANDS_UP.quick, HANDS_UP.loose, m.dt, from, to);
        else if (loose > 0) sway(this.pose, this.speeds, aim, rate * quick * this.style.quick, Math.min(0.6, loose * this.style.loose), m.dt, from, to);
        else settle(this.pose, this.speeds, aim, rate * quick * this.style.quick, m.dt, from, to);
      }
    }
    this.push(m, deep, sinking);
  }

  /** Takes the hips over from the spring for a jump: they go up with the push of the legs and stay long in the air. */
  private push(m: Moment, deep: number, sinking: number): void {
    const { pose, speeds } = this;
    const { me } = m;
    const speed = me.shotKind === 'dunk' ? m.units.dunkJump : m.units.jump;
    if (me.action === 'gather') {
      const time = Math.min(me.actionLength, PUSH.time);
      const t = me.actionTime - me.actionLength + time;
      if (t < 0) return;
      if (!this.pushing) this.from = deep;
      this.pushing = true;
      pose[P.crouch] = Math.max(-PUSH.toes, this.from - (speed * t * t) / (2 * time));
      speeds[P.crouch] = 0;
      this.spring = Math.max(0, pose[P.crouch]);
      this.toes = smooth(t / time) * (1 - clamp01(this.spring / 0.2));
      return;
    }
    if (me.airborne) {
      if (this.toes === 0 && !this.pushing && m.inAir < 0.03) this.spring = Math.max(0, deep);
      pose[P.crouch] = deep;
      speeds[P.crouch] = this.pushing ? 0 : sinking;
      settle(pose, speeds, this.aim, PUSH.stretch, m.dt, P.crouch, P.crouch + 1);
    } else this.toes = 0;
    this.pushing = false;
  }

  /** On defense, near the ball and not chasing it at full speed. */
  private wantGuard(m: Moment): number {
    const { me, foe, view } = m;
    if (view.phase !== 'live' || view.ball.owner !== foe.id || me.airborne) return 0;
    const near = 1 - smooth((Seen.flat(m.foeAt) - 3) / 2.2);
    const chasing = me.sprinting ? 0.75 : 0;
    const forward = clamp01((-m.velocity.z - 2.4) / 1.6) * 0.6;
    return near * (1 - Math.max(chasing, forward));
  }

  /** The other one is shooting right here: a hand in the face, even without a jump. */
  private wantArm(m: Moment): number {
    const { me, foe, view } = m;
    const shot = view.ball.shot;
    const theirs = foe.shotKind !== null || (shot !== null && shot.shooter === foe.id && !shot.touchedFloor);
    this.sinceRelease = foe.shotKind !== null && !foe.released ? 0 : theirs ? this.sinceRelease + m.dt : 9;
    if (me.airborne || view.phase !== 'live' || this.sinceRelease > RAISE.after) return 0;
    return 1 - smooth((Seen.flat(m.foeAt) - RAISE.from) / (RAISE.to - RAISE.from));
  }

  /** Standing, dribbling, guarding and running, and everything between them. */
  private move(m: Moment, stride: Stride, hand: Side): void {
    const { aim, guard } = this;
    const { me, view } = m;
    const pace = clamp01((stride.pace - 0.4) / (m.units.run * 0.8));
    const rush = clamp01((stride.pace - m.units.run * 0.98) / (m.units.sprint * 0.92 - m.units.run));

    if (me.hasBall) {
      aim.set((me.dribbling ? STANCES.loose : STANCES.secure)[hand]);
      if (me.dribbling) blend(aim, STANCES.dribble[hand], this.alert);
      blend(aim, STANCES.drive[hand], pace);
      if (me.dribbling) this.protect(m, hand, (1 - rush) * (1 - me.post));
      if (me.dribbling && me.action === 'free') this.play(m, hand);
      if (me.action === 'crossover') blend(aim, CROSSES[me.cross][hand], 0.9);
      else if (isMove(me.action)) blend(aim, MOVES[me.action][hand], 0.92);
      else if (me.action === 'shoulder') blend(aim, STANCES.shoulder[hand], 0.95);
      else if (this.stays > 0) {
        const low = STAY_LOW.share * smooth(this.stays);
        for (const i of [P.crouch, P.hipPitch, P.chestPitch]) aim[i] = lerp(aim[i], Math.max(aim[i], STANCES.cross[hand][i]), low);
      }
    } else {
      aim.set(STANCES.stand[hand]);
      if (view.phase === 'live' || view.phase === 'check') blend(aim, STANCES.ready[hand], 0.8);
      const watching = view.ball.owner === null ? this.held : 0;
      blend(aim, STANCES.jog[hand], pace);
      if (watching > 0) {
        follow(low, RELEASED, this.sinceShot, hand);
        blend(aim, low, watching);
      }
    }
    const stand = 1 - pace;
    const hips = aim[P.hipPitch];
    blend(aim, STANCES.sprint[hand], rush * (me.hasBall ? 0.55 : 1));
    const deep = 1 - smooth((Seen.flat(m.foeAt) - DEPTH.deep) / (DEPTH.loose - DEPTH.deep));
    low.set(STANCES.wait[m.near]);
    blend(low, STANCES.guard[m.near], deep);
    if (this.style.keeps) blend(low, STANCES.goal[m.near], 1 - deep * 0.45);
    this.leanInto(m, low);
    for (let i = 0; i < aim.length; i++) {
      const runs = i < armAt(0) ? OPEN.trunk : i < legAt(0) ? OPEN.arms : 0;
      aim[i] = lerp(aim[i], low[i], guard * (1 - this.open * runs));
    }
    if (me.hands > 0) this.raiseHands(m, stride);
    // Hands that are up already do not change over for a shot.
    const up = Math.max(this.raised * (1 - rush), me.hands * me.high);
    blend(aim, STANCES.contest[m.near], this.raised * (1 - rush) * (1 - me.hands));
    // Right in front of a chest there is only room for a trunk and an arm that go straight up.
    const close = up * (1 - smooth((Seen.flat(m.foeAt) - CLOSE.from) / (CLOSE.to - CLOSE.from)));
    const arm = armAt(m.near);
    aim[arm + A.forward] = lerp(aim[arm + A.forward], CLOSE.forward, close);
    aim[arm + A.up] = lerp(aim[arm + A.up], CLOSE.up, close);
    aim[P.chestPitch] *= 1 - CLOSE.upright * close;
    if (me.winded) blend(aim, STANCES.winded[hand], stand * (1 - guard) * (me.hasBall ? 0 : 1));

    this.turnHips(m, pace, hips);
    if (me.hasBall && me.post > 0) this.backInto(m, hand);
    this.faceTheBall(m);
  }

  /** The back on somebody, the ball on the far side, and a push with every bounce. */
  private backInto(m: Moment, hand: Side): void {
    const { aim } = this;
    const { me } = m;
    low.set(STANCES.posted[hand]);
    const push = Math.sin(Math.PI * me.ballDown) ** 2 * smooth(me.leaned / LEAN.after);
    low[P.shiftZ] += LEAN.hips * push;
    low[P.chestPitch] -= LEAN.chest * push;
    low[P.crouch] -= LEAN.knees * push;
    blend(aim, low, smooth(me.post));
  }

  /** The chair is gone: down backwards, a hand on the ground behind, and up again with the ball still going. */
  private sitDown(m: Moment, hand: Side): void {
    const { me } = m;
    const t = me.actionTime / me.actionLength;
    this.aim.set(STANCES.posted[hand]);
    blend(this.aim, STANCES.sit[hand], smooth(t / SIT.down) * (1 - smooth((t - SIT.up) / (1 - SIT.up))));
  }

  /** Both arms in the way of the ball handler, out wide or up, whatever the game counts. The hands lead, the body follows them. */
  private raiseHands(m: Moment, stride: Stride): void {
    const { aim } = this;
    const { hands } = m.me;
    const { high } = m.me;
    low.set(STANCES.armsWide[m.near]);
    this.reachOut(m, low);
    // The hand toward the ball goes up first here as well, and comes down first.
    const rises = smooth(high);
    for (const side of [0, 1] as const) {
      const late = side === m.near ? 1 - (1 - high) ** 2 : high * high;
      for (let i = armAt(side); i < armAt(side) + ARM; i++) low[i] = lerp(low[i], STANCES.handsUp[m.near][i], late);
    }
    for (let i = 0; i < POSE_SIZE; i++) if (i < armAt(0) || i >= legAt(0)) low[i] = lerp(low[i], STANCES.handsUp[m.near][i], rises);
    this.leanInto(m, low);
    const aside = clamp(m.ball.x, -1, 1) * HANDS_UP.along;
    for (const side of [0, 1] as const) {
      const arm = armAt(side);
      const s = side === 1 ? 1 : -1;
      const f = stride.feet[side];
      const step = f.planted ? 0 : Math.sin(Math.PI * clamp01(f.swing));
      low[arm + A.out] += s * aside * high;
      low[arm + A.up] -= step * HANDS_UP.step * high;
      low[P.chestRoll] += s * step * HANDS_UP.roll;
      const left = 1 - clamp01((hands - (side === m.near ? 0 : HANDS_UP.lead)) / (1 - HANDS_UP.lead));
      const share = 1 - left * left;
      for (let i = arm; i < arm + ARM; i++) aim[i] = lerp(aim[i], low[i], share);
    }
    for (let i = 0; i < armAt(0); i++) aim[i] = lerp(aim[i], low[i], hands);
    for (let i = legAt(0); i < POSE_SIZE; i++) aim[i] = lerp(aim[i], low[i], hands);
  }

  /** Wide arms bar the way the ball handler goes: that one reaches out ahead. Both feel for the ball all the time. */
  private reachOut(m: Moment, pose: Float64Array): void {
    const along = clamp(m.velocity.x / WIDE.pace, -1, 1);
    for (const side of [0, 1] as const) {
      const arm = armAt(side);
      const into = along * (side === 1 ? 1 : -1);
      const feel = Math.sin(Math.PI * 2 * WIDE.rate * m.view.time + side * 2.1) * WIDE.feel;
      pose[arm + A.out] += into > 0 ? into * WIDE.ahead : into * WIDE.back;
      pose[arm + A.up] += feel - Math.max(0, into) * WIDE.lower;
      pose[arm + A.forward] += feel * 0.6;
    }
  }

  /** Down into a change of hands that nobody asked for, and up again. */
  private play(m: Moment, hand: Side): void {
    const { flourish, flourishFor, coming, dribblePhase } = m.me;
    if (isCross(flourish)) blend(this.aim, CROSSES[flourish][hand], this.style.sink * (1 - smooth((flourishFor - PLAY.up) / (1 - PLAY.up))));
    if (!isCross(coming)) return;
    const other: Side = hand === 1 ? 0 : 1;
    blend(this.aim, CROSSES[coming][other], this.style.sink * PLAY.before * smooth((dribblePhase - DRIBBLE.floorAt) / (1 - DRIBBLE.floorAt)));
  }

  /** With a defender within reach the body closes around the ball, and the off arm goes between the two. */
  private protect(m: Moment, hand: Side, share: number): void {
    const { aim } = this;
    const close = m.me.guarded * share;
    if (close <= 0) return;
    const off: Side = hand === 1 ? 0 : 1;
    const s = off === 1 ? 1 : -1;
    low.set(STANCES.protect[hand]);
    // The body may already be turned away: then the arm goes out to the side, not to the front.
    const way = clamp(Math.atan2(m.foeAt.x * s, -m.foeAt.z) + s * low[P.chestYaw], -BAR.across, BAR.aside);
    low[armAt(off) + A.out] = Math.sin(way) * BAR.far;
    low[armAt(off) + A.forward] = Math.max(0.1, Math.cos(way) * BAR.far);
    blend(aim, low, close);
  }

  /** A slide goes with the shoulder and the hand of its own side first. */
  private leanInto(m: Moment, pose: Pose): void {
    const way = clamp(m.velocity.x / INTO.pace, -1, 1) * (1 - this.open);
    pose[P.hipRoll] += way * INTO.hips;
    pose[P.chestRoll] += way * INTO.chest;
    const first: Side = way > 0 ? 1 : 0;
    pose[armAt(first) + A.out] += Math.abs(way) * INTO.hand;
    pose[armAt(first === 0 ? 1 : 0) + A.out] -= Math.abs(way) * INTO.hand * 0.5;
  }

  /** The chest opens toward a ball that is about to be caught. */
  private faceTheBall(m: Moment): void {
    const { aim } = this;
    const { ball, view, me } = m;
    if (view.ball.owner !== null && !me.hasBall) return;
    const away = Seen.flat(ball);
    const near = (1 - smooth((away - 1.6) / 1.6)) * smooth((away - 0.4) / 0.25);
    if (near <= 0) return;
    const way = clamp(Math.atan2(-ball.x, -ball.z) - aim[P.chestYaw], -CATCH.most, CATCH.most);
    aim[P.chestYaw] += way * near;
    aim[P.hipYaw] += way * near * 0.35;
  }

  /** Hips turn toward the run while the chest keeps facing the play. */
  private turnHips(m: Moment, pace: number, upright: number): void {
    const { aim, guard } = this;
    // They are already on their way while the feet still brake.
    const x = (m.velocity.x + m.want.x) / 2;
    const z = (m.velocity.z + m.want.z) / 2;
    if (Math.hypot(x, z) < 0.6) return;
    const way = Math.atan2(-x, -z);
    if (Math.abs(way) > 2.05) this.backward = true;
    else if (Math.abs(way) < 1.5) this.backward = false;
    const turned = this.backward ? wrapAngle(way + Math.PI) * 0.6 : clamp(way, -1.6, 1.6) * 0.8;
    const share = pace * (1 - guard * 0.85 * (1 - this.open));
    aim[P.hipYaw] += turned * share;
    aim[P.chestYaw] += turned * share * 0.3;
    // The forward lean of a run follows the way the body goes.
    const ahead = Math.cos(way);
    const lean = aim[P.chestPitch];
    aim[P.chestPitch] = lerp(lean, lean * clamp(ahead, 0.35, 1), share);
    aim[P.chestRoll] -= Math.sin(way) * lean * 0.45 * share;
    aim[P.hipPitch] = lerp(aim[P.hipPitch], Math.max(upright, aim[P.hipPitch]) * clamp(ahead, 0.2, 1), share);
  }

  private jump(m: Moment, hand: Side, knee: Side): void {
    const { aim } = this;
    const { me, view, foe } = m;
    if (me.shotKind) {
      if (me.released) {
        if (me.shotKind === 'jumper') {
          follow(aim, RELEASED, this.sinceShot, hand);
          this.shapeShot(m, hand);
        } else {
          const form = FINISHES[me.shotForm === 'jumper' ? 'lay' : me.shotForm];
          const time = me.shotKind === 'layup' ? Math.max(1, me.shotProgress) : me.hang > 0 ? 1.4 : me.shotProgress;
          this.finish(me.shotKind === 'dunk' ? (AFTER_DUNK[me.shotForm] ?? DUNKED) : form, time, hand, knee);
          if (me.shotKind === 'dunk') this.swingOnRing(me.shotForm === 'behind' ? -1 : 1);
        }
        return;
      }
      // Progress runs from the first bend of the knees to the top of the jump.
      const length = (me.shotKind === 'jumper' ? SHOT.windUp : FINISH.lastStep) + (me.shotKind === 'dunk' ? m.units.dunkJump : m.units.jump) / m.units.gravity;
      const time = me.shotProgress + JUMP_LEAD / length;
      if (me.shotKind === 'jumper') {
        follow(aim, JUMPER, time, hand);
        this.shapeShot(m, hand);
      } else this.finish(FINISHES[me.shotForm === 'jumper' ? 'lay' : me.shotForm], time, hand, knee);
      return;
    }
    if (me.hasBall) {
      aim.set(STANCES.landed[hand]);
      return;
    }
    const time = (me.action === 'gather' ? me.actionTime - me.actionLength : m.inAir) + JUMP_LEAD;
    const contest = foe.shotKind !== null && (view.ball.owner === foe.id || view.ball.shot?.shooter === foe.id);
    this.finish(contest ? (this.style.keeps ? STAR : BLOCK) : REBOUND, time, m.near, knee);
    // A jump out of raised hands does not take them down for a swing.
    const up = me.hands * me.high;
    if (up > 0) {
      follow(low, FROM_HANDS_UP, time, m.near);
      for (let i = armAt(0); i < legAt(0); i++) aim[i] = lerp(aim[i], low[i], up);
    }
  }

  /** One foot throws the body up and the other knee goes with it, whichever hand has the ball. Off both feet the legs stay together. */
  private finish(track: Track, time: number, hand: Side, knee: Side): void {
    const { aim } = this;
    follow(aim, track, time, hand);
    if (this.offOne && knee === hand) return;
    follow(low, track, time, knee);
    const l = legAt(0);
    for (let i = l; i < POSE_SIZE; i++) aim[i] = low[i];
    if (this.offOne) return;
    const air = smooth((time - 0.2) / 0.4);
    for (let i = 0; i < 4; i++) {
      const mean = (aim[legAt(0) + i] + aim[legAt(1) + i]) / 2;
      for (const side of [0, 1] as const) aim[legAt(side) + i] = lerp(aim[legAt(side) + i], mean, 0.75 * air);
    }
  }

  /** The hands stop at the ring, the rest of the body does not: it swings on under it, the legs last. */
  private swingOnRing(ahead: 1 | -1): void {
    const { aim } = this;
    const way = lerp(SWING.least, SWING.most, this.arrival) * this.holds * ahead;
    const turn = (Math.PI * 2) / SWING.period;
    const body = Math.sin(this.swung * turn) * way;
    const legs = Math.sin(Math.max(0, this.swung - SWING.late) * turn) * way * SWING.legs;
    aim[P.hipPitch] -= body;
    aim[P.chestPitch] -= body * 0.6;
    aim[P.shiftZ] -= Math.sin(body) * 0.45;
    for (const side of [0, 1] as const) {
      aim[legAt(side) + L.forward] += Math.sin(legs) * 0.6;
      aim[legAt(side) + L.down] -= (1 - Math.cos(legs)) * 0.6;
    }
  }

  /** Set shot, pull-up or fadeaway: what the run before it and a defender in the way do to a jump shot. */
  private shapeShot(m: Moment, hand: Side): void {
    const { aim, style } = this;
    const { me } = m;
    if (me.action === 'gather' && me.actionTime < me.actionLength * 0.6) {
      const speed = Math.hypot(me.vx, me.vz);
      const pull = smooth((speed - PULL_UP.from) / (PULL_UP.full - PULL_UP.from));
      if (pull > this.pull || !this.loading) {
        this.loading = true;
        this.pull = pull;
        this.runX = speed > 0.1 ? me.vx / speed : 0;
        this.runZ = speed > 0.1 ? me.vz / speed : 0;
      }
      const ahead = clamp01(-m.foeAt.z / Math.max(0.1, Seen.flat(m.foeAt)));
      this.fades = ahead * (1 - smooth((Seen.flat(m.foeAt) - FADE.near) / (FADE.far - FADE.near)));
    }
    const t = me.shotProgress;
    // Against the run: hips behind the feet, the chest upright or a little behind the hips.
    const brake = this.pull * (1 - smooth((t - 0.35) / 0.5));
    m.turnToMe(this.runX, this.runZ, against);
    aim[P.shiftX] -= against.x * PULL_UP.hips * brake;
    // Out of a run away from the hoop nothing leans forward: the ball comes up right there.
    const ahead = Math.min(0, against.z);
    aim[P.shiftZ] -= ahead * PULL_UP.hips * brake;
    aim[P.chestRoll] -= against.x * PULL_UP.lean * brake;
    aim[P.chestPitch] += ahead * PULL_UP.lean * brake;

    const inAir = smooth((t - 0.32) / 0.4) * smooth(m.toLanding / 0.3);
    const fall = this.fades * inAir;
    aim[P.chestPitch] -= FADE.chest * fall;
    aim[P.hipPitch] -= FADE.hips * fall;
    for (const leg of [legAt(0), legAt(1)]) for (let i = 0; i < 4; i++) aim[leg + i] = lerp(aim[leg + i], FADE.knee[hand][leg + i], fall);
    const kick = style.kick * smooth((t - 0.6) / 0.5) * (1 - fall);
    aim[legAt(0) + L.forward] += kick;
    aim[legAt(1) + L.forward] += kick * 0.75;
  }

  /** Off balance: the body keeps going where it was going, the feet do not. */
  private topple(m: Moment): void {
    const { aim } = this;
    const { me } = m;
    if (!this.falling) {
      this.falling = true;
      const speed = Math.hypot(me.vx, me.vz);
      this.fallX = speed > 0.3 ? me.vx / speed : forwardX(me.yaw);
      this.fallZ = speed > 0.3 ? me.vz / speed : forwardZ(me.yaw);
    }
    const x = this.fallX * rightX(m.yaw) + this.fallZ * rightZ(m.yaw);
    const z = -this.fallX * forwardX(m.yaw) - this.fallZ * forwardZ(m.yaw);
    const deep = clamp01(0.55 + me.actionLength);
    const left = me.actionLength - me.actionTime;
    // Arms go round while the feet look for the ground.
    const wheel = Math.sin(me.actionTime * 17);
    // Nobody falls through the other one: past them, and down into the knees.
    const foe = Seen.flat(m.foeAt);
    const into = clamp01((x * m.foeAt.x + z * m.foeAt.z) / Math.max(0.01, foe) - 0.2);
    const held = into * (1 - smooth((foe - HELD_UP.near) / (HELD_UP.far - HELD_UP.near)));
    const lean = FALL.lean * lerp(1, HELD_UP.lean, held);
    // They come up again while they stumble, not all at once at the end.
    const fall = deep * smooth(left / (me.actionLength * 0.7));
    aim.set(STANCES.topple[x > 0 ? 1 : 0]);
    aim[P.chestRoll] += x * lean * fall;
    aim[P.chestPitch] += clamp(-z, -0.35, 1) * lean * fall;
    aim[P.hipRoll] += x * lean * 0.35 * fall;
    aim[P.hipPitch] += clamp(-z, -0.3, 1) * lean * 0.3 * fall;
    aim[P.shiftX] += x * FALL.shift * fall * (1 - held);
    aim[P.shiftZ] += z * FALL.shift * fall * (1 - held);
    aim[P.crouch] += (Math.abs(x) * FALL.drop + 0.03 + held * HELD_UP.knees) * fall;
    aim[armAt(0) + A.up] += (wheel * 0.16 - held * 0.22) * fall;
    aim[armAt(1) + A.up] -= (wheel * 0.16 + held * 0.22) * fall;
    // Once the feet have caught the body, the arms go where they are needed next.
    blend(aim, STANCES.wait[m.near], 1 - smooth((left - FALL.over) / 0.2));
  }
}

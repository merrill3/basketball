import { Vector3 } from 'three';
import type { GameEvent } from '../../../sim/types.ts';
import { clamp, clamp01, lerp, smooth, wrapAngle } from '../../../sim/vec.ts';
import { BLOCK, DRIBBLE, EURO } from '../../../config.ts';
import { USUAL_BODY } from '../../../sim/body.ts';
import type { GameView, PlayerView } from '../../view.ts';
import type { Rig, Side } from '../bones.ts';
import { JOINT, SIDES, signOf } from '../bones.ts';
import { Body, Frame, turnFoot } from './body.ts';
import { bendsFor, eyesFor, footFor, prizeOf, seated, showOf } from './prize.ts';
import { Cloth } from './cloth.ts';
import { Doll } from './doll.ts';
import { Fooled } from './fooled.ts';
import { Hands } from './hands.ts';
import { Moment } from './moment.ts';
import { Mood } from './mood.ts';
import type { Pose } from './pose.ts';
import { A, L, P, armAt, legAt } from './pose.ts';
import { Posture } from './posture.ts';
import { heelsUp, sellsShot } from './shot-fake.ts';
import { Spring } from './spring.ts';
import type { Style } from './style.ts';
import type { Ground } from './stride.ts';
import { Stride } from './stride.ts';
import { unitsFor } from './units.ts';

/** Seconds from touching the ground until the knees are straight again, and how far the chest folds over them: radians per meter. */
const SQUASH = 0.32;
/**
 * A body that goes on after a stop: meters its weight moves per radian, radians from which and over which the heels
 * come up, how far they do, and how far loose arms go out and up to keep the balance.
 */
const ONWARD = { carry: 0.32, from: 0.1, full: 0.22, heels: 0.75, armsOut: 0.1, armsUp: 0.16 };
const FOLD = 2.6;
/** The swing of the steps comes back into the body this fast after a jump, in 1/seconds. */
const SWING_IN = 15;
/** Seconds in which the feet let go of the ground, and look for it again before landing. */
const LIFT_OFF = 0.1;
/** Legs that are still bent on leaving the ground push on until the body is this much higher, as a share of the bend. */
const PUSH_ON = 0.7;
/** Heel up at the end of the push, in radians. */
const TIPTOE = 0.85;
const TOUCH_DOWN = 0.15;
/** Slower than this a jump goes off both feet, in m/s: layups and dunks, and jumps without the ball. */
const BOTH_FEET = { finish: 2.9, jump: 2.4 };
/**
 * A ball through the legs: meters between the feet, front to back, when the ball is there as a share of the move, and
 * how far it must be past the middle before they close. The ball is as big for short legs as for long ones, so everybody needs the same
 * room.
 */
const PARTED = { apart: 0.66, halfway: 0.5, past: 0.1, first: 0.08 };
/**
 * Playing with the ball: how far the hips go to the side with it, in meters, and hips and chest lean and turn, in radians. How fast, in 1/seconds,
 * and up to which part of an in-and-out they go in. A hard pound takes the knees, the back and the shoulder down with it.
 */
const SELL = { shift: 0.06, hips: 0.05, chest: 0.13, turn: 0.1, rate: 17, turns: 0.33, pound: [0.05, 0.08, 0.09] };
/**
 * A first step past the defender, or the lie about one: that shoulder goes down, the knee under it takes the weight, and the eyes
 * are there already. Chest, hips and back lean and turn in radians, the rest is in meters. `own` is how much of it is a matter of style.
 */
const STEPS_IN = { chest: 0.22, hips: 0.045, turn: 0.13, pitch: 0.07, crouch: 0.045, shift: 0.035, eyes: 1.8, own: 0.6 };
/** The second foot of a euro step is down this many seconds before the last bend of the knee. */
const CUT_EARLY = 0.03;
/** Up and down, side to side, ahead and back, and turning of the hips while running. */
const RUN = { bob: 0.042, sway: 0.028, surge: 0.016, hipTurn: 0.25, hipDrop: 0.09, chestTurn: 0.31 };
/**
 * What a radian of lean does to each part, from the ankles up: hips carried along in meters, hips
 * and chest tilted. While the legs push, the hips sink, by this much per radian, and come back up with a spring.
 */
const LEAN = { carry: 0.42, hips: 0.38, chest: 0.88, sink: 0.3 };
/**
 * A dribbler who stands carries the weight from foot to foot: hips to the side in meters, and tilted. More with nobody near.
 * The heel of the foot without weight comes up by this share. While they play with the ball the legs stay out of its way:
 * then only this share is left.
 */
const ROCK = { shift: 0.078, roll: 0.07, chest: 0.09, loose: 0.35, heel: 0.5, plays: 0.4 };
/**
 * With a defender close the ball bounces low beside the body, and in a play it goes past the legs. The knee on that side
 * points ahead then and not out to the ball: by this share, this far inward, and it gets there this fast, in 1/seconds.
 * `floor` is how high the middle of a knee stays above the court, in meters.
 */
const KNEE = { ahead: 1, inward: 0.1, rate: 11, floor: 0.07 };
/** The same for a guard, who has no ball to go along with. */
const SWAY = { shift: 0.034, roll: 0.045, chest: 0.05 };
/** All the weight on one leg: hips to that side in meters, tilted, and the chest against it, in radians. */
const REST = { shift: 0.05, hips: 0.085, chest: 0.06 };
/**
 * Stopping: the hips sit down behind the front foot and the chest stays up over them. In meters and radians for a full stop,
 * and radians of lean that count as one.
 */
const STOP = { down: 0.13, back: 0.07, sit: 0.2, chest: 0.1, full: 0.3, rate: 15 };
/** A guard on the balls of the feet: radians per second, how unevenly, and how far the knees give on every change of foot. */
const BOUNCE = { rate: 5.2, uneven: 0.9, dip: 0.03, shift: 1.7 };
/** Low hips need feet apart: with them this close together the knees bend no more than this, and this much per meter between them. */
const SQUAT = { least: 0.1, perMeter: 0.36, rate: 15 };
/** What goes along with a jab of the front foot: hips ahead and down in meters, chest forward in radians. */
const JAB = { ahead: 0.075, down: 0.03, chest: 0.07 };
/** The body goes down with the ball on every bounce: knees in meters, chest forward and toward the ball. */
const DIP = { crouch: 0.026, pitch: 0.055, roll: 0.05 };
/**
 * On a step back the ball can come back low. Then the body goes down to it: for every meter that it is under `height`, the hips
 * sink by `crouch` meters and the chest folds by `pitch` radians. `rate` is how fast, in 1/seconds,
 * and `calm` the same for somebody who has won and picks the ball up.
 */
const MEET = { height: 0.9, crouch: 0.35, pitch: 1, rate: 22, calm: 11 };
/** A quick turn winds the body up: the chest stays behind by this much per radian per second. */
const WIND = { chest: 0.045, most: 0.3 };
/**
 * In the air the legs hang behind on the way up and reach ahead on the way down, in meters at a full run,
 * the trunk arches and then folds, in radians, and free arms float up, in meters. The top of the jump is as the stance says.
 */
const FLY = { legs: 0.13, standing: 0.35, hips: 0.12, chest: 0.09, arms: 0.05 };
/**
 * A blocker stretches toward a ball that is farther than this from the shoulder: hips and chest get this much
 * nearer at most, in meters, the chest leans after it, in radians per meter, and it takes a moment, in 1/seconds.
 */
const STRETCH = { from: 0.76, most: 0.14, lean: 1.2, rate: 25 };
/** Whoever wants to go toward a line this fast, in m/s, means to run over it. */
const OVER = 0.6;
/** Breaths per second and how far the chest moves, resting and out of breath. */
const BREATH = { calm: [0.3, 0.012], hard: [0.95, 0.05] };
/** How far the head turns from the chest. */
/** How fast the head goes to the rim and back in a fake, in 1/seconds. */
const FAKE_EYES = 20;
const LOOK = { over: 0.5, yaw: 1.2, up: -0.75, down: 0.62 };

const goal = new Vector3();
const airGoal = new Vector3();
const knee = new Vector3();
const kneeAhead = new Vector3();
const hip = new Vector3();
const eyes = new Vector3();
const foot = new Frame();
/**
 * Turning to the yard, in 1/seconds. The way back starts slowly and gets faster every second, because the
 * player mostly turns to the camera as well at first, on the way to the mark. Done at this angle.
 */
const AROUND = { there: 7.5, back: 20, done: 0.004, follows: [0.5, 0.3] };

/** Turns what happens in the game into the motion of one body. */
export class Mover {
  readonly moment = new Moment();
  readonly mood: Mood;
  private readonly body: Body;
  private readonly posture: Posture;
  private readonly style: Style;
  private readonly stride = new Stride();
  private readonly hands = new Hands();
  private readonly doll: Doll | null;
  private readonly fooled: Fooled | null;
  private readonly cloth: Cloth;
  private readonly shown: Pose;
  private readonly ground: Ground = {
    units: unitsFor(USUAL_BODY, USUAL_BODY),
    x: 0, z: 0, vx: 0, vz: 0, yaw: 0, width: 0.12, leftForward: 0, toeOut: 0, slide: 0,
    leanX: 0, leanZ: 0, weight: 0, beat: 0, beatLength: 0, takeOff: 0, takeOffIn: 0, kneeSide: 1,
    split: 0, splitBy: 0, splitIn: 0,
    cut: null, lunge: null, lungeX: 0, lungeZ: 0, lungeIn: 0,
    cutIn: 0, beside: false, ballX: 0, ballZ: 0, insideX: false, insideZ: false,
  };
  /** Speed and age of the last landing. */
  private landing = 0;
  private sinceLanding = SQUASH;
  private readonly drop = new Spring();
  private readonly sells = new Spring();
  private readonly sink = new Spring();
  /** How much higher the hips stay because the feet are close together. */
  private readonly tall = new Spring();
  private readonly wind = new Spring();
  private lastYaw = 0;
  /** Bounces of the dribble so far, with the part of the current one. */
  private bounces = 0;
  private lastPhase = 0;
  /** Which foot a standing dribbler rocks on, -1 to 1. */
  private rock = 0;
  /** 0..1: they rock with a ball of their own, not in front of somebody else's. */
  private carries = 0;
  /** 0..1 for each leg: how much its knee makes room for the ball. */
  private readonly room: [number, number] = [0, 0];
  /** How high the hips are in this picture, in meters. */
  private hipsAt = 0;
  private readonly joltX = new Spring();
  private readonly joltZ = new Spring();
  private readonly headYaw = new Spring();
  private readonly headPitch = new Spring();
  private breath = 0;
  private effort = 0;
  /** 0..1: how much of the swing of a run is in the body, and how much weight is on the feet. */
  private running = 0;
  private weight = 1;
  /** 0..1: on the toes after a stop, about to fall over them. */
  private teeter = 0;
  /** 0..1: busy with a shot or a jump. */
  private readonly rises = new Spring();
  /** Which leg someone who waits rests on, -1 left to 1 right. */
  private readonly leg = new Spring();
  /** 0..1: how hard the feet brake. */
  private readonly brakes = new Spring();
  private readonly meets = new Spring();
  /** How far the body is stretched toward a ball it wants to block: right, up and back. */
  private readonly long = [new Spring(), new Spring(), new Spring()] as const;
  private readonly longTo = new Vector3();
  /** The last jump went off one foot. */
  private offOne = false;
  /** 1 on leaving the ground, 0 at the top of a jump, -1 before landing. */
  private rise = 0;
  private lastTime = -1;
  /** How far the body is turned away from where the player looks, for the yard, and since when it goes back. */
  private readonly around = new Spring();
  private goesBack = Infinity;
  private lastLook = 0;
  private lastX = 0;
  private lastZ = 0;

  /** Feet that came down in this frame. */
  get falls(): Stride['falls'] {
    return this.stride.falls;
  }

  constructor(rig: Rig, hair: readonly Readonly<Vector3>[], style: Style) {
    this.style = style;
    this.mood = new Mood(style);
    this.hands.style = style;
    this.doll = style.strings ? new Doll() : null;
    this.fooled = style.fooled ? new Fooled(style.fooled) : null;
    this.posture = new Posture(style);
    this.body = new Body(rig, style.legs);
    this.cloth = new Cloth(rig, hair);
    this.shown = this.posture.pose.slice();
  }

  update(me: PlayerView, foe: PlayerView, view: GameView, events: readonly GameEvent[], dt: number): void {
    const { moment: m, mood, posture, stride, body } = this;
    const cut = this.isCut(me, view);
    if (cut) {
      mood.reset();
      this.around.reset();
      this.goesBack = Infinity;
    }
    if (cut) this.fooled?.cut();
    const turn = this.turnAround(me.yaw, dt) + mood.spin + (this.fooled?.turn(dt) ?? 0);
    m.read(me, foe, view, turn, dt);
    body.growArms(m.units.arms);
    this.lastX = me.x;
    this.lastZ = me.z;
    this.lastTime = view.time;
    // From here on everything is in the lengths of the figure.
    ({ me, foe, view } = m);
    this.countBounces(me);
    if (cut) this.startOver();
    body.begin(cut ? Infinity : dt);
    mood.update(m, events);
    this.feel(m, events);
    this.fooled?.notice(m, events);

    this.readGround(m);
    stride.falls.length = 0;
    if (!me.airborne) stride.update(this.ground, dt);
    else if (me.vy < 0) stride.hover(this.ground, me.vx * m.toLanding, me.vz * m.toLanding);
    this.fooled?.place(m, stride.feet);
    posture.offOne = this.offOne;
    posture.fooled = this.fooled?.on ?? false;
    posture.held = this.holdsFollowThrough(m) ? 1 : 0;
    posture.update(m, stride, mood);

    const pose = this.addLife(m);
    this.doll?.swing(m, events, pose);
    this.fooled?.sway(m, pose);
    this.setHeight(m, pose);
    for (const side of SIDES) this.setLeg(side, m, pose);
    if (this.fooled?.on) this.liftKnees(m, pose);
    this.look(m, pose);
    this.hands.guard = posture.guard * (1 - posture.open);
    this.hands.onKnees = mood.onKnees;
    this.hands.fooled = this.fooled?.flails ?? false;
    this.hands.fooledBy = this.fooled?.share ?? 0;
    this.hands.floor = this.fooled?.floor ?? null;
    this.hands.update(body, m, pose, stride);
    this.cloth.update(body, m);
  }

  /** Turns the body to the camera and back, always the short way, whatever the player's own direction does meanwhile. */
  private turnAround(yaw: number, dt: number): number {
    const { around, mood } = this;
    const moved = wrapAngle(yaw - this.lastLook);
    this.lastLook = yaw;
    if (mood.turned) this.goesBack = 0;
    else if (this.goesBack === Infinity) return 0;
    else this.goesBack += dt;
    // The longer ago that was, the more of the player's own turning the body simply follows.
    around.value = wrapAngle(around.value - moved * (1 - smooth((this.goesBack - AROUND.follows[0]) / AROUND.follows[1])));
    const goal = mood.turned ? around.value + wrapAngle(Math.PI - yaw - around.value) : 0;
    around.update(goal, mood.turned ? AROUND.there : AROUND.back * this.goesBack, dt);
    if (this.goesBack > 0.3 && Math.abs(around.value) < AROUND.done) {
      around.reset();
      this.goesBack = Infinity;
    }
    return around.value;
  }

  /** A new game, or a player put somewhere else. */
  private isCut(me: PlayerView, view: GameView): boolean {
    const jumped = Math.hypot(me.x - this.lastX, me.z - this.lastZ) > 1;
    return this.lastTime < 0 || jumped || view.time < this.lastTime - 0.01;
  }

  /** Begins from a clean stand instead of sliding there. */
  private startOver(): void {
    this.moment.cut();
    this.posture.reset();
    this.hands.reset();
    this.doll?.reset();
    this.cloth.reset();
    this.sinceLanding = SQUASH;
    for (const s of [this.leg, this.brakes, this.rises, this.drop, this.sink, this.sells, this.tall, this.wind, this.joltX, this.joltZ, this.headYaw, this.headPitch, ...this.long]) s.reset();
    this.lastYaw = this.moment.yaw;
    this.running = 0;
    this.weight = 1;
    this.readGround(this.moment);
    this.stride.reset(this.ground);
  }

  /** Landings, collisions and blocks push on the body. */
  private feel(m: Moment, events: readonly GameEvent[]): void {
    const { me, foe } = m;
    const { scale } = m.units;
    for (const e of events) {
      if (e.type === 'land' && e.player === me.id) {
        this.landing = e.speed / scale;
        this.sinceLanding = 0;
        this.stride.land();
      } else if (e.type === 'bump' || (e.type === 'block' && e.player === foe.id)) {
        const d = Math.hypot(m.foeAt.x, m.foeAt.z) || 1;
        const hard = e.type === 'bump' ? clamp((e.speed * 0.8) / scale, 1.5, 4) : 2.5;
        this.joltX.speed -= (m.foeAt.x / d) * hard;
        this.joltZ.speed -= (m.foeAt.z / d) * hard;
      }
    }
  }

  private readGround(m: Moment): void {
    const { ground: g } = this;
    const { me } = m;
    const { pose } = this.posture;
    g.units = m.units;
    g.x = me.x;
    g.z = me.z;
    g.vx = me.vx;
    g.vz = me.vz;
    g.yaw = m.yaw + pose[P.hipYaw];
    g.width = pose[P.feetWidth];
    g.leftForward = pose[P.leftForward];
    g.toeOut = pose[P.toeOut];
    g.slide = this.posture.guard * (1 - this.posture.open);
    g.leanX = m.leanX;
    g.leanZ = m.leanZ;
    g.weight = this.rock;
    const steps = me.action === 'gather' && me.actionTime < me.shotSteps;
    this.euroStep(me, steps);
    this.fooled?.step(g);
    if (me.action !== 'gather' || me.shotKind === 'jumper' || steps) g.takeOff = 0;
    else if (g.takeOff === 0) {
      // Off both feet from a stand, off one from a run.
      const both = me.shotForm === 'power' || (me.shotSteps === 0 && me.speed < (me.shotKind ? BOTH_FEET.finish : BOTH_FEET.jump));
      g.takeOff = both ? 2 : 1;
      this.offOne = !both;
    }
    this.partLegs(me);
    g.takeOffIn = Math.max(0, me.actionLength - me.actionTime);
    g.kneeSide = me.hasBall ? (me.ballHand > 0 ? 1 : 0) : m.near;
    // The second foot of a euro step is the one on the outside, and it throws the body up.
    if (me.shotForm === 'euro') g.kneeSide = me.ballHand > 0 ? 0 : 1;
    const plays = me.hasBall && m.view.phase === 'live';
    g.insideX = plays && me.wantX * Math.sign(me.x) < OVER;
    g.insideZ = plays && me.wantZ * Math.sign(me.z - (m.units.baselineZ + m.units.topZ) / 2) < OVER;
    // The left foot lands while the right hand pushes the ball down, and the other way round.
    g.beat = me.dribblePhase + (me.ballHand > 0 ? 0 : 0.5);
    g.beside = me.dribbling && me.action === 'free' && me.flourish === null && me.handSide * me.ballHand > 0.9;
    g.ballX = m.view.ball.x - me.x;
    g.ballZ = m.view.ball.z - me.z;
    g.beatLength = me.dribbling && me.action === 'free' ? me.speed * me.dribblePeriod : 0;
  }

  /** One foot down on the wrong side, and then the other one far out on the right one. */
  private euroStep(me: PlayerView, steps: boolean): void {
    const { ground: g } = this;
    g.cut = null;
    if (!steps || me.shotForm !== 'euro') return;
    const first = me.actionTime < EURO.turn;
    g.cut = me.ballHand > 0 === first ? 0 : 1;
    g.cutIn = (first ? EURO.turn : me.shotSteps - CUT_EARLY) - me.actionTime;
  }

  /** Before the ball goes through the legs the feet get out of its way, and stay there until it is past them. */
  private partLegs(me: PlayerView): void {
    const { ground: g } = this;
    g.split = 0;
    if (me.coming === 'between' && me.dribbling) {
      // The feet go apart while the ball is still on its way up before it.
      g.split = me.ballHand > 0 ? -1 : 1;
      g.splitBy = PARTED.apart / g.units.scale;
      g.splitIn = (1 - me.dribblePhase) * me.dribblePeriod + PARTED.first;
      return;
    }
    if (me.cross !== 'between' || !me.dribbling || me.handSide * me.ballHand > PARTED.past) return;
    const move = me.action === 'crossover';
    g.split = me.ballHand > 0 ? 1 : -1;
    g.splitBy = PARTED.apart / g.units.scale;
    g.splitIn = Math.max(0, move ? PARTED.halfway * me.actionLength - me.actionTime : (PARTED.halfway - me.dribblePhase) * me.dribblePeriod);
  }

  private countBounces(me: PlayerView): void {
    const gone = me.dribblePhase - this.lastPhase;
    this.lastPhase = me.dribblePhase;
    if (me.dribbling) this.bounces = (this.bounces + gone - Math.floor(gone)) % 4;
  }

  /** After a jump shot the arm stays up for a moment, unless the ball is there sooner or the player moves on. */
  private holdsFollowThrough(m: Moment): boolean {
    const { shot, y } = m.view.ball;
    const { me } = m;
    return (
      shot !== null &&
      shot.shooter === me.id &&
      shot.kind === 'jumper' &&
      !shot.touchedFloor &&
      !shot.blocked &&
      y > 2.4 &&
      (me.airborne || this.sinceLanding < this.style.hold) &&
      Math.hypot(me.vx, me.vz) < 1.3
    );
  }

  /** Steps, breathing, landings and knocks on top of the pose. */
  private addLife(m: Moment): Pose {
    const { shown: pose, stride, style } = this;
    const { me, view, dt } = m;
    pose.set(this.posture.pose);

    const grounded = me.airborne ? 0 : 1;
    this.weight += (grounded - this.weight) * (1 - Math.exp(-dt * SWING_IN));
    const full01 = clamp01((stride.pace - 0.5) / (m.units.run * 0.8)) * grounded;
    this.running += (full01 - this.running) * (1 - Math.exp(-dt * SWING_IN));
    const run = this.running;
    const upright = 1 - this.posture.guard * 0.75 * (1 - this.posture.open);
    const full = Math.PI * 2;
    const left = Math.cos((stride.cycle - stride.ground * 0.5) * full);
    const both = Math.cos((stride.cycle - stride.ground * 0.5) * full * 2);
    const reach = Math.cos(stride.cycle * full) * clamp(stride.along, -0.4, 1);
    const surge = Math.sin((stride.cycle - stride.ground * 0.5) * full * 2) * RUN.surge * run * upright;
    pose[P.crouch] += both * RUN.bob * style.bob * run * upright;
    pose[P.shiftX] -= left * RUN.sway * style.roll * run * upright;
    pose[P.hipRoll] += left * RUN.hipDrop * run * upright;
    pose[P.hipYaw] -= reach * RUN.hipTurn * run * upright;
    pose[P.chestYaw] += reach * RUN.chestTurn * style.twist * run * upright;
    pose[P.chestRoll] -= left * RUN.hipDrop * 0.6 * style.roll * run * upright;
    // Every step brakes a little and pushes off again.
    const speed = Math.max(0.5, me.speed);
    pose[P.shiftX] += (m.velocity.x / speed) * surge;
    pose[P.shiftZ] += (m.velocity.z / speed) * surge;
    this.sell(m, pose);
    this.stepIn(m, pose);
    this.leanInto(m, pose);
    this.fly(m, pose);
    this.stretch(m, pose);

    const tired = me.winded ? 1 : clamp01((0.45 - me.stamina) / 0.45) * 0.6;
    this.effort += (tired - this.effort) * (1 - Math.exp(-dt * 1.6));
    this.breath = (this.breath + dt * lerp(BREATH.calm[0], BREATH.hard[0], this.effort)) % 1;
    const air = Math.sin(this.breath * full) * lerp(BREATH.calm[1], BREATH.hard[1], this.effort) * (1 - run * 0.6) * this.weight;
    pose[P.chestPitch] -= air;
    pose[P.shrug] += air * 0.35;
    pose[P.crouch] -= air * 0.08;
    // Nobody stands like a post: the weight drifts from foot to foot.
    const idle = Math.max(0, this.weight - run);
    pose[P.shiftX] += Math.sin(view.time * 0.9 + me.id * 2) * 0.014 * idle;
    pose[P.hipRoll] += Math.sin(view.time * 0.9 + me.id * 2) * 0.02 * idle;
    // Between the plays they rest on one leg, and on the other one a few seconds later.
    const prize = showOf(m);
    const rests = prize ? (prize.kind === 'foot' ? -1 : 0) : view.phase === 'live' || me.speed > 0.4 || me.airborne ? 0 : Math.floor(view.time / style.rest) % 2 === 0 ? 1 : -1;
    const leg = this.leg.update(rests, 5, dt) * idle;
    pose[P.shiftX] += leg * REST.shift;
    pose[P.hipRoll] -= leg * REST.hips;
    pose[P.chestRoll] += leg * REST.chest;
    // A dribbler who sizes someone up rocks from one foot to the other, one side per bounce.
    // So does whoever guards them, in no fixed rhythm: weight that is already moving starts faster.
    const guards = this.posture.guard > 0.3 ? idle * this.posture.guard : 0;
    const beat = view.time * BOUNCE.rate + BOUNCE.uneven * Math.sin(view.time * 1.9 + me.id);
    const rocks = me.dribbling && me.action === 'free' ? Math.sin((this.bounces * Math.PI) / style.every) * style.sway * (me.flourish || me.coming ? ROCK.plays : 1) * idle : Math.sin(beat) * guards;
    this.rock += (rocks - this.rock) * (1 - Math.exp(-dt * 14));
    this.carries += ((me.dribbling ? 1 : 0) - this.carries) * (1 - Math.exp(-dt * 9));
    const { carries } = this;
    pose[P.crouch] += BOUNCE.dip * (0.5 - 0.5 * Math.cos(beat * 2)) * guards;
    pose[P.shiftZ] -= stride.jab * JAB.ahead;
    pose[P.crouch] += stride.jab * JAB.down;
    pose[P.chestPitch] += stride.jab * JAB.chest;
    const easy = me.dribbling ? 1 + ROCK.loose * (1 - this.posture.alert) : 1;
    pose[P.shiftX] += this.rock * lerp(SWAY.shift * lerp(1, BOUNCE.shift, guards), ROCK.shift, carries) * easy;
    pose[P.hipRoll] += this.rock * lerp(SWAY.roll, ROCK.roll, carries) * easy * style.roll;
    pose[P.chestRoll] -= this.rock * lerp(SWAY.chest, ROCK.chest, carries) * easy * style.roll;
    if (me.dribbling && me.action === 'free') {
      pose[P.crouch] += me.ballDown * DIP.crouch;
      pose[P.chestPitch] += me.ballDown * DIP.pitch;
      pose[P.chestRoll] += me.ballDown * DIP.roll * me.handSide;
    }

    const comes = me.dribbling && me.action === 'stepBack' && (me.dribblePhase > DRIBBLE.floorAt || me.dribblePhase < 0.02);
    const bends = bendsFor(m);
    const low = this.meets.update(comes || bends ? Math.max(0, MEET.height - m.ball.y) : 0, bends ? MEET.calm : MEET.rate, dt);
    pose[P.crouch] += low * MEET.crouch;
    pose[P.chestPitch] += low * MEET.pitch;

    const [l, r] = stride.feet;
    const apart = SQUAT.least + SQUAT.perMeter * Math.hypot(l.x - r.x, l.z - r.z);
    const squats = grounded * (me.action === 'gather' ? 0 : 1 - Math.max(me.sits, seated(showOf(m)))) * upright;
    pose[P.crouch] -= this.tall.update(Math.max(0, pose[P.crouch] - apart) * squats, SQUAT.rate, dt);

    // The hips keep falling at the speed they had, so the landing starts without a jerk. The chest folds a moment later.
    const age = Math.min(SQUASH, this.sinceLanding);
    const up = 1 - age / SQUASH;
    // Knees that are bent already have less left to give.
    const give = 1 - clamp01(pose[P.crouch] / 0.25) * 0.4;
    const squash = this.landing * age * up * up * grounded * give;
    const fold = squash * (age / SQUASH) * FOLD;
    this.sinceLanding += dt;
    pose[P.crouch] += squash;
    pose[P.chestPitch] += fold;
    pose[P.shrug] -= fold * 0.14;

    const jx = this.joltX.update(0, 13, dt);
    const jz = this.joltZ.update(0, 13, dt);
    pose[P.shiftX] += jx * 0.5;
    pose[P.shiftZ] += jz * 0.5;
    pose[P.chestRoll] += jx * 1.6;
    pose[P.chestPitch] -= jz * 1.6;
    this.mood.liven(pose, dt);
    return pose;
  }

  /** The shoulders and the hips go along with the ball, a little ahead of it: that is what a defender looks at. */
  private sell(m: Moment, pose: Pose): void {
    const { me, dt } = m;
    let way = 0;
    if (me.dribbling && me.action === 'free' && m.view.phase === 'live') {
      const t = me.flourishFor;
      if (me.flourish === 'inOut') way = t < SELL.turns ? -me.ballHand : t < 0.8 ? me.ballHand * 0.6 : 0;
      else if (me.flourish === 'between' || me.flourish === 'behind' || me.flourish === 'front') way = t < 0.2 ? -me.ballHand * 0.5 : t < 0.8 ? me.ballHand : 0;
      if (me.coming === 'inOut' || me.coming === 'pound' || me.coming === 'high') way *= 0.5;
      else if (me.coming) way = me.ballHand * 0.6;
    }
    const lean = this.sells.update(way * this.style.sells, SELL.rate, dt);
    pose[P.shiftX] += lean * SELL.shift;
    pose[P.hipRoll] += lean * SELL.hips;
    pose[P.chestRoll] += lean * SELL.chest;
    pose[P.chestYaw] -= lean * SELL.turn;
    const pounds = me.flourish === 'pound' && me.dribbling && me.action === 'free' ? me.ballDown : 0;
    pose[P.crouch] += pounds * SELL.pound[0];
    pose[P.chestPitch] += pounds * SELL.pound[1];
    pose[P.chestRoll] += pounds * SELL.pound[2] * me.ballHand;
  }

  /** The dip into a first step. It looks the same whether they go there or cross over out of it. */
  private stepIn(m: Moment, pose: Pose): void {
    const side = m.me.firstStep * lerp(1, this.style.sells, STEPS_IN.own);
    const deep = Math.abs(side);
    pose[P.chestRoll] += side * STEPS_IN.chest;
    pose[P.hipRoll] += side * STEPS_IN.hips;
    pose[P.chestYaw] -= side * STEPS_IN.turn;
    pose[P.shiftX] += side * STEPS_IN.shift;
    pose[P.chestPitch] += deep * STEPS_IN.pitch;
    pose[P.crouch] += deep * STEPS_IN.crouch;
  }

  /** The whole body tips into a change of speed, the legs bend to push, and a quick turn winds up the back. */
  private leanInto(m: Moment, pose: Pose): void {
    const { lean, dt } = m;
    const share = 1 - this.posture.guard * 0.35;
    const right = lean.x * share;
    const forward = -lean.z * share;
    pose[P.shiftX] += right * LEAN.carry;
    pose[P.shiftZ] -= forward * LEAN.carry;
    pose[P.hipRoll] += right * LEAN.hips;
    pose[P.hipPitch] += forward * LEAN.hips;
    pose[P.chestRoll] += right * LEAN.chest;
    pose[P.chestPitch] += forward * LEAN.chest;
    // The chest goes on over feet that have stopped, and pulls the heels off the ground.
    // Not with a shot on the way, or a fake: the ball goes up right in front of it.
    const rises = this.rises.update(m.me.shotKind !== null || m.me.airborne || m.me.action === 'fake' ? 1 : 0, 26, dt);
    const own = (1 - this.posture.guard * 0.6) * (1 - rises);
    pose[P.chestRoll] += m.onward.x * own;
    pose[P.chestPitch] -= m.onward.z * own;
    pose[P.hipPitch] -= m.onward.z * own * 0.3;
    pose[P.shiftX] += m.onward.x * own * ONWARD.carry;
    pose[P.shiftZ] += m.onward.z * own * ONWARD.carry;
    const slow = 1 - smooth((m.me.speed - 0.6) / 1.6);
    const over = smooth((m.onward.length() * own - ONWARD.from) / ONWARD.full) * slow;
    this.teeter += (over - this.teeter) * (1 - Math.exp(-dt * 13));
    for (const side of SIDES) {
      pose[armAt(side) + A.out] += this.teeter * ONWARD.armsOut;
      pose[armAt(side) + A.up] += this.teeter * ONWARD.armsUp;
    }
    // Against the run: that is a stop, not a start.
    const { velocity, me } = m;
    const against = me.airborne || me.speed < 0.2 ? 0 : clamp01(-(lean.x * velocity.x + lean.z * velocity.z) / me.speed / STOP.full);
    // A hesitation stands up tall instead of sitting down into the stop.
    const tall = me.action === 'hesitation' ? 1 : 0;
    const stop = this.brakes.update(against * (1 - rises) * (1 - tall) * (1 - this.posture.guard * 0.5), STOP.rate, dt);
    pose[P.crouch] += stop * STOP.down;
    pose[P.shiftZ] += stop * STOP.back;
    pose[P.hipPitch] += stop * STOP.sit;
    pose[P.chestPitch] += stop * STOP.chest;
    pose[P.crouch] += this.sink.sway(Math.hypot(right, forward) * LEAN.sink * (1 - tall), 17, 0.35, dt);

    if (dt > 0) {
      const turned = wrapAngle(m.yaw - this.lastYaw) / dt;
      this.lastYaw = m.yaw;
      this.wind.update(m.me.airborne ? 0 : clamp(turned * WIND.chest, -WIND.most, WIND.most), 20, dt);
    }
    pose[P.chestYaw] -= this.wind.value;
    pose[P.hipYaw] += this.wind.value * 0.35;
  }

  /** Nobody hangs in the air like a statue. */
  private fly(m: Moment, pose: Pose): void {
    const { me, velocity } = m;
    if (me.airborne) this.rise = clamp(me.vy / m.units.jump, -1, 1);
    const share = this.rise * (1 - this.weight);
    if (Math.abs(share) < 1e-3) return;
    const forward = clamp(-velocity.z / m.units.run, -1, 1);
    const swing = FLY.legs * lerp(FLY.standing, 1, Math.abs(forward)) * (forward < -0.2 ? -1 : 1);
    for (const side of SIDES) {
      pose[legAt(side) + L.forward] -= swing * share;
      pose[armAt(side) + A.up] -= FLY.arms * share;
    }
    pose[P.hipPitch] -= FLY.hips * share;
    pose[P.chestPitch] -= FLY.chest * share;
  }

  /** A blocker makes the whole body long toward a ball that the arm alone does not get to. */
  private stretch(m: Moment, pose: Pose): void {
    const { hands, long } = this;
    if (!hands.blocking) goal.set(0, 0, 0);
    else if (hands.sinceSwat === 0) {
      goal.copy(m.ball).sub(airGoal.set(signOf(m.near) * JOINT.shoulder.x, BLOCK.shoulder, 0));
      const far = goal.length();
      goal.multiplyScalar(clamp(far - STRETCH.from, 0, STRETCH.most) / far);
    } else goal.copy(this.longTo);
    this.longTo.copy(goal);
    const x = long[0].update(goal.x, STRETCH.rate, m.dt);
    const y = long[1].update(goal.y, STRETCH.rate, m.dt);
    const z = long[2].update(goal.z, STRETCH.rate, m.dt);
    pose[P.shiftX] += x;
    pose[P.crouch] -= y;
    pose[P.shiftZ] += z;
    pose[P.chestRoll] += x * STRETCH.lean;
    pose[P.chestPitch] -= z * STRETCH.lean;
  }

  /** Lowers the hips when a planted foot is too far away to stay on the ground. */
  private setHeight(m: Moment, pose: Pose): void {
    const { body, stride } = this;
    const height = body.hipsAt(pose[P.crouch]);
    body.setTrunk(pose, height);
    let need = 0;
    if (!m.me.airborne) {
      for (const side of SIDES) {
        const f = stride.feet[side];
        m.toMe(f.x, 0, f.z, goal);
        const own = this.fooled?.foot(side, m, goal);
        const theirs = own !== undefined && own.share > 0.5;
        if (theirs ? !own.down : !f.planted) continue;
        body.hipJoint(side, hip);
        if (theirs) turnFoot(foot, own.yaw, own.pitch);
        else turnFoot(foot, f.yaw - m.yaw, lerp(f.pitch, TIPTOE, this.tiptoe(m)));
        goal.add(foot.along(0, JOINT.ankle.y, JOINT.ankle.z - JOINT.toes.z, airGoal));
        const flat = Math.hypot(goal.x - hip.x, goal.z - hip.z);
        const leg = body.legLength * 0.975;
        const most = goal.y + Math.sqrt(Math.max(0.04, leg * leg - flat * flat));
        need = Math.max(need, Math.min(0.3, hip.y - most));
      }
    }
    const drop = this.drop.update(need, 32, m.dt);
    if (drop > 0.0005) body.setTrunk(pose, height - drop);
    this.hipsAt = height - drop;
  }

  /** Whoever was fooled may end up so low that a knee would go into the court: then the hips come up as far as it needs. */
  private liftKnees(m: Moment, pose: Pose): void {
    const { legs } = this.body;
    for (let i = 0; i < 3; i++) {
      const under = KNEE.floor - Math.min(legs[0].middle.y, legs[1].middle.y);
      if (under < 0.001) return;
      // A knee comes up about half as far as the hips do.
      this.hipsAt += under * 1.8;
      this.body.setTrunk(pose, this.hipsAt);
      for (const side of SIDES) this.setLeg(side, m, pose);
    }
  }

  /** How far the heels are up: at the end of the push for a jump, in a fake of one, and for a moment after a hard stop. */
  private tiptoe(m: Moment): number {
    return Math.max(this.posture.toes, heelsUp(m.me), m.me.airborne ? 0 : this.teeter * ONWARD.heels);
  }

  private setLeg(side: Side, m: Moment, pose: Pose): void {
    const { body, stride, mood } = this;
    const { me } = m;
    const f = stride.feet[side];
    const s = signOf(side);
    m.toMe(f.x, f.y, f.z, goal);
    let yaw = wrapAngle(f.yaw - m.yaw);
    let pitch = lerp(f.pitch, TIPTOE, Math.max(this.tiptoe(m), -s * this.rock * ROCK.heel * this.carries)) + mood.hop * 4;
    let flat = f.planted ? 1 : 1 - smooth(f.swing / 0.25);
    if (mood.hop > 0.005) flat = 0;

    const late = (this.posture.spring * PUSH_ON) / m.units.jump;
    const air = me.airborne ? smooth((m.inAir - late) / LIFT_OFF) * smooth(m.toLanding / TOUCH_DOWN) : 0;
    if (air > 0) {
      const at = legAt(side);
      const point = pose[at + L.point];
      const out = s * pose[at + L.out];
      const c = Math.cos(pose[P.hipYaw]);
      const n = Math.sin(pose[P.hipYaw]);
      const back = -pose[at + L.forward];
      body.hipJoint(side, airGoal);
      airGoal.x += out * c + back * n;
      airGoal.y -= pose[at + L.down];
      airGoal.z += back * c - out * n;
      const airYaw = pose[P.hipYaw] - s * 0.08;
      turnFoot(foot, airYaw, point);
      airGoal.sub(foot.along(0, JOINT.ankle.y, JOINT.ankle.z - JOINT.toes.z, hip));
      goal.lerp(airGoal, air);
      yaw += wrapAngle(airYaw - yaw) * air;
      pitch = lerp(pitch, point, air);
      flat *= 1 - air;
    }

    const own = footFor(showOf(m), side, m, goal);
    if (own.share > 0) {
      pitch = lerp(pitch, own.pitch, own.share);
      flat = lerp(flat, 1, own.share);
    }

    const fooled = this.fooled?.foot(side, m, goal);
    if (fooled && fooled.share > 0) {
      yaw += wrapAngle(fooled.yaw - yaw) * fooled.share;
      pitch = lerp(pitch, fooled.pitch, fooled.share);
      flat = lerp(flat, fooled.pitch < 0 || !fooled.down ? 0 : 1, fooled.share);
    }

    // Knees go where the toes and the hips point, and a little apart in a wide stance.
    const aim = yaw * 0.6 + pose[P.hipYaw] * 0.4;
    const apart = s * clamp01((pose[P.feetWidth] - 0.1) / 0.2) * 0.35 * (1 - air);
    knee.set(-Math.sin(aim) + apart * Math.cos(aim), 0.1, -Math.cos(aim) - apart * Math.sin(aim));
    const beside = me.dribbling && me.action !== 'spin' && !me.airborne && side === (me.ballHand > 0 ? 1 : 0) ? (me.flourish || me.coming || me.action === 'stepBack' ? 1 : me.guarded) * (1 - me.post) : 0;
    this.room[side] += (beside - this.room[side]) * (1 - Math.exp(-KNEE.rate * m.dt));
    knee.lerp(kneeAhead.set(-s * KNEE.inward, 0.1, -1), this.room[side] * KNEE.ahead);
    body.setLeg(side, goal, yaw, pitch, flat, knee);
  }

  /** Eyes on the ball, on the ring for a shot, and on the way ahead with a dribble. */
  private look(m: Moment, pose: Pose): void {
    const { mood } = this;
    const { me, view, foeAt } = m;
    const over = view.phase === 'over';
    const prize = prizeOf(m);
    if (prize && (prize.stage !== 'done' || prize.kicked || prize.time < 2)) eyesFor(prize, m, goal);
    else if (over && view.winner === me.id) goal.set(0, 2, -6);
    else if (over) goal.set(0, 0.6, -1.6);
    else if (mood.share > 0.5) goal.set(0, 1.9, -5).lerp(foeAt, mood.stares ? 1 : 0);
    else if (me.shotKind !== null || this.posture.held > 0 || sellsShot(me)) goal.copy(m.ring);
    else if (me.hasBall) goal.copy(m.ring).setY(1.9).lerp(foeAt, me.action === 'crossover' || me.flourish ? 0.7 : 0.45);
    else goal.copy(m.ball);
    // The eyes are where the body wants to go before it gets there.
    if (!over && me.shotKind === null && !me.airborne) goal.addScaledVector(m.want, me.hasBall ? 0.4 : 0.15);
    goal.x += me.firstStep * STEPS_IN.eyes + (this.fooled?.eyes ?? 0);

    this.body.chest.point(0, (JOINT.head.y + 0.1 - JOINT.chest.y) * this.body.trunk, 0, eyes);
    const dx = goal.x - eyes.x;
    const dy = goal.y - eyes.y;
    const dz = goal.z - eyes.z;
    const chestYaw = pose[P.chestYaw];
    let yaw = wrapAngle(Math.atan2(-dx, -dz) - chestYaw);
    // Something right behind: keep looking over the same shoulder.
    if (Math.abs(yaw) > 2.6) yaw = Math.sign(this.headYaw.value || yaw) * Math.abs(yaw);
    // Straight up there is no left and right.
    yaw = clamp(yaw, -LOOK.yaw, LOOK.yaw) * smooth(Math.hypot(dx, dz) / LOOK.over);
    const pitch = clamp(-Math.atan2(dy, Math.max(0.3, Math.hypot(dx, dz))), LOOK.up, LOOK.down);
    // Nobody takes their time over a fake.
    const quick = me.action === 'fake' ? Math.max(FAKE_EYES, this.style.look) : this.style.look;
    const turned = this.headYaw.update(yaw, quick, m.dt);
    const nodded = this.headPitch.update(pitch, quick, m.dt);
    this.body.setHead(chestYaw + turned, nodded + pose[P.nod], pose[P.chestRoll] * 0.35 + (this.doll?.head ?? 0) + (this.fooled?.head ?? 0));
  }
}

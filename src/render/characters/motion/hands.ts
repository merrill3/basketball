import { Matrix4, Quaternion, Vector3 } from 'three';
import { BLOCK, DRIBBLE, JUMP, PRIZE } from '../../../config.ts';
import { clamp, clamp01, lerp, smooth } from '../../../sim/vec.ts';
import { comesDown, goesUp } from './shot-fake.ts';
import type { Form } from '../../../sim/types.ts';
import type { Side } from '../bones.ts';
import { LENGTH, SIDES, signOf } from '../bones.ts';
import type { Body } from './body.ts';
import type { Grip } from './grips.ts';
import { GRIPS, Hold, square } from './grips.ts';
import type { Moment } from './moment.ts';
import type { Pose } from './pose.ts';
import { A, P, armAt } from './pose.ts';
import { gripFor, handAt, pointing, showOf } from './prize.ts';
import { Spring } from './spring.ts';
import type { Stride } from './stride.ts';
import type { Style } from './style.ts';

/** What a hand is busy with. */
type Job = 'free' | 'ball' | 'ready' | 'ring' | 'swat' | 'poke' | 'trace' | 'knee' | 'floor';

/** The hand rides down on a dribble this far, then stops following and waits this far below its top. */
const DRIBBLE_PUSH = 0.1;
const DRIBBLE_WAIT = 0.2;
/**
 * A dribbling wrist, in radians. Pushing the ball it bends back no farther than `most`: beyond that the hand comes up off its
 * heel, by `cup` at most, and the fingers lie down along the ball. Once the ball is gone it hangs loose, bent over by `flick`,
 * from this gap to the ball on, in meters, and it opens up again over this share of a bounce while the ball comes back.
 * `soft` is how gently it gets to those ends, `rate` how fast it follows, in 1/seconds.
 */
const WRIST = { most: 0.7, cup: 0.76, flick: 0.35, gap: 0.09, opens: 0.36, soft: 0.2, rate: 38 };
/** Above this height it goes down after the ball, by this share of what is above it. */
const HIGH = { from: 1.1, share: 1.3 };
/** A ball farther than this from the shoulder is still on its way to the hands. */
const IN_REACH = 0.98;
/** Both hands stay on the ball this long after a catch. */
const TWO_HANDS = 0.2;
/** A hand does not cross the body for a ball that is this far over on the other side. */
const ACROSS = 0.24;
/** Seconds that a dunker may hang on to the ring. */
const LONGEST_HANG = 0.3;
/** Sitting down backwards: from this far down on the free hand is on the ground, this far out and behind the feet, in meters. */
const SIT = { from: 0.6, hand: [0.34, 0.62] };
/**
 * The hand that only helps leaves the ball at this part of a shot. In a jump shot that is when the other arm
 * begins to push: one hand shoots, this one has only kept the ball from falling off it.
 */
const LET_GO: Record<Form, number> = { jumper: 0.76, lay: 0.6, roll: 0.42, power: 0.84, floater: 0.4, euro: 0.6, hook: 0.2, reverse: 0.5, one: 0.34, two: 9, mill: 0.18, tomahawk: 0.28, behind: 9, around: 0.6 };
/** With both hands on it they are this far apart around the ring, in radians from the middle. */
const TWO_ON_RING = 0.6;
/** Distance from the palm to the ring in a hooked hand. */
const HOOK = 0.05;
/** How fast hands change jobs, in 1/seconds: by surprise, and once they are busy with the ball. */
const REACT = 24;
const GRAB = 42;
/** Meters to the ball from which on a hand takes its time to get there, and all of it at twice that. */
const LONG_WAY = 0.5;
/** From the shoulder to the middle of the palm of a stretched arm. */
const reachOf = (m: Moment): number => (LENGTH.upperArm + LENGTH.forearm) * m.units.arms + LENGTH.palm - 0.01;
/** And this much farther with the shoulder pushed up. */
const SHRUG = 0.1;
/** The room an arm leaves around the middle of a head, in meters. */
const HEAD_ROOM = 0.3;
/** A hand that has met the ball goes on, down and forward, over this many seconds, in meters. */
const THROUGH = { time: 0.14, down: 0.32, forward: 0.12 };
/** An arm that was up against a shot comes down like this, for this many seconds. */
const SINK = { rate: 9, time: 0.4 };
/**
 * A goal whose speed changes by more than this from one frame to the next has jumped,
 * and so has one that is faster than any ball in a hand. In meters per second.
 */
const SURPRISE = 6;
const THROWN = 18;
/** On its way to a new job a hand passes the shoulder at this distance, in front of the body. */
const PASS = 0.36;
/** Meters per second at which a hand that is closer than that comes out. */
const AWAY = 1.2;
/** And no faster than this on the way around it. */
const AROUND = 12;
/**
 * A wrist that flies off stays this far from the middle of the other player, up to this height above the ground, in meters.
 * `back` is how much of that is toward the own body, `ahead` how far their chest is in front of their feet, and `rate` how fast
 * it goes out of the way, in 1/seconds.
 */
const OFF = { room: 0.44, high: 1.9, back: 1, ahead: 0.15, rate: 24 };
/** The fastest that a hand turns, seen from the body, in radians per second. */
const TURNS_OVER = 32;
/** Arm swing in a jog and in a sprint: hand forward and up, in meters. */
const SWING = { jog: [0.21, 0.12], sprint: [0.34, 0.19] };
/**
 * Arms have a weight of their own. When the body gets going they hang behind, when it stops they swing
 * on: share of every change of speed they miss, how fast and how loosely they come back, and how far they get.
 */
const TRAIL = { share: 0.42, rate: 11, loose: 0.42, most: 0.15 };

/** In an in-and-out the hand rolls over the top of the ball between these two shares of the way. */
const ROLLS = { from: 0.2, over: 0.3 };
/**
 * The low hand of a guard goes along with the dribble: from this near, this far from the shoulder and no more,
 * between these heights over the ground, and a moment late. In meters and 1/seconds.
 */
const TRACE = { near: 1.9, far: 0.64, low: 0.72, high: 0.9, rate: 11 };

/** A blocking hand that is up already starts for the ball when it is this far below where it can be reached, in meters. */
const SOON = 0.4;
/** And it does not follow a ball that is already this close to going past, in meters. */
const BESIDE = 0.1;
/** How fast a hand gets to work when nobody is in a hurry, in 1/seconds. */
const CALM = 14;

const shoulder = new Vector3();
const free = new Vector3();
const goal = new Vector3();
const palm = new Vector3();
const fingers = new Vector3();
const elbow = new Vector3();
const toBall = new Vector3();
const turned = new Vector3();
const basis = new Matrix4();
const asked = new Quaternion();
const wanted = new Hold();

class Hand {
  job: Job = 'free';
  /** Where palm, fingers and elbow of the current job point. */
  readonly hold = new Hold();
  /** Where palm and fingers really point: the wrist may not get as far as the job asks. */
  readonly palm = new Vector3(0, -1, 0);
  readonly fingers = new Vector3(0, 0, -1);
  /** 0 the arm follows the pose, 1 it follows the job. */
  readonly busy = new Spring();
  /** Distance to a new goal when the job changes. It closes quickly, so the hand never jumps. */
  readonly gap = new Vector3();
  readonly gapSpeed = new Vector3();
  readonly last = new Vector3();
  readonly speed = new Vector3();
  /** The goal itself, without the gap, one frame ago, and how fast it went, once that is known. */
  readonly goal = new Vector3();
  readonly goalSpeed = new Vector3();
  known = false;
  readonly curl = new Spring(0.4);
  /** How it lies, seen from the body. */
  readonly lies = new Quaternion();
  /** How far a dribbling hand is tipped over its fingers, in radians. */
  readonly tip = new Spring();
  /** Seconds in which the arm still comes down slowly. */
  sinks = 0;
  /** On its way around the shoulder. */
  around = false;
  /** How far it goes out of the way of the other player now. */
  readonly off = new Vector3();
}

/** The hand of this player has met the shot of the other one. */
export function hasBlocked(m: Moment): boolean {
  const { shot } = m.view.ball;
  return shot !== null && shot.blocked && shot.shooter === m.foe.id;
}

/** A shot that nobody can reach any more. */
function outOfReach(m: Moment): boolean {
  const { ball } = m.view;
  return ball.owner === null && !hasBlocked(m) && (ball.shot?.kind === 'dunk' || ball.y > JUMP.reach + 0.75);
}

/** Moves both hands: with the pose when they are free, to the ball when they have it. */
export class Hands {
  private readonly hands: readonly [Hand, Hand] = [new Hand(), new Hand()];
  /** Height of the ball at the top of the current dribble. */
  private top = 0.95;
  private sinceCatch = 1;
  private sinceDunk = 0;
  /** Seconds since the own hand met the ball in this jump, and where it was then, seen from the shoulder. */
  sinceSwat = 0;
  private readonly swatAt = new Vector3();
  private started = false;
  /** How this player swings the arms. */
  style: Pick<Style, 'swing' | 'loose' | 'bulk'> = { swing: 1, loose: 1, bulk: 0 };
  /** How far loose arms are off, in the world, and the speed the body had one frame ago. */
  private readonly trailX = new Spring();
  private readonly trailZ = new Spring();
  private readonly trail = new Vector3();
  private lastVx = 0;
  private lastVz = 0;
  /** 0..1: how much of a guard the player is, and where the low hand believes the ball to be. */
  guard = 0;
  /** A show in which the hands rest on the knees. */
  onKnees = false;
  /** They show that they were fooled, and with this hand they catch themselves on the ground: see fooled.ts. */
  fooled = false;
  /** 0..1: how much the arms are in that. */
  fooledBy = 0;
  floor: Side | null = null;
  private readonly seen = [new Spring(), new Spring(), new Spring()] as const;

  reset(): void {
    this.started = false;
    for (const h of this.hands) {
      h.job = 'free';
      h.busy.reset();
      h.gap.set(0, 0, 0);
      h.gapSpeed.set(0, 0, 0);
      h.off.set(0, 0, 0);
    }
  }

  /** An arm is up to block. */
  get blocking(): boolean {
    return this.hands[0].job === 'swat' || this.hands[1].job === 'swat';
  }

  update(body: Body, m: Moment, pose: Pose, stride: Stride): void {
    const { me, dt } = m;
    this.sinceCatch = me.hasBall ? this.sinceCatch + dt : 0;
    this.sinceDunk = me.shotKind === 'dunk' && me.released ? this.sinceDunk + dt : 0;
    this.sinceSwat = me.airborne && hasBlocked(m) ? this.sinceSwat + dt : 0;
    // Right off the floor it shows how high it is going to get this time.
    if (me.hasBall && me.ballDown < (me.dribblePhase > DRIBBLE.floorAt ? 0.85 : 0.5)) {
      this.top = m.units.ball + (m.ball.y - m.units.ball) / (1 - me.ballDown * me.ballDown);
    }
    this.trailBehind(m);
    for (const [i, s] of this.seen.entries()) {
      const at = m.ball.getComponent(i);
      if (this.started) s.update(at, TRACE.rate, dt);
      else s.reset(at);
    }
    for (const side of SIDES) this.move(side, body, m, pose, stride);
    this.started = true;
  }

  private trailBehind(m: Moment): void {
    const { me, dt } = m;
    if (!this.started) {
      this.trailX.reset();
      this.trailZ.reset();
    } else if (dt > 0) {
      this.trailX.speed -= (me.vx - this.lastVx) * TRAIL.share * this.style.loose;
      this.trailZ.speed -= (me.vz - this.lastVz) * TRAIL.share * this.style.loose;
      this.trailX.sway(0, TRAIL.rate, TRAIL.loose, dt);
      this.trailZ.sway(0, TRAIL.rate, TRAIL.loose, dt);
    }
    this.lastVx = me.vx;
    this.lastVz = me.vz;
    m.turnToMe(this.trailX.value, this.trailZ.value, this.trail);
    const far = this.trail.length();
    this.trail.multiplyScalar(TRAIL.most / (TRAIL.most + far));
  }

  private move(side: Side, body: Body, m: Moment, pose: Pose, stride: Stride): void {
    const { dt } = m;
    const h = this.hands[side];
    const s = signOf(side);
    const at = armAt(side);
    body.shoulderRest(side, shoulder);
    this.freeGoal(side, body, m, pose, stride);

    const job = this.jobOf(side, m);
    const changed = job !== h.job;
    h.sinks = changed ? (h.job === 'swat' && job === 'free' ? SINK.time : 0) : Math.max(0, h.sinks - dt);
    let react = h.sinks > 0 ? SINK.rate : job === 'ball' || job === 'swat' ? lerp(REACT, GRAB, m.me.hands > 0 ? 1 : h.busy.value) : REACT;
    h.job = job;
    // No hurry with a ball that spins on a finger.
    const prize = showOf(m);
    if (prize?.kind === 'spin' && prize.time > PRIZE.spin.lets + 1) react = CALM;
    const points = pointing(prize, m.me.ballHand === s);
    goal.copy(free);
    if (job !== 'free') {
      this.jobGoal(side, job, body, m, wanted);
      h.hold.follow(wanted, h.busy.value < 0.05 ? 1 : 1 - Math.exp(-dt * 30));
      if (job === 'ball') {
        goal.copy(m.ball).addScaledVector(h.hold.from, m.units.ball);
        if (m.me.dribbling) goal.y += this.above(m);
      }
      this.tipOver(h, body.arms[side].lower, job, m);
      // From the middle of the palm back to the wrist.
      goal.addScaledVector(h.fingers, -LENGTH.palm).addScaledVector(h.palm, -LENGTH.palmDepth);
      if (points > 0) {
        // One finger under the ball. It does not go up after a ball in the air, it waits where that comes down.
        elbow.crossVectors(h.palm, h.fingers).multiplyScalar(s * LENGTH.indexAside);
        turned.copy(m.ball).setY(Math.min(m.ball.y, PRIZE.spin.high[1]) - m.units.ball);
        goal.lerp(turned.addScaledVector(h.fingers, -LENGTH.index).add(elbow), points);
      }
    }

    if (this.started && dt > 0) {
      // A new job, or a goal that is suddenly somewhere else than it was going: start from here and catch up.
      palm.copy(goal).sub(h.goal).divideScalar(dt);
      if (changed || (h.known ? palm.distanceTo(h.goalSpeed) > SURPRISE : palm.length() > THROWN)) {
        h.gap.copy(h.last).sub(goal);
        h.gapSpeed.copy(h.speed);
        h.known = false;
      } else {
        // The first look at a new goal shows how fast it goes. The hand keeps the speed it has.
        if (!h.known) h.gapSpeed.sub(palm).clampLength(0, 8);
        h.goalSpeed.copy(palm);
        h.known = true;
      }
      // From down on the knees up to the ball is a long way, however busy the hand was there.
      if (job === 'ball' && m.me.hands === 0) react = lerp(react, REACT, clamp01((h.gap.length() - LONG_WAY) / LONG_WAY));
      closeGap(h.gap, h.gapSpeed, react, dt);
      // A hand that is already closer, at the head, is not pushed away at once.
      const near = Math.min(PASS, goal.distanceTo(shoulder), h.last.distanceTo(shoulder) + AWAY * dt);
      h.goal.copy(goal);
      goal.add(h.gap);
      // The way around the shoulder can end with a sudden step: then the hand takes its time.
      const pushed = this.passShoulder(body, near);
      if (pushed || h.around) {
        goal.sub(h.last);
        h.around = pushed || goal.length() > AROUND * dt;
        goal.clampLength(0, AROUND * dt).add(h.last);
      }
      h.speed.copy(goal).sub(h.last).divideScalar(dt);
    } else if (dt <= 0) {
      const near = Math.min(PASS, goal.distanceTo(shoulder));
      goal.add(h.gap);
      this.passShoulder(body, near);
    } else {
      h.goal.copy(goal);
      h.known = false;
    }
    this.keepOff(h, m);
    h.last.copy(goal);

    const busy = this.started ? h.busy.update(job === 'free' ? 0 : 1, react, dt) : 0;
    body.chest.along(s * pose[at + A.elbowOut], pose[at + A.elbowUp], -pose[at + A.elbowForward], elbow);
    elbow.normalize().lerp(turned.copy(h.hold.elbow).normalize(), busy);
    body.setArm(side, goal, elbow, pose[P.shrug]);

    // The free hand continues the forearm, turned and bent by the pose.
    const limb = body.arms[side];
    fingers.copy(limb.lower).negate();
    palm.copy(limb.hinge).multiplyScalar(-s);
    rotate(palm, fingers, -s * pose[at + A.twist]);
    const bend = pose[at + A.bend];
    turned.copy(fingers).multiplyScalar(Math.cos(bend)).addScaledVector(palm, Math.sin(bend));
    palm.multiplyScalar(Math.cos(bend)).addScaledVector(fingers, -Math.sin(bend));
    fingers.copy(turned);
    if (busy > 0.001) {
      palm.lerp(h.palm, busy).normalize();
      fingers.lerp(h.fingers, busy);
      square(palm, fingers);
    }
    this.turnOver(h, job === 'ball' ? 0 : dt);
    const curl = h.curl.update(lerp(pose[at + A.curl], h.hold.curl, busy), REACT, dt);
    body.setHand(side, fingers, palm, curl, points);
  }

  /** From palm down to palm up is half a turn: a hand gets there over the side, and not from one picture to the next. On the ball the wrist is free. */
  private turnOver(h: Hand, dt: number): void {
    basis.makeBasis(palm, fingers, turned.crossVectors(palm, fingers));
    asked.setFromRotationMatrix(basis);
    if (!this.started || dt <= 0) {
      h.lies.copy(asked);
      return;
    }
    if (h.lies.angleTo(asked) <= TURNS_OVER * dt) {
      h.lies.copy(asked);
      return;
    }
    h.lies.rotateTowards(asked, TURNS_OVER * dt);
    palm.set(1, 0, 0).applyQuaternion(h.lies);
    fingers.set(0, 1, 0).applyQuaternion(h.lies);
  }

  /** How the hand lies on its job, with a wrist that can only bend so far. The middle of the palm stays where it is. */
  private tipOver(h: Hand, lower: Vector3, job: Job, m: Moment): void {
    const { me, dt } = m;
    h.palm.copy(h.hold.from).negate();
    h.fingers.copy(h.hold.fingers);
    let tip = 0;
    if (job === 'ball' && me.dribbling && this.sinceCatch > TWO_HANDS) {
      const back = Math.atan2(-lower.dot(h.palm), -lower.dot(h.fingers));
      const off = smooth(this.above(m) / WRIST.gap);
      const gone = off * (1 - smooth((me.dribblePhase - DRIBBLE.floorAt) / WRIST.opens));
      const most = lerp(WRIST.most, -WRIST.flick, gone);
      const over = WRIST.soft * Math.log1p(Math.exp((back - most) / WRIST.soft));
      tip = Math.min(over, lerp(WRIST.cup, 2, off));
    }
    if (this.started) h.tip.update(tip, WRIST.rate, dt);
    else h.tip.reset(tip);
    turned.copy(h.fingers);
    h.fingers.multiplyScalar(Math.cos(h.tip.value)).addScaledVector(h.palm, Math.sin(h.tip.value));
    h.palm.multiplyScalar(Math.cos(h.tip.value)).addScaledVector(turned, -Math.sin(h.tip.value));
  }

  /** Moves a goal that is too close to the shoulder out to `near`, and the closer it is the more to the front. True if it was too close. */
  private passShoulder(body: Body, near: number): boolean {
    elbow.copy(goal).sub(shoulder);
    const far = elbow.length();
    if (far >= near) return false;
    elbow.addScaledVector(body.chest.z, -1.6 * (near - far)).setLength(near);
    goal.copy(shoulder).add(elbow);
    return true;
  }

  /** An arm that flies off goes around the other player and not through them. */
  private keepOff(h: Hand, m: Moment): void {
    if (this.fooledBy === 0 && h.off.lengthSq() < 1e-6) return;
    // Their chest is a little ahead of their feet.
    const yaw = m.foe.yaw - m.yaw;
    const x = m.foeAt.x - Math.sin(yaw) * OFF.ahead;
    const z = m.foeAt.z - Math.cos(yaw) * OFF.ahead;
    const away = Math.hypot(x, z) || 1;
    turned.set(goal.x - x, 0, goal.z - z);
    const missing = OFF.room - turned.length();
    if (missing > 0) {
      // Out of their middle, and a little back to the own body: right in the middle there would be no way out.
      turned.x -= (x / away) * OFF.back * missing;
      turned.z -= (z / away) * OFF.back * missing;
      turned.setLength(missing * this.fooledBy * smooth((m.foeAt.y + OFF.high - goal.y) / 0.2));
    } else turned.set(0, 0, 0);
    h.off.lerp(turned, 1 - Math.exp(-OFF.rate * m.dt));
    goal.add(h.off);
  }

  /** Where the pose and the arm swing put the wrist. */
  private freeGoal(side: Side, body: Body, m: Moment, pose: Pose, stride: Stride): void {
    const s = signOf(side);
    const at = armAt(side);
    const run = clamp01((stride.pace - 0.6) / m.units.run);
    const rush = clamp01((stride.pace - m.units.run) / (m.units.sprint - m.units.run));
    // Opposite arm and leg go together: the right hand is in front when the left foot lands.
    const beat = Math.cos(stride.cycle * Math.PI * 2) * s * clamp(stride.along, -0.5, 1);
    const swing = beat * run * pose[at + A.curl] * this.style.swing;
    let out = pose[at + A.out] + this.style.bulk;
    let up = pose[at + A.up] + swing * lerp(SWING.jog[1], SWING.sprint[1], rush);
    let forward = pose[at + A.forward] + swing * lerp(SWING.jog[0], SWING.sprint[0], rush);
    // A pose that is changing can lead through the shoulder: go around it in front.
    const far = Math.hypot(out, up, forward);
    const missing = Math.max(0, 0.33 - far);
    out += missing * 0.6;
    forward += missing * 1.1;
    free.copy(shoulder).add(body.chest.along(s * out, up, -forward, elbow)).add(this.trail);
  }

  private jobOf(side: Side, m: Moment): Job {
    const { me, view, foe } = m;
    const s = signOf(side);
    const main = me.ballHand === s;
    toBall.copy(m.ball).sub(shoulder);
    // A dribble goes down to the floor and comes back: what counts is where the hand waits for it.
    if (me.hasBall && me.dribbling) toBall.y += this.above(m);
    const far = toBall.length();

    const prize = showOf(m);
    if (prize) return handAt(prize, main);

    // The one without the ball looks for the ground.
    if (me.sits > SIT.from && !main) return 'floor';
    if (me.hasBall) {
      // The hand that has let go of a shot does not reach across the face for it again.
      const done = me.shotKind !== null && !main && me.shotProgress >= LET_GO[me.shotForm];
      if (far > IN_REACH) return far < 3.2 && !done ? 'ready' : 'free';
      if (!me.shotKind) {
        if (!me.dribbling || this.sinceCatch < TWO_HANDS) return s * m.ball.x < -ACROSS ? 'ready' : 'ball';
        return me.handSide * s > 0.25 ? 'ball' : 'free';
      }
      if (main) return 'ball';
      // The other hand lets go early in a layup and in a dunk.
      return me.shotProgress < LET_GO[me.shotForm] ? 'ball' : 'free';
    }
    if ((main || withBoth(me.shotForm)) && this.sinceDunk > 0 && (this.sinceDunk < LONGEST_HANG || me.hang > 0) && me.airborne) {
      this.hookPoint(m, side, turned);
      if (turned.distanceTo(shoulder) < 0.74) return 'ring';
    }
    if (me.action === 'steal') return side === m.near ? 'poke' : 'free';
    if (side === this.floor) return 'floor';
    if (me.action === 'stumble' && this.fooled) return 'free';
    if (me.action === 'stumble') {
      const side01 = s * m.velocity.x > 0.15 * Math.abs(m.velocity.z);
      return me.actionLength > 0.42 && side01 && me.actionLength - me.actionTime > 0.24 && me.actionTime > 0.05 ? 'floor' : 'free';
    }
    if (this.fooled && me.action === 'free') return 'free';
    const contest = foe.shotKind !== null && (view.ball.owner === foe.id || view.ball.shot?.shooter === foe.id);
    if (me.action === 'jump' || (me.action === 'gather' && contest)) {
      // Up as long as the arm counts: see armOut in src/sim/hands.ts.
      const up = me.action === 'gather' || m.inAir < BLOCK.armUp[1] + BLOCK.armDown / 2;
      // A hand that is up already waits there for the ball, it does not come down for it.
      const waits = me.hands * me.high > 0.3 && !hasBlocked(m) && (m.ball.z > -BESIDE || (view.ball.owner !== null && view.ball.y < BLOCK.fromHeight - SOON));
      if (contest) return side === m.near && up && !waits && this.sinceSwat < 0.2 && !outOfReach(m) ? 'swat' : 'free';
      return view.ball.owner === null && far < 1.5 ? 'ready' : 'free';
    }
    if (this.guard > 0.6 && me.hands === 0 && side === m.near && me.action === 'free' && foe.dribbling && foe.shotKind === null) {
      const { x, z } = m.ball;
      if (Math.hypot(x, z) < TRACE.near && z < -0.2) return 'trace';
    }
    if (view.phase === 'live' && view.ball.owner === null && !me.airborne) {
      return far < 1.35 && m.ball.y < 2.5 && !(view.ball.shot?.shooter === me.id && view.ball.vy > 0) ? 'ready' : 'free';
    }
    if ((me.winded || this.onKnees) && stillStanding(m) && !guarding(m)) return 'knee';
    return 'free';
  }

  /** Puts the palm of a busy hand into `goal`, and how it is turned into `hold`. The ball is up to the caller. */
  private jobGoal(side: Side, job: Job, body: Body, m: Moment, hold: Hold): void {
    const s = signOf(side);
    switch (job) {
      case 'ball':
        this.gripOf(side, m, hold);
        break;

      case 'ready': {
        // Palms open toward a ball that is coming, one on each side of it.
        toBall.copy(m.ball).sub(shoulder);
        const far = toBall.length();
        toBall.divideScalar(far);
        const near = clamp01((1.3 - far) / 0.6);
        goal.copy(shoulder).addScaledVector(toBall, Math.min(far - m.units.ball, lerp(0.42, 0.6, near)));
        goal.x += s * 0.06;
        hold.from.copy(toBall).multiplyScalar(-1);
        hold.from.x += s * 0.7;
        hold.from.normalize();
        hold.fingers.set(s * 0.3, toBall.y > -0.35 ? 1 : -1, -0.35);
        hold.elbow.set(s, -0.6, 0.4);
        hold.curl = 0.12;
        square(hold.from, hold.fingers);
        break;
      }

      case 'ring': {
        this.hookPoint(m, side, goal);
        const x = m.ring.x - goal.x;
        const z = m.ring.z - goal.z;
        const d = Math.hypot(x, z) || 1;
        hold.from.set(-x / d, 0, -z / d);
        hold.fingers.set(0, 1, 0);
        hold.elbow.set(s * 0.8, -0.1, 0.4);
        hold.curl = 0.95;
        break;
      }

      case 'swat': {
        // The palm goes for the ball, as far as the arm gets and never below the shoulder: see blockingHand in src/sim/hands.ts.
        if (this.sinceSwat === 0) {
          this.swatAt.copy(m.ball).sub(shoulder);
          this.swatAt.y = Math.max(BLOCK.lowest, this.swatAt.y);
          this.swatAt.setLength(Math.min(this.swatAt.length() - m.units.ball, reachOf(m) + SHRUG));
        }
        const through = Math.min(1, this.sinceSwat / THROUGH.time);
        goal.copy(this.swatAt);
        goal.y -= THROUGH.down * through;
        goal.z -= THROUGH.forward * through;
        passHead(goal, m);
        goal.add(shoulder);
        // A stretched hand goes on where the arm ends, with the palm to the front.
        toBall.copy(this.swatAt).normalize();
        hold.fingers.set(-s * 0.1, 1, -0.15).lerp(toBall, 0.7).normalize();
        hold.from.set(0, 0.25, 0.5).sub(toBall);
        square(hold.fingers, hold.from);
        hold.elbow.set(s * 0.5, -0.2, -1);
        hold.curl = 0.05;
        break;
      }

      case 'poke': {
        toBall.copy(m.ball).sub(shoulder);
        const far = toBall.length();
        toBall.divideScalar(far);
        goal.copy(shoulder).addScaledVector(toBall, Math.min(far - m.units.ball * 0.8, 0.72));
        hold.fingers.copy(toBall);
        hold.from.set(s * 0.5, 0.85, 0.2).normalize();
        hold.elbow.set(s * 0.9, 0.1, 0.5);
        hold.curl = 0.06;
        square(hold.from, hold.fingers);
        break;
      }

      case 'trace': {
        // Palm up under the ball, ready to flick at it from below.
        const [x, y, z] = this.seen;
        toBall.set(x.value - shoulder.x, clamp(y.value, TRACE.low, TRACE.high) - shoulder.y, z.value - shoulder.z);
        const flat = Math.hypot(toBall.x, toBall.z);
        const out = Math.min(flat, Math.sqrt(Math.max(0.04, TRACE.far ** 2 - toBall.y ** 2)));
        toBall.x *= out / flat;
        toBall.z *= out / flat;
        goal.copy(shoulder).add(toBall);
        hold.from.set(s * 0.15, -0.8, 0.55).normalize();
        hold.fingers.copy(toBall).setY(0).normalize();
        hold.elbow.set(s * 0.7, -0.7, 0.6);
        hold.curl = 0.12;
        square(hold.from, hold.fingers);
        break;
      }

      case 'knee': {
        const { middle, upper } = body.legs[side];
        goal.copy(middle).addScaledVector(upper, 0.05);
        goal.y += 0.035;
        goal.z -= 0.055;
        hold.from.set(s * 0.1, 0.55, -0.83).normalize();
        hold.fingers.set(-s * 0.35, -0.7, -0.5);
        hold.elbow.set(s, 0.1, 0.35);
        hold.curl = 0.3;
        square(hold.from, hold.fingers);
        break;
      }

      case 'floor':
        // Whoever sits down puts it on the ground behind them.
        if (m.me.sits > 0) goal.set(s * SIT.hand[0], 0.02, SIT.hand[1]);
        else goal.set(s * 0.52, 0.02 - m.me.y, 0.02);
        hold.from.set(0, 1, 0);
        hold.fingers.set(s * 0.75, 0, -0.65);
        hold.elbow.set(s * 0.35, -0.5, 1);
        hold.curl = 0.08;
        break;

      case 'free':
        break;
    }
  }

  /** Gap between the ball and the hand that waits for it above. 0 while they touch. */
  private above(m: Moment): number {
    const drop = this.top - m.ball.y;
    if (drop <= DRIBBLE_PUSH) return 0;
    const low = clamp01((0.8 - this.top) / 0.15);
    const wait = lerp(DRIBBLE_WAIT, DRIBBLE_PUSH + 0.02, low);
    const extra = wait - DRIBBLE_PUSH + Math.max(0, this.top - HIGH.from) * HIGH.share;
    return drop - DRIBBLE_PUSH - extra * (1 - Math.exp(-(drop - DRIBBLE_PUSH) / extra));
  }

  private gripOf(side: Side, m: Moment, hold: Hold): void {
    const { me } = m;
    const s = signOf(side);
    const main = me.ballHand === s;
    const t = me.shotProgress;
    const mix = (a: Grip, b: Grip, share: number): void => hold.mix(a, b, share, s);
    const prize = showOf(m);
    if (prize) {
      gripFor(prize, side, main, hold);
      return;
    }
    if (me.shotKind && !main && me.shotForm === 'behind') mix(GRIPS.hold, GRIPS.dunkBack, smooth((t - 0.4) / 0.4));
    else if (me.shotKind && !main) mix(GRIPS.hold, GRIPS.guide, smooth(t / 0.4));
    else if (me.shotKind === 'jumper') mix(GRIPS.shotLow, GRIPS.shotHigh, smooth((t - 0.1) / 0.4));
    else if (me.shotKind === 'layup') mix(GRIPS.shotLow, GRIPS.layup, smooth((t - 0.1) / 0.45));
    else if (me.shotKind === 'dunk') {
      if (me.shotForm === 'behind') mix(GRIPS.shotLow, GRIPS.dunkBack, smooth((t - 0.4) / 0.4));
      else if (t < 0.55) mix(GRIPS.shotLow, GRIPS.dunkUnder, smooth((t - 0.1) / 0.35));
      else mix(GRIPS.dunkUnder, GRIPS.dunkOver, smooth((t - 0.6) / 0.35));
    } else if (me.action === 'fake') {
      // The hands of a real shot on the way up, and both of them around the ball to pull it down.
      const down = comesDown(me);
      const from = main ? GRIPS.shotLow : GRIPS.hold;
      const top = main ? GRIPS.shotHigh : GRIPS.guide;
      if (down > 0) mix(top, GRIPS.hold, down);
      else mix(from, top, goesUp(me));
    } else if (!me.dribbling) mix(GRIPS.hold, GRIPS.hold, 0);
    else if (this.sinceCatch < TWO_HANDS) mix(GRIPS.hold, GRIPS.dribble, main ? smooth(this.sinceCatch / TWO_HANDS) : 0);
    else if (me.flourish === 'inOut') {
      // In with the palm outside, over the top, and out with the palm inside.
      const t01 = me.flourishFor;
      if (t01 < ROLLS.over) mix(GRIPS.dribble, GRIPS.cross, smooth(t01 / 0.12) * (1 - smooth((t01 - ROLLS.from) / (ROLLS.over - ROLLS.from))));
      else mix(GRIPS.roll, GRIPS.dribble, 1 - smooth((t01 - ROLLS.over) / 0.1) * (1 - smooth((t01 - 0.5) / 0.3)));
    } else {
      const plays = me.flourish === 'between' || me.flourish === 'behind' || me.flourish === 'front' ? 1 - smooth((me.flourishFor - 0.72) / 0.25) : 0;
      mix(GRIPS.dribble, me.cross === 'behind' ? GRIPS.wrap : GRIPS.cross, me.action === 'crossover' ? 1 : plays);
    }
  }

  /** The point of the ring closest to the player, a little below the metal where the palm goes. */
  private hookPoint(m: Moment, side: Side, out: Vector3): Vector3 {
    // Two hands go beside each other.
    const way = Math.atan2(-m.ring.x, -m.ring.z) + (m.me.shotForm === 'two' ? signOf(side) * TWO_ON_RING : m.me.shotForm === 'behind' ? -signOf(side) * TWO_ON_RING : 0);
    out.copy(m.ring);
    out.x += Math.sin(way) * m.units.ringRadius;
    out.z += Math.cos(way) * m.units.ringRadius;
    out.y -= HOOK;
    return out;
  }
}

/** Dunks with both hands on the ball, and on the ring after it. */
const withBoth = (form: Form): boolean => form === 'two' || form === 'behind';

/** An arm that reaches from the shoulder to `to` goes past the head of the other one, not through it. */
function passHead(to: Vector3, m: Moment): void {
  elbow.copy(m.foeAt).sub(shoulder);
  elbow.y += m.units.foeHead;
  const along = clamp01(elbow.dot(to) / to.lengthSq());
  elbow.multiplyScalar(-1).addScaledVector(to, along);
  const far = elbow.length();
  if (along < 0.2 || far >= HEAD_ROOM) return;
  // Over it rather than around it.
  elbow.divideScalar(Math.max(0.01, far)).setY(elbow.y + 0.6).normalize();
  to.addScaledVector(elbow, (HEAD_ROOM - far) / along).clampLength(0, reachOf(m) + SHRUG);
}

const stillStanding = (m: Moment): boolean => Math.hypot(m.velocity.x, m.velocity.z) < 0.5;
const guarding = (m: Moment): boolean => m.view.phase === 'live' && m.view.ball.owner === m.foe.id && Math.hypot(m.foeAt.x, m.foeAt.z) < 3;

function closeGap(gap: Vector3, speed: Vector3, rate: number, dt: number): void {
  const fade = Math.exp(-rate * dt);
  for (const k of ['x', 'y', 'z'] as const) {
    const push = speed[k] + rate * gap[k];
    gap[k] = (gap[k] + push * dt) * fade;
    speed[k] = (speed[k] - rate * push * dt) * fade;
  }
}

/** Turns `v` around a direction that is at a right angle to it. */
function rotate(v: Vector3, axis: Vector3, angle: number): void {
  turned.crossVectors(axis, v);
  v.multiplyScalar(Math.cos(angle)).addScaledVector(turned, Math.sin(angle));
}

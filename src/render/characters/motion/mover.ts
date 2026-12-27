import { Vector3 } from 'three';
import type { GameEvent } from '../../../sim/types.ts';
import { clamp, clamp01, lerp, smooth, wrapAngle } from '../../../sim/vec.ts';
import { MOVE } from '../../../config.ts';
import type { GameView, PlayerView } from '../../view.ts';
import type { Rig, Side } from '../bones.ts';
import { JOINT, LENGTH, SIDES, signOf } from '../bones.ts';
import { Body, Frame, turnFoot } from './body.ts';
import { Cloth } from './cloth.ts';
import { Hands } from './hands.ts';
import { Moment } from './moment.ts';
import { Mood } from './mood.ts';
import type { Pose } from './pose.ts';
import { L, P, legAt } from './pose.ts';
import { Posture } from './posture.ts';
import { Spring } from './spring.ts';
import type { Ground } from './stride.ts';
import { Stride } from './stride.ts';

/** Seconds from touching the ground until the knees are straight again. */
const SQUASH = 0.21;
/** Seconds in which the feet let go of the ground, and look for it again before landing. */
const LIFT_OFF = 0.1;
const TOUCH_DOWN = 0.15;
/** Up and down, side to side, and turning of the hips while running. */
const RUN = { bob: 0.032, sway: 0.022, hipTurn: 0.2, hipDrop: 0.07, chestTurn: 0.24 };
/** Breaths per second and how far the chest moves, resting and out of breath. */
const BREATH = { calm: [0.3, 0.012], hard: [0.95, 0.05] };
/** How fast the head follows the ball, and how far it turns from the chest. */
const LOOK = { rate: 13, yaw: 1.2, up: -0.75, down: 0.62 };

const goal = new Vector3();
const airGoal = new Vector3();
const knee = new Vector3();
const hip = new Vector3();
const eyes = new Vector3();
const foot = new Frame();

/** Turns what happens in the game into the motion of one body. */
export class Mover {
  readonly moment = new Moment();
  readonly mood = new Mood();
  private readonly body: Body;
  private readonly posture = new Posture();
  private readonly stride = new Stride();
  private readonly hands = new Hands();
  private readonly cloth: Cloth;
  private readonly shown: Pose;
  private readonly ground: Ground = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, width: 0.12, leftForward: 0, toeOut: 0, slide: 0 };
  /** Speed and age of the last landing. */
  private landing = 0;
  private sinceLanding = SQUASH;
  private readonly drop = new Spring();
  private readonly joltX = new Spring();
  private readonly joltZ = new Spring();
  private readonly headYaw = new Spring();
  private readonly headPitch = new Spring();
  private breath = 0;
  private effort = 0;
  private lastTime = -1;
  private lastX = 0;
  private lastZ = 0;

  constructor(rig: Rig, hair: readonly Readonly<Vector3>[]) {
    this.body = new Body(rig);
    this.cloth = new Cloth(rig, hair);
    this.shown = this.posture.pose.slice();
  }

  update(me: PlayerView, foe: PlayerView, view: GameView, events: readonly GameEvent[], dt: number): void {
    const { moment: m, mood, posture, stride, body } = this;
    const turn = wrapAngle(Math.PI - me.yaw) * mood.turned;
    m.read(me, foe, view, turn, dt);
    body.begin(this.noticeCut(me, view) ? Infinity : dt);
    mood.update(m, events);
    this.feel(m, events);

    this.readGround(m);
    if (!me.airborne) stride.update(this.ground, dt);
    else if (me.vy < 0) stride.hover(this.ground, me.vx * m.toLanding, me.vz * m.toLanding);
    posture.held = this.holdsFollowThrough(m) ? 1 : 0;
    posture.update(m, stride, mood);

    const pose = this.addLife(m);
    this.setHeight(m, pose);
    for (const side of SIDES) this.setLeg(side, m, pose);
    this.look(m, pose);
    this.hands.update(body, m, pose, stride);
    this.cloth.update(body, m);
    this.lastX = me.x;
    this.lastZ = me.z;
    this.lastTime = view.time;
  }

  /** A new game, or a player put somewhere else, starts from a clean stand instead of sliding there. */
  private noticeCut(me: PlayerView, view: GameView): boolean {
    const jumped = Math.hypot(me.x - this.lastX, me.z - this.lastZ) > 1;
    if (this.lastTime >= 0 && !jumped && view.time >= this.lastTime - 0.01) return false;
    this.moment.cut();
    this.mood.reset();
    this.posture.reset();
    this.hands.reset();
    this.cloth.reset();
    this.sinceLanding = SQUASH;
    for (const s of [this.drop, this.joltX, this.joltZ, this.headYaw, this.headPitch]) s.reset();
    this.readGround(this.moment);
    this.stride.reset(this.ground);
    return true;
  }

  /** Landings, collisions and blocks push on the body. */
  private feel(m: Moment, events: readonly GameEvent[]): void {
    const { me, foe } = m;
    for (const e of events) {
      if (e.type === 'land' && e.player === me.id) {
        this.landing = e.speed;
        this.sinceLanding = 0;
        this.stride.land();
      } else if (e.type === 'bump' || (e.type === 'block' && e.player === foe.id)) {
        const d = Math.hypot(m.foeAt.x, m.foeAt.z) || 1;
        const hard = e.type === 'bump' ? clamp(e.speed * 0.8, 1.5, 4) : 2.5;
        this.joltX.speed -= (m.foeAt.x / d) * hard;
        this.joltZ.speed -= (m.foeAt.z / d) * hard;
      }
    }
  }

  private readGround(m: Moment): void {
    const { ground: g } = this;
    const { pose } = this.posture;
    g.x = m.me.x;
    g.z = m.me.z;
    g.vx = m.me.vx;
    g.vz = m.me.vz;
    g.yaw = m.yaw + pose[P.hipYaw];
    g.width = pose[P.feetWidth];
    g.leftForward = pose[P.leftForward];
    g.toeOut = pose[P.toeOut];
    g.slide = this.posture.guard;
  }

  /** After a jump shot the arm stays up until the ball gets there or the player moves on. */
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
      Math.hypot(me.vx, me.vz) < 1.3
    );
  }

  /** Steps, breathing, landings and knocks on top of the pose. */
  private addLife(m: Moment): Pose {
    const { shown: pose, stride } = this;
    const { me, view, dt } = m;
    pose.set(this.posture.pose);

    const grounded = me.airborne ? 0 : 1;
    const run = clamp01((stride.pace - 0.5) / (MOVE.runSpeed * 0.8)) * grounded;
    const upright = 1 - this.posture.guard * 0.75;
    const full = Math.PI * 2;
    const left = Math.cos((stride.cycle - stride.ground * 0.5) * full);
    const both = Math.cos((stride.cycle - stride.ground * 0.5) * full * 2);
    const reach = Math.cos(stride.cycle * full) * clamp(stride.along, -0.4, 1);
    pose[P.crouch] += both * RUN.bob * run * upright;
    pose[P.shiftX] -= left * RUN.sway * run * upright;
    pose[P.hipRoll] += left * RUN.hipDrop * run * upright;
    pose[P.hipYaw] -= reach * RUN.hipTurn * run * upright;
    pose[P.chestYaw] += reach * RUN.chestTurn * run * upright * (me.hasBall ? 0.55 : 1);
    pose[P.chestRoll] -= left * RUN.hipDrop * 0.6 * run * upright;

    const tired = me.winded ? 1 : clamp01((0.45 - me.stamina) / 0.45) * 0.6;
    this.effort += (tired - this.effort) * (1 - Math.exp(-dt * 1.6));
    this.breath = (this.breath + dt * lerp(BREATH.calm[0], BREATH.hard[0], this.effort)) % 1;
    const air = Math.sin(this.breath * full) * lerp(BREATH.calm[1], BREATH.hard[1], this.effort) * (1 - run * 0.6) * grounded;
    pose[P.chestPitch] -= air;
    pose[P.shrug] += air * 0.35;
    pose[P.crouch] -= air * 0.08;
    // Nobody stands like a post: the weight drifts from foot to foot.
    const idle = (1 - run) * grounded;
    pose[P.shiftX] += Math.sin(view.time * 0.9 + me.id * 2) * 0.014 * idle;
    pose[P.hipRoll] += Math.sin(view.time * 0.9 + me.id * 2) * 0.02 * idle;
    if (me.hasBall && me.action === 'free' && grounded) pose[P.crouch] += me.ballDown * 0.022;

    // The hips keep falling at the speed they had, so the landing starts without a jerk.
    const age = Math.min(SQUASH, this.sinceLanding);
    const squash = this.landing * age * (1 - age / SQUASH) ** 2 * grounded;
    this.sinceLanding += dt;
    pose[P.crouch] += squash;
    pose[P.chestPitch] += squash * 1.1;
    pose[P.shrug] -= squash * 0.15;

    const jx = this.joltX.update(0, 13, dt);
    const jz = this.joltZ.update(0, 13, dt);
    pose[P.shiftX] += jx * 0.5;
    pose[P.shiftZ] += jz * 0.5;
    pose[P.chestRoll] += jx * 1.6;
    pose[P.chestPitch] -= jz * 1.6;
    return pose;
  }

  /** Lowers the hips when a planted foot is too far away to stay on the ground. */
  private setHeight(m: Moment, pose: Pose): void {
    const { body, stride } = this;
    const height = JOINT.hips.y - pose[P.crouch];
    body.setTrunk(pose, height);
    let need = 0;
    if (!m.me.airborne) {
      for (const side of SIDES) {
        const f = stride.feet[side];
        if (!f.planted) continue;
        body.hipJoint(side, hip);
        m.toMe(f.x, 0, f.z, goal);
        turnFoot(foot, f.yaw - m.yaw, f.pitch);
        goal.add(foot.along(0, JOINT.ankle.y, JOINT.ankle.z - JOINT.toes.z, airGoal));
        const flat = Math.hypot(goal.x - hip.x, goal.z - hip.z);
        const leg = (LENGTH.thigh + LENGTH.shin) * 0.975;
        const most = goal.y + Math.sqrt(Math.max(0.04, leg * leg - flat * flat));
        need = Math.max(need, Math.min(0.3, hip.y - most));
      }
    }
    const drop = this.drop.update(need, 32, m.dt);
    if (drop > 0.0005) body.setTrunk(pose, height - drop);
  }

  private setLeg(side: Side, m: Moment, pose: Pose): void {
    const { body, stride, mood } = this;
    const { me } = m;
    const f = stride.feet[side];
    const s = signOf(side);
    m.toMe(f.x, f.y, f.z, goal);
    let yaw = wrapAngle(f.yaw - m.yaw);
    let pitch = f.pitch + mood.hop * 4;
    let flat = f.planted ? 1 : 1 - smooth(f.swing / 0.25);
    if (mood.hop > 0.005) flat = 0;

    const air = me.airborne ? smooth(m.inAir / LIFT_OFF) * smooth(m.toLanding / TOUCH_DOWN) : 0;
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

    // Knees go where the toes and the hips point, and a little apart in a wide stance.
    const aim = yaw * 0.6 + pose[P.hipYaw] * 0.4;
    const apart = s * clamp01((pose[P.feetWidth] - 0.1) / 0.2) * 0.35 * (1 - air);
    knee.set(-Math.sin(aim) + apart * Math.cos(aim), 0.1, -Math.cos(aim) - apart * Math.sin(aim));
    body.setLeg(side, goal, yaw, pitch, flat, knee);
  }

  /** Eyes on the ball, on the ring for a shot, and on the way ahead with a dribble. */
  private look(m: Moment, pose: Pose): void {
    const { me, view, foeAt } = m;
    const over = view.phase === 'over';
    if (over && view.winner === me.id) goal.set(0, 2, -6);
    else if (over) goal.set(0, 0.6, -1.6);
    else if (me.shotKind !== null || this.posture.held > 0) goal.copy(m.ring);
    else if (me.hasBall) goal.copy(m.ring).setY(1.9).lerp(foeAt, me.action === 'crossover' ? 0.7 : 0.45);
    else goal.copy(m.ball);

    this.body.chest.point(0, JOINT.head.y + 0.1 - JOINT.chest.y, 0, eyes);
    const dx = goal.x - eyes.x;
    const dy = goal.y - eyes.y;
    const dz = goal.z - eyes.z;
    const chestYaw = pose[P.chestYaw];
    let yaw = wrapAngle(Math.atan2(-dx, -dz) - chestYaw);
    // Something right behind: keep looking over the same shoulder.
    if (Math.abs(yaw) > 2.6) yaw = Math.sign(this.headYaw.value || yaw) * Math.abs(yaw);
    yaw = clamp(yaw, -LOOK.yaw, LOOK.yaw);
    const pitch = clamp(-Math.atan2(dy, Math.max(0.3, Math.hypot(dx, dz))), LOOK.up, LOOK.down);
    const turned = this.headYaw.update(yaw, LOOK.rate, m.dt);
    const nodded = this.headPitch.update(pitch, LOOK.rate, m.dt);
    this.body.setHead(chestYaw + turned, nodded + pose[P.nod], pose[P.chestRoll] * 0.35);
  }
}

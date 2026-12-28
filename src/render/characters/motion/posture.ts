import { JUMP, MOVE, SIM } from '../../../config.ts';
import { clamp, clamp01, forwardX, forwardZ, lerp, rightX, rightZ, smooth, wrapAngle } from '../../../sim/vec.ts';
import type { Side } from '../bones.ts';
import type { Moment } from './moment.ts';
import { Moment as Seen } from './moment.ts';
import type { Mood } from './mood.ts';
import type { Pose, Stances } from './pose.ts';
import { A, P, POSE_SIZE, armAt, blend, legAt } from './pose.ts';
import { settle, sway } from './spring.ts';
import { STANCES } from './stances.ts';
import type { Stride } from './stride.ts';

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

/** A stumble at its worst: lean in radians, how far the hips are carried off the feet, and how deep they sink. */
const FALL = { lean: 0.8, shift: 0.17, drop: 0.1 };

type Track = readonly (readonly [time: number, stance: Stances])[];
/** Jumps, by shotProgress: 1 is the top. The body is longest exactly there. */
const JUMPER: Track = [
  [0.14, STANCES.gather],
  [0.42, STANCES.rise],
  [0.78, STANCES.rise],
  [1, STANCES.peak],
  [1.06, STANCES.peak],
  [1.42, STANCES.late],
];
const LAYUP: Track = [
  [0.14, STANCES.gather],
  [0.55, STANCES.layup],
  [1, STANCES.layup],
  [1.3, STANCES.laidUp],
  [1.65, STANCES.drop],
];
const DUNK: Track = [
  [0.13, STANCES.gather],
  [0.5, STANCES.soar],
  [0.78, STANCES.soar],
  [1.02, STANCES.slam],
];
/** After a dunk: hanging on the ring, then arms down for the landing. */
const DUNKED: Track = [
  [1, STANCES.slam],
  [1.15, STANCES.hang],
  [1.6, STANCES.hang],
  [1.85, STANCES.drop],
];
/** Jumps without the ball, by seconds since the knees began to bend. */
const BLOCK: Track = [
  [0.06, STANCES.load],
  [0.26, STANCES.block],
  [0.54, STANCES.block],
  [0.84, STANCES.drop],
];
const REBOUND: Track = [
  [0.06, STANCES.load],
  [0.24, STANCES.rebound],
  [0.56, STANCES.rebound],
  [0.78, STANCES.drop],
];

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
  /** 1 while the shooting hand stays up after a jump shot. */
  held = 0;

  private readonly aim: Pose = this.pose.slice();
  private readonly speeds: Pose = new Float64Array(this.pose.length);
  private backward = false;
  /** Way the body falls in a stumble, in the world. */
  private fallX = 0;
  private fallZ = 0;
  private falling = false;

  reset(): void {
    this.pose.set(STANCES.stand[1]);
    this.speeds.fill(0);
  }

  update(m: Moment, stride: Stride, mood: Mood): void {
    if (m.dt <= 0) return;
    const { aim } = this;
    const { me } = m;
    this.guard += (this.wantGuard(m) - this.guard) * (1 - Math.exp(-m.dt * 9));
    const hand: Side = me.ballHand > 0 ? 1 : 0;
    let rate = RATE.move;
    if (me.action !== 'stumble') this.falling = false;

    if (me.action === 'gather' || me.airborne) {
      this.jump(m, hand);
      rate = RATE.jump;
    } else if (me.action === 'steal') {
      aim.set(STANCES.reach[m.near]);
      rate = RATE.quick;
    } else if (me.action === 'stumble') {
      this.topple(m);
      rate = RATE.quick;
    } else {
      this.move(m, stride, hand);
      rate = me.action === 'crossover' ? RATE.snap : RATE.move;
      if (mood.apply(aim, m, stride.pace)) rate = RATE.calm;
    }
    if (rate === RATE.jump) settle(this.pose, this.speeds, aim, rate, m.dt);
    else {
      for (const { from, to, quick, loose } of PARTS) {
        if (loose > 0) sway(this.pose, this.speeds, aim, rate * quick, loose, m.dt, from, to);
        else settle(this.pose, this.speeds, aim, rate * quick, m.dt, from, to);
      }
    }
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

  /** Standing, dribbling, guarding and running, and everything between them. */
  private move(m: Moment, stride: Stride, hand: Side): void {
    const { aim, guard } = this;
    const { me, view } = m;
    const pace = clamp01((stride.pace - 0.4) / (MOVE.runSpeed * 0.8));
    const rush = clamp01((stride.pace - MOVE.runSpeed * 0.98) / (MOVE.sprintSpeed * 0.92 - MOVE.runSpeed));

    if (me.hasBall) {
      aim.set((me.dribbling ? STANCES.dribble : STANCES.secure)[hand]);
      blend(aim, STANCES.drive[hand], pace);
      if (me.action === 'crossover') blend(aim, STANCES.cross[hand], 0.9);
    } else {
      aim.set(STANCES.stand[hand]);
      if (view.phase === 'live' || view.phase === 'check') blend(aim, STANCES.ready[hand], 0.8);
      const watching = view.ball.owner === null ? this.held : 0;
      blend(aim, STANCES.jog[hand], pace);
      if (watching > 0) blend(aim, STANCES.followThrough[hand], watching);
    }
    const stand = 1 - pace;
    const hips = aim[P.hipPitch];
    blend(aim, STANCES.sprint[hand], rush * (me.hasBall ? 0.55 : 1));
    blend(aim, STANCES.guard[m.near], guard);
    if (me.winded) blend(aim, STANCES.winded[hand], stand * (1 - guard) * (me.hasBall ? 0 : 1));

    this.turnHips(m, pace, hips);
    this.faceTheBall(m);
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
    const share = pace * (1 - guard * 0.85);
    aim[P.hipYaw] += turned * share;
    aim[P.chestYaw] += turned * share * 0.3;
    // The forward lean of a run follows the way the body goes.
    const ahead = Math.cos(way);
    const lean = aim[P.chestPitch];
    aim[P.chestPitch] = lerp(lean, lean * clamp(ahead, 0.35, 1), share);
    aim[P.chestRoll] -= Math.sin(way) * lean * 0.45 * share;
    aim[P.hipPitch] = lerp(aim[P.hipPitch], Math.max(upright, aim[P.hipPitch]) * clamp(ahead, 0.2, 1), share);
  }

  private jump(m: Moment, hand: Side): void {
    const { aim } = this;
    const { me, view, foe } = m;
    if (me.shotKind) {
      if (me.released) {
        if (me.shotKind === 'jumper') aim.set(STANCES.followThrough[hand]);
        else if (me.shotKind === 'dunk') follow(aim, DUNKED, me.shotProgress, hand);
        else follow(aim, LAYUP, Math.max(1, me.shotProgress), hand);
        return;
      }
      const track = me.shotKind === 'jumper' ? JUMPER : me.shotKind === 'layup' ? LAYUP : DUNK;
      // Progress runs from the first bend of the knees to the top of the jump.
      const length = JUMP.gather + (me.shotKind === 'dunk' ? JUMP.dunkSpeed : JUMP.speed) / SIM.gravity;
      follow(aim, track, me.shotProgress + JUMP_LEAD / length, hand);
      return;
    }
    if (me.hasBall) {
      aim.set(STANCES.secure[hand]);
      return;
    }
    const time = (me.action === 'gather' ? me.actionTime : JUMP.gather + m.inAir) + JUMP_LEAD;
    const contest = foe.shotKind !== null && (view.ball.owner === foe.id || view.ball.shot?.shooter === foe.id);
    follow(aim, contest ? BLOCK : REBOUND, time, m.near);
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
    // They come up again while they stumble, not all at once at the end.
    const fall = deep * smooth(left / (me.actionLength * 0.7));
    aim.set(STANCES.topple[x > 0 ? 1 : 0]);
    aim[P.chestRoll] += x * FALL.lean * fall;
    aim[P.chestPitch] += clamp(-z, -0.35, 1) * FALL.lean * fall;
    aim[P.hipRoll] += x * FALL.lean * 0.35 * fall;
    aim[P.hipPitch] += clamp(-z, -0.3, 1) * FALL.lean * 0.3 * fall;
    aim[P.shiftX] += x * FALL.shift * fall;
    aim[P.shiftZ] += z * FALL.shift * fall;
    aim[P.crouch] += (Math.abs(x) * FALL.drop + 0.03) * fall;
    aim[armAt(0) + A.up] += wheel * 0.16 * fall;
    aim[armAt(1) + A.up] -= wheel * 0.16 * fall;
  }
}

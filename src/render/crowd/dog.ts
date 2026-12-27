import { Matrix4, Vector3 } from 'three';
import { FENCE } from '../../sim/court.ts';
import type { GameEvent } from '../../sim/types.ts';
import { clamp, clamp01, lerp, smooth, wrapAngle, yawOf } from '../../sim/vec.ts';
import type { GameView } from '../view.ts';
import { joint, reach, storeBone } from './bones.ts';
import { DOG, DOG_BONE } from './dog-shape.ts';
import { GROUND } from './furniture.ts';
import { Spring } from './spring.ts';

/** Its path along the outside of the baseline fence. It steps back a little to stand up against the wire. */
const PATH = { z: FENCE.minZ - 0.2, end: 8.6, stepBack: 0.17 };
/** It never stops right behind the pole, where nobody would see it. */
const POLE = 0.85;
/** It gets up when the ball is this far off to the side, and stops when it is this close. */
const LAZY = { start: 1.1, stop: 0.3 };
/** Top speed in m/s, and how quickly it gets there and stops. */
const RUN = { speed: 3.6, pickUp: 8 };
/** Length of one full stride in meters, and how high the paws lift. */
const STRIDE = { length: 0.62, lift: 0.075 };
/** Seconds it stays up at the fence after a dunk, and the hops in that time. */
const HOP = { length: 1.75, rate: 2.1, height: 0.13 };
/** Body angle in radians while sitting, and while standing up against the fence. */
const TILT = { sit: 0.86, up: 1.12 };

const root = new Matrix4();
const hips = new Matrix4();
const chest = new Matrix4();
const level = new Matrix4();
const part = new Matrix4();
const upper = new Matrix4();
const lower = new Matrix4();
const from = new Vector3();
const to = new Vector3();
const forward = new Vector3();
const backward = new Vector3();

/** The yard dog. It keeps level with the ball, sits down when play stops, and loves dunks. */
export class Dog {
  private readonly matrices: Float32Array;
  private readonly first: number;
  private x = -POLE;
  private speed = 0;
  /** Heading as a turn away from the court: a quarter turn is along the fence to the right. */
  private readonly heading = new Spring(0.5);
  private readonly sit = new Spring(1);
  private readonly up = new Spring();
  private readonly joy = new Spring();
  private readonly lookSide = new Spring();
  private readonly lookUp = new Spring();
  private readonly gait = new Spring();
  private side: 1 | -1 = 1;
  private following = false;
  private stride = 0;
  private clock = 0;
  private hopUntil = -1;
  private joyUntil = -1;

  constructor(matrices: Float32Array, firstBone: number) {
    this.matrices = matrices;
    this.first = firstBone;
  }

  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    this.clock += dt;
    for (const e of events) {
      if (e.type === 'score') this.joyUntil = this.clock + (e.shot.kind === 'dunk' ? 3.4 : 2);
      if (e.type === 'score' && e.shot.kind === 'dunk') this.hopUntil = this.clock + HOP.length;
    }
    const hopping = this.clock < this.hopUntil;
    const playing = view.phase === 'live';
    this.move(view.ball.x, playing && !hopping, dt);
    const still = !playing && !hopping && Math.abs(this.speed) < 0.4;
    const sit = this.sit.follow(still ? 1 : 0, still ? 4.5 : 8, dt);
    const up = this.up.follow(hopping ? 1 : 0, hopping ? 10 : 7, dt);
    const joy = this.joy.follow(this.clock < this.joyUntil ? 1 : 0, 6, dt);
    this.look(view, hopping, dt);
    this.pose(smooth(sit), smooth(up), joy);
  }

  /** Runs along the fence. To turn around it swings past the court, never past the crowd. */
  private move(ballX: number, playing: boolean, dt: number): void {
    const hidden = Math.abs(ballX) < POLE;
    const goal = hidden ? (this.x < 0 ? -POLE : POLE) : clamp(ballX, -PATH.end, PATH.end);
    const off = goal - this.x;
    this.following = playing && Math.abs(off) > (this.following ? LAZY.stop : LAZY.start);
    if (this.following) this.side = off > 0 ? 1 : -1;
    const want = this.following ? RUN.speed * smooth(0.35 + Math.abs(off) / 2.5) : 0;
    this.speed += (want - this.speed) * (1 - Math.exp(-RUN.pickUp * dt));

    const running = this.speed > 0.35;
    const before = this.heading.value;
    // At rest it looks through the fence at an angle, which shows more dog than a view from the front.
    const turn = this.clock < this.hopUntil ? 0 : (running || this.following ? Math.PI / 2 : 0.62) * this.side;
    const heading = this.heading.follow(turn, 9, dt);
    // It only gets ahead as far as it already faces that way.
    const step = this.speed * Math.max(0, Math.sin(heading) * this.side) * dt;
    this.x = clamp(this.x + step * this.side, -PATH.end, PATH.end);
    const walked = step + Math.abs(heading - before) * 0.16;
    this.stride = (this.stride + walked / STRIDE.length) % 1;
    this.gait.follow(clamp01(walked / dt / 1.3), 14, dt);
  }

  private look(view: GameView, hopping: boolean, dt: number): void {
    const { ball } = view;
    const dx = ball.x - this.x;
    const dz = ball.z - PATH.z;
    const side = wrapAngle(yawOf(dx, dz) - this.yaw);
    const raise = Math.atan2(ball.y - 0.6, Math.hypot(dx, dz));
    this.lookSide.follow(clamp(side, -1.1, 1.1), 10, dt);
    this.lookUp.follow(hopping ? 0.35 : clamp(raise, -0.35, 0.7), 10, dt);
  }

  private get yaw(): number {
    return Math.PI + this.heading.value;
  }

  private pose(sit: number, up: number, joy: number): void {
    const stand = Math.max(0, 1 - sit - up);
    const run = this.gait.value * stand;
    const beat = this.stride * Math.PI * 2;
    // Three hops that die down when it lets go of the fence.
    const hop = Math.abs(Math.sin(this.clock * Math.PI * HOP.rate)) * HOP.height * up;
    const bounce = Math.abs(Math.sin(beat)) * 0.028 * run;
    const breath = Math.sin(this.clock * 5.5) * 0.004;

    root.makeRotationY(this.yaw).setPosition(this.x, GROUND, PATH.z - PATH.stepBack * up);
    const tilt = TILT.sit * sit + TILT.up * up + Math.sin(beat * 2) * 0.03 * run;
    const { hip, spine, shoulder, neck, tail } = DOG;
    joint(
      hips,
      root,
      0,
      lerp(hip.y, 0.15, sit) - 0.02 * up + hop + bounce + breath,
      hip.z - 0.1 * sit - 0.02 * up,
      tilt,
      0,
      Math.sin(beat) * 0.04 * run,
    );
    // The back is straight on the run and rounds a little for the other two.
    joint(chest, hips, 0, spine.y - hip.y, spine.z - hip.z, 0.1 * sit - 0.12 * up, 0, 0);
    this.store(DOG_BONE.hips, hips, 0, hip.y, hip.z);
    this.store(DOG_BONE.chest, chest, 0, spine.y, spine.z);

    // The neck first makes up for the angle of the body, so the head stays level.
    joint(level, chest, 0, neck.y - spine.y, neck.z - spine.z, -tilt * 0.94 - 0.1 * sit + 0.12 * up, 0, 0);
    const nod = Math.sin(beat * 2 + 0.6) * 0.05 * run;
    joint(part, level, 0, 0.02 * sit, 0, this.lookUp.value * 0.8 + nod - 0.05 * run, this.lookSide.value, Math.sin(this.clock * 0.7) * 0.07);
    this.store(DOG_BONE.head, part, 0, neck.y, neck.z);

    const wag = Math.sin(this.clock * 19) * (0.1 + 0.55 * joy + 0.5 * up) + Math.sin(beat) * 0.12 * run;
    joint(part, hips, 0, tail.y - hip.y, tail.z - hip.z, -0.5 * sit - 0.35 * up, wag * 0.8, wag * 0.5);
    this.store(DOG_BONE.tail, part, 0, tail.y, tail.z);

    forward.set(0, 0, -1).transformDirection(root);
    backward.set(0, 0, 1).transformDirection(root);
    for (const s of [1, -1] as const) {
      // Diagonal legs move together.
      const swing = this.stride + (s === 1 ? 0 : 0.5);
      this.frontLeg(s, swing, run, sit, up, hop, shoulder);
      this.hindLeg(s, swing + 0.5, run, sit, up, hop);
    }
  }

  private frontLeg(s: 1 | -1, phase: number, run: number, sit: number, up: number, hop: number, at: typeof DOG.shoulder): void {
    const { spine, front } = DOG;
    from.set(s * at.x, at.y - spine.y, at.z - spine.z).applyMatrix4(chest);
    const z = lerp(lerp(at.z, -0.16, sit), -0.33, up);
    to.set(s * lerp(at.x - 0.008, 0.13, up), lerp(0, 0.79 + s * 0.05 + hop * 0.8, up), z);
    stepOf(to, phase, run);
    to.applyMatrix4(root);
    reach(upper, lower, from, to, front.upper, front.lower, backward);
    const [arm, fore] = s === 1 ? [DOG_BONE.armR, DOG_BONE.foreR] : [DOG_BONE.armL, DOG_BONE.foreL];
    this.store(arm, upper, s * at.x, at.y, at.z);
    this.store(fore, lower, s * at.x, at.y - front.upper, at.z);
  }

  private hindLeg(s: 1 | -1, phase: number, run: number, sit: number, up: number, hop: number): void {
    const { hip, hind } = DOG;
    from.set(s * hip.x, 0, 0).applyMatrix4(hips);
    // Where the toes are, then the hock above and behind them. Sitting, the whole foot lies flat.
    to.set(s * (hip.x + 0.035 * sit + 0.02 * up), hop * 0.75 * up, lerp(hip.z + 0.02, -0.02, sit) - 0.05 * up);
    const lifted = stepOf(to, phase, run);
    const angle = lerp(0.28, 1.42, sit) + lifted * 0.75 + up * 0.15;
    to.y += Math.cos(angle) * hind.foot;
    to.z += Math.sin(angle) * hind.foot;
    joint(part, root, to.x, to.y, to.z, -angle, 0, 0);
    to.applyMatrix4(root);
    reach(upper, lower, from, to, hind.upper, hind.lower, forward);
    const [thigh, shin, foot] =
      s === 1 ? [DOG_BONE.thighR, DOG_BONE.shinR, DOG_BONE.footR] : [DOG_BONE.thighL, DOG_BONE.shinL, DOG_BONE.footL];
    const x = s * hip.x;
    this.store(thigh, upper, x, hip.y, hip.z);
    this.store(shin, lower, x, hip.y - hind.upper, hip.z);
    this.store(foot, part.setPosition(to), x, hip.y - hind.upper - hind.lower, hip.z);
  }

  private store(bone: number, m: Matrix4, x: number, y: number, z: number): void {
    storeBone(this.matrices, this.first + bone, m, x, y, z);
  }
}

/** Moves a paw along its step: half the stride on the ground going back, half in the air going forward. Returns how high it is, 0..1. */
function stepOf(paw: Vector3, phase: number, run: number): number {
  const t = phase % 1;
  const half = (STRIDE.length / 4) * run;
  if (t < 0.5) {
    paw.z += lerp(-half, half, t * 2);
    return 0;
  }
  const swing = (t - 0.5) * 2;
  const height = Math.sin(Math.PI * swing) * run;
  paw.z += lerp(half, -half, smooth(swing));
  paw.y += STRIDE.lift * height;
  return height;
}

import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, clamp01, smooth } from '../../../sim/vec.ts';
import type { LIMB, Rig, Side } from '../bones.ts';
import { BONE, JOINT, LENGTH, limbBone, signOf } from '../bones.ts';
import { Limb, bendLimb } from './limb.ts';
import type { Build } from './limb.ts';
import type { Pose } from './pose.ts';
import { P } from './pose.ts';

const ARM: Build = {
  first: LENGTH.upperArm,
  second: LENGTH.forearm,
  reach: (LENGTH.upperArm + LENGTH.forearm) * 0.997,
  soft: 0.02,
  bends: 1,
};
/** This many meters down, long legs are bent so much that the hips are as low as anybody's. */
const DEEP = 0.35;
const LEG: Build = {
  first: LENGTH.thigh,
  second: LENGTH.shin,
  reach: (LENGTH.thigh + LENGTH.shin) * 0.99,
  soft: 0.06,
  bends: -1,
};
/** A bent joint is stretched up to this much across, so knees and elbows do not pinch. */
const JOINT_STRETCH = 1.28;
/** Bend of the two rows of finger joints in a full fist, in radians. */
const FIST = [1.35, 1.55];

/** A joint: where it is, and where its resting x, y and z axes point. */
export class Frame {
  readonly at = new Vector3();
  readonly x = new Vector3(1, 0, 0);
  readonly y = new Vector3(0, 1, 0);
  readonly z = new Vector3(0, 0, 1);

  turn(q: Quaternion): void {
    matrix.makeRotationFromQuaternion(q).extractBasis(this.x, this.y, this.z);
  }

  /** An offset along the axes of this joint. */
  along(x: number, y: number, z: number, out: Vector3): Vector3 {
    return out.set(0, 0, 0).addScaledVector(this.x, x).addScaledVector(this.y, y).addScaledVector(this.z, z);
  }

  /** The point at that offset from this joint. */
  point(x: number, y: number, z: number, out: Vector3): Vector3 {
    return this.along(x, y, z, out).add(this.at);
  }
}

const matrix = new Matrix4();
const euler = new Euler();
const between = new Quaternion();
const x = new Vector3();
const y = new Vector3();
const z = new Vector3();
const at = new Vector3();
const ankle = new Vector3();
const knuckles = new Vector3();
const reach = new Vector3();

/** Yaw turns left, pitch leans forward, roll leans right. */
export const lean = (q: Quaternion, yaw: number, pitch: number, roll: number): Quaternion =>
  q.setFromEuler(euler.set(-pitch, yaw, -roll, 'YXZ'));

/**
 * The skeleton in the space of the character: x to the right, y up, z to the
 * back. Takes a pose and goals for hands and feet, and works out every joint.
 */
export class Body {
  readonly hips = new Frame();
  readonly chest = new Frame();
  readonly head = new Frame();
  readonly arms: readonly [Limb, Limb] = [new Limb(), new Limb()];
  readonly legs: readonly [Limb, Limb] = [new Limb(), new Limb()];

  private readonly rig: Rig;
  private readonly arm: Build = { ...ARM };
  private readonly leg: Build = { ...LEG };
  /** How many meters of the height the legs have from the trunk. */
  private readonly longer: number;
  /** From hip to ankle on a straight leg. */
  readonly legLength: number;
  /** Height of the trunk, times the usual. */
  readonly trunk: number;
  private readonly waist = new Frame();
  private readonly neck = new Frame();
  private readonly hand = new Frame();
  private readonly foot = new Frame();
  private readonly hipTurn = new Quaternion();
  private readonly chestTurn = new Quaternion();
  private readonly headTurn = new Quaternion();
  /** Seconds since the last frame. Infinity after a cut: joints go where they belong at once. */
  private dt = Infinity;

  /** `legs` is how many meters of the height go from the trunk to the legs. */
  constructor(rig: Rig, legs = 0) {
    this.rig = rig;
    const { leg } = this;
    const longer = 1 + legs / (LEG.first + LEG.second);
    leg.first = LEG.first * longer;
    leg.second = LEG.second * longer;
    leg.reach = LEG.reach * longer;
    this.legLength = leg.first + leg.second;
    this.longer = legs;
    this.trunk = 1 - legs / (JOINT.shoulder.y - JOINT.hips.y);
  }

  begin(dt: number): void {
    this.dt = dt;
  }

  /** How high the hips are above the feet, that many meters down from standing straight. */
  hipsAt(crouch: number): number {
    return JOINT.hips.y - crouch + this.longer * (1 - clamp01(crouch / DEEP));
  }

  /** Hips, back and chest. `height` is where the hips are above the feet. */
  setTrunk(pose: Pose, height: number): void {
    const { hips, waist, chest, trunk } = this;
    lean(this.hipTurn, pose[P.hipYaw], pose[P.hipPitch], pose[P.hipRoll]);
    lean(this.chestTurn, pose[P.chestYaw], pose[P.chestPitch], pose[P.chestRoll]);
    hips.turn(this.hipTurn);
    hips.at.set(pose[P.shiftX], height, pose[P.shiftZ]);
    waist.turn(between.slerpQuaternions(this.hipTurn, this.chestTurn, 0.5));
    hips.point(0, (JOINT.waist.y - JOINT.hips.y) * trunk, JOINT.waist.z - JOINT.hips.z, waist.at);
    chest.turn(this.chestTurn);
    waist.point(0, (JOINT.chest.y - JOINT.waist.y) * trunk, JOINT.chest.z - JOINT.waist.z, chest.at);
    this.write(BONE.hips, hips, trunk);
    this.write(BONE.waist, waist, trunk);
    this.write(BONE.chest, chest, trunk);
  }

  /** Neck and head. The angles are measured from the character, not from the chest. */
  setHead(yaw: number, pitch: number, roll: number): void {
    const { chest, neck, head } = this;
    lean(this.headTurn, yaw, pitch, roll);
    head.turn(this.headTurn);
    neck.turn(between.slerpQuaternions(this.chestTurn, this.headTurn, 0.45));
    chest.point(0, (JOINT.neck.y - JOINT.chest.y) * this.trunk, JOINT.neck.z - JOINT.chest.z, neck.at);
    neck.point(0, JOINT.head.y - JOINT.neck.y, JOINT.head.z - JOINT.neck.z, head.at);
    this.write(BONE.neck, neck);
    this.write(BONE.head, head);
  }

  /** Where the shoulder sits before it moves with the arm. */
  shoulderRest(side: Side, out: Vector3): Vector3 {
    const { shoulder, chest } = JOINT;
    return this.chest.point(signOf(side) * shoulder.x, (shoulder.y - chest.y) * this.trunk, shoulder.z - chest.z, out);
  }

  /**
   * Puts the wrist at the goal with the elbow toward `elbow`. The shoulder
   * rises and slides toward the goal first, as a real one does.
   */
  setArm(side: Side, goal: Vector3, elbow: Vector3, shrug: number): void {
    const { chest, rig } = this;
    const s = signOf(side);
    const limb = this.arms[side];
    const root = this.shoulderRest(side, limb.root);
    reach.copy(goal).sub(root);
    const up = smooth((reach.dot(chest.y) + 0.05) / 0.6);
    const ahead = smooth((-reach.dot(chest.z) - 0.15) / 0.45);
    const across = clamp01((-s * reach.dot(chest.x)) / 0.4);
    root.add(chest.along(-s * (up * 0.03 + across * 0.02), shrug + up * 0.07, -ahead * 0.045, at));
    // The last bit of reach comes from the shoulder blade.
    reach.copy(goal).sub(root);
    const far = reach.length();
    const missing = clamp(far - this.arm.reach * 0.96, 0, 0.06);
    if (missing > 0) root.addScaledVector(reach, missing / far);
    rig.place(limbBone(side, 'girdle'), root, chest.x, chest.y, chest.z);

    bendLimb(limb, this.arm, goal, elbow, this.dt);
    this.setBones(side, limb, 'upperArm', 'elbow', 'forearm', this.arm.first / ARM.first);
  }

  /** Arms that are this much longer than the usual ones. */
  growArms(longer: number): void {
    const { arm } = this;
    arm.first = ARM.first * longer;
    arm.second = ARM.second * longer;
    arm.reach = ARM.reach * longer;
  }

  /** `fingers` is where the fingers point and `palm` where the palm looks. Both have length 1. `points` stretches the index finger. */
  setHand(side: Side, fingers: Vector3, palm: Vector3, curl: number, points = 0): void {
    const { rig, hand } = this;
    const s = signOf(side);
    const { end, hinge, lower } = this.arms[side];
    hand.at.copy(end);
    hand.y.copy(fingers).negate();
    hand.x.copy(palm).multiplyScalar(-s);
    hand.z.crossVectors(hand.x, hand.y);
    this.write(limbBone(side, 'hand'), hand);

    // The end of the forearm takes over most of the hand's turn, so the wrist is never wrung out.
    z.crossVectors(hinge, lower);
    const twist =
      2 *
      Math.atan2(
        hinge.dot(hand.z) - z.dot(hand.x),
        1 + hinge.dot(hand.x) + lower.dot(hand.y) + z.dot(hand.z),
      );
    x.copy(hinge).multiplyScalar(Math.cos(twist * 0.62)).addScaledVector(z, -Math.sin(twist * 0.62));
    z.crossVectors(x, lower);
    rig.place(limbBone(side, 'wrist'), end, x, lower, z);

    at.copy(end).addScaledVector(hand.y, JOINT.knuckles.y - JOINT.wrist.y);
    knuckles.copy(at);
    for (const [base, tip, bent] of [['fingers', 'fingertips', curl], ['index', 'indexTip', curl * (1 - points)]] as const) {
      at.copy(knuckles);
      this.setFingers(side, base, bent * FIST[0]);
      at.addScaledVector(y, JOINT.fingerJoint.y - JOINT.knuckles.y);
      this.setFingers(side, tip, bent * (FIST[0] + FIST[1]));
    }
  }

  /** Curls a row of finger joints toward the palm. Leaves the direction back up the finger in `y`. */
  private setFingers(side: Side, name: 'fingers' | 'fingertips' | 'index' | 'indexTip', angle: number): void {
    const { hand } = this;
    const c = Math.cos(angle);
    const n = Math.sin(angle) * signOf(side);
    x.copy(hand.x).multiplyScalar(c).addScaledVector(hand.y, -n);
    y.copy(hand.y).multiplyScalar(c).addScaledVector(hand.x, n);
    this.rig.place(limbBone(side, name), at, x, y, hand.z);
  }

  hipJoint(side: Side, out: Vector3): Vector3 {
    const { hip, hips } = JOINT;
    return this.hips.point(signOf(side) * hip.x, hip.y - hips.y, hip.z - hips.z, out);
  }

  /**
   * Stands the foot on `ball`, the point under the ball of the foot, with the
   * heel lifted by `pitch`. `flat` keeps the toes level while the heel is up.
   */
  setLeg(side: Side, ball: Vector3, yaw: number, pitch: number, flat: number, knee: Vector3): void {
    const { foot, rig } = this;
    const limb = this.legs[side];
    this.hipJoint(side, limb.root);
    turnFoot(foot, yaw, pitch);
    ankle.copy(ball).add(foot.along(0, JOINT.ankle.y, JOINT.ankle.z - JOINT.toes.z, at));
    bendLimb(limb, this.leg, ankle, knee, this.dt);
    foot.at.copy(limb.end);
    this.write(limbBone(side, 'foot'), foot);
    // Out of reach, the whole foot comes along with the leg.
    at.copy(limb.end).sub(ankle).add(ball);
    turnFoot(foot, yaw, pitch * (1 - flat));
    rig.place(limbBone(side, 'toes'), at, foot.x, foot.y, foot.z);
    this.setBones(side, limb, 'thigh', 'knee', 'shin', this.leg.first / LEG.first);
  }

  private setBones(side: Side, limb: Limb, first: keyof typeof LIMB, joint: keyof typeof LIMB, second: keyof typeof LIMB, longer = 1): void {
    const { rig } = this;
    z.crossVectors(limb.hinge, limb.upper);
    rig.place(limbBone(side, first), limb.root, limb.hinge, y.copy(limb.upper).multiplyScalar(longer), z);
    z.crossVectors(limb.hinge, limb.lower);
    rig.place(limbBone(side, second), limb.middle, limb.hinge, y.copy(limb.lower).multiplyScalar(longer), z);
    y.copy(limb.upper).add(limb.lower).normalize();
    z.crossVectors(limb.hinge, y).multiplyScalar(Math.min(JOINT_STRETCH, 1 / Math.max(0.1, y.dot(limb.upper))));
    rig.place(limbBone(side, joint), limb.middle, limb.hinge, y, z);
  }

  private write(bone: number, f: Frame, tall = 1): void {
    this.rig.place(bone, f.at, f.x, y.copy(f.y).multiplyScalar(tall), f.z);
  }
}

/** Axes of a foot that points along `yaw` with its heel lifted by `pitch`. */
export function turnFoot(foot: Frame, yaw: number, pitch: number): void {
  const c = Math.cos(pitch);
  foot.x.set(Math.cos(yaw), 0, -Math.sin(yaw));
  foot.z.set(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c);
  foot.y.crossVectors(foot.z, foot.x);
}

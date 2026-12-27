import { Matrix4, Vector3 } from 'three';
import { joint, reach, storeBone } from './bones.ts';
import type { Frame } from './frame.ts';
import { BONE, BONES_PER_PERSON } from './frame.ts';

/** Mouth height while quiet, as a share of wide open. */
const LIPS = 0.15;
/** How far a frown lifts the middle of the mouth, as a share of the head's height. */
const FROWN = 0.055;

/** Angles of one arm in radians. All zero is hanging straight down. */
export interface ArmPose {
  /** Forward and up. */
  swing: number;
  /** Away from the body. */
  out: number;
  /** Turns the elbow, so a bent forearm points inward. */
  twist: number;
  bend: number;
}

export interface FootPose {
  x: number;
  y: number;
  z: number;
  /** Turns the toes outward. */
  splay: number;
  /** Points the toes down. */
  point: number;
}

/** Everything that moves on one person, in radians and meters from standing straight. */
export interface Pose {
  hipX: number;
  hipY: number;
  hipZ: number;
  hipTurn: number;
  hipLean: number;
  hipTip: number;
  /** Turns are to the left, leans are forward, tips are to the right. */
  turn: number;
  lean: number;
  tip: number;
  headTurn: number;
  headNod: number;
  headTip: number;
  right: ArmPose;
  left: ArmPose;
  footR: FootPose;
  footL: FootPose;
  /** How far the knees point outward. */
  knees: number;
  /** 0 is closed, 1 is wide open. */
  mouth: number;
  /** 0 is a small smile, 1 is a frown. */
  frown: number;
}

const arm = (): ArmPose => ({ swing: 0, out: 0, twist: 0, bend: 0 });
const foot = (x: number): FootPose => ({ x, y: 0, z: 0, splay: 0.12, point: 0 });

export const standingPose = (f: Frame): Pose => ({
  hipX: 0,
  hipY: 0,
  hipZ: 0,
  hipTurn: 0,
  hipLean: 0,
  hipTip: 0,
  turn: 0,
  lean: 0,
  tip: 0,
  headTurn: 0,
  headNod: 0,
  headTip: 0,
  right: arm(),
  left: arm(),
  footR: foot(f.hipX),
  footL: foot(-f.hipX),
  knees: 0.15,
  mouth: 0,
  frown: 0,
});

const scale = new Matrix4();
const upper = new Matrix4();
const lower = new Matrix4();
const hip = new Vector3();
const ankle = new Vector3();
const knee = new Vector3();

/** Turns a pose into the matrices of one person's bones. Feet stay where the pose puts them. */
export class Rig {
  /** Where the person stands and faces. */
  readonly root = new Matrix4();
  readonly head = new Matrix4();
  /** The seat a child has on this person's shoulders. */
  readonly shoulders = new Matrix4();
  private readonly hips = new Matrix4();
  private readonly chest = new Matrix4();
  readonly frame: Frame;
  private readonly matrices: Float32Array;
  private readonly first: number;

  constructor(frame: Frame, matrices: Float32Array, person: number) {
    this.frame = frame;
    this.matrices = matrices;
    this.first = person * BONES_PER_PERSON;
  }

  apply(p: Pose): void {
    const { frame: f, root, hips, chest, head } = this;
    joint(hips, root, p.hipX, f.hipY + p.hipY, p.hipZ, -p.hipLean, p.hipTurn, -p.hipTip);
    joint(chest, hips, 0, f.waistY - f.hipY, 0, -p.lean, p.turn, -p.tip);
    joint(head, chest, 0, f.neckY - f.waistY, f.neckZ, -p.headNod, p.headTurn, -p.headTip);
    joint(this.shoulders, chest, 0, f.shoulderY - f.waistY, f.shoulderZ, 0, 0, 0);
    this.store(BONE.hips, hips, 0, f.hipY, 0);
    this.store(BONE.chest, chest, 0, f.waistY, 0);
    this.store(BONE.head, head, 0, f.neckY, f.neckZ);

    const open = LIPS + (1 - LIPS) * p.mouth;
    const lift = p.frown * FROWN * f.head;
    scale.makeScale(1, open, 1).setPosition(0, f.mouthY - f.neckY + lift, f.mouthZ - f.neckZ);
    this.store(BONE.mouth, upper.multiplyMatrices(head, scale), 0, f.mouthY, f.mouthZ);

    this.arm(p.right, 1, BONE.armR, BONE.foreR);
    this.arm(p.left, -1, BONE.armL, BONE.foreL);
    this.leg(p.footR, 1, p.knees, BONE.thighR, BONE.shinR, BONE.footR);
    this.leg(p.footL, -1, p.knees, BONE.thighL, BONE.shinL, BONE.footL);
  }

  private store(bone: number, m: Matrix4, x: number, y: number, z: number): void {
    storeBone(this.matrices, this.first + bone, m, x, y, z);
  }

  private arm(a: ArmPose, side: 1 | -1, armBone: number, foreBone: number): void {
    const { frame: f } = this;
    const x = side * f.shoulderX;
    joint(upper, this.chest, x, f.shoulderY - f.waistY, f.shoulderZ, a.swing, side * a.twist, side * a.out, 'XZY');
    joint(lower, upper, 0, f.elbowY - f.shoulderY, 0, a.bend, 0, 0);
    this.store(armBone, upper, x, f.shoulderY, f.shoulderZ);
    this.store(foreBone, lower, x, f.elbowY, f.shoulderZ);
  }

  private leg(
    p: FootPose,
    side: 1 | -1,
    knees: number,
    thighBone: number,
    shinBone: number,
    footBone: number,
  ): void {
    const { frame: f, root } = this;
    const x = side * f.hipX;
    hip.set(x, 0, 0).applyMatrix4(this.hips);
    ankle.set(p.x, p.y + f.ankleY, p.z).applyMatrix4(root);
    knee.set(side * knees, 0, -1).transformDirection(root);
    reach(upper, lower, hip, ankle, f.hipY - f.kneeY, f.kneeY - f.ankleY, knee);
    this.store(thighBone, upper, x, f.hipY, 0);
    this.store(shinBone, lower, x, f.kneeY, 0);
    joint(upper, root, 0, 0, 0, -p.point, -side * p.splay, 0);
    this.store(footBone, upper.setPosition(ankle), x, f.ankleY, 0);
  }
}

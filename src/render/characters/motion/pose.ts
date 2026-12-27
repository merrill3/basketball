import type { Side } from '../bones.ts';

/** A direction or offset seen from one shoulder: away from the body, up, forward. */
type Triple = readonly [out: number, up: number, forward: number];

export interface ArmPose {
  /** The wrist, seen from the shoulder, in the space of the chest. */
  hand: Triple;
  /** Where the elbow points. */
  elbow: Triple;
  /** Turn of the forearm: 0 palm toward the body, positive palm down or back. */
  twist?: number;
  /** Wrist bent toward the palm, or away from it when negative. */
  bend?: number;
  /** 0 flat hand, 1 fist. */
  curl?: number;
}

export interface LegPose {
  /** The ankle in the air, seen from the hip: away from the body, down, forward. */
  foot: Triple;
  /** Toes pointing down, in radians. */
  point: number;
}

/**
 * How the body is held. Written for someone with the ball in the right hand;
 * the mirror image is made automatically. Angles in radians, lengths in meters.
 * Yaw turns left, pitch leans forward, roll leans right.
 */
export interface Stance {
  /** How far the hips sink. */
  crouch?: number;
  /** Hips moved to the right and back. */
  shift?: readonly [right: number, back: number];
  hips?: readonly [yaw: number, pitch: number, roll: number];
  chest?: readonly [yaw: number, pitch: number, roll: number];
  /** Both shoulders raised. */
  shrug?: number;
  /** Head bowed. */
  nod?: number;
  /** Half the distance between the feet, left foot forward, toes out. */
  feet?: readonly [width: number, leftForward: number, toeOut: number];
  arms?: ArmPose;
  right?: ArmPose;
  left?: ArmPose;
  legs?: LegPose;
  rightLeg?: LegPose;
  leftLeg?: LegPose;
}

/** Places of the numbers in a pose, so whole poses can be blended and sprung in one loop. */
export const P = {
  crouch: 0,
  shiftX: 1,
  shiftZ: 2,
  hipYaw: 3,
  hipPitch: 4,
  hipRoll: 5,
  chestYaw: 6,
  chestPitch: 7,
  chestRoll: 8,
  shrug: 9,
  nod: 10,
  feetWidth: 11,
  leftForward: 12,
  toeOut: 13,
} as const;

/** One block per arm and one per leg follow. */
export const A = { out: 0, up: 1, forward: 2, elbowOut: 3, elbowUp: 4, elbowForward: 5, twist: 6, bend: 7, curl: 8 } as const;
export const L = { out: 0, down: 1, forward: 2, point: 3 } as const;
const ARMS = 14;
const ARM_SIZE = 9;
const LEGS = ARMS + ARM_SIZE * 2;
const LEG_SIZE = 4;
export const POSE_SIZE = LEGS + LEG_SIZE * 2;
export const armAt = (side: Side): number => ARMS + side * ARM_SIZE;
export const legAt = (side: Side): number => LEGS + side * LEG_SIZE;

export type Pose = Float64Array;
/** The same stance for the ball in the left hand and in the right hand. */
export type Stances = readonly [left: Pose, right: Pose];

const MIRRORED = [P.shiftX, P.hipYaw, P.hipRoll, P.chestYaw, P.chestRoll, P.leftForward];

/** Turns a stance into numbers. Whatever it leaves out comes from `base`. */
export function stance(s: Stance, base?: Stances): Stances {
  const right = base ? base[1].slice() : new Float64Array(POSE_SIZE);
  const put = (at: number, values: readonly (number | undefined)[]): void => {
    values.forEach((v, i) => {
      if (v !== undefined) right[at + i] = v;
    });
  };
  put(P.crouch, [s.crouch]);
  put(P.shiftX, s.shift ?? []);
  put(P.hipYaw, s.hips ?? []);
  put(P.chestYaw, s.chest ?? []);
  put(P.shrug, [s.shrug, s.nod]);
  put(P.feetWidth, s.feet ?? []);
  const arm = (side: Side, a?: ArmPose): void => {
    if (a) put(armAt(side), [...a.hand, ...a.elbow, a.twist ?? 0, a.bend ?? 0, a.curl ?? 0.3]);
  };
  const leg = (side: Side, l?: LegPose): void => {
    if (l) put(legAt(side), [...l.foot, l.point]);
  };
  arm(0, s.left ?? s.arms);
  arm(1, s.right ?? s.arms);
  leg(0, s.leftLeg ?? s.legs);
  leg(1, s.rightLeg ?? s.legs);

  const left = right.slice();
  for (const i of MIRRORED) left[i] = -right[i];
  for (let i = 0; i < ARM_SIZE; i++) {
    left[armAt(0) + i] = right[armAt(1) + i];
    left[armAt(1) + i] = right[armAt(0) + i];
  }
  for (let i = 0; i < LEG_SIZE; i++) {
    left[legAt(0) + i] = right[legAt(1) + i];
    left[legAt(1) + i] = right[legAt(0) + i];
  }
  return [left, right];
}

/** Moves a pose part of the way toward another one. */
export function blend(pose: Pose, toward: Pose, share: number): void {
  if (share <= 0) return;
  for (let i = 0; i < pose.length; i++) pose[i] += (toward[i] - pose[i]) * share;
}

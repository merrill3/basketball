import { Bone, Matrix4, Skeleton, Vector3 } from 'three';

/** 0 is the left side of the body, 1 the right. */
export type Side = 0 | 1;
export const SIDES: readonly Side[] = [0, 1];
/** 1 on the right, -1 on the left: turns "outward" into +x or -x. */
export const signOf = (side: Side): 1 | -1 => (side === 1 ? 1 : -1);

const at = (x: number, y: number, z: number): Readonly<Vector3> => new Vector3(x, y, z);

/**
 * The joints of a body 1.92 m tall that stands straight, arms hanging, facing
 * -z. Meters. Everybody shares it, and is then drawn at their own height: see motion/units.ts.
 * Joints that come in pairs are given for the right side.
 */
export const JOINT = {
  hips: at(0, 1, 0),
  waist: at(0, 1.1, 0.012),
  chest: at(0, 1.27, 0.02),
  neck: at(0, 1.605, 0.022),
  head: at(0, 1.69, 0.006),
  hem: at(0, 1.08, 0.004),

  shoulder: at(0.195, 1.565, 0.015),
  elbow: at(0.195, 1.26, 0.015),
  wrist: at(0.195, 0.975, 0.015),
  knuckles: at(0.195, 0.872, 0.015),
  fingerJoint: at(0.195, 0.818, 0.015),

  hip: at(0.095, 0.965, 0),
  knee: at(0.095, 0.525, 0),
  ankle: at(0.095, 0.09, 0),
  /** Ball of the foot, on the ground. The heel lifts around it. */
  toes: at(0.095, 0, -0.115),
} as const;

export const LENGTH = {
  upperArm: JOINT.shoulder.y - JOINT.elbow.y,
  forearm: JOINT.elbow.y - JOINT.wrist.y,
  thigh: JOINT.hip.y - JOINT.knee.y,
  shin: JOINT.knee.y - JOINT.ankle.y,
  /** From the wrist to the middle of the palm, and from there out to its skin. */
  palm: 0.078,
  palmDepth: 0.02,
  /** From the wrist to the tip of the index finger, and how far that is off the middle of the hand, toward the thumb. */
  index: 0.195,
  indexAside: 0.051,
} as const;

/** Bones of the trunk come first, then one block per side, then loose hair. */
export const BONE = { hips: 0, waist: 1, chest: 2, neck: 3, head: 4, hem: 5 } as const;

/**
 * `elbow`, `knee` and `wrist` are helpers that turn half as far as the joint,
 * so a bent limb keeps its thickness instead of folding flat.
 */
export const LIMB = {
  girdle: 6,
  upperArm: 7,
  elbow: 8,
  forearm: 9,
  wrist: 10,
  hand: 11,
  fingers: 12,
  fingertips: 13,
  thigh: 14,
  knee: 15,
  shin: 16,
  foot: 17,
  toes: 18,
  shorts: 19,
  /** The index finger, which can point while the others are a fist. */
  index: 20,
  indexTip: 21,
} as const;

const LIMB_BONES = 16;
export const limbBone = (side: Side, name: keyof typeof LIMB): number => LIMB[name] + side * LIMB_BONES;

/** A chain for a braid. Other hair uses only the first one. */
export const HAIR_BONE = 6 + LIMB_BONES * 2;
export const HAIR_BONES = 6;
const COUNT = HAIR_BONE + HAIR_BONES;

const REST_OF_LIMB: Record<keyof typeof LIMB, Readonly<Vector3>> = {
  girdle: JOINT.shoulder,
  upperArm: JOINT.shoulder,
  elbow: JOINT.elbow,
  forearm: JOINT.elbow,
  wrist: JOINT.wrist,
  hand: JOINT.wrist,
  fingers: JOINT.knuckles,
  fingertips: JOINT.fingerJoint,
  thigh: JOINT.hip,
  knee: JOINT.knee,
  shin: JOINT.knee,
  foot: JOINT.ankle,
  toes: JOINT.toes,
  shorts: JOINT.hip,
  index: JOINT.knuckles,
  indexTip: JOINT.fingerJoint,
};

/**
 * The bones of one character. They have no parents: the motion code works out
 * where each joint is and writes it here, in the space of the character.
 */
export class Rig {
  readonly skeleton: Skeleton;
  private readonly bones: Bone[] = [];

  /** `hair` lists the resting joints of the loose hair, from the root to the tip. */
  constructor(hair: readonly Readonly<Vector3>[]) {
    const rest: Readonly<Vector3>[] = [];
    for (const name of Object.keys(BONE) as (keyof typeof BONE)[]) rest[BONE[name]] = JOINT[name];
    for (const side of SIDES) {
      for (const name of Object.keys(LIMB) as (keyof typeof LIMB)[]) {
        const r = REST_OF_LIMB[name];
        rest[limbBone(side, name)] = at(r.x * signOf(side), r.y, r.z);
      }
    }
    for (let i = 0; i < HAIR_BONES; i++) rest[HAIR_BONE + i] = hair[i] ?? JOINT.head;

    const inverses: Matrix4[] = [];
    for (let i = 0; i < COUNT; i++) {
      const bone = new Bone();
      const r = rest[i];
      bone.matrixWorld.makeTranslation(r.x, r.y, r.z);
      this.bones.push(bone);
      inverses.push(new Matrix4().makeTranslation(-r.x, -r.y, -r.z));
    }
    this.skeleton = new Skeleton(this.bones, inverses);
  }

  /** Puts a joint in place, with the directions its resting x, y and z axes now point in. */
  place(bone: number, joint: Vector3, x: Vector3, y: Vector3, z: Vector3): void {
    this.bones[bone].matrixWorld.makeBasis(x, y, z).setPosition(joint);
  }
}

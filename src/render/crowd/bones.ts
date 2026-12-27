import type { Bone, Vector3 as Vector } from 'three';
import { Euler, Matrix4, Skeleton, Vector3 } from 'three';

/** How far a limb may stretch. Just short of straight, so the joint never pops. */
const STRETCH = 0.997;

/**
 * A skeleton without bone objects. The figures write their matrices straight
 * into the array that goes to the graphics card.
 */
export class CrowdSkeleton extends Skeleton {
  constructor(bones: number) {
    super(new Array<Bone>(bones));
    this.computeBoneTexture();
  }

  get matrices(): Float32Array {
    return this.boneMatrices!;
  }

  override update(): void {
    this.boneTexture!.needsUpdate = true;
  }
}

const local = new Matrix4();
const euler = new Euler();
const along = new Vector3();
const hinge = new Vector3();
const bend = new Vector3();
const middle = new Vector3();
const across = new Vector3();

/** Hangs a joint on its parent: an offset, then turns around x, y and z. */
export function joint(
  out: Matrix4,
  parent: Matrix4,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  order: 'YXZ' | 'XZY' = 'YXZ',
): Matrix4 {
  local.makeRotationFromEuler(euler.set(rx, ry, rz, order)).setPosition(x, y, z);
  return out.multiplyMatrices(parent, local);
}

/** Writes how a bone moved since its shape was modeled around the joint at (x, y, z). */
export function storeBone(to: Float32Array, bone: number, m: Matrix4, x: number, y: number, z: number): void {
  const e = m.elements;
  const o = bone * 16;
  for (let i = 0; i < 12; i++) to[o + i] = e[i]!;
  to[o + 12] = e[12]! - e[0]! * x - e[4]! * y - e[8]! * z;
  to[o + 13] = e[13]! - e[1]! * x - e[5]! * y - e[9]! * z;
  to[o + 14] = e[14]! - e[2]! * x - e[6]! * y - e[10]! * z;
  to[o + 15] = 1;
}

/**
 * Bends a limb of two parts so that it reaches from one point to another.
 * `knee` is the direction the middle joint points to. `to` moves closer when
 * it is out of reach.
 */
export function reach(
  upper: Matrix4,
  lower: Matrix4,
  from: Vector,
  to: Vector,
  upperLength: number,
  lowerLength: number,
  knee: Vector,
): void {
  along.subVectors(to, from);
  const length = Math.min(along.length(), (upperLength + lowerLength) * STRETCH);
  along.normalize();
  const near = (upperLength ** 2 - lowerLength ** 2 + length ** 2) / (2 * length);
  const off = Math.sqrt(Math.max(0, upperLength ** 2 - near ** 2));
  hinge.crossVectors(along, knee).normalize();
  bend.crossVectors(hinge, along);
  middle.copy(from).addScaledVector(along, near).addScaledVector(bend, off);
  to.copy(from).addScaledVector(along, length);
  segment(upper, from, middle);
  segment(lower, middle, to);
}

/** A bone from one joint to the next, turned so that it bends around the hinge. */
function segment(out: Matrix4, from: Vector, to: Vector): void {
  along.subVectors(from, to).normalize();
  across.crossVectors(hinge, along);
  out.makeBasis(hinge, along, across).setPosition(from);
}

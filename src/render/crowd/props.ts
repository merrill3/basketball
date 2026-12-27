import type { BufferGeometry } from 'three';
import { Matrix4, Vector3 } from 'three';
import { box, cone, lump, tube } from '../lowpoly.ts';
import type { Frame } from './frame.ts';
import { BONE, BONES_PER_PERSON } from './frame.ts';
import { rod } from './furniture.ts';
import type { Stance } from './poses.ts';
import { STANCES } from './poses.ts';
import { Rig, standingPose } from './rig.ts';
import type { Shape } from './shape.ts';
import { on } from './shape.ts';

export type Prop = 'phone' | 'cup' | 'seeds' | 'groceries' | 'cane' | 'broom' | 'football' | 'backpack';

/** Things hang in the hand the way they do in the quiet stance, and then move with that hand. */
export function addProp(shape: Shape, f: Frame, prop: Prop, color: number, stance: Stance): void {
  const { size: s } = f;
  switch (prop) {
    case 'phone':
      // Held sideways between both hands.
      hold(shape, f, stance, 1, (palm) => [
        box(0.155, 0.076, 0.012, color, { x: -palm.x, y: 0.05, z: -0.01, rx: 0.1 }),
        box(0.022, 0.022, 0.006, 0x8f8a7e, { x: 0.05 - palm.x, y: 0.07, z: -0.019, rx: 0.1 }),
      ]);
      break;
    case 'cup':
      hold(shape, f, stance, 1, () => [
        tube(0.042, 0.034, 0.095, 6, color, { y: 0.045, z: -0.02 }),
        tube(0.034, 0.034, 0.004, 6, 0x3a2a20, { y: 0.094, z: -0.02 }),
      ]);
      break;
    case 'seeds':
      hold(shape, f, stance, -1, () => [
        cone(0.052, 0.16, 5, color, { y: 0.02, z: -0.02, rx: Math.PI }),
        lump(0.04, 0, 0x2f2823, { y: 0.1, z: -0.02, sy: 0.5 }),
      ]);
      break;
    case 'groceries':
      hold(shape, f, stance, -1, () => [
        tube(0.115, 0.15, 0.34, 6, color, { y: -0.36, sz: 0.6 }, 0.05),
        rod([-0.09, -0.2, 0], [0, 0, 0], 0.007, color, 3),
        rod([0.09, -0.2, 0], [0, 0, 0], 0.007, color, 3),
        tube(0.034, 0.034, 0.32, 5, 0x9a7a4e, { x: 0.05, y: -0.13, rz: -0.35 }),
        tube(0.014, 0.02, 0.24, 4, 0x9da087, { x: -0.06, y: -0.14, rz: 0.3 }),
        lump(0.07, 0, 0x5e6b48, { x: -0.13, y: 0.02, sy: 1.5, sz: 0.5, rz: 0.4 }),
      ]);
      break;
    case 'cane':
      hold(shape, f, stance, 1, (palm) => [
        rod([0, 0.02, 0], [0.02, -palm.y, -0.05], 0.011, color, 4),
        rod([0, 0.02, 0.05], [0, 0.02, -0.07], 0.015, color, 4),
      ]);
      break;
    case 'broom':
      // Twigs tied to a stick, as tall as a chest.
      hold(shape, f, stance, 1, (palm) => [
        rod([0, 0.26, 0], [0, 0.3 - palm.y, 0], 0.014, 0x7a6448, 5),
        tube(0.03, 0.14, 0.44, 6, color, { y: 0.22 - palm.y, sz: 0.7 }, 0.12),
      ]);
      break;
    case 'football':
      shape.part(
        lump(0.112, 1, color, { x: f.shoulderX + 0.055 * s, y: f.hipY + 0.17 * s, z: -0.05 }, 0.12),
        BONE.chest,
      );
      break;
    case 'backpack':
      addBackpack(shape, f, color);
      break;
  }
}

/** Only the straps show from the court, and the pack from the side. */
function addBackpack(shape: Shape, f: Frame, color: number): void {
  const { size: s } = f;
  const chest = on(BONE.chest);
  for (const side of [-1, 1]) {
    const x = side * f.shoulderX * 0.62;
    const strap = 0.021 * s;
    const top = f.shoulderY + 0.03 * s;
    const low = f.shoulderY - 0.24 * s;
    const front = -(0.128 * s + f.bust * 1.3);
    shape.patch([[x - strap, top - 0.07 * s, front], [x - strap, top + 0.012, -0.05], [x + strap, top + 0.012, -0.05], [x + strap, top - 0.07 * s, front]], color, chest);
    shape.patch([[x - strap, low, front], [x - strap, top - 0.07 * s, front], [x + strap, top - 0.07 * s, front], [x + strap, low, front]], color, chest);
  }
  shape.part(box(0.3 * s, 0.42 * s, 0.15 * s, color, { y: f.shoulderY - 0.17 * s, z: 0.2 * s, rx: -0.05 }, 0.05), BONE.chest);
}

/** Builds a thing upright around the palm, then turns it back to where the hand is modeled. */
function hold(
  shape: Shape,
  f: Frame,
  stance: Stance,
  side: 1 | -1,
  build: (palm: Vector3) => BufferGeometry[],
): void {
  const matrices = new Float32Array(BONES_PER_PERSON * 16);
  const g = STANCES[stance];
  new Rig(f, matrices, 0).apply({ ...standingPose(f), right: g.right, left: g.left, lean: g.lean });
  const bone = side === 1 ? BONE.foreR : BONE.foreL;
  const hand = new Matrix4().fromArray(matrices, bone * 16);
  const palm = new Vector3(side * f.shoulderX, f.wristY - 0.1 * f.size, f.shoulderZ - 0.01).applyMatrix4(hand);
  const back = hand.clone().invert().multiply(new Matrix4().makeTranslation(palm));
  for (const part of build(palm)) shape.part(part.applyMatrix4(back), bone);
}

import type { BufferGeometry } from 'three';
import { Color, Matrix4, Vector3 } from 'three';
import { FENCE } from '../../sim/court.ts';
import { box } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import { COURTS } from './courts.ts';
import { pipe, rod } from './pipes.ts';

/** Height behind the baseline, along the sides, and at the open end near the camera. */
const HIGH = 4;
const SIDE = 3;
const LOW = 1.25;
/** Where the side fences end, so they never stand between the camera and the play. */
const SIDE_END = 7.6;

const POST = 0.036;
const RAIL = 0.021;

/** Posts along the back and along each side. The hoop stands in front of the middle panel, not of a post. */
const POSTS_BACK = 8;
const POSTS_SIDE = 5;
/** Posts and mesh stand just outside the wall the ball bounces off. */
const BACK_X = FENCE.x + POST;
const BACK_Z = FENCE.minZ - POST;
const BACK_STEP = (2 * BACK_X) / (POSTS_BACK - 1);
const SIDE_STEP = (SIDE_END - BACK_Z) / (POSTS_SIDE - 1);
/** Heights of the posts along the sides, from the baseline toward the camera. */
const SIDE_TOPS = [SIDE, SIDE, SIDE, LOW, LOW];

/** The gate hangs on one of the back posts: which one, its size, and how far it stands open, in radians. */
export const GATE = { post: 5, x: -BACK_X + 5 * BACK_STEP, width: 1.07, height: 2.15, open: 0.24 };
/** It got what was left of the court paint. */
const GATE_PAINT = new Color(COURTS.olive.key).lerp(new Color(PALETTE.metal), 0.3);

/** Where people climb over, the top rail hangs: how deep, by panel from the left. */
const SAGS_BACK = [0, 0.17, 0, 0, 0, 0.09, 0];
const SAGS_LEFT = [0, 0.12, 0, 0];

/** One stretch of fence between two posts. */
export interface Panel {
  from: Vector3;
  to: Vector3;
  /** Points away from the court. */
  outward: Vector3;
  hasGate: boolean;
  /** Height of the top rail, for a share of the way from post to post. */
  top: (share: number) => number;
}

/** All panels: along the back from left to right, then along both sides toward the camera. */
export function panels(): Panel[] {
  const list: Panel[] = [];
  const add = (from: Vector3, to: Vector3, outward: Vector3, h0: number, h1: number, sag: number, hasGate: boolean): void => {
    const top = (share: number): number => h0 + (h1 - h0) * share - sag * Math.sin(share * Math.PI) - 0.03;
    list.push({ from, to, outward, hasGate, top });
  };
  for (let i = 0; i < POSTS_BACK - 1; i++) {
    const x = -BACK_X + i * BACK_STEP;
    const from = new Vector3(x, 0, BACK_Z);
    add(from, new Vector3(x + BACK_STEP, 0, BACK_Z), new Vector3(0, 0, -1), HIGH, HIGH, SAGS_BACK[i], i === GATE.post);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < POSTS_SIDE - 1; i++) {
      const z = BACK_Z + i * SIDE_STEP;
      const from = new Vector3(side * BACK_X, 0, z);
      const to = new Vector3(side * BACK_X, 0, z + SIDE_STEP);
      add(from, to, new Vector3(side, 0, 0), SIDE_TOPS[i], SIDE_TOPS[i + 1], side < 0 ? SAGS_LEFT[i] : 0, false);
    }
  }
  return list;
}

/** Turns the gate from "closed at the origin" to where it hangs, a little open toward the yard. */
export const gateTurn = (): Matrix4 =>
  new Matrix4().makeTranslation(GATE.x, 0, BACK_Z).multiply(new Matrix4().makeRotationY(GATE.open));

/** Posts, rails and the frame of the gate. */
export function fenceMetal(): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (const { from, to, hasGate, top } of panels()) {
    const rail = [0, 0.25, 0.5, 0.75, 1].map((share) => new Vector3().lerpVectors(from, to, share).setY(top(share)));
    parts.push(pipe(rail, RAIL, 5, PALETTE.metal, 0.06));
    if (hasGate) continue;
    const middle = from.z === to.z ? 2.12 : 1.18;
    parts.push(rod([from.x, middle, from.z], [to.x, middle, to.z], RAIL, 5, PALETTE.metal, 0.06));
  }
  const post = (x: number, z: number, height: number, lean = 0): void => {
    parts.push(
      rod([x, 0, z], [x + lean, height, z], POST, 6, PALETTE.metal, 0.06),
      rod([x + lean, height, z], [x + lean, height + 0.05, z], POST * 1.25, 6, PALETTE.rust, 0.1),
    );
  };
  // Somebody backed a car into the third one.
  for (let i = 0; i < POSTS_BACK; i++) post(-BACK_X + BACK_STEP * i, BACK_Z, HIGH, i === 2 ? 0.09 : 0);
  for (const side of [-1, 1]) {
    for (let i = 1; i < POSTS_SIDE; i++) post(side * BACK_X, BACK_Z + SIDE_STEP * i, SIDE_TOPS[i]);
  }
  return parts.concat(gateFrame());
}

function gateFrame(): BufferGeometry[] {
  const { width: w, height: h, x } = GATE;
  const bar = (x0: number, y0: number, x1: number, y1: number, radius = RAIL): BufferGeometry =>
    rod([x0, y0, 0], [x1, y1, 0], radius, 5, GATE_PAINT, 0.12);
  const leaf = [
    bar(0.05, 0.1, 0.05, h),
    bar(w - 0.05, 0.1, w - 0.05, h),
    bar(0.03, h - 0.02, w - 0.03, h - 0.02),
    bar(0.03, 0.12, w - 0.03, 0.12),
    bar(0.06, 1.1, w - 0.06, 1.1, RAIL * 0.8),
    bar(0.06, 0.14, w - 0.06, 1.08, RAIL * 0.6),
    box(0.1, 0.16, 0.05, PALETTE.metalDark, { x: w - 0.1, y: 1.12 }),
  ];
  const turn = gateTurn();
  for (const g of leaf) g.applyMatrix4(turn);
  return [
    ...leaf,
    rod([x + w, 0, BACK_Z], [x + w, HIGH - 0.03, BACK_Z], POST * 0.85, 6, PALETTE.metal, 0.06),
    rod([x, h + 0.05, BACK_Z], [x + BACK_STEP, h + 0.05, BACK_Z], RAIL, 5, PALETTE.metal, 0.06),
  ];
}

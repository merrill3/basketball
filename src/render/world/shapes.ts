import type { BufferGeometry, ColorRepresentation } from 'three';
import { BufferAttribute, BufferGeometry as Geometry, CylinderGeometry, Quaternion, Vector3 } from 'three';
import { paint } from '../lowpoly.ts';

export type Point = readonly [x: number, y: number, z: number];

const up = new Vector3(0, 1, 0);
const along = new Vector3();
const turn = new Quaternion();

/** A straight pipe or pole between two points. */
export function bar(from: Point, to: Point, radius: number, sides: number, color: ColorRepresentation, vary = 0, closed = false): BufferGeometry {
  along.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = along.length();
  turn.setFromUnitVectors(up, along.normalize());
  const g = new CylinderGeometry(radius, radius, length, sides, 1, !closed);
  g.applyQuaternion(turn);
  g.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  return paint(g, color, vary);
}

/** Flat faces, each a loop of corners that runs counterclockwise as seen from outside. */
export function facets(loops: readonly (readonly Point[])[], color: ColorRepresentation, vary = 0): BufferGeometry {
  const position: number[] = [];
  for (const loop of loops) {
    for (let i = 1; i + 1 < loop.length; i++) position.push(...loop[0], ...loop[i], ...loop[i + 1]);
  }
  const g = new Geometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.computeVertexNormals();
  return paint(g, color, vary);
}

/** One slice through a body: where it is along the length, bottom and top, and half its width at each. */
export interface Slice {
  at: number;
  low: number;
  high: number;
  wideLow: number;
  wideHigh: number;
}

/** Skins a row of slices, front to back, and closes both ends. The body points along +x. */
export function hull(slices: readonly Slice[], color: ColorRepresentation, vary = 0): BufferGeometry {
  const loops: Point[][] = [];
  const corners = (s: Slice): [Point, Point, Point, Point] => [
    [s.at, s.low, s.wideLow],
    [s.at, s.high, s.wideHigh],
    [s.at, s.high, -s.wideHigh],
    [s.at, s.low, -s.wideLow],
  ];
  for (let i = 0; i + 1 < slices.length; i++) {
    const a = corners(slices[i]);
    const b = corners(slices[i + 1]);
    // Slices run from the front (+x) to the back.
    loops.push([b[0], a[0], a[1], b[1]], [b[1], a[1], a[2], b[2]], [b[2], a[2], a[3], b[3]]);
  }
  const front = corners(slices[0]);
  const back = corners(slices[slices.length - 1]);
  loops.push([front[0], front[3], front[2], front[1]], [back[0], back[1], back[2], back[3]]);
  return facets(loops, color, vary);
}

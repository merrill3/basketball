import type { BufferGeometry } from 'three';
import { merge, place, tube } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import type { Point } from './shapes.ts';
import { facets, hull } from './shapes.ts';

const BODY = 0xb9c4b2;
const GLASS = 0x5a5550;
const TRIM = 0x9d968a;

/**
 * An old small hatchback of no make in particular, sun-faded, one door from
 * another car. Built along +x and then parked.
 */
export function hatchback(x: number, z: number, turn: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  parts.push(
    hull(
      [
        { at: 1.86, low: 0.36, high: 0.66, wideLow: 0.66, wideHigh: 0.64 },
        { at: 1.76, low: 0.3, high: 0.8, wideLow: 0.74, wideHigh: 0.7 },
        { at: 0.78, low: 0.27, high: 0.92, wideLow: 0.78, wideHigh: 0.75 },
        { at: -1.5, low: 0.27, high: 0.95, wideLow: 0.78, wideHigh: 0.75 },
        { at: -1.78, low: 0.34, high: 0.92, wideLow: 0.74, wideHigh: 0.71 },
      ],
      BODY,
      0.05,
    ),
    // Cabin: upright rear window, sloping windshield.
    hull(
      [
        { at: 0.82, low: 0.9, high: 0.92, wideLow: 0.73, wideHigh: 0.73 },
        { at: 0.14, low: 0.9, high: 1.4, wideLow: 0.73, wideHigh: 0.58 },
        { at: -1.18, low: 0.9, high: 1.42, wideLow: 0.73, wideHigh: 0.58 },
        { at: -1.7, low: 0.9, high: 0.94, wideLow: 0.7, wideHigh: 0.7 },
      ],
      BODY,
      0.04,
    ),
  );
  // Side windows, front and rear, a finger's width outside the cabin wall.
  for (const s of [1, -1]) {
    const wall = (px: number, py: number): Point => [px, py, s * (0.75 - ((py - 0.9) / 0.5) * 0.15)];
    const front = [wall(-0.42, 0.97), wall(0.6, 0.97), wall(0.14, 1.31), wall(-0.42, 1.33)];
    const rear = [wall(-1.42, 0.97), wall(-0.5, 0.97), wall(-0.5, 1.33), wall(-1.14, 1.33)];
    parts.push(facets(s > 0 ? [front, rear] : [[...front].reverse(), [...rear].reverse()], GLASS));
    // The door from the other car.
    if (s > 0) parts.push(facets([[[-0.44, 0.34, 0.786], [0.66, 0.34, 0.786], [0.66, 0.9, 0.762], [-0.44, 0.9, 0.762]]], 0xc7ab78));
    parts.push(facets([s > 0 ? [[-1.7, 0.56, 0.79], [1.74, 0.56, 0.775], [1.74, 0.62, 0.775], [-1.7, 0.62, 0.79]] : [[1.74, 0.56, -0.775], [-1.7, 0.56, -0.79], [-1.7, 0.62, -0.79], [1.74, 0.62, -0.775]]], TRIM));
  }
  parts.push(
    facets([[[0.8, 0.95, 0.6], [0.8, 0.95, -0.6], [0.24, 1.35, -0.5], [0.24, 1.35, 0.5]]], 0x8a7868),
    facets([[[-1.7, 0.99, -0.58], [-1.7, 0.99, 0.58], [-1.29, 1.36, 0.5], [-1.29, 1.36, -0.5]]], GLASS),
    // Bumpers and lights.
    hull([{ at: 1.96, low: 0.36, high: 0.5, wideLow: 0.7, wideHigh: 0.7 }, { at: 1.74, low: 0.36, high: 0.5, wideLow: 0.78, wideHigh: 0.78 }], TRIM),
    hull([{ at: -1.74, low: 0.38, high: 0.52, wideLow: 0.78, wideHigh: 0.78 }, { at: -1.9, low: 0.38, high: 0.52, wideLow: 0.72, wideHigh: 0.72 }], TRIM),
  );
  for (const s of [1, -1]) {
    parts.push(
      tube(0.105, 0.105, 0.06, 8, 0xe6dcc6, { x: 1.83, y: 0.66, z: s * 0.5, rz: Math.PI / 2 }),
      facets([s > 0 ? [[-1.8, 0.62, 0.48], [-1.8, 0.62, 0.7], [-1.8, 0.84, 0.69], [-1.8, 0.84, 0.48]] : [[-1.8, 0.62, -0.7], [-1.8, 0.62, -0.48], [-1.8, 0.84, -0.48], [-1.8, 0.84, -0.69]]], PALETTE.foe),
    );
    for (const at of [1.18, -1.12]) {
      parts.push(
        tube(0.34, 0.34, 0.03, 10, 0x2b2623, { x: at, y: 0.36, z: s * 0.785, rx: Math.PI / 2 }),
        tube(0.29, 0.29, 0.2, 10, 0x231f1d, { x: at, y: 0.29, z: s * 0.71, rx: Math.PI / 2 }),
        tube(0.15, 0.15, 0.03, 8, 0xa39a8c, { x: at, y: 0.29, z: s * 0.82, rx: Math.PI / 2 }),
      );
    }
  }
  return place(merge(parts), { x, z, ry: turn });
}

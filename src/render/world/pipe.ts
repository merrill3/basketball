import type { BufferGeometry } from 'three';
import type { Rng } from '../../sim/rng.ts';
import { box, merge } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import type { Point } from './shapes.ts';
import { bar } from './shapes.ts';

/** Wrapping of the pipe: felt, tar paper and bare rust. Close in tone, because the ring is seen against it. */
const WRAPS = [0x7c7266, 0x756b60, 0x81776a, 0x6f665c, 0x786e62, 0x6d5544];
const STRAP = 0x5a5149;
const RADIUS = 0.24;
const GAP = 0.62;
const LOW = 0.95;

/**
 * The heating pipe. It crosses the yard on short posts, and where the drive
 * comes through it climbs up, over and down again: the arch every kid draws.
 */
export function buildPipe(rng: Rng, z: number, from: number, to: number, arch: { from: number; to: number; height: number }): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const run = (a: Point, b: Point): void => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const pieces = Math.max(1, Math.round(length / 2.6));
    for (let i = 0; i < pieces; i++) {
      const at = (k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      const wrap = WRAPS[Math.floor(rng.next() * WRAPS.length)];
      parts.push(bar(at(i / pieces), at((i + 1) / pieces), RADIUS * rng.range(0.96, 1.08), 7, wrap, 0.05, true));
      if (rng.chance(0.4)) {
        const m = (i + rng.range(0.3, 0.7)) / pieces;
        const half = 0.05 / length;
        parts.push(bar(at(m - half), at(m + half), RADIUS * 1.18, 7, STRAP, 0, true));
      }
    }
  };
  for (const side of [-0.5, 0.5]) {
    const pz = z + side * GAP;
    // The back pipe turns a little inside the front one, so the arch reads as two lines.
    const inset = side < 0 ? 0.5 : 0;
    const high = arch.height - inset;
    const l = arch.from + inset;
    const r = arch.to - inset;
    run([from, LOW, pz], [l + RADIUS, LOW, pz]);
    run([l, LOW - RADIUS, pz], [l, high + RADIUS, pz]);
    run([l, high, pz], [r, high, pz]);
    run([r, high + RADIUS, pz], [r, LOW - RADIUS, pz]);
    run([r - RADIUS, LOW, pz], [to, LOW, pz]);
  }
  for (let x = from + 1; x < to; x += 3.9) {
    if (x > arch.from - 0.6 && x < arch.to + 0.6) continue;
    parts.push(box(0.34, LOW - RADIUS + 0.05, 1.3, PALETTE.concreteDark, { x, y: (LOW - RADIUS) / 2 - 0.02, z }, 0.08));
  }
  // Struts that carry the arch.
  for (const x of [arch.from, arch.to]) {
    parts.push(box(0.16, arch.height - 0.2, 0.16, PALETTE.metalDark, { x: x + 0.42 * Math.sign(arch.from + arch.to - 2 * x), y: (arch.height - 0.2) / 2, z }));
  }
  return merge(parts);
}

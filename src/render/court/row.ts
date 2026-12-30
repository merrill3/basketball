import { PRACTICE, ROUND, SHOT } from '../../config.ts';
import type { Part, Try } from '../../sim/types.ts';
import { clamp01, lerp } from '../../sim/vec.ts';
import { startOf } from './bends.ts';
import { RING } from './ground-shader.ts';

/**
 * The tries of a practice as a row of circles on the court, each touching the one before. Only the
 * numbers: src/render/court/caterpillar.ts draws them.
 */

/** The parts whose tries are circles in a row. */
export type RowPart = Exclude<Part, 'dribbling'>;

interface Place {
  x: number;
  z: number;
}

/** One try. A good one has the size of the ring under you. */
export interface Link extends Place {
  r: number;
  good: boolean;
  /** Which way the outside of the row is from here, in radians: 0 is away from the hoop along the court. */
  out: number;
}

/** Radius of a mark in meters, from a moment that was nearly good to one far off. Large was too early, small was too late. */
const EARLY = [0.57, 0.68] as const;
const LATE = [0.36, 0.2] as const;
/** Seconds from the right moment, early and late: where a mark that is not good begins, and how much farther off it has its last size. */
const OFF: Record<RowPart, Record<'early' | 'late', readonly [from: number, over: number]>> = {
  shooting: { early: [SHOT.perfectWindow, 0.12], late: [SHOT.perfectWindow, 0.12] },
  // A fake comes a second and more before the shot.
  defense: { early: [-ROUND.defense.good[0], 0.5], late: [ROUND.defense.good[1], 0.2] },
};
/** The row bends out and in along its way, in meters and in bends for each radian, so that nobody takes it for one more line of the court. */
const WAVE = 0.2;
const BENDS = 5;
/** The head is larger than any part of the body, or nobody would see its face from above. */
const HEAD = 0.66;
/** A little ground between two marks, in meters: the chalk is thicker than its line. */
const GAP = 0.03;

/** The way along which the row grows. `angle` is seen from the hoop, 0 straight in front of it, and grows to the right. */
function pathAt(angle: number): Place {
  const away = PRACTICE.shotsFrom + WAVE * Math.sin(angle * BENDS);
  return { x: away * Math.sin(angle), z: away * Math.cos(angle) };
}

/** The angle at which the way is this far from where it was, in a straight line. */
function onward(angle: number, distance: number): number {
  const from = pathAt(angle);
  let near = angle;
  let far = angle + 1;
  for (let i = 0; i < 30; i++) {
    const middle = (near + far) / 2;
    const at = pathAt(middle);
    if (Math.hypot(at.x - from.x, at.z - from.z) < distance) near = middle;
    else far = middle;
  }
  return near;
}

export function sizeOf({ off, good }: Pick<Try, 'off' | 'good'>, part: RowPart = 'shooting'): number {
  if (good) return RING;
  const [near, far] = off < 0 ? EARLY : LATE;
  const [from, over] = OFF[part][off < 0 ? 'early' : 'late'];
  return lerp(near, far, clamp01((Math.abs(off) - from) / over));
}

/** The whole row, the place for the next try, and the one for the head once all are done. */
export function rowOf(tries: readonly Pick<Try, 'off' | 'good'>[], part: RowPart = 'shooting'): { links: Link[]; next: Link; head: Link } {
  const links: Link[] = [];
  let angle: number = PRACTICE.firstShot;
  let last = 0;
  const after = (r: number, good: boolean): Link => {
    const out = last > 0 ? onward(angle, last + r + GAP) : angle;
    return { ...pathAt(out), r, good, out };
  };
  for (const each of tries) {
    const link = after(sizeOf(each, part), each.good);
    links.push(link);
    angle = link.out;
    last = link.r;
  }
  return { links, next: after(RING, true), head: after(HEAD, true) };
}

/** Where the next try begins. */
export function placeFor(done: readonly Try[], part: Part = 'shooting'): Place {
  if (part === 'dribbling') return startOf(done.length);
  const { x, z } = rowOf(done, part).next;
  return { x, z };
}

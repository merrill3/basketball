import { PRACTICE, SHOT } from '../../config.ts';
import type { Try } from '../../sim/types.ts';
import { clamp01, lerp } from '../../sim/vec.ts';
import { RING } from './ground-shader.ts';

/**
 * The tries of a Shooting practice as a row of circles on the court, each touching the one before. Only the
 * numbers: src/render/court/caterpillar.ts draws them.
 */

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
/** Seconds past the good moment at which a mark has its last size. */
const FAR_OFF = 0.12;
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

export function sizeOf({ off, good }: Pick<Try, 'off' | 'good'>): number {
  if (good) return RING;
  const [near, far] = off < 0 ? EARLY : LATE;
  return lerp(near, far, clamp01((Math.abs(off) - SHOT.perfectWindow) / FAR_OFF));
}

/** The whole row, the place for the next try, and the one for the head once all are done. */
export function rowOf(tries: readonly Pick<Try, 'off' | 'good'>[]): { links: Link[]; next: Link; head: Link } {
  const links: Link[] = [];
  let angle: number = PRACTICE.firstShot;
  let last = 0;
  const after = (r: number, good: boolean): Link => {
    const out = last > 0 ? onward(angle, last + r + GAP) : angle;
    return { ...pathAt(out), r, good, out };
  };
  for (const each of tries) {
    const link = after(sizeOf(each), each.good);
    links.push(link);
    angle = link.out;
    last = link.r;
  }
  return { links, next: after(RING, true), head: after(HEAD, true) };
}

/** Where you shoot from next. */
export function placeFor(done: readonly Try[]): Place {
  const { x, z } = rowOf(done).next;
  return { x, z };
}

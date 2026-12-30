import { ROUND } from '../../config.ts';
import type { Try } from '../../sim/types.ts';
import { clamp01, lerp } from '../../sim/vec.ts';

/**
 * The tries of Dribbling practice as the bends of a snake that grows toward the hoop. Only the
 * numbers: src/render/court/snake.ts draws them.
 */

interface Place {
  x: number;
  z: number;
}

/** One try: from its start straight ahead to the start of the next one, and out to the side that you pushed to. */
export interface Bend {
  /** Where it starts, in meters from the hoop. */
  z: number;
  side: 1 | -1;
  /** How far it goes out, in meters. */
  out: number;
  good: boolean;
}

/** Where the tail lies, and how much nearer to the hoop every try begins, in meters. The last one leaves room for the bot in front of the hoop. */
const TAIL = 10.1;
export const AHEAD = 0.7;
/** How far a bend goes out, in meters: one in time, and from a moment that was nearly good to one far off. */
const GOOD = 0.62;
const EARLY = [0.34, 0.18] as const;
const LATE = [0.86, 1] as const;
/** The middle of the head is this far past the last bend, in meters. */
const NECK = 0.42;
/** Half as wide as the body, and as the head is long, in meters. */
export const BODY = 0.18;
export const HEAD = 0.45;

const [SOONEST, LATEST] = ROUND.dribbling.good;
/** Seconds from the right moment to the first that is too early or too late. */
const WINDOW = (LATEST - SOONEST) / 2;

export function outOf({ off, good }: Pick<Try, 'off' | 'good'>): number {
  if (good) return GOOD;
  const [near, far] = off < 0 ? EARLY : LATE;
  return lerp(near, far, clamp01((Math.abs(off) - WINDOW) / 0.15));
}

/** Where the next try starts. */
export const startOf = (done: number): Place => ({ x: 0, z: TAIL - AHEAD * done });

/** The whole snake, and the middle of its head once all are done. */
export function snakeOf(tries: readonly Pick<Try, 'off' | 'good' | 'side'>[]): { bends: Bend[]; head: Place } {
  const bends = tries.map((each, i): Bend => ({ z: startOf(i).z, side: each.side ?? 1, out: outOf(each), good: each.good }));
  return { bends, head: { x: 0, z: startOf(tries.length).z - NECK } };
}

/** A place on a bend, `along` from 0 to 1, and straight on before and after. It starts and ends straight ahead, so that it meets the next one whichever way that goes. */
export const pointOn = ({ z, side, out }: Bend, along: number): Place => ({ x: side * out * Math.sin(Math.PI * clamp01(along)) ** 1.5, z: z - AHEAD * along });

/** The ground that it covers, as circles: the camera at the end keeps the page off them. */
export function groundOf(tries: Parameters<typeof snakeOf>[0]): { x: number; z: number; r: number }[] {
  const { bends, head } = snakeOf(tries);
  return [...bends.flatMap((bend) => [0, 0.25, 0.5, 0.75].map((along) => ({ ...pointOn(bend, along), r: BODY }))), { ...head, r: HEAD }];
}

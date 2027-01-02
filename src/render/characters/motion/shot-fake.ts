import { clamp01, smooth } from '../../../sim/vec.ts';
import type { PlayerView } from '../../view.ts';

/**
 * A fake is a shot until the ball is at the forehead: the same hands, the same eyes, the heels come up. Only the knees
 * tell the truth, they stay bent. Then the ball is pulled down hard, and the body is low for the next step.
 * Shares of the time it takes: up, and shown until here. The ball goes the same way in src/sim/hands.ts.
 */
export const FAKED = { up: 0.33, shown: 0.59 };

const shareOf = (me: PlayerView): number => (me.action === 'fake' ? clamp01(me.actionTime / me.actionLength) : 0);

/** 0..1: how far the ball is on its way up, and on its way down again. */
export const goesUp = (me: PlayerView): number => smooth(shareOf(me) / FAKED.up);
export const comesDown = (me: PlayerView): number => smooth((shareOf(me) - FAKED.shown) / (1 - FAKED.shown));

/** The eyes are at the rim until the ball comes down. Then they go back to the defender: did they jump? */
export const sellsShot = (me: PlayerView): boolean => me.action === 'fake' && shareOf(me) < FAKED.shown;

/** How far the heels come up, as a share of standing on the toes. They are down again before the ball is. */
const HEELS = { up: 0.5, down: 0.22 };
export const heelsUp = (me: PlayerView): number => HEELS.up * goesUp(me) * (1 - smooth((shareOf(me) - FAKED.shown) / HEELS.down));

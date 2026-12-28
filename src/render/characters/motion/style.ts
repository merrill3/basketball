import type { Look } from '../shape/outfits.ts';

/** What makes one player's way of moving their own. Only the picture: speed, reach and timing are the same for everybody. */
export interface Style {
  /** Seconds the shooting arm stays up after the landing of a jump shot. */
  hold: number;
  /** How far the legs swing ahead under a jump shot, in meters. */
  kick: number;
}

export const STYLES: Record<Look, Style> = {
  you: { hold: 0.34, kick: 0.07 },
  /** Tymko, all arms and legs: everything swings, and the arm stays up to be admired. */
  easy: { hold: 0.62, kick: 0.14 },
  /** Lesia, low and quick: nothing hangs around longer than it has to. */
  medium: { hold: 0.16, kick: 0.05 },
  /** Ostap, a wall: heavy, wide and upright. */
  hard: { hold: 0.28, kick: 0.0 },
};

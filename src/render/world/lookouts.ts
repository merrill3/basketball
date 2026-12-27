import type { Difficulty } from '../../config.ts';
import { OPPONENTS } from '../../ui/opponents.ts';

/** A window of the right block where a neighbor waits on the title screen. */
export interface Lookout {
  /** Counted from 1. */
  floor: number;
  /** Which opening along the floor, counted from the gap between the blocks. */
  bay: number;
  /** How far right of the middle they stand, in meters. */
  stand: number;
}

const at = (level: Difficulty, bay: number, stand: number): Lookout => ({ floor: OPPONENTS[level].floor, bay, stand });

/**
 * Spread over the front, where neither the posts of the fence nor the crowd
 * cover them. Those come close to the lower two from the right, so the people
 * there stand in the left half.
 */
export const LOOKOUTS: Record<Difficulty, Lookout> = {
  easy: at('easy', 2, -0.25),
  medium: at('medium', 0, -0.25),
  hard: at('hard', 2, 0.12),
};

import type { Difficulty, Rival } from '../config.ts';

export interface OpponentCard {
  name: string;
  /** The floor they live on, which is also the window that lights up. */
  floor: number;
  level: string;
  /** What to expect, in one line. */
  note: string;
}

export const LEVELS: Difficulty[] = ['easy', 'medium', 'hard'];

/** What everybody is called on the scoreboard. */
export const nameOf = (rival: Rival): string => (rival === 'bot' ? 'Practice bot' : OPPONENTS[rival].name);

/** Neighbors from the block across the yard. */
export const OPPONENTS: Record<Difficulty, OpponentCard> = {
  easy: {
    name: 'Tymko',
    floor: 2,
    level: 'Easy',
    note: 'Slow to react and falls for the crossover.',
  },
  medium: {
    name: 'Lesia',
    floor: 6,
    level: 'Medium',
    note: 'Closes out on shots and boxes you out.',
  },
  hard: {
    name: 'Ostap',
    floor: 11,
    level: 'Hard',
    note: 'Reads your dribble and rarely misses open.',
  },
};

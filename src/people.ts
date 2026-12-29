import type { PersonId, Rival } from './config.ts';

export interface OpponentCard {
  name: string;
  /** The floor they live on, which is also the window that lights up. */
  floor: number;
  level: string;
  /** What to expect, in one line. */
  note: string;
}

export const NEIGHBORS: PersonId[] = ['tymko', 'lesia', 'ostap'];

/** What was picked last time. Before the neighbors had their own names in there, only the level was saved. */
export function personFrom(person: string | null, level: string | null): PersonId {
  const known = NEIGHBORS.find((id) => id === person);
  return known ?? (level === 'easy' ? 'tymko' : level === 'hard' ? 'ostap' : 'lesia');
}

/** What everybody is called on the scoreboard. */
export const nameOf = (rival: Rival): string => (rival === 'bot' ? 'Practice bot' : PEOPLE[rival].name);

/** Neighbors from the block across the yard. */
export const PEOPLE: Record<PersonId, OpponentCard> = {
  tymko: {
    name: 'Tymko',
    floor: 2,
    level: 'Easy',
    note: 'Slow to react and falls for the crossover.',
  },
  lesia: {
    name: 'Lesia',
    floor: 6,
    level: 'Medium',
    note: 'Closes out on shots and boxes you out.',
  },
  ostap: {
    name: 'Ostap',
    floor: 11,
    level: 'Hard',
    note: 'Reads your dribble and rarely misses open.',
  },
};

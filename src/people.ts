import { BUILDS } from './config.ts';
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

/** Their height and weight, as on a player card. */
export function sizeOf(person: PersonId): string {
  const { height, mass } = BUILDS[person];
  return `${height.toFixed(2)} m, ${mass} kg`;
}

/** What everybody is called on the scoreboard. */
export const nameOf = (rival: Rival): string => (rival === 'bot' ? 'Practice bot' : PEOPLE[rival].name);

/** Neighbors from the block across the yard. */
export const PEOPLE: Record<PersonId, OpponentCard> = {
  tymko: {
    name: 'Tymko',
    floor: 2,
    level: 'Easy',
    note: 'Light on his feet, easy to fool.',
  },
  lesia: {
    name: 'Lesia',
    floor: 6,
    level: 'Medium',
    note: 'Quick hands, quick feet, no dunks.',
  },
  ostap: {
    name: 'Ostap',
    floor: 11,
    level: 'Hard',
    note: 'Long arms that block. Slow to turn.',
  },
};

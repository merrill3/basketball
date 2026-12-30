import { BUILDS, LEVELS, OWN_LEVEL } from './config.ts';
import type { Level, PersonId, Rival, Who } from './config.ts';

export interface Card {
  name: string;
  /** The floor they live on, which is also the window that lights up. */
  floor: number;
  /** How they play, in a word or two. */
  style: string;
  /** What to watch out for, and where they can be beaten. */
  strong: string;
  weak: string;
}

/** By floor, from the ground up. */
export const NEIGHBORS: PersonId[] = ['tymko', 'vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap'];

/** Neighbors from the block across the yard. */
export const PEOPLE: Record<PersonId, Card> = {
  tymko: { name: 'Tymko', floor: 2, style: 'Show-off', strong: 'Flashy, long arms', weak: 'Easy to push' },
  vasyl: { name: 'Vasyl', floor: 3, style: 'Old lefty', strong: 'Fakes, sure left hand', weak: 'Slow, hardly jumps' },
  marko: { name: 'Marko', floor: 5, style: 'High flyer', strong: 'Dunks at 1.70 m', weak: 'Bites on fakes' },
  lesia: { name: 'Lesia', floor: 6, style: 'Sharpshooter', strong: 'Quick, sure hands', weak: 'Never dunks' },
  halyna: { name: 'Halyna', floor: 7, style: 'In reverse', strong: 'Backs you down, hook', weak: 'Step away: falls over' },
  zlata: { name: 'Zlata', floor: 8, style: 'Ball hawk', strong: 'Steals, never tired', weak: 'Low jump, no dunks' },
  ihor: { name: 'Ihor', floor: 9, style: 'Goalkeeper', strong: 'Blocks the most shots', weak: 'Stays near the hoop' },
  ostap: { name: 'Ostap', floor: 11, style: 'The wall', strong: 'Blocks, hard to push', weak: 'Turns slowly' },
};

export const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

/** What was picked last time. Before the neighbors had their own names in there, only the level was saved. */
export function personFrom(person: string | null, level: string | null): PersonId {
  const known = NEIGHBORS.find((id) => id === person);
  return known ?? (level === 'easy' ? 'tymko' : level === 'hard' ? 'ostap' : 'lesia');
}

/** The difficulty picked last time. Before there was a choice, everybody had one level. */
export const levelFrom = (saved: string | null, person: PersonId): Level =>
  LEVELS.find((level) => level === saved) ?? OWN_LEVEL[person];

/** Height and weight, as on a player card. */
export function sizeOf(who: Who): string {
  const { height, mass } = BUILDS[who];
  return `${height.toFixed(2)} m, ${mass} kg`;
}

/** What everybody is called on the scoreboard. */
export const nameOf = (rival: Rival): string => (rival === 'bot' ? 'Practice bot' : PEOPLE[rival].name);

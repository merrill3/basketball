import type { PersonId } from '../../config.ts';
import { PEOPLE } from '../../people.ts';

/** A window of the right block where a neighbor waits on the title screen. */
export interface Lookout {
  /** Counted from 1. */
  floor: number;
  /** Which opening along the floor, counted from the gap between the blocks. */
  bay: number;
  /** How far right of the middle they stand, in meters. */
  stand: number;
}

const at = (person: PersonId, bay: number, stand: number): Lookout => ({ floor: PEOPLE[person].floor, bay, stand });

/**
 * Spread over the front, where neither the posts of the fence nor the crowd
 * cover them. Those come close to the lower two from the right, so the people
 * there stand in the left half.
 */
export const LOOKOUTS: Record<PersonId, Lookout> = {
  tymko: at('tymko', 2, -0.25),
  vasyl: at('vasyl', 2, -0.1),
  marko: at('marko', 2, 0.1),
  lesia: at('lesia', 0, -0.25),
  halyna: at('halyna', 0, 0.05),
  zlata: at('zlata', 4, -0.1),
  ihor: at('ihor', 2, 0.05),
  ostap: at('ostap', 2, 0.12),
};

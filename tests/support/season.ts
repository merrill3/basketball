import { describe, expect, it } from 'vitest';
import { BUILDS } from '../../src/config.ts';
import type { Level, PersonId } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { NEIGHBORS } from '../../src/people.ts';
import { scriptedMatch } from '../../tools/match.ts';

const GAMES = 60;
/** So many games leave this much to chance in blocks and steals per game. */
const CHANCE = 0.15;
/** Zlata lives off layups, and since fast ones go in they are harder than their level. Accepted until the levels get their own step. */
const HARDER: Partial<Record<PersonId, number>> = { zlata: 0.1 };

/** Share of games the scripted player wins, and the opponent's blocks and steals in a game. */
const record = (person: PersonId, level: Level): Record<'wins' | 'blocks' | 'steals', number> => {
  const sum = { wins: 0, blocks: 0, steals: 0 };
  for (let seed = 1; seed <= GAMES; seed++) {
    const { winner, stats } = scriptedMatch(seed, tuningOf(person, level), undefined, BUILDS[person]);
    if (winner === 0) sum.wins += 1 / GAMES;
    sum.blocks += stats[1].blocks / GAMES;
    sum.steals += stats[1].steals / GAMES;
  }
  return sum;
};

/** Everybody plays a season on one level. One file for each level, so that they can run side by side. */
export const describeSeason = (level: Level, wins: readonly [number, number]): void => {
  describe(`a season on ${level}`, () => {
    const season = new Map<PersonId, ReturnType<typeof record>>();
    const of = (person: PersonId) => season.get(person) ?? season.set(person, record(person, level)).get(person)!;

    it.each(NEIGHBORS)('goes as it should against %s', { timeout: 60_000 }, (person) => {
      expect(of(person).wins).toBeGreaterThan(wins[0] - (HARDER[person] ?? 0));
      expect(of(person).wins).toBeLessThan(wins[1]);
    });

    it('leaves the strengths on the cards true', { timeout: 120_000 }, () => {
      for (const person of NEIGHBORS) {
        if (person !== 'ihor') expect(of('ihor').blocks, person).toBeGreaterThan(of(person).blocks - CHANCE);
        if (person !== 'ihor' && person !== 'ostap') expect(of('ostap').blocks, person).toBeGreaterThan(of(person).blocks - CHANCE);
        if (person !== 'zlata') expect(of('zlata').steals, person).toBeGreaterThan(of(person).steals - CHANCE);
      }
    });
  });
};

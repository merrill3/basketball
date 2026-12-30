import { describe, expect, it } from 'vitest';
import { BUILDS } from '../../src/config.ts';
import type { Level, PersonId } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { NEIGHBORS } from '../../src/people.ts';
import { scriptedMatch } from '../../tools/match.ts';
import { gamesToJudge, PLAYING_ON, Run } from './more-games.ts';

const GAMES = 60;
/** So many games leave this much to chance in blocks and steals per game. */
const CHANCE = 0.15;
/**
 * Who is harder than their level, by so much. Accepted by the owner until the difficulties step, which takes both out again.
 * Zlata lives off layups, and fast ones go in. Ihor on medium was at the very edge (35.3 % in 1200 games) and is at 32.9 %
 * since the dribble next to a defender is lower and quicker.
 */
const HARDER: Partial<Record<PersonId, Partial<Record<Level, number>>>> = {
  zlata: { easy: 0.1, medium: 0.1, hard: 0.1 },
  ihor: { medium: 0.05 },
};

/** One game: whether the scripted player wins, and the opponent's blocks and steals. */
interface Played {
  win: number;
  blocks: number;
  steals: number;
}

const against = (person: PersonId, level: Level): Run<Played> =>
  new Run((seed) => {
    const { winner, stats } = scriptedMatch(seed, tuningOf(person, level), undefined, BUILDS[person]);
    return { win: winner === 0 ? 1 : 0, blocks: stats[1].blocks, steals: stats[1].steals };
  });

/** Everybody plays a season on one level. One file for each level, so that they can run side by side. */
export const describeSeason = (level: Level, wins: readonly [number, number]): void => {
  describe(`a season on ${level}`, () => {
    const season = new Map<PersonId, Run<Played>>();
    const of = (person: PersonId) => season.get(person) ?? season.set(person, against(person, level)).get(person)!;

    it.each(NEIGHBORS)('goes as it should against %s', { timeout: PLAYING_ON }, (person) => {
      const least = wins[0] - (HARDER[person]?.[level] ?? 0);
      const rate = (games: number): number => of(person).mean(games, (g) => g.win);
      const games = gamesToJudge(GAMES, `wins against ${person} on ${level}`, (n) => rate(n) > least && rate(n) < wins[1]);
      expect(rate(games), `after ${games} games`).toBeGreaterThan(least);
      expect(rate(games), `after ${games} games`).toBeLessThan(wins[1]);
    });

    it('leaves the strengths on the cards true', { timeout: 2 * PLAYING_ON }, () => {
      /** `strong` does it at least about as often as `person`. Both play on if it does not look like it. */
      const leads = (strong: PersonId, person: PersonId, what: 'blocks' | 'steals'): void => {
        const ahead = (games: number): number => of(strong).mean(games, (g) => g[what]) - of(person).mean(games, (g) => g[what]);
        const games = gamesToJudge(GAMES, `${what} of ${strong} and ${person} on ${level}`, (n) => ahead(n) > -CHANCE);
        expect(ahead(games), `${what} of ${strong} and ${person} after ${games} games`).toBeGreaterThan(-CHANCE);
      };
      for (const person of NEIGHBORS) {
        if (person !== 'ihor') leads('ihor', person, 'blocks');
        if (person !== 'ihor' && person !== 'ostap') leads('ostap', person, 'blocks');
        if (person !== 'zlata') leads('zlata', person, 'steals');
      }
    });
  });
};

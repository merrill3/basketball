import { describe, expect, it } from 'vitest';
import { BUILDS, LADDER, LEVELS, OPPONENT, OWN_LEVEL } from '../src/config.ts';
import type { Level, PersonId } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { levelFrom, NEIGHBORS, PEOPLE } from '../src/people.ts';
import { scriptedMatch } from '../tools/match.ts';

const GAMES = 40;

interface Season {
  /** Share of games the scripted player wins. */
  wins: number;
  /** The opponent's blocks and steals in a game. */
  blocks: number;
  steals: number;
}

const played = new Map<string, Season>();

const record = (person: PersonId, level: Level): Season => {
  const key = `${person} ${level}`;
  const known = played.get(key);
  if (known) return known;
  const sum = { wins: 0, blocks: 0, steals: 0 };
  for (let seed = 1; seed <= GAMES; seed++) {
    const { winner, stats } = scriptedMatch(seed, tuningOf(person, level), undefined, BUILDS[person]);
    if (winner === 0) sum.wins += 1 / GAMES;
    sum.blocks += stats[1].blocks / GAMES;
    sum.steals += stats[1].steals / GAMES;
  }
  played.set(key, sum);
  return sum;
};

describe('levels', () => {
  it('leave everybody as they are on their own level', () => {
    for (const person of NEIGHBORS) expect(tuningOf(person, OWN_LEVEL[person])).toEqual(OPPONENT[person]);
  });

  it('make everybody better at everything, step by step', () => {
    const lessIsBetter = new Set(['reaction', 'timingSpread', 'thinkTime', 'sag', 'mistakeChance', 'biteChance']);
    const keys = [...Object.keys(LADDER.times), ...Object.keys(LADDER.chances)] as (keyof typeof LADDER.times | keyof typeof LADDER.chances)[];
    for (const person of NEIGHBORS) {
      const [easy, medium, hard] = LEVELS.map((level) => tuningOf(person, level));
      for (const key of keys) {
        const better = lessIsBetter.has(key) ? -1 : 1;
        // Somebody who never does a thing does not start to on another level.
        if (OPPONENT[person][key] === 0) continue;
        expect((medium[key] - easy[key]) * better, `${person} ${key}`).toBeGreaterThan(0);
        expect((hard[key] - medium[key]) * better, `${person} ${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('stay human: nobody sees things sooner than people do, and no chance is certain', () => {
    for (const person of NEIGHBORS) {
      for (const level of LEVELS) {
        const tuning = tuningOf(person, level);
        expect(tuning.reaction).toBeGreaterThan(0.17);
        for (const key of Object.keys(LADDER.chances) as (keyof typeof LADDER.chances)[]) {
          expect(tuning[key], `${person} ${level} ${key}`).toBeGreaterThanOrEqual(0);
          expect(tuning[key], `${person} ${level} ${key}`).toBeLessThan(1);
        }
      }
    }
  });

  it('leave their favorites alone', () => {
    const favorites = ['handle', 'tricks', 'spinChance', 'stepBackChance', 'hesitationChance', 'layupShare', 'floaterChance', 'euroChance', 'reverseChance', 'shoulderChance'] as const;
    for (const person of NEIGHBORS) {
      for (const level of LEVELS) for (const key of favorites) expect(tuningOf(person, level)[key]).toEqual(OPPONENT[person][key]);
    }
  });

  it('remember what was picked, and start on the level somebody always had', () => {
    expect(levelFrom('easy', 'ostap')).toBe('easy');
    expect(levelFrom(null, 'ostap')).toBe('hard');
    expect(levelFrom('impossible', 'tymko')).toBe('easy');
  });

  it.each(NEIGHBORS)('show in the score against %s', (person) => {
    const [easy, hard] = [record(person, 'easy').wins, record(person, 'hard').wins];
    expect(easy).toBeGreaterThan(0.75);
    expect(hard).toBeLessThan(0.6);
    expect(easy - hard).toBeGreaterThan(0.25);
  });

  it.each(['easy', 'hard'] as const)('leave the strengths on the cards true: %s', (level) => {
    for (const person of NEIGHBORS) {
      const { blocks, steals } = record(person, level);
      if (person !== 'ostap') expect(record('ostap', level).blocks, person).toBeGreaterThan(blocks);
      if (person !== 'zlata') expect(record('zlata', level).steals, person).toBeGreaterThan(steals);
    }
  });

  it('fit on the buttons and the card', () => {
    for (const person of NEIGHBORS) {
      const { name, style, strong, weak } = PEOPLE[person];
      expect(name.length).toBeLessThanOrEqual(6);
      expect(style.length).toBeLessThanOrEqual(14);
      for (const text of [strong, weak]) expect(text.length, text).toBeLessThanOrEqual(21);
    }
    const floors = NEIGHBORS.map((person) => PEOPLE[person].floor);
    expect(floors).toEqual([...floors].sort((a, b) => a - b));
  });
});

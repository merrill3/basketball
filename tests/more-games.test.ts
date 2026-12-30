import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gamesToJudge, MANY_GAMES, Run } from './support/more-games.ts';

describe('a result outside its band', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => void vi.restoreAllMocks());

  /** Wins `early` of the first 60 games, and after that `later` of every 10. */
  const luck = (early: number, later: number) => {
    const seeds: number[] = [];
    const run = new Run((seed) => {
      seeds.push(seed);
      return seed <= 60 ? Number(seed <= early) : Number(seed % 10 < later);
    });
    const rate = (games: number): number => run.mean(games, (won) => won);
    const judged = gamesToJudge(60, 'test', (n) => rate(n) > 0.35 && rate(n) < 0.88);
    return { seeds, judged, rate: rate(judged) };
  };

  it('is judged at once when it fits', () => {
    const { seeds, judged } = luck(30, 0);
    expect(judged).toBe(60);
    expect(seeds.length).toBe(60);
  });

  it('is judged by many games when the first ones were bad luck, and plays none of them twice', () => {
    const { seeds, judged, rate } = luck(18, 5);
    expect(judged).toBe(MANY_GAMES);
    expect(seeds).toEqual(Array.from({ length: MANY_GAMES }, (_, i) => i + 1));
    expect(rate).toBeCloseTo((18 + 270) / 600, 10);
  });

  it('stays outside when it really is', () => {
    expect(luck(18, 3).rate).toBeLessThan(0.35);
    expect(luck(58, 9).rate).toBeGreaterThan(0.88);
  });
});

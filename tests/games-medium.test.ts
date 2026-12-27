import { describe, expect, it } from 'vitest';
import { playSeries } from './support/games.ts';

/**
 * The three difficulty files use win-rate bands that barely touch, so passing
 * all three means the same scripted player wins less often as it gets harder.
 */
describe('120 games on medium', () => {
  const series = playSeries('medium', 120);

  it('all finish, in a sensible time, with a legal final score', () => {
    expect(series.finished).toBe(series.played);
    expect(series.longestMinutes).toBeLessThan(15);
    for (const [a, b] of series.scores) {
      expect(Math.max(a, b)).toBeGreaterThanOrEqual(11);
      expect(Math.abs(a - b)).toBeGreaterThanOrEqual(2);
    }
  });

  it('gives the scripted player a win rate between 48% and 82%', () => {
    expect(series.winRate).toBeGreaterThanOrEqual(48);
    expect(series.winRate).toBeLessThanOrEqual(82);
  });
});

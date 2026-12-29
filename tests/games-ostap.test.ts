import { describe, expect, it } from 'vitest';
import { playSeries } from './support/games.ts';

/**
 * The three difficulty files use win-rate bands that barely touch, so passing
 * all three means the same scripted player wins less often as it gets harder.
 */
describe('120 games on hard', () => {
  const series = playSeries('ostap', 120);

  it('all finish, in a sensible time, with a legal final score', () => {
    expect(series.finished).toBe(series.played);
    expect(series.longestMinutes).toBeLessThan(15);
    for (const [a, b] of series.scores) {
      expect(Math.max(a, b)).toBeGreaterThanOrEqual(11);
      expect(Math.min(a, b)).toBeLessThan(11);
    }
  });

  it('gives the scripted player a win rate between 5% and 45%', () => {
    expect(series.winRate).toBeGreaterThanOrEqual(5);
    expect(series.winRate).toBeLessThanOrEqual(45);
  });

  it('takes the ball away now and then, also from somebody who always attacks at once', () => {
    expect(series.steals).toBeGreaterThan(0.6);
    expect(series.steals).toBeLessThan(3);
  });
});

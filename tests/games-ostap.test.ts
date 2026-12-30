import { describe, expect, it } from 'vitest';
import { Series } from './support/games.ts';
import { PLAYING_ON } from './support/more-games.ts';

/**
 * The three difficulty files use win-rate bands that barely touch, so passing
 * all three means the same scripted player wins less often as it gets harder.
 */
describe('120 games on hard', () => {
  const series = new Series('ostap', 120);

  it('all finish, in a sensible time, with a legal final score', () => {
    for (const { finished, minutes, score: [a, b] } of series.results) {
      expect(finished).toBe(true);
      expect(minutes).toBeLessThan(15);
      expect(Math.max(a, b)).toBeGreaterThanOrEqual(11);
      expect(Math.min(a, b)).toBeLessThan(11);
    }
  });

  it('gives the scripted player a win rate between 5% and 45%', { timeout: PLAYING_ON }, () => {
    const rate = series.winRate((r) => r >= 5 && r <= 45);
    expect(rate).toBeGreaterThanOrEqual(5);
    expect(rate).toBeLessThanOrEqual(45);
  });

  it('takes the ball away now and then, also from somebody who always attacks at once', { timeout: PLAYING_ON }, () => {
    const steals = series.steals((n) => n > 0.6 && n < 3);
    expect(steals).toBeGreaterThan(0.6);
    expect(steals).toBeLessThan(3);
  });
});

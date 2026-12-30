import { describe, expect, it } from 'vitest';
import { Series } from './support/games.ts';
import { PLAYING_ON } from './support/more-games.ts';

/**
 * The three difficulty files use win-rate bands that barely touch, so passing
 * all three means the same scripted player wins less often as it gets harder.
 */
describe('120 games on easy', () => {
  const series = new Series('tymko', 120);

  it('all finish, in a sensible time, with a legal final score', () => {
    for (const { finished, minutes, score: [a, b] } of series.results) {
      expect(finished).toBe(true);
      expect(minutes).toBeLessThan(15);
      expect(Math.max(a, b)).toBeGreaterThanOrEqual(11);
      expect(Math.min(a, b)).toBeLessThan(11);
    }
  });

  it('gives the scripted player a win rate between 85% and 100%', { timeout: PLAYING_ON }, () => {
    const rate = series.winRate((r) => r >= 85 && r <= 100);
    expect(rate).toBeGreaterThanOrEqual(85);
    expect(rate).toBeLessThanOrEqual(100);
  });
});

import { expect, it } from 'vitest';
import { Opponent } from '../src/sim/opponent.ts';
import { playMatch } from '../tools/match.ts';

it('gives neither side an advantage when both play the same way', () => {
  const games = 120;
  let wins = 0;
  for (let seed = 0; seed < games; seed++) {
    const r = playMatch(
      seed,
      [new Opponent(0, 'medium', seed * 3 + 1), new Opponent(1, 'medium', seed * 5 + 2)],
      (seed % 2) as 0 | 1,
    );
    expect(r.finished).toBe(true);
    if (r.winner === 0) wins++;
  }
  // About three standard deviations either side of half.
  expect(wins / games).toBeGreaterThan(0.36);
  expect(wins / games).toBeLessThan(0.64);
});

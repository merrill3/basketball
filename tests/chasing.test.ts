import { describe, expect, it } from 'vitest';
import type { PersonId } from '../src/config.ts';
import { STEP } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { idleInput } from '../src/sim/types.ts';
import { liveGame, looseBall } from './support/court.ts';

/** How many of 40 balls that drift off toward a sideline this opponent gets when nobody else goes for them. */
function caught(level: PersonId): number {
  let got = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const side = seed % 2 ? 1 : -1;
    const game = liveGame({ offense: 0, me: [0, 8.5], foe: [((seed % 3) - 1) * 1.2, 3 + (seed % 5) * 0.4] });
    const foe = new Opponent(1, level, seed);
    looseBall(game, [0.25 * side, 3.1, 0.2], [(seed % 4 < 2 ? 3.4 : 4.2) * side, 1.6, 0.9], 0);
    for (let t = 0; t < 5 && game.phase === 'live' && game.ball.owner === null; t += STEP) {
      game.step([idleInput(), { ...foe.update(game) }]);
    }
    if (game.ball.owner === 1) got++;
  }
  return got;
}

describe('a rebound that goes off to the side', () => {
  it.each(['tymko', 'vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap'] as const)('is run down by the %s opponent', (level) => {
    expect(caught(level)).toBeGreaterThan(30);
  });
});

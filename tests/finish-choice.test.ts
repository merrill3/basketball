import { describe, expect, it } from 'vitest';
import { BUILDS } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { BODIES, bodyOf } from '../src/sim/body.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { playMatch } from '../tools/match.ts';
import { ScriptedPlayer } from '../tools/scripted-player.ts';

/**
 * The opponent makes up its mind about a finish by the same conditions as the rules in `pickFinish` (src/sim/game.ts), which it
 * keeps a copy of. If the two drift apart, it picks moves that the button never says, and they end as plain layups: once, 2 of 20
 * picked euro steps and 9 of 70 reverses came out. Measured when this was written: floater 42 of 80, euro step 29 of 50,
 * reverse 7 of 11. The rest run out of speed or lose their defender on the way, which is fair.
 */
describe('a finish that a neighbor picks', () => {
  const picked = { floater: 0, euro: 0, reverse: 0 };
  const cameOut = { floater: 0, euro: 0, reverse: 0 };
  // Everybody wants every finish here, so that there are enough to count: the chances are not what is tested.
  for (const who of ['lesia', 'zlata', 'vasyl', 'ostap'] as const) {
    for (const wants of [{ euroChance: 1 }, { euroChance: 0, floaterChance: 1 }]) {
      for (let seed = 1; seed <= 15; seed++) {
        const tuning = { ...tuningOf(who, 'medium'), reverseChance: 1, ...wants };
        const opponent = new Opponent(1, tuning, seed * 13 + 5);
        playMatch(seed, [new ScriptedPlayer(0, seed * 7 + 1), opponent], (seed % 2) as 0 | 1, undefined, undefined, ['calm', tuning.handle], [BODIES.you, bodyOf(BUILDS[who])]);
        for (const move of ['floater', 'euro', 'reverse'] as const) {
          picked[move] += opponent.picked[move];
          cameOut[move] += opponent.cameOut[move];
        }
      }
    }
  }

  it.each([
    ['floater', 30, 0.35],
    ['euro', 20, 0.4],
    ['reverse', 6, 0.35],
  ] as const)('comes out often enough: %s', (move, enough, floor) => {
    expect(picked[move]).toBeGreaterThanOrEqual(enough);
    expect(cameOut[move] / picked[move]).toBeGreaterThanOrEqual(floor);
  });
});

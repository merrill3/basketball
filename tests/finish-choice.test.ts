import { describe, expect, it } from 'vitest';
import { BUILDS } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { scriptedMatch } from '../tools/match.ts';

/** A neighbor makes up their mind about a finish where the rules offer it. Before that, 5 euro steps came out of 150 such games. */
describe('a neighbor who wants a finish', () => {
  it('gets the euro step out where there is room for one', () => {
    let steps = 0;
    for (let seed = 1; seed <= 40; seed++) {
      scriptedMatch(seed, { ...tuningOf('lesia', 'medium'), euroChance: 1 }, undefined, BUILDS.lesia, (e) => {
        if (e.type === 'shot' && e.player === 1 && e.shot.form === 'euro') steps++;
      });
    }
    expect(steps).toBeGreaterThanOrEqual(5);
  }, 60_000);
});

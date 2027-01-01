import { describe, expect, it } from 'vitest';
import type { PersonId } from '../src/config.ts';
import { BUILDS, LEVELS, OPPONENT } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { NEIGHBORS } from '../src/people.ts';
import { BODIES } from '../src/sim/body.ts';
import { hoopDistance } from '../src/sim/court.ts';
import { Opponent } from '../src/sim/opponent.ts';
import type { ShotFlight } from '../src/sim/types.ts';
import { scriptedMatch } from '../tools/match.ts';
import { liveGame, play } from './support/court.ts';

/** How far from the hoop somebody waits for a dribbler who stands far out, after so many baskets of theirs from there, and then from inside. */
function waitsAt(person: PersonId, outside = 0, inside = 0): number {
  const game = liveGame({ seed: 4, me: [0, 7.4], foe: [0, 4], who: ['you', person] });
  const foe = new Opponent(1, tuningOf(person, 'medium'), 3);
  const scores = (from: boolean): void => {
    game.events.push({ type: 'score', player: 0, points: 1, clean: true, shot: { outside: from } as ShotFlight });
    foe.update(game);
    game.events.pop();
  };
  for (let i = 0; i < outside; i++) scores(true);
  for (let i = 0; i < inside; i++) scores(false);
  play(game, 2, undefined, (g) => ({ ...foe.update(g), steal: false }));
  return hoopDistance(game.players[1].pos);
}

describe('a goalkeeper', () => {
  it('is Ihor, and nobody else', () => {
    expect(NEIGHBORS.filter((id) => OPPONENT[id].staysWithin < 10)).toEqual(['ihor']);
    expect(NEIGHBORS.filter((id) => OPPONENT[id].longShots > 0)).toEqual(['ihor']);
    for (const id of NEIGHBORS) if (id !== 'ihor') expect(BODIES.ihor.reach, id).toBeGreaterThan(BODIES[id].reach);
  });

  it('stays near the hoop until you have made some from outside, and goes back after one from inside', () => {
    expect(waitsAt('ihor')).toBeLessThan(4.2);
    expect(waitsAt('lesia')).toBeGreaterThan(5);
    expect(waitsAt('ihor', 1)).toBeGreaterThan(waitsAt('ihor') + 0.6);
    expect(waitsAt('ihor', 2)).toBeGreaterThan(5);
    expect(waitsAt('ihor', 2, 1)).toBeLessThan(waitsAt('ihor', 2) - 0.6);
  });

  it('throws from far out a lot, on every level', { timeout: 120_000 }, () => {
    for (const level of LEVELS) {
      const share = (person: PersonId): number => {
        let [far, all] = [0, 0];
        for (let seed = 1; seed <= 8; seed++) {
          const { stats } = scriptedMatch(seed, tuningOf(person, level), undefined, BUILDS[person]);
          far += stats[1].outsideTaken;
          all += stats[1].outsideTaken + stats[1].insideTaken;
        }
        return far / all;
      };
      const ihor = share('ihor');
      expect(ihor, level).toBeGreaterThan(0.4);
      expect(ihor, level).toBeGreaterThan(share('ostap') + 0.05);
    }
  });
});

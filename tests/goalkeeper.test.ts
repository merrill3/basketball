import { describe, expect, it } from 'vitest';
import type { PersonId } from '../src/config.ts';
import { BUILDS, LEVELS, OPPONENT } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { NEIGHBORS } from '../src/people.ts';
import { BODIES } from '../src/sim/body.ts';
import { hoopDistance } from '../src/sim/court.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { scriptedMatch } from '../tools/match.ts';
import { liveGame, play } from './support/court.ts';

/** How far from the hoop somebody waits for a dribbler who stands far out, after so many of their shots from there. */
function waitsAt(person: PersonId, shots = 0): number {
  const game = liveGame({ seed: 4, me: [0, 7.4], foe: [0, 4], who: ['you', person] });
  const foe = new Opponent(1, tuningOf(person, 'medium'), 3);
  // What it makes of a shot from outside, see Opponent.update.
  const mind = foe as unknown as { outsideHabit: number };
  for (let i = 0; i < shots; i++) mind.outsideHabit += (1 - mind.outsideHabit) * 0.35;
  play(game, 2, undefined, (g) => ({ ...foe.update(g), steal: false }));
  return hoopDistance(game.players[1].pos);
}

describe('a goalkeeper', () => {
  it('is Ihor, and nobody else', () => {
    expect(NEIGHBORS.filter((id) => OPPONENT[id].staysWithin < 10)).toEqual(['ihor']);
    expect(NEIGHBORS.filter((id) => OPPONENT[id].longShots > 0)).toEqual(['ihor']);
    for (const id of NEIGHBORS) if (id !== 'ihor') expect(BODIES.ihor.reach, id).toBeGreaterThan(BODIES[id].reach);
  });

  it('stays near the hoop, and comes out for somebody who only shoots from outside', () => {
    expect(waitsAt('ihor')).toBeLessThan(4.2);
    expect(waitsAt('lesia')).toBeGreaterThan(5);
    expect(waitsAt('ihor', 4)).toBeGreaterThan(waitsAt('ihor') + 0.6);
  });

  it('throws from far out more often than anybody, on every level', { timeout: 60_000 }, () => {
    for (const level of LEVELS) {
      const share = (person: PersonId): number => {
        let [far, all] = [0, 0];
        for (let seed = 1; seed <= 12; seed++) {
          const { stats } = scriptedMatch(seed, tuningOf(person, level), undefined, BUILDS[person]);
          far += stats[1].outsideTaken;
          all += stats[1].outsideTaken + stats[1].insideTaken;
        }
        return far / all;
      };
      expect(share('ihor'), level).toBeGreaterThan(0.5);
      expect(share('ihor'), level).toBeGreaterThan(share('ostap') + 0.1);
    }
  });
});

import { describe, expect, it } from 'vitest';
import type { Level, PersonId } from '../src/config.ts';
import { LEVELS, OPPONENT } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { NEIGHBORS } from '../src/people.ts';
import type { Opponent } from '../src/sim/opponent.ts';
import { run, SLOW } from '../tools/lab/thumb.ts';

/**
 * What gives somebody away, and what it is worth to know it. They play against a simulated thumb that steers slowly and holds Guard.
 * `reads` is the same thumb that knows the tell, `drives` one that takes every ball to the hoop.
 */
function games(id: PersonId, level: Level, n: number, how: 'guard' | 'reads' | 'drives' = 'guard') {
  const c = { wins: 0, shots: 0, outside: 0, runUps: 0, runUpDunks: 0, drawnOut: 0, blocks: 0 };
  for (let seed = 1; seed <= n; seed++) {
    let foe: Opponent | null = null;
    let time = 0;
    let went = -Infinity;
    let before: { runUp: string | null; drawn: number } = { runUp: null, drawn: 0 };
    const options = { hold: 0.72, guard: true, reads: how === 'reads', play: how === 'drives' ? 'drive' : undefined };
    const game = run(seed, { id, tuning: tuningOf(id, level) }, SLOW, options, {
      start: (opponent: Opponent) => void (foe = opponent),
      step: (_game: unknown, _rig: unknown, t: number) => {
        time = t;
        const now = foe as unknown as { runUp: string | null; drawn: number };
        if (now.runUp === 'goes' && before.runUp !== 'goes') {
          c.runUps += 1 / n;
          went = t;
        }
        if (now.drawn > 0.95 && before.drawn <= 0.95) c.drawnOut += 1 / n;
        before = { runUp: now.runUp, drawn: now.drawn };
      },
      event: (e: { type: string; player: number; shot: { outside: boolean; kind: string } }) => {
        if (e.type !== 'shot' || e.player !== 1) return;
        c.shots++;
        if (e.shot.outside) c.outside++;
        if (e.shot.kind === 'dunk' && time - went < 2.2) c.runUpDunks += 1 / n;
        went = -Infinity;
      },
    });
    if (game.winner === 0) c.wins += 1 / n;
    c.blocks += game.stats[1].blocks / n;
  }
  return { ...c, outside: c.outside / c.shots };
}

describe('what gives somebody away', () => {
  it('belongs to one person each', () => {
    expect(NEIGHBORS.filter((id) => OPPONENT[id].runUp > 0)).toEqual(['marko']);
    expect(NEIGHBORS.filter((id) => OPPONENT[id].drawnOut > 0)).toEqual(['ihor']);
    expect(NEIGHBORS.filter((id) => OPPONENT[id].home.pull > 0)).toEqual(['marko']);
  });

  it('shows less on a harder level, but never disappears, and is never certain', () => {
    const [easy, medium, hard] = LEVELS.map((level) => tuningOf('marko', level).runUp);
    expect(easy).toBeLessThan(1);
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
    expect(hard).toBeGreaterThan(0.2);
    const draws = LEVELS.map((level) => tuningOf('ihor', level).drawnOut);
    expect(draws).toEqual([...draws].sort((a, b) => b - a));
    expect(draws[2]).toBeGreaterThan(1);
  });
});

describe('Marko', () => {
  it('backs out for a run-up and dunks, and whoever waits in the lane takes the dunk away', { timeout: 90_000 }, () => {
    const guard = games('marko', 'medium', 30);
    const reads = games('marko', 'medium', 30, 'reads');
    expect(guard.runUps).toBeGreaterThan(2);
    expect(guard.runUpDunks).toBeGreaterThan(0.8);
    expect(reads.runUps).toBeGreaterThan(2);
    expect(reads.runUpDunks).toBeLessThan(guard.runUpDunks * 0.5);
    expect(guard.outside).toBeLessThan(0.33);
  });
});

describe('Ihor', () => {
  it('is drawn away from the hoop by somebody who knows how, and then blocks far less than at somebody who only drives', { timeout: 90_000 }, () => {
    const reads = games('ihor', 'medium', 40, 'reads');
    const drives = games('ihor', 'medium', 40, 'drives');
    expect(reads.drawnOut).toBeGreaterThan(0.6);
    expect(reads.outside).toBeGreaterThan(0.45);
    expect(drives.drawnOut).toBe(0);
    // Who wins takes more games than a test has: 200 a number in tools/lab/tells.ts.
    expect(reads.blocks).toBeLessThan(drives.blocks * 0.65);
  });
});

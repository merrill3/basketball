import { describe, expect, it } from 'vitest';
import type { Level, PersonId } from '../src/config.ts';
import { LEVELS } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { NEIGHBORS } from '../src/people.ts';
import { crossing } from '../tools/lab/fooled.ts';

/** Shares of crossovers that made them lose their feet, over three people who fall for it very differently. */
function trips(level: Level, always: boolean) {
  const sum = { fresh: 0, freshTrips: 0, again: 0, againTrips: 0 };
  for (const id of ['marko', 'lesia', 'ostap'] as PersonId[]) {
    const c = crossing(id, tuningOf(id, level), 25, always);
    for (const key of Object.keys(sum) as (keyof typeof sum)[]) sum[key] += c[key];
  }
  return { first: sum.freshTrips / sum.fresh, again: sum.againTrips / Math.max(1, sum.again) };
}

describe('a neighbor you cross over', () => {
  it('is caught by one crossover an attack less often the harder the level, and never not at all', { timeout: 120_000 }, () => {
    const [easy, medium, hard] = LEVELS.map((level) => trips(level, false).first);
    expect(easy).toBeGreaterThan(0.2);
    expect(medium).toBeLessThan(0.25);
    expect(medium).toBeGreaterThan(0.08);
    expect(hard).toBeLessThan(0.14);
    expect(hard).toBeGreaterThan(0.02);
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
  });

  it('gets wise to somebody who does nothing else', { timeout: 120_000 }, () => {
    const { first, again } = trips('medium', true);
    expect(again).toBeLessThan(first);
    expect(again).toBeLessThan(0.16);
    expect(trips('hard', true).again).toBeLessThan(0.12);
  });

  it('keeps the feet no worse on a harder level, whoever it is', () => {
    for (const id of NEIGHBORS) {
      const bites = LEVELS.map((level) => tuningOf(id, level).biteChance * tuningOf(id, level).crossBite);
      expect(bites, id).toEqual([...bites].sort((a, b) => b - a));
    }
  });
});

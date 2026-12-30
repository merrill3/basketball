import { describe, expect, it } from 'vitest';
import { ROUND, SHOT } from '../src/config.ts';
import { placeFor } from '../src/render/court/row.ts';
import { BODIES } from '../src/sim/body.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { practiceRules } from '../src/sim/rules.ts';
import type { GameEvent, Try } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { has } from './support/court.ts';

const TRIES = 11;
const { good, circles, closes, fakes, gap } = ROUND.defense;
const round = (seed = 1, tries = TRIES): Game =>
  new Game({
    seed,
    firstBall: 0,
    rules: practiceRules('11'),
    bodies: [BODIES.you, BODIES.bot],
    round: { part: 'defense', tries, placeFor: (done: readonly Try[]) => placeFor(done, 'defense') },
  });

interface Seen {
  tried: Try | null;
  /** Game times. */
  live: number;
  feet: number;
  fake: number | null;
  thrown: number;
  blocked: boolean;
  bit: boolean;
  jumps: number;
  closing: { at: number; is: number }[];
}

/** Plays a whole round. `thumb` says whether the button is down. */
function defend(game: Game, thumb: (t: Seen, now: number, index: number) => boolean): { tries: Seen[]; all: GameEvent[] } {
  const tries: Seen[] = [];
  const all: GameEvent[] = [];
  let up = [false, false];
  for (let i = 0; i < 120 / STEP && game.phase !== 'over'; i++) {
    const now = tries.at(-1);
    game.step([{ ...idleInput(), moveX: 1, steal: i % 50 < 5, shoot: now && game.phase === 'live' ? thumb(now, game.time, tries.length - 1) : false }, { ...idleInput(), moveZ: 1, shoot: i % 90 < 30 }]);
    all.push(...game.events);
    if (has(game.events, 'live')) tries.push({ tried: null, live: game.time, feet: Infinity, fake: null, thrown: Infinity, blocked: false, bit: false, jumps: 0, closing: [] });
    const t = tries.at(-1);
    if (!t) continue;
    const [me, foe] = game.players;
    if (foe.airborne && !up[1] && game.phase === 'live') t.feet = Math.min(t.feet, game.time);
    if (me.airborne && !up[0]) {
      t.jumps++;
      t.bit ||= me.bit;
    }
    up = [me.airborne, foe.airborne];
    if (game.round!.closing !== null) t.closing.push({ at: game.time, is: game.round!.closing });
    for (const e of game.events) {
      if (e.type === 'fake') t.fake = game.time;
      if (e.type === 'shot') t.thrown = game.time;
      if (e.type === 'block') t.blocked = true;
      if (e.type === 'tried') t.tried = e.try;
    }
  }
  return { tries, all };
}

/** When their feet leave the ground in each try, if the button is down from the start. It does not depend on when it is let go. */
const feetOf = (seed: number): Seen[] => defend(round(seed), () => true).tries;
const SEEDS = [1, 2, 3, 4, 5, 6];

describe('a round of Defense practice', () => {
  it('is eleven shots of the dummy with you in front of it, and over without a winner', () => {
    for (const seed of SEEDS) {
      const game = round(seed);
      const { tries, all } = defend(game, () => true);
      expect(tries).toHaveLength(TRIES);
      expect(game.round!.tries).toEqual(tries.map(({ tried }) => tried));
      expect(all.at(-1)).toEqual({ type: 'over', winner: null });
      expect(game.score).toEqual([0, 0]);
      tries.forEach(({ tried }, i) => {
        const place = placeFor(game.round!.tries.slice(0, i), 'defense');
        expect(Math.hypot(tried!.x - place.x, tried!.z - place.z)).toBeLessThan(0.35);
      });
      for (const never of ['score', 'violation', 'rebound', 'pickup', 'steal', 'crossover', 'miss'] as const) expect(has(all, never), never).toBe(false);
      expect(tries.filter(({ fake }) => fake !== null)).toHaveLength(fakes);
      expect(tries.slice(0, circles).every(({ fake }) => fake === null)).toBe(true);
    }
  });

  it('stands you between the dummy and the hoop, in reach', () => {
    const game = round(2);
    defend(game, (_, now) => {
      if (game.phase === 'live' && game.phaseTime < 0.1) {
        const [me, foe] = game.players;
        expect(Math.hypot(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z)).toBeGreaterThan(gap - 0.3);
        expect(Math.hypot(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z)).toBeLessThan(gap + 0.3);
        expect(Math.hypot(me.pos.x, me.pos.z)).toBeLessThan(Math.hypot(foe.pos.x, foe.pos.z));
      }
      return now > 0;
    });
  });

  it('blocks everything that is let go in time, also after a fake, and nothing that is not', () => {
    for (const seed of SEEDS) {
      const feet = feetOf(seed);
      for (const off of [good[0] + 0.02, -0.1, 0, 0.08, good[1] - 0.02]) {
        // Each place depends on the marks before it, the times do not.
        const { tries } = defend(round(seed), (t, now, i) => now < t.live + feet[i].feet - feet[i].live + off);
        tries.forEach(({ tried, blocked, bit }, i) => {
          expect(tried!.good, `seed ${seed} try ${i} at ${off}`).toBe(true);
          expect(tried!.off).toBeCloseTo(off, 1);
          expect(blocked, `seed ${seed} try ${i} at ${off}`).toBe(true);
          expect(bit).toBe(false);
        });
      }
      for (const off of [-0.4, 0.25]) {
        const { tries } = defend(round(seed), (t, now, i) => now < t.live + feet[i].feet - feet[i].live + off);
        for (const { tried, blocked } of tries) {
          expect(tried!.good).toBe(false);
          expect(Math.sign(tried!.off)).toBe(Math.sign(off));
          expect(blocked).toBe(false);
        }
      }
    }
  });

  it('counts the first time you let go: at a fake that is far too early, and never is late', () => {
    for (const seed of SEEDS) {
      const { tries } = defend(round(seed), (t, now) => t.fake === null || now < t.fake + 0.15);
      for (const { tried, fake, bit, jumps, thrown, feet } of tries) {
        if (fake !== null) {
          expect(tried!.off).toBeLessThan(-0.7);
          expect([bit, jumps]).toEqual([true, 1]);
          expect(feet - SHOT.windUp - fake).toBeGreaterThan(SHOT.fakeLasts);
        } else {
          expect(tried!.off).toBeCloseTo(thrown - feet, 1);
          expect(tried!.off).toBeGreaterThan(good[1]);
        }
        expect(tried!.good).toBe(false);
      }
    }
  });

  it('shoots also at somebody who presses nothing, and takes a tap as well', () => {
    const feet = defend(round(3), () => false).tries;
    expect(feet).toHaveLength(TRIES);
    for (const { tried } of feet) expect(tried!.off).toBeGreaterThan(good[1]);
    const { tries } = defend(round(3), (t, now, i) => {
      const at = now - t.live - (feet[i].feet - feet[i].live);
      return at > -0.1 && at < -0.02;
    });
    for (const { tried, blocked } of tries) expect([tried!.good, blocked]).toEqual([true, true]);
  });

  it('has a circle for the first tries only: it meets the ring as their feet leave, and is gone once you let go', () => {
    const { tries } = defend(round(4), () => true);
    tries.forEach(({ closing, feet }, i) => {
      if (i >= circles) return expect(closing).toHaveLength(0);
      expect(closing[0].is).toBeLessThan(0.05);
      expect(feet - closing[0].at).toBeCloseTo(closes, 1);
      const there = closing.find(({ at }) => at >= feet)!;
      expect(there.is).toBeCloseTo(1, 1);
      expect(closing.at(-1)!.is).toBeGreaterThan(1.3);
    });
    const early = defend(round(4), (t, now, i) => now < t.live + tries[i].feet - tries[i].live - 0.3).tries;
    early.slice(0, circles).forEach(({ closing, tried }) => {
      expect(closing.at(-1)!.is).toBeCloseTo(1 - 0.3 / closes, 1);
      expect(tried!.progress).toBeCloseTo(closing.at(-1)!.is, 1);
    });
  });

  it('gives the ball back soon, in every round at other moments', () => {
    const { tries } = defend(round(5), () => true);
    for (let i = 1; i < tries.length; i++) expect(tries[i].live - tries[i - 1].thrown).toBeLessThan(4);
    const waits = SEEDS.flatMap((seed) => feetOf(seed).map(({ feet, live }) => feet - live));
    expect(Math.max(...waits) - Math.min(...waits)).toBeGreaterThan(1);
    expect(Math.min(...waits)).toBeGreaterThan(ROUND.defense.first[0]);
  });
});

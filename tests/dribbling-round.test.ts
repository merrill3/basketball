import { describe, expect, it } from 'vitest';
import { FIRST_STEP, ROUND } from '../src/config.ts';
import { BODIES } from '../src/sim/body.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { practiceRules } from '../src/sim/rules.ts';
import type { Asks, GameEvent, PlayerInput, Try } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { flatDistance } from '../src/sim/vec.ts';
import { has } from './support/court.ts';

const TRIES = 11;
const { good, late, gap, aside, ends } = ROUND.dribbling;
const placeFor = (done: readonly Try[]): { x: number; z: number } => ({ x: 0, z: 10.1 - 0.7 * done.length });
const round = (seed = 1): Game =>
  new Game({ seed, rules: practiceRules('11'), bodies: [BODIES.you, BODIES.bot], round: { part: 'dribbling', tries: TRIES, placeFor } });

interface Seen {
  tried: Try | null;
  /** Game times: in play, tried, and the end of it. */
  live: number;
  at: number;
  /** Events of this try. */
  events: GameEvent[];
  asks: (Asks | null)[];
  /** How far they are to the side of you half a second after the press, on the side you pushed to. */
  apart: number;
}

/** Plays a whole round. `thumb` gets the seconds since the ball came into play, and says what is pressed. */
function dribble(game: Game, thumb: (t: number, index: number, seen: Seen) => Partial<PlayerInput>): { tries: Seen[]; all: GameEvent[] } {
  const tries: Seen[] = [];
  const all: GameEvent[] = [];
  for (let i = 0; i < 120 / STEP && game.phase !== 'over'; i++) {
    const now = tries.at(-1);
    game.step([{ ...idleInput(), ...(now && game.phase === 'live' ? thumb(game.time - now.live, tries.length - 1, now) : {}) }, idleInput()]);
    all.push(...game.events);
    if (has(game.events, 'live')) tries.push({ tried: null, live: game.time, at: Infinity, events: [], asks: [], apart: 0 });
    const seen = tries.at(-1);
    if (!seen) continue;
    seen.events.push(...game.events);
    if (game.phase === 'live' && seen.asks.at(-1) !== game.round!.asks) seen.asks.push(game.round!.asks);
    for (const e of game.events) {
      if (e.type !== 'tried') continue;
      seen.tried = e.try;
      seen.at = game.time;
    }
    if (seen.tried && Math.abs(game.time - seen.at - 0.5) < STEP / 2) seen.apart = (game.players[1].pos.x - game.players[0].pos.x) * seen.tried.side!;
  }
  return { tries, all };
}

/** Pushes to the right and to the left in turns after a moment, and presses Cross so many seconds after that. */
const after = (off: number, push = 0.4) => (t: number, index: number): Partial<PlayerInput> => ({
  moveX: t >= push && t < push + off + 0.05 ? (index % 2 ? -1 : 1) : 0,
  crossover: t >= push + off && t < push + off + 0.08,
});
const SEEDS = [1, 2, 3, 4];

describe('a round of Dribbling practice', () => {
  it('is eleven tries from the given places, with them in front of you, and over without a winner', () => {
    for (const seed of SEEDS) {
      const game = round(seed);
      const { tries, all } = dribble(game, after(0.35));
      expect(tries).toHaveLength(TRIES);
      expect(game.round!.tries).toEqual(tries.map(({ tried }) => tried));
      expect(all.at(-1)).toEqual({ type: 'over', winner: null });
      expect(game.score).toEqual([0, 0]);
      tries.forEach(({ tried }, i) => {
        const place = placeFor(game.round!.tries.slice(0, i));
        expect(Math.hypot(tried!.x - place.x, tried!.z - place.z)).toBeLessThan(0.35);
        expect(tried!.side).toBe(i % 2 ? -1 : 1);
        expect(tried!.off).toBeCloseTo(0, 1);
        expect(tried!.progress).toBeCloseTo(1, 1);
      });
      for (const never of ['score', 'violation', 'shot', 'steal', 'miss', 'bump', 'stumble', 'move'] as const) expect(has(all, never), never).toBe(false);
    }
  });

  it('stands them between you and the hoop, out of reach, and a little to the side that is not asked for', () => {
    const game = round(2);
    dribble(game, (t) => {
      if (t < 0.05) {
        const [me, foe] = game.players;
        expect(Math.abs(flatDistance(me.pos, foe.pos) - gap)).toBeLessThan(0.35);
        expect(foe.pos.z).toBeLessThan(me.pos.z);
        const across = (foe.pos.x - me.pos.x) * (game.round!.tries.length % 2 ? 1 : -1);
        expect(across).toBeGreaterThan(aside - 0.2);
        expect(across).toBeLessThan(aside + 0.2);
      }
      return after(0.35)(t, game.round!.tries.length);
    });
  });

  it('has them fall for every Cross in time, to both sides and all the way in, and for no other', () => {
    for (const seed of SEEDS) {
      for (const push of [0.05, 0.4, 1.6]) {
        for (const off of [good[0] + 0.02, 0.3, 0.4, good[1] - 0.02]) {
          for (const { tried, events, apart } of dribble(round(seed), after(off, push)).tries) {
            expect(tried!.good, `${off}`).toBe(true);
            expect(events.filter(({ type }) => type === 'fooled'), `${off}`).toHaveLength(1);
            expect(apart).toBeGreaterThan(1.3);
          }
        }
        for (const off of [0, 0.1, good[0] - 0.03, good[1] + 0.03, 0.8]) {
          for (const { tried, events, apart } of dribble(round(seed), after(off, push)).tries) {
            expect(tried!.good, `${off}`).toBe(false);
            expect(Math.sign(tried!.off)).toBe(off < 0.35 ? -1 : 1);
            expect(has(events, 'fooled'), `${off}`).toBe(false);
            expect(apart).toBeLessThan(1.25);
          }
        }
      }
    }
  });

  it('takes a push to either side, whichever the turn is', () => {
    for (const side of [1, -1] as const) {
      for (const [off, works] of [[good[0] - 0.03, false], [good[0] + 0.02, true], [good[1] - 0.02, true], [good[1] + 0.03, false]] as const) {
        const { tries, all } = dribble(round(6), (t) => ({ ...after(off)(t, 0), moveX: side * after(off)(t, 0).moveX! }));
        expect(tries).toHaveLength(TRIES);
        for (const { tried, events } of tries) {
          expect(tried!.side).toBe(side);
          expect(tried!.good, `${off}`).toBe(works);
          expect(has(events, 'fooled'), `${off}`).toBe(works);
        }
        for (const never of ['bump', 'stumble', 'steal'] as const) expect(has(all, never), never).toBe(false);
      }
    }
  });

  it('is late without a Cross, and goes on', () => {
    const { tries } = dribble(round(), (t, index) => ({ moveX: t > 0.3 ? (index % 2 ? -1 : 1) : 0 }));
    expect(tries).toHaveLength(TRIES);
    for (const { tried, asks } of tries) {
      expect(tried!.good).toBe(false);
      expect(tried!.off).toBeCloseTo(late - (good[0] + good[1]) / 2, 1);
      expect(asks).toEqual(['side', 'cross', null]);
    }
  });

  it('counts nothing for a Cross without a push, and the push after it works as any other', () => {
    for (const wait of [0.3, 0.45, 0.7, 1.2]) {
      const { tries } = dribble(round(3), (t, index, { tried }) => {
        if (t < 0.3) return { crossover: t > 0.1 };
        expect(t > 0.3 + wait || tried === null).toBe(true);
        // The push may begin before they have come to rest: it counts from there, and so does this thumb.
        const since = tried ? 0 : t - (0.3 + wait);
        return since >= 0 && !tried ? { moveX: index % 2 ? -1 : 1, crossover: since > 0.35 && since < 0.43 } : {};
      });
      expect(tries, `${wait}`).toHaveLength(TRIES);
      for (const { tried, events, asks } of tries) {
        expect(events.filter(({ type }) => type === 'crossover'), `${wait}`).toHaveLength(2);
        expect(asks).toEqual(['side', 'cross', null]);
        expect(tried).not.toBeNull();
        if (wait >= 0.7) expect(tried!.good, `${wait}`).toBe(true);
      }
    }
  });

  it('takes no soft push, no push to the hoop and no stick that is held from before, but says when it was too soft', () => {
    const game = round();
    const from = { z: 0, x: 0 };
    const { tries } = dribble(game, (t, index) => {
      const [me] = game.players;
      if (index > 0) return after(0.35)(t, index);
      if (t < 0.02) Object.assign(from, { x: me.pos.x, z: me.pos.z });
      if (t < 3.5) {
        expect(Math.hypot(me.pos.x - from.x, me.pos.z - from.z)).toBeLessThan(0.1);
        expect(game.round!.tries).toHaveLength(0);
        // To the step it cannot be said from out here when it changes.
        const soft = t - 2 - ROUND.dribbling.soft;
        if (Math.abs(soft) > 0.05) expect(game.round!.asks).toBe(soft > 0 ? 'farther' : 'side');
        return t < 1 ? { moveZ: -1 } : t < 2 ? { moveZ: 1, sprint: true, shoot: true, steal: true } : { moveX: FIRST_STEP.firm - 0.05 };
      }
      return { moveX: 1, crossover: t > 3.9 && t < 4 };
    });
    expect(tries[0].tried!.good).toBe(true);
    expect(tries[0].asks).toEqual(['side', 'farther', 'cross', null]);

    // A very light push is one too.
    const light = round();
    for (let i = 0; i < 6 / STEP && light.round!.asks !== 'farther'; i++) light.step([{ ...idleInput(), moveX: -0.3 }, idleInput()]);
    expect(light.round!.asks).toBe('farther');
    expect(light.round!.tries).toHaveLength(0);

    // Holds the stick to the right all the time: the next try waits for a new push.
    const held = round();
    for (let i = 0; i < 20 / STEP; i++) held.step([{ ...idleInput(), moveX: 1 }, idleInput()]);
    expect(held.round!.tries).toHaveLength(1);
    held.step([idleInput(), idleInput()]);
    for (let i = 0; i < 1.5 / STEP; i++) held.step([{ ...idleInput(), moveX: 1 }, idleInput()]);
    expect(held.round!.tries).toHaveLength(2);
  });

  it('works with a thumb that takes its time and is not exact', () => {
    for (const seed of SEEDS) {
      const { tries } = dribble(round(seed), (t, index) => {
        const side = index % 2 ? -1 : 1;
        const far = Math.min(1, Math.max(0, t - 0.4) / 0.2);
        return t < 1.2 ? { moveX: side * far * 0.85, moveZ: (index % 3 - 1) * far * 0.5, crossover: t > 0.92 && t < 1 } : {};
      });
      expect(tries.map(({ tried }) => tried!.good)).toEqual(Array(TRIES).fill(true));
      expect(tries.map(({ tried }) => tried!.side)).toEqual(tries.map((_, i) => (i % 2 ? -1 : 1)));
    }
  });

  it('goes on without long waits, and leaves the line at the end', () => {
    for (const off of [0.1, 0.35, 0.7]) {
      const game = round(2);
      const { tries } = dribble(game, after(off));
      for (let i = 1; i < tries.length; i++) expect(tries[i].live - tries[i - 1].at).toBeLessThan(2.8);
      for (let i = 0; i < 4 / STEP; i++) game.step([idleInput(), idleInput()]);
      for (const { id, pos } of game.players) expect(Math.hypot(pos.x - ends[id][0], pos.z - ends[id][1])).toBeLessThan(0.4);
      expect(game.round!.asks).toBeNull();
    }
  });

  it('is the same again with the same seed', () => {
    const play = (): Try[] => {
      const game = round(5);
      dribble(game, after(0.3));
      return game.round!.tries;
    };
    expect(play()).toEqual(play());
  });
});

import { describe, expect, it } from 'vitest';
import { COURT, STAMINA } from '../src/config.ts';
import { ViewBuffer } from '../src/render/view.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { practiceRules } from '../src/sim/rules.ts';
import type { GameEvent, PlayerInput, Try } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { has, shootWith } from './support/court.ts';

const TRIES = 11;
/** Along a bow 5.2 m from the hoop, from the left to the right. */
const placeFor = (done: readonly Try[]): { x: number; z: number } => {
  const angle = -1 + (2 * done.length) / (TRIES - 1);
  return { x: Math.sin(angle) * 5.2, z: Math.cos(angle) * 5.2 };
};
const round = (seed = 1, tries = TRIES): Game => new Game({ seed, rules: practiceRules('11'), round: { part: 'shooting', tries, placeFor } });

/** Plays until the round is over, and says at what time each event came. */
function shootAll(game: Game, off: (done: number) => number, extra: () => Partial<PlayerInput> = () => ({}), each: () => void = () => {}) {
  const seen: { at: number; e: GameEvent }[] = [];
  const bot = new Opponent(1, 'bot', 1);
  for (let i = 0; i < 90 / STEP && game.phase !== 'over'; i++) {
    const shoot = game.phase === 'live' ? shootWith(0, off(game.round!.tries.length))(game, i) : {};
    game.step([{ ...idleInput(), ...extra(), ...shoot }, bot.update(game)]);
    for (const e of game.events) seen.push({ at: game.time, e });
    each();
  }
  return seen;
}

describe('a round of practice', () => {
  it('is so many tries, each from the place it was given, and then over without a winner', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const game = round(seed);
      const seen = shootAll(game, (done) => (done % 3) * 0.12 - 0.12);
      const { tries, total } = game.round!;
      expect(total).toBe(TRIES);
      expect(tries.length).toBe(TRIES);
      tries.forEach((tried, i) => {
        const place = placeFor(tries.slice(0, i));
        expect(Math.hypot(tried.x - place.x, tried.z - place.z)).toBeLessThan(0.35);
        expect(tried.off).toBeCloseTo((i % 3) * 0.12 - 0.12, 1);
        expect(tried.good).toBe(i % 3 === 1);
        expect(tried.progress > 0.95 ? (tried.progress > 1.05 ? 2 : 1) : 0).toBe(i % 3);
      });
      expect(seen.filter(({ e }) => e.type === 'tried').map(({ e }) => e.type === 'tried' && e.try)).toEqual(tries);
      expect(seen.at(-1)!.e).toEqual({ type: 'over', winner: null });
      expect(game.winner).toBeNull();
      expect(game.score).toEqual([0, 0]);
      expect(game.stats[0].insideTaken + game.stats[0].outsideTaken + game.stats[0].perfectReleases).toBe(0);
      const all = seen.map(({ e }) => e);
      for (const never of ['score', 'violation', 'rebound', 'pickup', 'steal', 'block', 'miss'] as const) expect(has(all, never)).toBe(false);
    }
  });

  it('gives the ball back within four seconds, whether it went in or not', () => {
    let longest = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let away = 0;
      for (const { at, e } of shootAll(round(seed), (done) => ((done * 7 + seed) % 9) * 0.06 - 0.24)) {
        if (e.type === 'tried') away = at;
        else if (e.type === 'live' && away) longest = Math.max(longest, at - away);
      }
    }
    expect(longest).toBeGreaterThan(1.5);
    expect(longest).toBeLessThan(4);
  });

  it('says how far the shot had come exactly as the picture shows it', () => {
    const game = round(3, 1);
    const views = new ViewBuffer(game);
    let shown = 0;
    shootAll(game, () => -0.1, undefined, () => {
      views.capture(game);
      if (has(game.events, 'tried')) shown = views.sample(1).players[0].shotProgress;
    });
    expect(game.round!.tries[0].progress).toBeCloseTo(shown, 5);
    expect(views.sample(1).round).toBe(game.round);
  });

  it('listens to Shoot alone, and nobody gets in the way or tired', () => {
    const game = round(2);
    const open: number[] = [];
    let near = Infinity;
    const seen = shootAll(game, () => 0, () => ({ moveX: 1, moveZ: 0.4, sprint: true, crossover: game.time % 0.5 < 0.1, steal: game.time % 0.7 < 0.1 }), () => {
      const [me, dummy] = game.players;
      if (game.phase === 'live') near = Math.min(near, Math.hypot(me.pos.x - dummy.pos.x, me.pos.z - dummy.pos.z));
      if (game.phase === 'live') expect(me.stamina).toBe(STAMINA.max);
      expect(Math.abs(dummy.pos.x)).toBeLessThan(COURT.halfWidth);
    });
    for (const { e } of seen) if (e.type === 'shot') open.push(e.shot.contest);
    expect(open).toEqual(Array(TRIES).fill(0));
    expect(near).toBeGreaterThan(3);
    expect(seen.some(({ e }) => e.type === 'crossover' || e.type === 'move')).toBe(false);
    game.round!.tries.forEach(({ x, z }, i) => {
      const place = placeFor(game.round!.tries.slice(0, i));
      expect(Math.hypot(x - place.x, z - place.z)).toBeLessThan(0.35);
    });
  });

  it('does not count a fake: the ball stays, and the next jump is a try', () => {
    const game = round(4, 2);
    const step = (shoot: boolean): void => game.step([{ ...idleInput(), shoot }, idleInput()]);
    while (game.phase !== 'live') step(false);
    let faked = false;
    for (let i = 0; i < 1.5 / STEP; i++) {
      step(i < 6);
      faked ||= has(game.events, 'fake');
    }
    expect(faked).toBe(true);
    expect(game.round!.tries.length).toBe(0);
    expect(game.ball.owner).toBe(0);
    shootAll(game, () => 0);
    expect(game.round!.tries.length).toBe(2);
  });

  it('a press held from before the ball is back still becomes a try', () => {
    const game = round(5, 1);
    for (let i = 0; i < 4 / STEP && !game.round!.tries.length; i++) game.step([{ ...idleInput(), shoot: true }, idleInput()]);
    expect(game.round!.tries.length).toBe(1);
    expect(game.round!.tries[0].good).toBe(false);
  });

  it('ends with both off the row, soon after the last ball is down', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const game = round(seed);
      shootAll(game, () => 0.1);
      const from = game.time;
      const [me, dummy] = game.players;
      const away = (): number => Math.max(Math.hypot(me.pos.x - 1.2, me.pos.z - 2.6), Math.hypot(dummy.pos.x + 1.6, dummy.pos.z - 2.2));
      while (away() > 0.4 && game.time - from < 6) game.step([idleInput(), idleInput()]);
      expect(game.time - from).toBeLessThan(2.5);
      for (let i = 0; i < 2 / STEP; i++) game.step([{ ...idleInput(), shoot: i % 40 < 20 }, idleInput()]);
      expect(away()).toBeLessThan(0.5);
      expect(game.phase).toBe('over');
      expect(game.round!.tries.length).toBe(TRIES);
    }
  });

  it('any other game knows nothing of it', () => {
    const game = new Game({ seed: 1 });
    expect(game.round).toBeNull();
  });
});

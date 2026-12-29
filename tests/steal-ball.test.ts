import { describe, expect, it } from 'vitest';
import { BALL, REBOUND, STEAL } from '../src/config.ts';
import { STEP } from '../src/sim/game.ts';
import type { Game } from '../src/sim/game.ts';
import { idleInput } from '../src/sim/types.ts';
import type { PlayerId } from '../src/sim/types.ts';
import { liveGame, looseBall, put } from './support/court.ts';

/** The hand of the defender (player 0) is on the ball: what happens then, with the thumb still pulling away from it. */
function steal(seed: number, thief: PlayerId = 0): Game {
  const victim = (1 - thief) as PlayerId;
  const game = liveGame({ seed, offense: victim });
  put(game, victim, 0, 6.5);
  put(game, thief, 0, 5.6);
  const p = game.players[thief];
  p.dashX = 0;
  p.dashZ = 1;
  game.ball.pos.x = 0;
  game.ball.pos.y = 0.5;
  game.ball.pos.z = 6;
  (game as unknown as { winSteal(who: typeof p): void }).winSteal(p);
  return game;
}

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

describe('a ball that was stolen', () => {
  it('is mostly in the thief\'s hands at once', () => {
    for (const thief of [0, 1] as const) {
      const clean = SEEDS.filter((seed) => steal(seed, thief).ball.owner === thief).length;
      expect(clean).toBeGreaterThan(SEEDS.length * 0.6);
      expect(clean).toBeLessThan(SEEDS.length * 0.9);
    }
  });

  it('jumps up when it is only knocked away, and never lies dead', () => {
    for (const seed of SEEDS) {
      const game = steal(seed);
      if (game.ball.owner !== null) continue;
      // Nobody near: only the ball.
      put(game, 0, -7, 10);
      put(game, 1, 7, 10);
      let top = 0;
      let touched = false;
      let again = 0;
      for (let t = 0; t < 1.4; t += STEP) {
        game.step([idleInput(), idleInput()]);
        const { y } = game.ball.pos;
        if (y < BALL.radius + 0.05) touched = true;
        top = Math.max(top, y);
        if (touched) again = Math.max(again, y);
      }
      expect(top, `seed ${seed}`).toBeGreaterThan(0.8);
      expect(again, `seed ${seed}`).toBeGreaterThan(0.4);
    }
  });

  it('ends up with the thief nearly always, whatever the thumb does', () => {
    for (const pull of [-1, 0, 1]) {
      let mine = 0;
      for (const seed of SEEDS) {
        const game = steal(seed);
        for (let t = 0; t < 2 && game.ball.owner === null; t += STEP) {
          game.step([{ ...idleInput(), moveZ: t < 0.15 ? -pull : 0 }, idleInput()]);
        }
        if (game.ball.owner === 0) mine++;
      }
      expect(mine).toBeGreaterThanOrEqual(SEEDS.length * 0.9);
    }
  });
});

describe('picking up a loose ball', () => {
  const picks = (who: PlayerId, away: number, height = 0.3, action?: 'gather'): boolean => {
    const game = liveGame({ offense: 0 });
    put(game, who, 0, 6);
    put(game, (1 - who) as PlayerId, -6, 9);
    looseBall(game, [away, height, 6]);
    if (action) {
      game.players[who].action = action;
      game.players[who].actionTime = 0;
      game.players[who].actionLength = 0.2;
    }
    game.step([idleInput(), idleInput()]);
    return game.ball.owner === who;
  };

  it('has the same reach for both players, and no more than an arm', () => {
    for (const who of [0, 1] as const) {
      expect(picks(who, REBOUND.reach - 0.03)).toBe(true);
      expect(picks(who, REBOUND.reach + 0.06)).toBe(false);
    }
    expect(REBOUND.reach).toBeLessThan(0.85);
    expect(STEAL.pokeTime).toBeLessThan(REBOUND.fumbleTime);
  });

  it('works with the knees already bent for a jump, but only for a low ball', () => {
    expect(picks(0, 0.5, 0.4, 'gather')).toBe(true);
    expect(picks(0, 0.5, REBOUND.scoop + 0.15, 'gather')).toBe(false);
  });
});

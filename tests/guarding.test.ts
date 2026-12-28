import { describe, expect, it } from 'vitest';
import { CONTEST, GUARD_HELP, MOVE } from '../src/config.ts';
import { Guarding } from '../src/input/guarding.ts';
import { canReachFor, guardOf } from '../src/render/guard.ts';
import { ViewBuffer } from '../src/render/view.ts';
import type { Game } from '../src/sim/game.ts';
import { speedOf } from '../src/sim/movement.ts';
import type { PlayerInput } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { flatDistance } from '../src/sim/vec.ts';
import { find, has, liveGame, play, put } from './support/court.ts';

/** Player 1 has the ball at the top, player 0 stands in front of them. */
const guarding = (x = 0): Game => {
  const game = liveGame({ offense: 1, me: [x, 5.6], foe: [0, 7] });
  put(game, 0, x, 5.6);
  put(game, 1, 0, 7);
  return game;
};

/** Defends with a thumb that pushes as told, with the help or without it. */
function defend(game: Game, on: boolean, seconds: number, thumb: Partial<PlayerInput>, drive: Partial<PlayerInput>): void {
  const help = new Guarding(0);
  help.on = on;
  play(
    game,
    seconds,
    (g) => {
      const input = { ...idleInput(), ...thumb };
      help.help(g, input);
      return input;
    },
    () => drive,
  );
}

describe('the guarding help', () => {
  it('runs along with the ball handler on a light push, but never without one', () => {
    const left = (on: boolean, moveX: number): number => {
      const game = guarding();
      defend(game, on, 1, { moveX }, { moveX: 0.6 });
      return Math.abs(game.players[0].pos.x - game.players[1].pos.x);
    };
    expect(left(false, 0.2)).toBeGreaterThan(1.2);
    expect(left(true, 0.2)).toBeLessThan(0.8);
    expect(left(true, 0)).toBeCloseTo(left(false, 0), 6);
  });

  it('leaves reading a crossover to you', () => {
    const steady = (cross: boolean): number => {
      const game = guarding(0.3);
      const help = new Guarding(0);
      let moveX = 0;
      play(game, 0.35, (g) => {
        const input = { ...idleInput(), moveX: 0.8 };
        help.help(g, input);
        moveX = input.moveX;
        return input;
      }, (_, i) => ({ moveX: cross ? -0.8 : 0.8, crossover: cross && i === 0 }));
      return moveX;
    };
    // Still mostly the old way, though the ball handler has gone the other way: it does not stop for you.
    expect(steady(true)).toBeGreaterThan(0.5);
  });

  it('ends a run to the side in front of them, where a thumb alone runs past', () => {
    const past = (on: boolean): number => {
      const game = guarding(-1.2);
      defend(game, on, 0.8, { moveX: 1 }, {});
      return game.players[0].pos.x;
    };
    expect(past(false)).toBeGreaterThan(1.2);
    expect(Math.abs(past(true))).toBeLessThan(0.45);
  });

  it('never turns a push far away from the thumb, nor makes anyone faster', () => {
    for (let a = 0; a < Math.PI * 2; a += 0.3) {
      const game = guarding(0.4);
      const help = new Guarding(0);
      play(game, 0.6, (g, i) => {
        const input = { ...idleInput(), moveX: Math.cos(a), moveZ: Math.sin(a), sprint: i > 40 };
        help.help(g, input);
        const length = Math.hypot(input.moveX, input.moveZ);
        expect(length).toBeLessThan(1.001);
        if (length > 0.03) {
          const cos = (input.moveX * Math.cos(a) + input.moveZ * Math.sin(a)) / length;
          expect(cos).toBeGreaterThan(Math.cos(((GUARD_HELP.mostTurn + 0.5) * Math.PI) / 180));
        }
        return input;
      }, () => ({ moveX: -0.8, moveZ: -0.4 }));
    }
  });

  it('keeps out of it on offense, for a loose ball, from far away and once you are beaten', () => {
    const untouched = (game: Game): void => {
      const input = { ...idleInput(), moveX: 0.7, moveZ: 0.2 };
      const help = new Guarding(0);
      help.help(game, input);
      expect(input).toEqual({ ...idleInput(), moveX: 0.7, moveZ: 0.2 });
    };
    const running = (game: Game): Game => {
      game.players[1].vel.x = 4;
      return game;
    };
    untouched(running(liveGame({ offense: 0, me: [0, 7], foe: [0, 5.6] })));
    const loose = running(guarding());
    loose.ball.owner = null;
    untouched(loose);
    untouched(running(liveGame({ offense: 1, me: [0, 1.5], foe: [0, 7] })));
    untouched(running(liveGame({ offense: 1, me: [0, 8.4], foe: [0, 7] })));
  });
});

describe('holding your ground', () => {
  it('keeps someone who stands still where they are, however long they are pushed', () => {
    const game = liveGame({ offense: 0, me: [0, 6], foe: [0, 3.5] });
    put(game, 0, 0, 6);
    play(game, 2.5, undefined, () => ({ moveZ: 1, sprint: true }));
    expect(flatDistance(game.players[0].pos, { x: 0, y: 0, z: 6 })).toBeLessThan(0.3);
  });

  it('locks two players who push at each other', () => {
    const game = liveGame({ offense: 0, me: [0, 6.6], foe: [0, 4.4] });
    play(game, 0.8, () => ({ moveZ: -1 }), () => ({ moveZ: 1, sprint: true }));
    const { z } = game.players[0].pos;
    play(game, 1.2, () => ({ moveZ: -1 }), () => ({ moveZ: 1, sprint: true }));
    expect(Math.abs(game.players[0].pos.z - z)).toBeLessThan(0.25);
  });

  it('turns a dunk into a layup when somebody stands in the way', () => {
    const finish = (x: number): string | undefined => {
      const game = liveGame({ offense: 0, me: [0, 8.5], foe: [x, 1.1] });
      const seen = play(
        game,
        2.5,
        (g) => ({ moveX: 0, moveZ: -1, sprint: true, shoot: g.players[0].pos.z < 2.4 }),
        undefined,
        (_, s) => has(s, 'shot'),
      );
      return find(seen, 'shot')?.shot.kind;
    };
    expect(finish(5)).toBe('dunk');
    expect(finish(0)).toBe('layup');
  });

  it('leaves nobody faster than a sprint, in a curve or after a jump at a shot', () => {
    const game = guarding();
    let top = 0;
    play(
      game,
      4,
      (_, i) => ({ moveX: Math.cos(i / 45), moveZ: Math.sin(i / 45), sprint: true }),
      () => ({}),
      (g) => {
        if (g.players[0].touched <= 0) top = Math.max(top, speedOf(g.players[0]));
        return false;
      },
    );
    expect(top).toBeLessThan(MOVE.sprintSpeed + 0.01);
  });
});

describe('what you see on defense', () => {
  it('shows a steal as possible only near a dribble', () => {
    const possible = (gap: number, held: boolean): boolean => {
      const game = liveGame({ offense: 1, me: [0, 7 - gap], foe: [0, 7] });
      put(game, 0, 0, 7 - gap);
      put(game, 1, 0, 7);
      game.players[1].holding = held;
      const views = new ViewBuffer(game);
      views.capture(game);
      return canReachFor(views.sample(1));
    };
    expect(possible(1.2, false)).toBe(true);
    expect(possible(1.2, true)).toBe(false);
    expect(possible(3, false)).toBe(false);
  });

  it('marks a spot from which a jump really smothers the shot, and nothing else', () => {
    let covered = 0;
    let open = 0;
    const spots = [[0, 6.1], [0, 5.5], [0, 5.1], [0, 4.7], [0, 4.2], [1.3, 6.3], [1.9, 6.5], [0, 8], [0.5, 8.2], [2, 5]];
    for (const [x, z] of spots) {
      const game = liveGame({ offense: 1, me: [x, z], foe: [0, 7] });
      put(game, 1, 0, 7);
      put(game, 0, x, z);
      const views = new ViewBuffer(game);
      views.capture(game);
      const shown = guardOf(views.sample(1)).covered;
      const seen = play(
        game,
        1.8,
        // As late as a person who waits for the sign.
        (_, i) => ({ shoot: i >= 36 && i < 60 }),
        (g) => ({ shoot: !g.players[1].shot || g.players[1].actionTime < 0.33 }),
        (_, s) => has(s, 'shot'),
      );
      const shot = find(seen, 'shot')?.shot;
      expect(shot, `from ${x}, ${z}`).toBeDefined();
      if (shown) {
        covered++;
        expect(has(seen, 'block') || shot!.contest >= CONTEST.smotheredAt, `from ${x}, ${z}`).toBe(true);
      } else {
        open++;
        expect(shot!.contest, `from ${x}, ${z}`).toBeLessThan(CONTEST.smotheredAt);
      }
    }
    expect(covered).toBeGreaterThan(1);
    expect(open).toBeGreaterThan(1);
  });
});

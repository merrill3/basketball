import { describe, expect, it } from 'vitest';
import { BLOCK, CALL, CONTEST, GUARD_HELP, MOVE } from '../src/config.ts';
import { Guarding } from '../src/input/guarding.ts';
import { STEP } from '../src/sim/game.ts';
import { Ground } from '../src/render/court/ground.ts';
import { LastJump, canReachFor, guardOf, missingFrom } from '../src/render/guard.ts';
import type { GameView, PlayerView } from '../src/render/view.ts';
import { ViewBuffer } from '../src/render/view.ts';
import type { Game } from '../src/sim/game.ts';
import { STREET_RULES, practiceRules } from '../src/sim/rules.ts';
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

  it('gives in to a push against their run that goes on', () => {
    const speed = (seconds: number): number => {
      const game = guarding(0.6);
      defend(game, true, seconds, { moveX: -1 }, { moveX: 0.8 });
      return -game.players[0].vel.x;
    };
    expect(speed(0.8)).toBeGreaterThan(MOVE.runSpeed * 0.85);
  });

  it('starts anew with every push', () => {
    const game = guarding(0.6);
    const help = new Guarding(0);
    const pushed = (moveX: number): number => {
      // The same scene every time: they run to the right.
      put(game, 0, 0.6, 5.6);
      put(game, 1, 0, 7);
      game.players[1].vel.x = 4;
      const input = { ...idleInput(), moveX };
      help.help(game, input);
      return input.moveX;
    };
    const first = pushed(-1);
    expect(first).toBeGreaterThan(-0.5);
    for (let i = 0; i < 60; i++) pushed(-1);
    expect(pushed(-1)).toBeCloseTo(-1, 5);
    pushed(0);
    expect(pushed(-1)).toBeCloseTo(first, 1);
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

  /** You hold Guard beside the line to the hoop, and they do as told. How far you are off that line at the end, to the right. */
  const beside = (on: boolean, start: number, seconds: number, thumb: Partial<PlayerInput> = { shoot: true }, drive: Partial<PlayerInput> = {}): number => {
    const game = guarding();
    // Arms take a moment to go up.
    defend(game, on, 0.35, { shoot: thumb.shoot }, {});
    put(game, 0, start, 5.4);
    put(game, 1, 0, 7);
    defend(game, on, seconds, thumb, drive);
    const [me, foe] = game.players;
    const d = Math.hypot(foe.pos.x, foe.pos.z);
    return ((me.pos.x - foe.pos.x) * foe.pos.z - (me.pos.z - foe.pos.z) * foe.pos.x) / d;
  };

  it('brings you back between them and the hoop on guard, from either side, and only on guard', () => {
    for (const side of [1, -1]) {
      expect(Math.abs(beside(true, side, 1))).toBeLessThan(0.3);
      expect(Math.abs(beside(false, side, 1))).toBeGreaterThan(0.8);
      expect(Math.abs(beside(true, side, 1, { shoot: false }))).toBeGreaterThan(0.8);
      // They go to one side: you go along, a little behind.
      const along = side * beside(true, 0, 0.8, { shoot: true }, { moveX: side * 0.6 });
      expect(along).toBeLessThan(0);
      expect(along).toBeGreaterThan(-0.9);
      expect(side * beside(false, 0, 0.8, { shoot: true }, { moveX: side * 0.6 })).toBeLessThan(-1.3);
    }
  });

  it('leaves the side to a thumb that pushes the other way', () => {
    expect(beside(true, 0.6, 0.5, { shoot: true, moveX: 0.8 })).toBeGreaterThan(1);
    expect(beside(true, -0.6, 0.5, { shoot: true, moveX: -0.8 })).toBeLessThan(-1);
  });

  it('is late like eyes, and believes the old way for a moment when they cross over', () => {
    const game = guarding();
    const help = new Guarding(0);
    const across: number[] = [];
    let crossed = Infinity;
    play(game, 1.8, (g) => {
      const input = { ...idleInput(), shoot: true };
      help.help(g, input);
      across.push(input.moveX);
      return input;
    }, (g) => {
      const cross = g.time > 0 && across.length > 100;
      if (cross && crossed === Infinity) crossed = across.length;
      return { moveX: across.length < 45 ? 0 : cross ? -0.8 : 0.8, crossover: cross };
    });
    const at = (seconds: number): number => across[Math.round(seconds / STEP)];
    // They set off at step 45, and the feet know nothing of it for the time that eyes take.
    expect(Math.abs(at(45 * STEP + GUARD_HELP.side.late - 0.03))).toBeLessThan(0.15);
    const cut = crossed * STEP;
    expect(at(cut - 0.02)).toBeGreaterThan(0.2);
    expect(at(cut + GUARD_HELP.side.believes - 0.05)).toBeGreaterThan(0.2);
    expect(at(cut + GUARD_HELP.side.believes + 0.3)).toBeLessThan(-0.1);
  });

  it('gives ground on guard when they come on, and only then', () => {
    /** How far you are ahead of them, nearer to the hoop, and how far aside you went. */
    const after = (on: boolean, shoot: boolean, drive: Partial<PlayerInput>, thumb: Partial<PlayerInput> = {}): { ahead: number; aside: number } => {
      const game = guarding();
      defend(game, on, 0.35, { shoot }, {});
      // Half a step beside them, so that nobody is run over.
      put(game, 0, 0.9, 5.4);
      defend(game, on, 0.6, { shoot, ...thumb }, drive);
      const [me, foe] = game.players;
      return { ahead: foe.pos.z - me.pos.z, aside: me.pos.x - 0.9 };
    };
    const drive = { moveZ: -1 };
    const helped = after(true, true, drive);
    expect(helped.ahead).toBeGreaterThan(after(false, true, drive).ahead + 0.4);
    // To the side they go back in front of them, and not past that.
    expect(helped.aside).toBeLessThan(-0.3);
    expect(helped.aside).toBeGreaterThan(-1);
    // Without guard, or against somebody who goes across or stands, nobody backs up.
    for (const [shoot, way, within] of [[false, drive, 0.05], [true, { moveX: -0.8 }, 0.25], [true, {}, 0.05]] as const) {
      const still = after(true, shoot, way);
      // Going along to the side follows the line to the hoop, which turns a little.
      expect(Math.abs(still.ahead - after(false, shoot, way).ahead)).toBeLessThan(within);
    }
  });

  it('does not back up under the hoop, nor gives ground to somebody who holds on to a push at them', () => {
    const push = (me: number, foe: number, moveZ: number, seconds: number): number => {
      const game = liveGame({ offense: 1, me: [0, me], foe: [0, foe] });
      const help = new Guarding(0);
      let last = 0;
      for (let i = 0; i < seconds / STEP; i++) {
        put(game, 0, 0, me);
        put(game, 1, 0, foe);
        game.players[0].hands = 1;
        game.players[1].vel.z = -4;
        const input = { ...idleInput(), moveZ, shoot: true };
        help.help(game, input);
        last = input.moveZ;
      }
      return last;
    };
    expect(push(5, 6.2, 0, 0.3)).toBeLessThan(-0.4);
    expect(push(0.9, 2.1, 0, 0.3)).toBeCloseTo(0, 5);
    expect(push(5, 6.2, 1, 0.8)).toBeCloseTo(1, 5);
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
    const finish = (x: number, z: number): string | undefined => {
      const game = liveGame({ offense: 0, me: [0, 8.5], foe: [x, z] });
      const seen = play(
        game,
        2.5,
        (g) => ({ moveX: 0, moveZ: -1, sprint: true, shoot: g.players[0].pos.z < 2.4 }),
        undefined,
        (_, s) => has(s, 'shot'),
      );
      return find(seen, 'shot')?.shot.kind;
    };
    expect(finish(5, 1.1)).toBe('dunk');
    expect(finish(0, 1.1)).toBe('layup');
    // A shoulder in the way is enough, next to the way is not.
    expect(finish(0.6, 1.1)).toBe('layup');
    expect(finish(0.9, 1.1)).toBe('dunk');
    // Somebody who runs along, shoulder to shoulder and a little ahead.
    const game = liveGame({ offense: 0, me: [0, 8.5], foe: [0.66, 8.4] });
    put(game, 0, 0, 2.3);
    put(game, 1, 0.66, 2.15);
    for (const p of game.players) p.vel.z = -6;
    const seen = play(game, 1, () => ({ moveZ: -1, sprint: true, shoot: true }), () => ({ moveZ: -1, sprint: true }), (_, s) => has(s, 'shot'));
    expect(find(seen, 'shot')?.shot.kind).toBe('layup');
    // Right under the ring, too, but not behind it.
    expect(finish(0, 0)).toBe('layup');
    expect(finish(0, -0.6)).toBe('dunk');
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
  let signs = { covered: false, goesUp: false };

  it('shows a steal as possible only near a dribble', () => {
    const possible = (gap: number, held: boolean): boolean => {
      const game = liveGame({ offense: 1, me: [0, 7 - gap], foe: [0, 7] });
      put(game, 0, 0, 7 - gap);
      put(game, 1, 0, 7);
      game.players[1].holding = held;
      // The ball follows its dribbler.
      if (!held) play(game, 0.05);
      const views = new ViewBuffer(game);
      views.capture(game);
      return canReachFor(views.sample(1));
    };
    expect(possible(1, false)).toBe(true);
    expect(possible(1, true)).toBe(false);
    expect(possible(1.7, false)).toBe(false);
  });

  /** The neighbor starts a jump shot at the top with you `gap` meters in front of them, or behind. Every picture until it is gone. */
  const shotFrom = (gap: number, each: (view: GameView, seconds: number) => void): void => {
    const game = liveGame({ offense: 1, me: [0, 7 - gap], foe: [0, 7] });
    play(game, 0.3);
    put(game, 0, 0, 7 - gap);
    put(game, 1, 0, 7);
    let goesUp = false;
    const views = new ViewBuffer(game);
    let start = Infinity;
    play(game, 1.2, undefined, (g, i) => ({ shoot: i > 12 && (!g.players[1].shot || g.players[1].actionTime < 0.33) }), (g) => {
      views.capture(g);
      const view = views.sample(1);
      if (view.players[1].shotKind && start === Infinity) start = g.time;
      signs = guardOf(view, goesUp);
      ({ goesUp } = signs);
      each(view, g.time - start);
      return g.ball.owner === null;
    });
  };

  it('calls for the jump from the start of a shot, while it still helps and not from far away', () => {
    for (const gap of [0.9, 1.5, 2]) {
      const white: number[] = [];
      shotFrom(gap, (_, seconds) => {
        const { covered, goesUp } = signs;
        if (goesUp) white.push(seconds);
        // Once it is too late the ring does not go back to promising something.
        if (seconds > 0 && !goesUp) expect(covered).toBe(false);
      });
      expect(Math.min(...white), `${gap} m`).toBeCloseTo(0, 2);
      expect(Math.max(...white), `${gap} m`).toBeGreaterThan(0.15);
      expect(Math.max(...white), `${gap} m`).toBeLessThan(0.3);
    }
    shotFrom(BLOCK.leapRange + 0.5, () => expect(signs.goesUp).toBe(false));
  });

  it('lights the ring for it in practice, and never in a game', () => {
    for (const rules of [practiceRules('11'), STREET_RULES]) {
      const ground = new Ground();
      const { staminaColor } = (ground as unknown as { uniforms: { staminaColor: { value: { getHex(): number } } } }).uniforms;
      let before = 0;
      let called = 0;
      let lit = 0;
      shotFrom(1.4, (view, seconds) => {
        ground.update({ ...view, rules }, [], STEP);
        if (seconds < 0) before = staminaColor.value.getHex();
        if (signs.goesUp) called++;
        if (seconds >= 0 && staminaColor.value.getHex() !== before) lit++;
      });
      expect(called).toBeGreaterThan(10);
      expect(lit).toBe(rules === STREET_RULES ? 0 : called);
    }
  });

  it('never calls for a jump from behind a jump shooter, nor one that would come too late', () => {
    for (const gap of [0.9, 1.4, 2]) shotFrom(-gap, () => expect(signs.goesUp).toBe(false));
    let called = 0;
    shotFrom(1.4, (view) => {
      const { shotProgress } = view.players[1];
      // Somebody who gets there only now.
      if (!guardOf(view).goesUp) return;
      called++;
      expect(shotProgress).toBeLessThan(CALL.from);
    });
    expect(called).toBeGreaterThan(10);
  });

  it('keeps calling for a while once it has begun, so that it is no flash', () => {
    let last = 0;
    shotFrom(1.4, (view) => {
      if (signs.goesUp) last = view.players[1].shotProgress;
    });
    expect(last).toBeGreaterThan(CALL.from + 0.05);
    expect(last).toBeLessThan(CALL.until);
  });

  it('calls a runner who will be there in time, and nobody who is off balance or in the air', () => {
    shotFrom(BLOCK.leapRange + 0.4, (view, seconds) => {
      if (seconds !== 0) return;
      const [you] = view.players;
      you.vz = 4;
      expect(guardOf(view).goesUp).toBe(true);
      you.action = 'stumble';
      expect(guardOf(view).goesUp).toBe(false);
      you.action = 'jump';
      you.airborne = true;
      expect(guardOf(view).goesUp).toBe(false);
    });
  });

  it('names the one thing that was missing when the ball left their hands', () => {
    const said = (z: number, you: Partial<PlayerView>): string => {
      const views = new ViewBuffer(guarding());
      const view = views.sample(1);
      Object.assign(view.players[1], { x: 0, z: 7, shotKind: 'jumper' });
      Object.assign(view.players[0], { x: 0, y: 0, z, action: 'free', airborne: false, ...you });
      return missingFrom(view);
    };
    expect(said(6, {})).toBe('No hand up');
    expect(said(6, { action: 'gather' })).toBe('Jumped too late');
    expect(said(6, { action: 'jump', airborne: true, y: 0.1, vy: 2 })).toBe('Jumped too late');
    expect(said(6, { action: 'jump', airborne: true, y: 0.1, vy: -2 })).toBe('Jumped too early');
    expect(said(6, { action: 'land' })).toBe('Jumped too early');
    expect(said(6, { action: 'stumble' })).toBe('Off balance');
    expect(said(4.2, {})).toBe('Too far away');
    expect(said(8, {})).toBe('You were behind them');
  });

  it('says so when you went up before they even began to shoot, but only for the last jump, and only near them', () => {
    const jumped = (at: number, again = Infinity, z = 5.8): string => {
      const game = liveGame({ offense: 1, me: [0, z], foe: [0, 7] });
      const views = new ViewBuffer(game);
      const lastJump = new LastJump();
      let said = '';
      play(
        game,
        2.5,
        (_, i) => ({ shoot: (i >= at && i < at + 12) || (i >= again && i < again + 12) }),
        (g, i) => ({ shoot: i >= 100 && (!g.players[1].shot || g.players[1].actionTime < 0.33) }),
        (g, seen) => {
          views.capture(g);
          const view = views.sample(1);
          lastJump.watch(view, STEP);
          if (find(seen, 'shot')) said = missingFrom(view, lastJump.explains);
          return said !== '';
        },
      );
      return said;
    };
    expect(jumped(10)).toBe('Jumped too early');
    expect(jumped(60)).toBe('Jumped too early');
    expect(jumped(118)).not.toBe('Jumped too early');
    // The second jump came too late, whatever the first one was.
    expect(jumped(0, 160)).toBe('Jumped too late');
    // Nobody that far away was ever going to reach it.
    expect(jumped(60, Infinity, 1.5)).toBe('Too far away');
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

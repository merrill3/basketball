import { describe, expect, it } from 'vitest';
import { Rebounding } from '../src/input/rebounding.ts';
import type { Game } from '../src/sim/game.ts';
import { isUpForGrabs } from '../src/sim/loose.ts';
import type { GameEvent } from '../src/sim/types.ts';
import type { Script } from './support/court.ts';
import { find, flight, has, liveGame, looseBall, play, shootWith } from './support/court.ts';
import { idleInput } from '../src/sim/types.ts';

/** What a thumb does, with the rebound button behind it. */
function withHelp(script: Script, on = true): Script {
  const help = new Rebounding(0);
  help.on = on;
  return (game, i) => {
    const input = { ...idleInput(), ...script(game, i) };
    help.help(game, input);
    return input;
  };
}

/** A ball that just came off the ring. */
function offTheRing(game: Game, vx: number, vy: number, vz: number): void {
  looseBall(game, [0, 3.2, 0.3], [vx, vy, vz], 1);
  game.ball.shot = flight(1, { touchedRim: true });
}

const once = (from: number): Script => (_, i) => ({ shoot: i >= from && i < from + 8 });

describe('rebound help that is turned off', () => {
  const setUp = (): Game => {
    const game = liveGame({ offense: 1, me: [0, 4.5], foe: [-6, 10] });
    offTheRing(game, 1.5, 3, 2);
    return game;
  };

  it('leaves every press and push as it is, and a tap is only a jump', () => {
    const script: Script = (_, i) => ({ shoot: i >= 12 && i < 20, moveX: i < 40 ? 0.4 : 0, moveZ: 0.1 });
    const [bare, off] = [setUp(), setUp()];
    play(bare, 2, script);
    play(off, 2, withHelp(script, false));
    expect(off.players[0].pos).toEqual(bare.players[0].pos);
    let jumped = false;
    const game = setUp();
    const from = { ...game.players[0].pos };
    play(game, 1, withHelp(once(12), false), undefined, (g) => (jumped ||= g.players[0].airborne));
    expect(jumped).toBe(true);
    expect(Math.hypot(game.players[0].pos.x - from.x, game.players[0].pos.z - from.z)).toBeLessThan(0.3);
  });

  it('stops a run that is under way, and does not take a held button for a new press', () => {
    const help = new Rebounding(0);
    const game = setUp();
    const press = { ...idleInput(), shoot: true };
    help.help(game, press);
    expect(help.active).toBe(true);
    help.on = false;
    help.help(game, { ...idleInput(), shoot: true });
    expect(help.active).toBe(false);
    help.on = true;
    help.help(game, { ...idleInput(), shoot: true });
    expect(help.active).toBe(false);
  });
});

describe('the rebound button', () => {
  it('gets the ball with one tap, wherever it comes down', () => {
    for (const [vx, vy, vz] of [[1.5, 3, 2], [-2, 2.5, 1], [0.5, 3.5, 3.5], [2.5, 1, 0.8]]) {
      const game = liveGame({ offense: 1, me: [0, 4.5], foe: [-6, 10] });
      offTheRing(game, vx, vy, vz);
      const seen = play(game, 2.5, withHelp(once(12)), undefined, (_, e) => has(e, 'rebound'));
      expect(find(seen, 'rebound')?.player, `${vx}, ${vz}`).toBe(0);
    }
  });

  it('switched off, runs nowhere: neither for a tap, nor after your own block', () => {
    const ran = (on: boolean, mine: boolean): number => {
      const game = liveGame({ offense: 1, me: [0, 4.5], foe: [-6, 10] });
      offTheRing(game, 1.5, 3, 2);
      if (mine) {
        game.ball.lastTouch = 0;
        game.ball.shot = flight(1, { blocked: true });
      }
      const help = new Rebounding(0);
      help.on = on;
      let far = 0;
      play(game, 0.9, (g, i) => {
        const input = { ...idleInput(), shoot: !mine && i >= 12 && i < 20 };
        help.help(g, input);
        expect(on || !help.active).toBe(true);
        return input;
      }, undefined, (g) => {
        far = Math.max(far, Math.hypot(g.players[0].pos.x, g.players[0].pos.z - 4.5));
        return false;
      });
      return far;
    };
    for (const mine of [false, true]) {
      expect(ran(true, mine)).toBeGreaterThan(0.5);
      expect(ran(false, mine)).toBeLessThan(0.1);
    }
  });

  it('goes up for a high ball by itself, and in time', () => {
    const game = liveGame({ offense: 1, me: [0.6, 1.9], foe: [-6, 10] });
    offTheRing(game, 0.6, 3.6, 1.2);
    let highest = 0;
    const seen = play(game, 2, withHelp(once(2)), undefined, (g, e) => {
      highest = Math.max(highest, g.players[0].airborne ? g.ball.pos.y : 0);
      return has(e, 'rebound');
    });
    expect(has(seen, 'jump')).toBe(true);
    expect(find(seen, 'rebound')?.player).toBe(0);
    expect(game.ball.pos.y).toBeGreaterThan(2.3);
  });

  it('never turns the press into a shot, even when the thumb stays down', () => {
    const game = liveGame({ offense: 1, me: [0, 2.6], foe: [-6, 10] });
    offTheRing(game, 0.3, 2.5, 1.5);
    const events: GameEvent[] = play(game, 2.5, withHelp((_, i) => ({ shoot: i >= 6 })));
    expect(find(events, 'rebound')?.player).toBe(0);
    expect(has(events, 'shot')).toBe(false);
    // Lifted and pressed again, it shoots.
    game.needsClear = false;
    play(game, 0.1);
    expect(has(play(game, 1.5, withHelp((_, i) => ({ shoot: i > 3 }))), 'shot')).toBe(true);
  });

  it('leaves you alone without a press, and whoever pulls away gets the stick back', () => {
    for (const pressed of [false, true]) {
      const game = liveGame({ offense: 1, me: [0, 6], foe: [-6, 10] });
      looseBall(game, [0, 0.3, 1], [0, 0, 0], 1);
      game.ball.shot = flight(1, { touchedRim: true, touchedFloor: true });
      play(game, 1.2, withHelp((_, i) => ({ moveZ: 1, shoot: pressed && i < 8 })));
      expect(game.players[0].pos.z).toBeGreaterThan(7);
    }
  });

  it('runs a rough thumb to the right place without a press, but does not jump', () => {
    // The thumb goes 40 degrees past the ball and stays there.
    const run = (helped: boolean): GameEvent[] => {
      const game = liveGame({ offense: 1, me: [0, 6], foe: [-6, 10] });
      offTheRing(game, 1.5, 3, 2);
      const script: Script = () => ({ moveX: -0.35, moveZ: -0.9 });
      return play(game, 1.6, helped ? withHelp(script) : script, undefined, (_, e) => has(e, 'rebound'));
    };
    expect(find(run(true), 'rebound')?.player).toBe(0);
    expect(has(run(true), 'jump')).toBe(false);
    expect(has(run(false), 'rebound')).toBe(false);
  });

  it('takes a press at their shot as asking for the rebound', () => {
    const goes = (pressed: boolean): boolean => {
      const game = liveGame({ offense: 1, me: [0, 5], foe: [-6, 10] });
      looseBall(game, [-1, 3.6, 1.2], [1.4, 1, -1.2], 1);
      game.ball.shot = flight(1, {});
      const help = new Rebounding(0);
      let active = false;
      play(game, 1.6, (g, i) => {
        const input = { ...idleInput(), shoot: pressed && i < 5 };
        help.help(g, input);
        active ||= help.active;
        return input;
      });
      return active;
    };
    expect(goes(true)).toBe(true);
    expect(goes(false)).toBe(false);
  });

  it('keeps its hands off a ball that goes out off the other one', () => {
    const game = liveGame({ offense: 1, me: [3, 6], foe: [-6, 10] });
    looseBall(game, [6.4, 0.5, 5], [5, 1, 0], 1);
    const events = play(game, 1.5, withHelp(once(0)), undefined, (_, e) => has(e, 'violation'));
    expect(find(events, 'violation')?.player).toBe(1);
  });

  it('leaves you your legs while such a ball flies out', () => {
    const game = liveGame({ offense: 1, me: [3, 6], foe: [-6, 10] });
    looseBall(game, [6.4, 0.5, 5], [5, 1, 0], 1);
    const before = game.players[0].pos.z;
    play(game, 0.6, withHelp((_, i) => ({ shoot: i < 8, moveZ: -1 })), undefined, (_, e) => has(e, 'violation'));
    expect(before - game.players[0].pos.z).toBeGreaterThan(0.4);
  });

  it('still blocks shots: the press is a jump as long as there is something to block', () => {
    const game = liveGame({ offense: 1, me: [0, 3.9], foe: [0, 5] });
    const me = game.players[0];
    let jumped = false;
    play(game, 1.2, withHelp((g) => ({ shoot: g.players[1].shot !== null })), shootWith(1), () => (jumped ||= me.airborne));
    expect(jumped).toBe(true);
  });

  it('is no quicker than eyes: it cannot run to a ball before that has come off the ring', () => {
    const run = (vx: number): number => {
      const game = liveGame({ offense: 1, me: [0, 5], foe: [-6, 10] });
      offTheRing(game, vx, 3, 1.5);
      play(game, 0.2, withHelp(once(0)));
      return game.players[0].pos.x;
    };
    expect(Math.abs(run(3) - run(-3))).toBeLessThan(0.7);
  });

  it('does not run to the hoop when a steal knocks the ball loose far from it', () => {
    const game = liveGame({ offense: 1, me: [0, 5], foe: [-6, 10] });
    looseBall(game, [1, 0.8, 5.6], [1, 1, 1], 1);
    let nearest = 5;
    const seen = play(game, 2, withHelp(once(1)), undefined, (g, e) => {
      nearest = Math.min(nearest, g.players[0].pos.z);
      return g.ball.owner === 0 || has(e, 'rebound');
    });
    expect(nearest).toBeGreaterThan(4.8);
    expect(game.ball.owner, JSON.stringify(seen.map((e) => e.type))).toBe(0);
  });

  it('is not on offer while a dunk goes from the hands through the ring', () => {
    const game = liveGame({ offense: 1, me: [0, 5], foe: [-6, 10] });
    const { ball } = game;
    looseBall(game, [0, 3.3, 0], [0, -4, 0], 1);
    ball.shot = { ...flight(1, {}), kind: 'dunk' };
    expect(isUpForGrabs('live', ball)).toBe(false);
    ball.shot.touchedRim = true;
    expect(isUpForGrabs('live', ball)).toBe(true);
  });

  it('goes after a ball you knocked loose by itself, while the thumb is still on defense', () => {
    for (const blocked of [true, false]) {
      const game = liveGame({ offense: 1, me: [0, 4], foe: [-6, 10] });
      looseBall(game, [0.6, 1.2, 4.2], [1.6, 1, 2.2], 0);
      if (blocked) game.ball.shot = flight(1, { blocked: true });
      const seen = play(game, 2.5, withHelp((_, i) => ({ moveX: i < 50 ? -1 : 0 })), undefined, () => game.ball.owner !== null);
      expect(game.ball.owner, blocked ? 'block' : 'poke').toBe(0);
      expect(has(seen, 'shot')).toBe(false);
    }
  });

  it('lets you leave your own block alone when you keep pulling away', () => {
    const game = liveGame({ offense: 1, me: [0, 5], foe: [-6, 10] });
    looseBall(game, [0, 0.3, 1], [0, 0, 0], 0);
    game.ball.shot = flight(1, { blocked: true, touchedFloor: true });
    play(game, 1.5, withHelp(() => ({ moveZ: 1 })));
    expect(game.ball.owner).toBe(null);
    expect(game.players[0].vel.z).toBeGreaterThan(2);
  });
});

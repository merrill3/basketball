import { describe, expect, it } from 'vitest';
import { HANDS_UP, JUMP, SHOT } from '../src/config.ts';
import type { Game } from '../src/sim/game.ts';
import { STEP } from '../src/sim/game.ts';
import { contestLevel } from '../src/sim/shooting.ts';
import type { GameEvent } from '../src/sim/types.ts';
import { has, liveGame, play, put, shootWith } from './support/court.ts';

/** When player 0 goes up in these tests. */
const SHOOTS = 0.6;

/** Player 1 holds Jump in front of a shooter and lets go `late` seconds after they begin. */
function letGo(late: number, shoots = true): { game: Game; seen: GameEvent[] } {
  const game = liveGame({ me: [0, 5], foe: [0, 4.05] });
  const shoot = shootWith(0);
  const seen = play(
    game,
    2,
    (g, i) => (shoots && i * STEP >= SHOOTS ? shoot(g, i) : {}),
    (_, i) => ({ shoot: i * STEP >= 0.1 && i * STEP < SHOOTS + late }),
    (_, s) => has(s, 'block') || has(s, 'shot'),
  );
  return { game, seen };
}

const jumped = (seen: GameEvent[]): boolean => seen.some((e) => e.type === 'jump' && e.player === 1);

describe('hands up', () => {
  it('go up while Jump is held, without a jump, and come down again', () => {
    const game = liveGame({ me: [0, 5], foe: [0, 4.05] });
    const seen = play(game, 0.5, undefined, () => ({ shoot: true }));
    expect(game.players[1].hands).toBe(1);
    seen.push(...play(game, 0.5));
    expect(game.players[1].hands).toBe(0);
    expect(jumped(seen)).toBe(false);
  });

  it('jump when the key is let go during a shot, and only then', () => {
    expect(jumped(letGo(0.2).seen)).toBe(true);
    expect(has(letGo(0.2).seen, 'block')).toBe(true);
    expect(jumped(letGo(0.2, false).seen)).toBe(false);
    // Let go long before it: too early is too early.
    expect(jumped(letGo(-HANDS_UP.early - 0.1).seen)).toBe(false);
    // Still held: a hand in the face, and feet on the ground.
    expect(jumped(letGo(2).seen)).toBe(false);
  });

  it('leave a tap what it was: a jump', () => {
    const game = liveGame({ me: [0, 5], foe: [0, 4.05] });
    expect(jumped(play(game, 0.6, undefined, (_, i) => ({ shoot: i < 6 })))).toBe(true);
  });

  it('leave a press at a shot that has begun what it was: a jump at once', () => {
    const game = liveGame({ me: [0, 5], foe: [0, 4.05] });
    const shoot = shootWith(0);
    let pressed = 0;
    let bent = 0;
    play(game, 1, shoot, (g) => {
      const now = g.players[0].shot !== null;
      if (now && !pressed) pressed = g.time;
      if (!bent && g.players[1].action === 'gather') bent = g.time;
      return { shoot: now };
    });
    expect(bent - pressed).toBeLessThan(3 * STEP);
  });

  it('jump sooner than from a stand, but not from one moment to the next', () => {
    const bend = (held: boolean): number => {
      const game = liveGame({ me: [0, 5], foe: [0, 4.05] });
      let steps = 0;
      play(game, 1.2, (g, i) => (i * STEP >= SHOOTS ? shootWith(0)(g, i) : {}), (g, i) => {
        if (g.players[1].action === 'gather') steps++;
        const t = i * STEP;
        return { shoot: held ? t > 0.1 && t < SHOOTS + 0.1 : t >= SHOOTS + 0.1 && t < SHOOTS + 0.2 };
      });
      return steps * STEP;
    };
    expect(bend(true)).toBeGreaterThan(0.015);
    expect(bend(true)).toBeLessThan(bend(false) - 0.02);
    expect(bend(false)).toBeLessThan(JUMP.gather + 2 * STEP);
  });

  it('bother a shot more than hands that are down, and less than a jump', () => {
    const game = liveGame({ me: [0, 5], foe: [0, 4.05] });
    play(game, 0.4);
    const [shooter, defender] = game.players;
    const down = contestLevel(shooter, defender);
    defender.hands = 1;
    const up = contestLevel(shooter, defender);
    defender.airborne = true;
    defender.pos.y = 0.5;
    expect(up).toBeGreaterThan(down * 1.1);
    expect(contestLevel(shooter, defender)).toBeGreaterThan(up * 1.1);
  });

  it('cost speed', () => {
    const ran = (hold: boolean): number => {
      const game = liveGame({ me: [5, 9], foe: [-5, 4] });
      const from = game.players[1].pos.x;
      play(game, 1.2, undefined, () => ({ moveX: 1, sprint: true, shoot: hold }));
      return game.players[1].pos.x - from;
    };
    expect(ran(true)).toBeLessThan(ran(false) * 0.7);
  });

  it('fall for a fake when they let go at one', () => {
    const game = liveGame({ me: [0, 5], foe: [0, 4.05] });
    let bit = false;
    const fakeAt = SHOOTS;
    play(
      game,
      1.6,
      (_, i) => ({ shoot: i * STEP >= fakeAt && i * STEP < fakeAt + SHOT.windUp * 0.6 }),
      (g, i) => {
        bit ||= g.players[1].bit && g.players[1].airborne;
        return { shoot: i * STEP > 0.1 && i * STEP < fakeAt + 0.17 };
      },
    );
    expect(bit).toBe(true);
  });

  it('go wide for a drive and high for somebody who stops, and take a moment to change over', () => {
    const game = liveGame({ me: [0, 7], foe: [0, 5] });
    play(game, 0.6, undefined, () => ({ shoot: true }));
    expect(game.players[1].high).toBe(1);
    let changed = 0;
    play(game, 0.9, () => ({ moveX: 1 }), (g) => {
      if (g.players[1].high > 0 && g.players[1].high < 1) changed += STEP;
      return { shoot: true };
    });
    expect(game.players[1].high).toBe(0);
    expect(changed).toBeCloseTo(HANDS_UP.change, 1);
    play(game, 1);
    expect(game.players[1].high).toBe(1);
  });

  describe('with wide arms', () => {
    /** Player 0 runs from in front of player 1, who stands on guard or not, and has this top speed on the way. */
    const runs = (guards: boolean, stick: { moveX: number; moveZ: number }, miss = 0): number => {
      const game = liveGame({ me: [0, 6], foe: [0, 4.8] });
      play(game, 0.3, undefined, () => ({ shoot: guards }));
      let far = 0;
      const { x, z } = game.players[0].pos;
      play(game, 0.6, () => stick, (g, i) => {
        // The arms are wide already, and stay in front.
        if (guards) g.players[1].high = 0;
        if (i === 0) g.players[1].armsMiss = miss;
        put(g, 1, g.players[0].pos.x, g.players[0].pos.z - 1.2);
        return { shoot: guards };
      });
      far = Math.hypot(game.players[0].pos.x - x, game.players[0].pos.z - z);
      return far;
    };
    const across = { moveX: 1, moveZ: 0 };

    it('slow a dribbler who goes across in front of them', () => {
      expect(runs(true, across)).toBeLessThan(runs(false, across) * 0.85);
    });

    it('do nothing against somebody who backs off', () => {
      const back = { moveX: 0, moveZ: 1 };
      expect(runs(true, back)).toBeCloseTo(runs(false, back), 1);
    });

    it('miss for a moment after a crossover on the beat', () => {
      expect(runs(true, across, HANDS_UP.lane.missed)).toBeCloseTo(runs(false, across), 1);
    });

    it('do not bother a shot more than no guard at all', () => {
      const pressure = (high: number): number => {
        const game = liveGame({ me: [0, 5], foe: [0, 4] });
        Object.assign(game.players[1], { hands: 1, high });
        return contestLevel(game.players[0], game.players[1]);
      };
      const game = liveGame({ me: [0, 5], foe: [0, 4] });
      expect(pressure(0)).toBeCloseTo(contestLevel(game.players[0], game.players[1]));
      expect(pressure(1)).toBeGreaterThan(pressure(0) * 1.1);
    });
  });
});

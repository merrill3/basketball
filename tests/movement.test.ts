import { describe, expect, it } from 'vitest';
import { JUMP, MOVE, STAMINA } from '../src/config.ts';
import { STEP } from '../src/sim/game.ts';
import { speedOf } from '../src/sim/movement.ts';
import { liveGame, play } from './support/court.ts';

describe('movement', () => {
  it('starts at once and takes longer to stop than to start', () => {
    const game = liveGame({ offense: 1, me: [0, 9], foe: [6, 0] });
    const me = game.players[0];
    const run = () => ({ moveX: -1, moveZ: 0 });
    play(game, 0.05, run);
    expect(speedOf(me)).toBeGreaterThan(1.4);
    let start = 0.05;
    while (speedOf(me) < MOVE.runSpeed * 0.98 && start < 1) {
      play(game, STEP, run);
      start += STEP;
    }
    let stop = 0;
    while (speedOf(me) > MOVE.runSpeed * 0.02 && stop < 1) {
      play(game, STEP);
      stop += STEP;
    }
    expect(start).toBeLessThan(0.18);
    expect(stop).toBeGreaterThan(start);
    expect(stop).toBeLessThan(0.35);
  });

  it('sprints faster, drains stamina, and stops sprinting when it runs out', () => {
    const game = liveGame({ offense: 1, me: [-6, 5], foe: [6, 9] });
    const me = game.players[0];
    let heading = 1;
    const run = () => {
      if (me.pos.x > 5) heading = -1;
      if (me.pos.x < -5) heading = 1;
      return { moveX: heading, moveZ: 0, sprint: true };
    };
    play(game, 0.8, run);
    expect(speedOf(me)).toBeGreaterThan(MOVE.runSpeed + 1);
    expect(me.stamina).toBeLessThan(STAMINA.max - 10);
    play(game, 5, run);
    expect(me.winded || me.stamina < STAMINA.sprintAgainAt + 5).toBe(true);
  });

  it('is slightly slower with the ball', () => {
    const game = liveGame({ me: [-6, 8], foe: [-6, 3], offense: 0 });
    play(game, 0.7, () => ({ moveX: 1 }), () => ({ moveX: 1 }));
    expect(speedOf(game.players[0])).toBeLessThan(speedOf(game.players[1]) - 0.1);
  });

  it('keeps players apart, and a defender who is set holds the spot', () => {
    const game = liveGame({ me: [0, 6], foe: [0, 4.5] });
    play(game, 0.6, () => ({ moveZ: -1 }));
    const [me, foe] = game.players;
    const gap = Math.hypot(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z);
    expect(gap).toBeGreaterThan(MOVE.bodyRadius * 2 - 0.03);
    expect(4.5 - foe.pos.z).toBeLessThan(0.9);
  });

  it('jumps to the height its take-off speed gives', () => {
    const game = liveGame({ offense: 1, me: [3, 3], foe: [-5, 8] });
    let top = 0;
    play(game, 1, (g, i) => {
      top = Math.max(top, g.players[0].pos.y);
      return { shoot: i < 5 };
    });
    expect(top).toBeCloseTo(JUMP.speed ** 2 / (2 * 9.81), 1);
    expect(game.players[0].pos.y).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import { BALL, CONTROLS, CROSSOVER, JUMP, MOVE, STAMINA } from '../src/config.ts';
import { FEET_X, FENCE } from '../src/sim/court.ts';
import { STEP } from '../src/sim/game.ts';
import type { Game } from '../src/sim/game.ts';
import { createPlayer, speedOf, turnToward } from '../src/sim/movement.ts';
import { wrapAngle, yawOf } from '../src/sim/vec.ts';
import { has, liveGame, looseBall, play } from './support/court.ts';

describe('movement', () => {
  /** Seconds until the speed of a run gets past `share` of the top speed, up or down. */
  const timeTo = (share: number, stopping = false): number => {
    const game = liveGame({ offense: 1, me: [6, 9], foe: [6, 0] });
    const me = game.players[0];
    const run = () => ({ moveX: -1, moveZ: 0 });
    if (stopping) play(game, 0.8, run);
    for (let time = STEP; time < 1; time += STEP) {
      play(game, STEP, stopping ? undefined : run);
      const now = speedOf(me) / MOVE.runSpeed;
      if (stopping ? now <= share : now >= share) return time;
    }
    return 1;
  };

  it('answers the first step at once and takes longer to stop than to start', () => {
    expect(timeTo(0.3)).toBeLessThan(0.05);
    expect(timeTo(0.5)).toBeLessThan(0.075);
    expect(timeTo(0.9)).toBeLessThan(0.22);
    expect(timeTo(0.5, true)).toBeGreaterThan(timeTo(0.5));
    expect(timeTo(0.1, true)).toBeLessThan(0.25);
    expect(timeTo(0.01, true)).toBeLessThan(0.4);
  });

  it('glides into a run and out of it instead of switching the push on and off', () => {
    const game = liveGame({ offense: 1, me: [6, 9], foe: [6, 0] });
    const me = game.players[0];
    let last = 0;
    let push = 0;
    let hardest = 0;
    let started = false;
    const watch = (): boolean => {
      const now = speedOf(me);
      const next = (now - last) / STEP;
      // Only the first step comes all at once. After that the push never drops or grows by a jerk.
      if (started) hardest = Math.max(hardest, Math.abs(next - push));
      started = true;
      push = next;
      last = now;
      return false;
    };
    play(game, 0.7, () => ({ moveX: -1 }), undefined, watch);
    expect(hardest).toBeLessThan(MOVE.accel / 6);
    started = false;
    play(game, 0.7, undefined, undefined, watch);
    expect(hardest).toBeLessThan(MOVE.accel / 6);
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

  it('runs the other way soon after the stick turns around', () => {
    for (const [sprint, limit] of [[false, 0.34], [true, 0.5]] as const) {
      const game = liveGame({ offense: 1, me: [6, 9], foe: [6, 0] });
      const me = game.players[0];
      play(game, 0.8, () => ({ moveX: -1, sprint }));
      const top = speedOf(me);
      let time = 0;
      play(game, 1, () => ({ moveX: 1, sprint }), undefined, () => {
        time += STEP;
        return me.vel.x > top * 0.9;
      });
      expect(time).toBeLessThan(limit);
    }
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
    // Running into them moves them by a hand's width at most, and going on with it hardly helps.
    expect(4.5 - foe.pos.z).toBeLessThan(0.15);
    play(game, 3, () => ({ moveZ: -1 }));
    expect(4.5 - foe.pos.z).toBeLessThan(0.2);
  });

  it('slows a run into someone down instead of cutting it off', () => {
    // Speed lost in one step, at a run and at a sprint. Without the give it is almost all of it.
    for (const [sprint, limit] of [[false, 1.1], [true, 1.7]] as const) {
      const game = liveGame({ me: [0.1, 7.5], foe: [0, 4.5] });
      const [me] = game.players;
      let most = 0;
      let before = 0;
      let last = 0;
      const seen = play(game, 1, () => ({ moveZ: -1, sprint }), undefined, () => {
        most = Math.max(most, Math.hypot(me.vel.x - before, me.vel.z - last));
        before = me.vel.x;
        last = me.vel.z;
        return false;
      });
      expect(has(seen, 'bump')).toBe(true);
      expect(most).toBeLessThan(limit);
      expect(speedOf(me)).toBeLessThan(MOVE.runSpeed);
    }
  });

  it('turns with weight: slow to get going, braked in time, and hardly at all in the air', () => {
    const degrees = (radians: number): number => (radians * 180) / Math.PI;
    /** How far a body has turned toward 170 degrees after each step. */
    const turn = (seconds: number, airborne: boolean): number[] => {
      const p = createPlayer(0);
      p.airborne = airborne;
      const turned: number[] = [];
      for (let time = 0; time < seconds; time += STEP) {
        turnToward(p, (170 * Math.PI) / 180, STEP);
        turned.push(degrees(p.facing));
      }
      return turned;
    };
    const ground = turn(0.5, false);
    const speeds = ground.map((angle, i) => (angle - (ground[i - 1] ?? 0)) / STEP);
    expect(speeds[0]).toBeLessThan(MOVE.turnBody.most / 6);
    expect(Math.max(...speeds)).toBeLessThanOrEqual(MOVE.turnBody.most + 1e-6);
    expect(Math.max(...ground)).toBeLessThan(171);
    expect(ground.findIndex((angle) => angle > 165) * STEP).toBeLessThan(0.36);
    expect(ground.at(-1)).toBeCloseTo(170, 0);
    expect(Math.max(...turn(0.3, true))).toBeLessThan(80);
  });

  it('goes on turning the way it already turns when the target passes behind the back', () => {
    const p = createPlayer(0);
    for (let i = 0; i < 6; i++) turnToward(p, 3, STEP);
    const before = p.facing;
    for (let i = 0; i < 6; i++) turnToward(p, p.facing - 3, STEP);
    expect(p.facing).toBeGreaterThan(before);
  });

  it('takes a step back without turning away from the hoop, and turns the back to it on a run', () => {
    /** The farthest the dribbler looks away from the hoop, in degrees. */
    const pull = (seconds: number): number => {
      const game = liveGame({ me: [0, 6], foe: [-6, 1] });
      const me = game.players[0];
      let most = 0;
      play(game, seconds + 0.8, (_, i) => ({ moveZ: i * STEP < seconds ? 1 : 0 }), undefined, () => {
        most = Math.max(most, (Math.abs(wrapAngle(me.facing - yawOf(-me.pos.x, -me.pos.z))) * 180) / Math.PI);
        return false;
      });
      return most;
    };
    expect(pull(0.1)).toBeLessThan(15);
    expect(pull(0.22)).toBeLessThan(15);
    expect(pull(0.7)).toBeGreaterThan(150);
  });

  it('goes on turning while the knees bend for a jump, and can still pull out of the run', () => {
    const game = liveGame({ offense: 1, me: [6, 9], foe: [-6, 5] });
    const me = game.players[0];
    play(game, 0.8, () => ({ moveX: -1, sprint: true }));
    const from = me.pos.x;
    let last = me.turning;
    let hardest = 0;
    play(game, 0.6, (_, i) => ({ moveX: 1, shoot: i === 6 }), undefined, () => {
      hardest = Math.max(hardest, Math.abs(me.turning - last));
      last = me.turning;
      return me.airborne;
    });
    expect(me.airborne).toBe(true);
    // No faster than the feet can turn a body.
    expect(hardest).toBeLessThan(((MOVE.turnBody.stop * Math.PI) / 180) * STEP + 1e-6);
    play(game, 1, undefined, undefined, () => !me.airborne);
    expect(from - me.pos.x).toBeLessThan(3);
  });

  it('is caught by the fence, and does not stop dead there', () => {
    const game = liveGame({ offense: 1, me: [3, 0], foe: [-6, 9] });
    const me = game.players[0];
    let last = 0;
    let hardest = 0;
    play(game, 1.5, () => ({ moveZ: -1, sprint: true }), undefined, () => {
      hardest = Math.max(hardest, last - speedOf(me));
      last = speedOf(me);
      return false;
    });
    expect(speedOf(me)).toBeLessThan(0.2);
    expect(hardest).toBeLessThan(1);
    expect(me.pos.z).toBeGreaterThan(FENCE.minZ + MOVE.bodyRadius - 1e-9);
    expect(me.pos.z).toBeLessThan(FENCE.minZ + MOVE.bodyRadius + 0.05);
  });

  it('stops at the sides where it always did, even when the fence there stands farther out, and only a loose ball goes on', () => {
    const before = FENCE.x;
    FENCE.x = 15.9;
    try {
      for (const side of [1, -1]) {
        const game = liveGame({ offense: 1, me: [side * 6, 5], foe: [0, 9] });
        const me = game.players[0];
        play(game, 1.5, () => ({ moveX: side, sprint: true }));
        expect(side * me.pos.x).toBeGreaterThan(FEET_X - MOVE.bodyRadius - 0.05);
        expect(side * me.pos.x).toBeLessThan(FEET_X - MOVE.bodyRadius + 1e-9);
        // Away from both of them, so that nobody catches it.
        looseBall(game, [side * 7, 2, 0], [side * 12, 3, 0]);
        let farthest = 0;
        play(game, 2, undefined, undefined, () => {
          if (game.ball.owner === null) farthest = Math.max(farthest, side * game.ball.pos.x);
          return false;
        });
        expect(farthest).toBeGreaterThan(FEET_X + 1);
        expect(farthest).toBeLessThan(FENCE.x - BALL.radius + 0.1);
      }
    } finally {
      FENCE.x = before;
    }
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

describe('controls', () => {
  it('goes up out of a crossover when Space is held during it, once per press', () => {
    const game = liveGame({ me: [0, 5] });
    const seen = play(game, 2.5, (_, i) => ({ crossover: i === 0, shoot: i > 3 }));
    expect(seen.filter((e) => e.type === 'jump')).toHaveLength(1);
  });

  it('goes straight back up when Space is held while landing with a rebound', () => {
    const game = liveGame({ me: [0, 3] });
    const me = game.players[0];
    me.airborne = true;
    me.action = 'jump';
    me.pos.y = 0.3;
    expect(has(play(game, 0.6, () => ({ shoot: true })), 'jump')).toBe(true);
  });

  it('does not turn a jump meant for the rebound into a shot', () => {
    for (const early of [0.2, 0.1, 0.05, 0, -0.03, -0.06, -0.1]) {
      const game = liveGame({ offense: 1, me: [0, 3], foe: [-6, 9] });
      // The ball drops into reach a moment from now.
      looseBall(game, [0.3, 3, 3], [0, 0, 0], 1);
      const caught = (g: Game): boolean => g.ball.owner === 0;
      const waiting = liveGame({ offense: 1, me: [0, 3], foe: [-6, 9] });
      looseBall(waiting, [0.3, 3, 3], [0, 0, 0], 1);
      const start = waiting.time;
      play(waiting, 2, undefined, undefined, caught);
      const press = waiting.time - start - early;
      const seen = play(game, 1.6, (_, i) => ({ shoot: i * STEP >= press && i * STEP < press + 0.06 }));
      expect(game.ball.owner, `pressed ${early} s before the catch`).toBe(0);
      expect(has(seen, 'shot')).toBe(false);
    }
  });

  it('shoots after a catch when Space stays held', () => {
    const game = liveGame({ offense: 1, me: [0, 3], foe: [-6, 9] });
    looseBall(game, [0.3, 2, 3], [0, 0, 0], 1);
    play(game, 1, undefined, undefined, (g) => g.ball.owner === 0);
    expect(has(play(game, 0.5, () => ({ shoot: true })), 'jump')).toBe(true);
  });

  it('remembers a quick tap for a moment, and no longer', () => {
    const tap = (before: number): boolean => {
      const game = liveGame({ me: [0, 5] });
      const at = CROSSOVER.time - before;
      const seen = play(game, 1.5, (_, i) => ({
        crossover: i === 0,
        shoot: i * STEP >= at && i * STEP < at + 0.02,
      }));
      return has(seen, 'fake');
    };
    expect(tap(CONTROLS.inputBuffer - 0.03)).toBe(true);
    expect(tap(CONTROLS.inputBuffer + 0.05)).toBe(false);
  });

  it('does the same for a steal and a crossover pressed a little too early', () => {
    const early = CONTROLS.inputBuffer - 0.03;
    const thief = liveGame({ offense: 1, me: [3, 4], foe: [-4, 8] });
    play(thief, 0.1, undefined, () => ({ moveX: 0.3 }));
    expect(thief.players[1].holding).toBe(false);
    thief.players[0].stealCooldown = early;
    expect(has(play(thief, 0.4, (_, i) => ({ steal: i === 0 })), 'reach')).toBe(true);
    const handler = liveGame({ me: [0, 7] });
    handler.players[0].crossoverCooldown = early;
    expect(has(play(handler, 0.4, (_, i) => ({ crossover: i === 0 })), 'crossover')).toBe(true);
  });
});

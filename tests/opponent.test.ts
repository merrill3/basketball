import { describe, expect, it } from 'vitest';
import { MOVE, OPPONENT, TACTICS } from '../src/config.ts';
import { BODIES } from '../src/sim/body.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { idleInput } from '../src/sim/types.ts';
import { flatDistance } from '../src/sim/vec.ts';
import { ScriptedPlayer } from '../tools/scripted-player.ts';
import { find, flight, has, liveGame, play, put, shootWith } from './support/court.ts';

describe('the opponent plays fair', () => {
  it('only presses keys: it never changes the game itself', () => {
    const game = new Game({ seed: 5 });
    const me = new ScriptedPlayer(0, 1);
    const foe = new Opponent(1, 'ostap', 2);
    for (let i = 0; i < 120 * 40; i++) {
      const before = JSON.stringify([game.players, game.ball, game.score, game.shotClock, game.rng]);
      const input = foe.update(game);
      const after = JSON.stringify([game.players, game.ball, game.score, game.shotClock, game.rng]);
      expect(after === before).toBe(true);
      expect(Math.hypot(input.moveX, input.moveZ)).toBeLessThan(1.000001);
      game.step([me.update(game), input]);
    }
  });

  it('gets no help from the rules, which do not know the difficulty', async () => {
    const { readFileSync } = await import('node:fs');
    for (const file of ['game', 'movement', 'shooting', 'ball', 'hands', 'court']) {
      expect(readFileSync(`src/sim/${file}.ts`, 'utf8'), file).not.toMatch(/OPPONENT|PersonId/);
    }
  });

  it('is held to the top speed and the jump that its body has', () => {
    for (const level of ['tymko', 'vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap'] as const) {
      const fastest = [0, 0];
      const body = BODIES[level];
      let highest = 0;
      let sinceContact = 0;
      const game = new Game({ seed: 9, firstBall: 1, bodies: [BODIES.you, body] });
      const me = new ScriptedPlayer(0, 3);
      const foe = new Opponent(1, level, 4);
      while (game.phase !== 'over' && game.time < 200) {
        game.step([me.update(game), foe.update(game)]);
        const [a, b] = game.players;
        // A push from the other body can add speed for a moment, to either player.
        const reach = a.body.radius + b.body.radius + MOVE.bodyGive + 0.02;
        const touching = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < reach;
        sinceContact = touching ? 0 : sinceContact + STEP;
        if (game.phase === 'live' && sinceContact > 0.25) {
          for (const p of game.players) {
            fastest[p.id] = Math.max(fastest[p.id], Math.hypot(p.vel.x, p.vel.z));
          }
        }
        highest = Math.max(highest, b.pos.y);
      }
      expect(fastest[1]).toBeGreaterThan(body.run);
      expect(fastest[1]).toBeLessThanOrEqual(body.sprint + 0.01);
      expect(fastest[0]).toBeLessThanOrEqual(MOVE.sprintSpeed + 0.01);
      expect(highest).toBeLessThanOrEqual(body.dunkJump ** 2 / (2 * 9.81) + 0.02);
    }
  });

  it('cannot react before its reaction time', () => {
    for (const level of ['tymko', 'ostap'] as const) {
      const game = liveGame({ me: [0, 7.2], foe: [0, 5.9] });
      const foe = new Opponent(1, level, 11);
      // Let it settle in front of a standing dribbler, then run to one side.
      for (let i = 0; i < 120; i++) game.step([idleInput(), foe.update(game)]);
      const startX = game.players[1].pos.x;
      let reactedAt = Infinity;
      for (let i = 0; i < 120 && reactedAt === Infinity; i++) {
        const input = foe.update(game);
        game.step([{ ...idleInput(), moveX: 1 }, input]);
        if (game.players[1].pos.x - startX > 0.02) reactedAt = i * STEP;
      }
      expect(reactedAt).toBeGreaterThanOrEqual(OPPONENT[level].reaction);
      expect(reactedAt).toBeLessThan(OPPONENT[level].reaction + 0.35);
    }
  });
});

describe('the opponent plays basketball', () => {
  it('jumps at shots right in front of it, a good one more often, and never before it can have seen them', () => {
    const jumps = (level: 'tymko' | 'ostap'): number => {
      let n = 0;
      for (let seed = 0; seed < 40; seed++) {
        const game = liveGame({ seed, me: [0, 5.5], foe: [0, 4.4] });
        const foe = new Opponent(1, level, seed);
        play(game, 0.6, undefined, (g) => ({ ...foe.update(g) }));
        let start = Infinity;
        const seen = play(game, 1, shootWith(0), (g) => {
          if (g.players[0].shot) start = Math.min(start, g.time);
          // Every level sees it from the same place, however far it likes to stand off.
          if (!(g.time - start > OPPONENT[level].reaction - OPPONENT[level].shotEye)) put(g, 1, 0, 5.5 - TACTICS.jumpAtShot * 0.7);
          const input = { ...foe.update(g) };
          // Jump held before that only means hands up. The jump begins with the bend of the knees.
          if (g.players[1].action === 'gather') expect(g.time - start).toBeGreaterThanOrEqual(OPPONENT[level].reaction - OPPONENT[level].shotEye);
          return input;
        });
        if (seen.some((e) => e.type === 'jump' && e.player === 1)) n++;
      }
      return n;
    };
    const hard = jumps('ostap');
    const easy = jumps('tymko');
    expect(hard).toBeGreaterThan(24);
    expect(easy).toBeGreaterThan(4);
    expect(easy).toBeLessThan(hard - 2);
  });

  it('decides anew whether to jump at every shot', () => {
    let fooled = 0;
    for (let seed = 0; seed < 60; seed++) {
      const game = liveGame({ seed, me: [0, 5.5], foe: [0, 4.4] });
      const foe = new Opponent(1, 'ostap', seed);
      play(game, 0.6, undefined, (g) => ({ ...foe.update(g) }));
      // A quick shot from close by, and as soon as it is gone one from far away.
      play(game, 0.45, (_, i) => ({ shoot: i < 6 }), (g) => ({ ...foe.update(g) }));
      const far = liveGame({ seed, me: [0, 9.8], foe: [0, 2] });
      play(far, 0.5, undefined, (g) => ({ ...foe.update(g) }), (g) => g.players[1].airborne);
      const seen = play(far, 0.7, shootWith(0), (g) => ({ ...foe.update(g) }));
      if (seen.some((e) => e.type === 'jump' && e.player === 1)) fooled++;
    }
    expect(fooled).toBe(0);
  });

  it('trusts nobody to run on, however good or heavy it is', () => {
    /** How far it is carried past somebody who turns around at full speed, on average. */
    const past = (level: 'lesia' | 'ostap'): number => {
      let sum = 0;
      for (let seed = 0; seed < 30; seed++) {
        const game = liveGame({ seed, me: [-3, 7.2], foe: [-2.4, 5.8], who: ['you', level] });
        // Only the running: a reach for the ball is a different risk.
        const foe = new Opponent(1, { ...OPPONENT[level], stealRate: 0, chanceRead: 0 }, seed);
        let most = 0;
        play(
          game,
          1.9,
          (_, i) => ({ moveX: i * STEP < 1.1 ? 1 : -1, sprint: true }),
          (g) => {
            most = Math.max(most, g.players[1].pos.x - g.players[0].pos.x);
            return { ...foe.update(g) };
          },
        );
        sum += most;
      }
      return sum / 30;
    };
    expect(past('lesia')).toBeLessThan(1.95);
    // So much weight takes longer to stop.
    expect(past('ostap')).toBeLessThan(2.6);
    expect(past('ostap')).toBeGreaterThan(past('lesia') + 0.2);
  });

  it('stays between the ball and the hoop', () => {
    let inFront = 0;
    let total = 0;
    // One play can go either way.
    for (let seed = 1; seed <= 20; seed++) {
      const game = liveGame({ seed, me: [0, 7.4], foe: [2, 7] });
      const foe = new Opponent(1, 'lesia', seed);
      play(
        game,
        5,
        (g, i) => {
          const x = g.players[0].pos.x;
          return { moveX: Math.sin(i / 70) * 0.8, moveZ: x > 4 ? -0.1 : 0 };
        },
        (g, i) => {
          const [me, def] = g.players;
          if (i > 120) {
            total++;
            const d = Math.hypot(me.pos.x, me.pos.z);
            const along = -((def.pos.x - me.pos.x) * me.pos.x + (def.pos.z - me.pos.z) * me.pos.z) / d;
            if (along > 0.3 && along < d) inFront++;
          }
          return { ...foe.update(g) };
        },
      );
    }
    expect(inFront / total).toBeGreaterThan(0.85);
  });

  it('shoots when left alone and drives when crowded', () => {
    const kinds = (gap: number): Record<string, number> => {
      const count: Record<string, number> = { jumper: 0, layup: 0, dunk: 0 };
      for (let seed = 0; seed < 40; seed++) {
        const game = liveGame({ seed, offense: 1, me: [0, 7.7 - gap], foe: [0, 7.7] });
        const foe = new Opponent(1, 'ostap', seed);
        const seen = play(
          game,
          13,
          (g) => {
            // A body that mirrors the ball at a fixed distance and never jumps.
            const b = g.players[1].pos;
            const d = Math.max(0.5, Math.hypot(b.x, b.z));
            const x = b.x * (1 - gap / d);
            const z = b.z * (1 - gap / d);
            const p = g.players[0].pos;
            return { moveX: (x - p.x) * 3, moveZ: (z - p.z) * 3 };
          },
          (g) => ({ ...foe.update(g) }),
          (_, s) => has(s, 'shot') || has(s, 'violation'),
        );
        const shot = find(seen, 'shot');
        if (shot) count[shot.shot.kind]++;
      }
      return count;
    };
    const open = kinds(3.2);
    const crowded = kinds(0.85);
    expect(open.jumper).toBeGreaterThan(crowded.jumper);
    expect(crowded.layup + crowded.dunk).toBeGreaterThan(open.layup + open.dunk);
  });

  it('comes closer to someone who only shoots from outside', () => {
    const roomIn = (seed: number, shots: number, outside: boolean): number => {
      const game = liveGame({ me: [0, 7.3], foe: [0, 5.6] });
      // Without its steals, which would end the wait.
      const foe = new Opponent(1, { ...OPPONENT.ostap, stealRate: 0, chanceRead: 0 }, seed);
      for (let i = 0; i < shots; i++) {
        game.events.length = 0;
        game.events.push({ type: 'shot', player: 0, shot: flight(0, { outside }) });
        foe.update(game);
      }
      game.events.length = 0;
      play(game, 2.5, undefined, (g) => ({ ...foe.update(g) }));
      return flatDistance(game.players[0].pos, game.players[1].pos);
    };
    /** The middle one of nine games. */
    const room = (shots: number, outside: boolean): number =>
      Array.from({ length: 9 }, (_, i) => roomIn(i + 1, shots, outside)).sort((a, b) => a - b)[4];
    const fresh = room(0, true);
    expect(room(6, true)).toBeLessThan(fresh - 0.2);
    expect(room(6, false)).toBeGreaterThan(fresh + 0.2);
  });

  it('lays the ball up more often after a dunk was blocked', () => {
    /** Share of dunks among the finishes at an open hoop, with or without a block before. */
    const dunks = (blocked: boolean): number => {
      let count = 0;
      let all = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const game = liveGame({ seed, offense: 1, me: [0, 10.5], foe: [0, 6.5], who: ['you', 'marko'] });
        const marko = new Opponent(1, 'marko', seed);
        if (blocked) {
          game.ball.shot = flight(1, { kind: 'dunk' });
          game.events.push({ type: 'block', player: 0, x: 0, y: 3, z: 0 });
          marko.update(game);
          game.ball.shot = null;
        }
        const shot = find(play(game, 4, () => ({}), (g) => marko.update(g), (_, s) => has(s, 'shot')), 'shot')?.shot;
        if (shot?.kind !== 'dunk' && shot?.kind !== 'layup') continue;
        all++;
        if (shot.kind === 'dunk') count++;
      }
      expect(all).toBeGreaterThan(30);
      return count / all;
    };
    expect(dunks(false)).toBeGreaterThan(0.75);
    expect(dunks(true)).toBeLessThan(0.5);
  });

  it('takes the ball back past the arc after winning it', () => {
    const game = liveGame({ offense: 0, me: [6, 9], foe: [0.5, 2] });
    const foe = new Opponent(1, 'lesia', 8);
    game.ball.owner = null;
    game.ball.lastTouch = 0;
    Object.assign(game.ball.pos, { x: 0.5, y: 1, z: 2 });
    Object.assign(game.ball.vel, { x: 0, y: 0, z: 0 });
    put(game, 0, 6, 9);
    const seen = play(game, 6, undefined, (g) => ({ ...foe.update(g) }), (_, s) => has(s, 'cleared') || has(s, 'shot'));
    expect(has(seen, 'cleared')).toBe(true);
    expect(has(seen, 'shot')).toBe(false);
  });

  it('does not get the ball for free from somebody who takes a moment with it', () => {
    let lost = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = liveGame({ seed, me: [0, 7.9], foe: [0, 6.4] });
      const foe = new Opponent(1, 'ostap', seed);
      if (has(play(g, 2.5, () => ({}), (game) => foe.update(game)), 'steal')) lost++;
    }
    // Standing there for longer is another matter: see steals.test.ts.
    expect(lost / 40).toBeLessThan(0.1);
  });
});

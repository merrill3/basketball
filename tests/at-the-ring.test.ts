import { describe, expect, it } from 'vitest';
import { BALL, HOOP } from '../src/config.ts';
import { createBall, stepLooseBall } from '../src/sim/ball.ts';
import type { Game } from '../src/sim/game.ts';
import { STEP } from '../src/sim/game.ts';
import { Rng } from '../src/sim/rng.ts';
import type { GameEvent, PlayerId } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { set } from '../src/sim/vec.ts';
import { flight, has, liveGame, looseBall } from './support/court.ts';

type Place = [number, number, number];

/** The ball is inside the circle of the ring, seen from above. */
const inside = ({ x, z }: { x: number; z: number }): boolean => Math.hypot(x, z) < HOOP.rimRadius;

/** Puts somebody in the air next to the ring, hands well above it. */
function hang(game: Game, id: PlayerId, x: number, z: number, up = 1): void {
  const p = game.players[id];
  set(p.pos, x, up, z);
  set(p.vel, 0, 1, 0);
  p.action = 'jump';
  p.noGrab = 0;
}

/** A shot of player 0 that has touched the ring and is there now. */
function atRing(game: Game, pos: Place, vel: Place): void {
  looseBall(game, pos, vel, 0);
  game.ball.shot = flight(0, { touchedRim: true });
}

describe('a ball at the ring', () => {
  it('counts when it drops in, with hands of either player right next to it', () => {
    for (const id of [0, 1] as const) {
      for (const [x, z] of [[0, 0.5], [0.5, 0.2], [-0.4, 0.4]] as const) {
        for (const y of [3.06, 3.1, 3.2, 3.35]) {
          const game = liveGame({ me: [5, 8], foe: [-5, 8] });
          hang(game, id, x, z);
          atRing(game, [0.04, y, 0.02], [0, -0.4, 0]);
          const events: GameEvent[] = [];
          for (let i = 0; i < 0.5 / STEP && !has(events, 'score'); i++) {
            game.step([idleInput(), idleInput()]);
            events.push(...game.events);
          }
          expect(has(events, 'rebound'), `${id} ${x} ${y}`).toBe(false);
          expect(has(events, 'score'), `${id} ${x} ${y}`).toBe(true);
          expect(game.score).toEqual([1, 0]);
        }
      }
    }
  });

  it('is anybody\'s once it has come off to the side', () => {
    const game = liveGame({ me: [5, 8], foe: [-5, 8] });
    hang(game, 1, 0, 0.8);
    atRing(game, [0, 3.2, 0.45], [0, 0, 1]);
    game.step([idleInput(), idleInput()]);
    expect(has(game.events, 'rebound')).toBe(true);
    expect(game.ball.owner).toBe(1);
  });

  it('is not taken by hands when it is about to go in, and not pulled down through the hoop', () => {
    const rng = new Rng(8);
    let taken = 0;
    let lost = 0;
    let pulled = 0;
    let made = 0;
    for (let n = 0; n < 1500; n++) {
      const game = liveGame({ seed: 1, me: [5, 8], foe: [-5, 8] });
      for (const id of [0, 1] as const) {
        const way = rng.range(-1.2, 1.2);
        const far = rng.range(0.25, 0.9);
        hang(game, id, Math.sin(way) * far, Math.cos(way) * far, rng.range(0.4, 1.1));
      }
      atRing(game, [rng.range(-0.4, 0.4), rng.range(3.2, 3.6), rng.range(-0.2, 0.5)], [rng.range(-1, 1), rng.range(-2, 1), rng.range(-1, 1)]);
      for (let i = 0; i < 0.8 / STEP && game.phase === 'live'; i++) {
        const { ball } = game;
        const [y, held] = [ball.pos.y, ball.owner !== null];
        const alone = structuredClone(ball);
        game.step([idleInput(), idleInput()]);
        if (has(game.events, 'score')) made++;
        if (has(game.events, 'rebound')) {
          taken++;
          let through = 0;
          for (let k = 0; k < 2 / STEP && alone.pos.y > 2.7; k++) stepLooseBall(alone, STEP, { onContact: () => {}, onThrough: () => through++ });
          if (through > 0) lost++;
        }
        if (held && y >= HOOP.rimHeight && ball.pos.y < HOOP.rimHeight && inside(ball.pos)) pulled++;
      }
    }
    // What is left has bounced off to the side already: a second bounce might have brought it back, or somebody flies past the ring with it.
    expect(lost / taken).toBeLessThan(0.01);
    expect(pulled / taken).toBeLessThan(0.01);
    // Both happen a lot here, or this would show nothing.
    expect(taken).toBeGreaterThan(500);
    expect(made).toBeGreaterThan(200);
  });

  it('counts when the ring throws it up a little while it is already dropping through', () => {
    // Place, speed and spin of balls that once fell through like that and were not counted.
    const once: [Place, Place, Place][] = [
      [[0.086, 3.432, 0.032], [-2.251, -4.079, 1.087], [-12.762, 0, -0.904]],
      [[0.107, 3.261, 0.07], [-1.658, -4.916, 1.967], [-10.344, 0, 9.912]],
      [[-0.119, 3.306, 0.05], [1.231, -2.778, -2.623], [-0.118, 0, -12.429]],
      [[-0.089, 3.36, -0.031], [-0.899, -3.989, 0.176], [9.633, 0, -4.336]],
      [[0.147, 3.409, -0.018], [-2.238, -3.293, -1.326], [3.173, 0, 9.052]],
      [[0.135, 3.192, -0.081], [-0.459, -4.775, 0.94], [11.614, 0, -0.516]],
      [[-0.166, 3.13, 0.057], [0.572, -4.222, -0.671], [-6.067, 0, -7.07]],
    ];
    for (const [pos, vel, spin] of once) {
      const ball = createBall();
      set(ball.pos, ...pos);
      set(ball.vel, ...vel);
      set(ball.spin, ...spin);
      let through = 0;
      for (let i = 0; i < 3 / STEP && ball.pos.y > 2.7; i++) stepLooseBall(ball, STEP, { onContact: () => {}, onThrough: () => through++ });
      expect(through, `${pos}`).toBe(1);
    }
  });

  it('does not count when it comes up from below and the ring sends it down again', () => {
    // Place, speed and spin of balls that touch the ring from below while the net stops them.
    const known: [Place, Place, Place][] = [
      [[-0.15, 2.52, -0.043], [-0.006, 7.533, -1.303], [-5.852, 0, 11.993]],
      [[0.143, 2.709, 0.081], [-1.047, 5.468, 1.758], [-3.3, 0, 10.748]],
      [[0.017, 2.757, 0.077], [2.131, 2.843, -2.367], [-11.12, 0, 4.161]],
      [[0.105, 2.685, 0.143], [0.525, 7.423, -0.691], [7.629, 0, -10.466]],
    ];
    const rng = new Rng(4);
    let touched = 0;
    for (let n = 0; n < 8000; n++) {
      const [pos, vel, spin] = known[n] ?? [
        [rng.range(-0.35, 0.35), rng.range(2.3, 2.9), rng.range(-0.35, 0.35)],
        [rng.range(-2.5, 2.5), rng.range(1, 8), rng.range(-2.5, 2.5)],
        [rng.range(-12, 12), 0, rng.range(-12, 12)],
      ];
      const ball = createBall();
      set(ball.pos, ...pos);
      set(ball.vel, ...vel);
      set(ball.spin, ...spin);
      let through = 0;
      let rim = false;
      let highest = 0;
      for (let i = 0; i < 2 / STEP && ball.pos.y > 2 && highest < HOOP.rimHeight; i++) {
        stepLooseBall(ball, STEP, { onContact: (surface) => (rim ||= surface === 'rim'), onThrough: () => through++ });
        highest = Math.max(highest, ball.pos.y);
      }
      if (rim) touched++;
      expect(through, `${n}: ${pos}`).toBe(0);
    }
    expect(touched).toBeGreaterThan(1000);
  });

  it('never falls through without being noticed, however it rattles', () => {
    const rng = new Rng(3);
    let fell = 0;
    for (let n = 0; n < 6000; n++) {
      const ball = createBall();
      set(ball.pos, rng.range(-0.3, 0.3), rng.range(3.08, 3.5), rng.range(-0.2, 0.3));
      set(ball.vel, rng.range(-1.5, 1.5), rng.range(-3, 1), rng.range(-1.5, 1.5));
      set(ball.spin, rng.range(-12, 12), 0, rng.range(-12, 12));
      let through = 0;
      let over = false;
      let below = false;
      for (let i = 0; i < 3 / STEP && ball.pos.y > 2.7 && !below; i++) {
        if (ball.pos.y > HOOP.rimHeight) over = inside(ball.pos);
        stepLooseBall(ball, STEP, { onContact: () => {}, onThrough: () => through++ });
        below = over && inside(ball.pos) && ball.pos.y < HOOP.rimHeight - BALL.radius;
      }
      if (!below) continue;
      fell++;
      expect(through, `${n}`).toBeGreaterThan(0);
    }
    expect(fell).toBeGreaterThan(1000);
  });
});

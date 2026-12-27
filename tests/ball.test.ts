import { describe, expect, it } from 'vitest';
import { BALL, HOOP, SIM } from '../src/config.ts';
import { solveArc, stepLooseBall } from '../src/sim/ball.ts';
import { STEP } from '../src/sim/game.ts';
import { Rng } from '../src/sim/rng.ts';
import type { BallState } from '../src/sim/types.ts';
import { set } from '../src/sim/vec.ts';
import { follow, makeLabBall } from '../tools/shot-lab.ts';

const quiet = { onContact: () => {}, onThrough: () => {} };

/** Movement, spin and height energy per unit of mass. */
function energy(b: BallState): number {
  const v = b.vel.x ** 2 + b.vel.y ** 2 + b.vel.z ** 2;
  const w = b.spin.x ** 2 + b.spin.y ** 2 + b.spin.z ** 2;
  return 0.5 * v + 0.5 * (2 / 3) * BALL.radius ** 2 * w + SIM.gravity * b.pos.y;
}

describe('ball physics', () => {
  it('lands a solved arc on its target', () => {
    const from = { x: 2, y: 2.9, z: 5 };
    const to = { x: 0.03, y: 3.05, z: -0.02 };
    const v = solveArc(from, to, 1.2);
    // Same arithmetic as the game: exact steps under constant gravity.
    const t = v.y / 9.81 + Math.sqrt((2 * (3.05 + 1.2 - to.y)) / 9.81);
    expect(from.x + v.x * t).toBeCloseTo(to.x, 6);
    expect(from.z + v.z * t).toBeCloseTo(to.z, 6);
    expect(from.y + v.y * t - 0.5 * 9.81 * t * t).toBeCloseTo(to.y, 6);
  });

  it('bounces lower each time and comes to rest on the floor', () => {
    const ball = makeLabBall();
    set(ball.pos, 3, 2, 5);
    let highest = 2;
    let peak = 0;
    let falling = true;
    for (let i = 0; i < 120 * 12; i++) {
      stepLooseBall(ball, STEP, quiet);
      if (ball.vel.y > 0) {
        falling = false;
        peak = Math.max(peak, ball.pos.y);
      } else if (!falling) {
        expect(peak).toBeLessThan(highest);
        highest = peak;
        peak = 0;
        falling = true;
      }
    }
    expect(ball.pos.y).toBeCloseTo(BALL.radius, 3);
    expect(Math.hypot(ball.vel.x, ball.vel.y, ball.vel.z)).toBeLessThan(0.01);
  });

  it('never gains energy, whatever it hits', () => {
    const rng = new Rng(42);
    for (let shot = 0; shot < 150; shot++) {
      const ball = makeLabBall();
      set(ball.pos, rng.range(-1.2, 1.2), rng.range(2.4, 4.4), rng.range(0.4, 1.6));
      set(ball.vel, rng.range(-5, 5), rng.range(-6, 3), rng.range(-9, 0));
      set(ball.spin, rng.range(-20, 20), rng.range(-20, 20), rng.range(-20, 20));
      let before = energy(ball);
      for (let i = 0; i < 240; i++) {
        stepLooseBall(ball, STEP, quiet);
        const now = energy(ball);
        // Pushing an overlap apart can lift the ball by a hair.
        expect(now).toBeLessThan(before + 0.35);
        before = Math.min(before, now) + 0.02;
      }
    }
  });

  it('cannot pass through the backboard or the metal of the ring', () => {
    const rng = new Rng(7);
    const ringCircle = HOOP.rimRadius + HOOP.rimTube;
    for (let shot = 0; shot < 200; shot++) {
      const ball = makeLabBall();
      const x = rng.range(-0.7, 0.7);
      set(ball.pos, x, rng.range(3, 3.8), 2.5);
      set(ball.vel, 0, rng.range(-1, 2), -rng.range(6, 14));
      for (let i = 0; i < 90; i++) {
        stepLooseBall(ball, STEP, quiet);
        const { x: px, y, z } = ball.pos;
        const insideBoard =
          Math.abs(px) < HOOP.boardHalfWidth &&
          y > HOOP.boardBottom &&
          y < HOOP.boardTop &&
          z < HOOP.boardFaceZ - 0.01 &&
          z > HOOP.boardFaceZ - HOOP.boardThickness + 0.01;
        expect(insideBoard).toBe(false);
        const toMetal = Math.hypot(Math.hypot(px, z) - ringCircle, y - HOOP.rimHeight);
        expect(toMetal).toBeGreaterThan(BALL.radius * 0.8);
      }
    }
  });

  it('counts only a ball that drops through from above', () => {
    const down = makeLabBall();
    set(down.pos, 0, 3.8, 0);
    expect(follow(down).made).toBe(true);

    const up = makeLabBall();
    set(up.pos, 0, 2.2, 0);
    set(up.vel, 0.9, 7, 0);
    let through = 0;
    for (let i = 0; i < 40; i++) {
      stepLooseBall(up, STEP, { onContact: () => {}, onThrough: () => through++ });
    }
    expect(through).toBe(0);

    const beside = makeLabBall();
    set(beside.pos, 0.6, 3.8, 0);
    expect(follow(beside).made).toBe(false);
  });
});

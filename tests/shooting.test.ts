import { describe, expect, it } from 'vitest';
import { SHOT } from '../src/config.ts';
import { percentage } from '../tools/shot-lab.ts';
import { find, has, liveGame, play, shootWith } from './support/court.ts';

const SHOTS = 500;

describe('shooting', () => {
  it('rewards perfect timing over early and late at every distance', () => {
    for (const distance of [3, 4.5, 7]) {
      const at = (timingError: number): number =>
        percentage({ distance, angle: 30, timingError }, SHOTS);
      const perfect = at(0);
      expect(perfect).toBeGreaterThan(at(-0.12) + 25);
      expect(perfect).toBeGreaterThan(at(0.12) + 25);
      expect(perfect).toBeGreaterThan(at(-0.2) + 40);
      expect(perfect).toBeGreaterThan(at(0.2) + 40);
    }
  });

  it('is much harder with a hand in the face', () => {
    const open = percentage({ distance: 6.9, angle: 20 }, SHOTS);
    const contested = percentage({ distance: 6.9, angle: 20, contest: 0.5 }, SHOTS);
    const smothered = percentage({ distance: 6.9, angle: 20, contest: 0.9 }, SHOTS);
    expect(open).toBeGreaterThan(65);
    expect(contested).toBeLessThan(open - 12);
    expect(smothered).toBeLessThan(open * 0.5);
  });

  it('gets harder with distance', () => {
    const near = percentage({ distance: 3, angle: 30 }, SHOTS);
    const far = percentage({ distance: 7, angle: 30 }, SHOTS);
    const deep = percentage({ distance: 9.5, angle: 30 }, SHOTS);
    expect(near).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(deep + 20);
  });

  it('reports the timing the player actually had', () => {
    for (const [offset, label] of [
      [0, 'perfect'],
      [-0.15, 'early'],
      [0.15, 'late'],
    ] as const) {
      const game = liveGame({ me: [0, 5] });
      const seen = play(game, 2, shootWith(0, offset), undefined, (_, s) => has(s, 'shot'));
      const shot = find(seen, 'shot')!.shot;
      expect(shot.timing).toBe(label);
      expect(Math.abs(shot.timingError - offset)).toBeLessThan(SHOT.perfectWindow / 2);
    }
  });

  it('turns a sprint at the rim into a dunk and a run into a layup', () => {
    const drive = (sprint: boolean) => {
      const game = liveGame({ me: [0, 7], foe: [-6, 9] });
      let pressed = false;
      return play(
        game,
        4,
        (g) => {
          if (g.players[0].pos.z < 2.4) pressed = true;
          return pressed ? { shoot: true } : { moveZ: -1, sprint };
        },
        undefined,
        (_, s) => has(s, 'shot'),
      );
    };
    expect(find(drive(true), 'shot')!.shot.kind).toBe('dunk');
    expect(find(drive(false), 'shot')!.shot.kind).toBe('layup');
  });

  it('makes a quick tap a bad shot', () => {
    let made = 0;
    for (let seed = 0; seed < 60; seed++) {
      const game = liveGame({ seed, me: [0, 5] });
      const seen = play(
        game,
        3,
        (_, i) => ({ shoot: i < 2 }),
        undefined,
        (g, s) => has(s, 'shot') && (has(s, 'score') || g.ball.owner !== null || g.phase !== 'live'),
      );
      if (has(seen, 'score')) made++;
    }
    expect(made).toBeLessThan(15);
  });
});

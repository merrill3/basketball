import { describe, expect, it } from 'vitest';
import { COURT, FINISH, SHOT } from '../src/config.ts';
import { hoopDistance } from '../src/sim/court.ts';
import { percentage } from '../tools/shot-lab.ts';
import type { GameEvent } from '../src/sim/types.ts';
import { find, has, liveGame, play, shootWith } from './support/court.ts';

const SHOTS = 500;
const AWAY: [number, number] = [-6.5, 9];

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

  it('makes just missing the moment clearly worse than hitting it, guarded or not', () => {
    for (const contest of [0, 0.35, 0.6]) {
      const at = (timingError: number): number => percentage({ distance: 6.9, angle: 30, contest, timingError }, 1500);
      const perfect = at(0);
      expect(at(SHOT.perfectWindow - 0.005), `contest ${contest}`).toBeGreaterThan(perfect - 5);
      for (const off of [-0.065, 0.065]) expect(at(off), `contest ${contest}, ${off} s`).toBeLessThan(perfect * 0.8);
    }
  });

  it('runs on for a dunk when Shoot is held a step too early, and shoots at once when it is let go', () => {
    const drive = (hold: number): GameEvent[] => {
      const game = liveGame({ me: [0, 7], foe: AWAY });
      const p = game.players[0];
      let pressed = -1;
      return play(game, 3, (g, i) => {
        if (pressed < 0 && p.pos.z < 3.4) {
          pressed = i;
          expect(g.shotAhead(0)).toBe('dunk');
        }
        return { moveZ: -1, sprint: true, shoot: pressed >= 0 && i < pressed + hold };
      }, undefined, (_, seen) => has(seen, 'shot'));
    };
    expect(find(drive(400), 'shot')!.shot.kind).toBe('dunk');
    expect(find(drive(4), 'shot')!.shot.kind).not.toBe('dunk');
  });

  it('is much harder with a hand in the face', () => {
    const open = percentage({ distance: 6.9, angle: 20 }, SHOTS);
    const contested = percentage({ distance: 6.9, angle: 20, contest: 0.5 }, SHOTS);
    const smothered = percentage({ distance: 6.9, angle: 20, contest: 0.9 }, SHOTS);
    expect(open).toBeGreaterThan(60);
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

  it('bends the last step before a layup or a dunk, and never changes speed in a jerk on the way up and down', () => {
    for (const [sprint, x, z] of [[true, 0, 7], [true, 6, 3], [false, 0, 7], [false, -5, 2.5]] as const) {
      const game = liveGame({ me: [x, z], foe: [-6, 9] });
      const me = game.players[0];
      const speed = { x: 0, z: 0 };
      let pressed = false;
      let hardest = 0;
      const seen = play(
        game,
        5,
        () => {
          const d = hoopDistance(me.pos);
          if (d < 2.4) pressed = true;
          if (!pressed) return { moveX: -me.pos.x / d, moveZ: -me.pos.z / d, sprint };
          return { shoot: !me.shot || me.action === 'gather' || me.actionTime < me.shot.apexTime };
        },
        undefined,
        (_, s) => {
          const change = Math.hypot(me.vel.x - speed.x, me.vel.z - speed.z);
          if (me.action === 'gather' || me.action === 'shoot') hardest = Math.max(hardest, change);
          speed.x = me.vel.x;
          speed.z = me.vel.z;
          return has(s, 'land');
        },
      );
      const what = `${sprint ? 'a sprint' : 'a run'} from ${x}, ${z}`;
      const { shot } = find(seen, 'shot')!;
      expect(shot.kind, what).toBe(sprint ? 'dunk' : 'layup');
      // The body gets to the rim right at the top of the jump.
      expect(shot.distance, what).toBeLessThan((sprint ? FINISH.dunkGap : FINISH.layupGap) + 0.15);
      expect(hardest, what).toBeLessThan(0.5);
    }
  });

  it('keeps the body in front of the ring when a sprint finish is only tapped', () => {
    for (const [x, z] of [[0, 7], [3, 6], [-5, 4]] as const) {
      const game = liveGame({ me: [x, z], foe: [-6, 9] });
      const me = game.players[0];
      const speed = { x: 0, z: 0 };
      let taps = 0;
      let hardest = 0;
      let nearest = Infinity;
      const seen = play(
        game,
        4,
        () => {
          const d = hoopDistance(me.pos);
          if (d < 2.55 || taps > 0) return { shoot: taps++ < 8 };
          return { moveX: -me.pos.x / d, moveZ: -me.pos.z / d, sprint: true };
        },
        undefined,
        (_, s) => {
          if (me.action === 'shoot') {
            hardest = Math.max(hardest, Math.hypot(me.vel.x - speed.x, me.vel.z - speed.z));
            if (me.vel.y >= 0) nearest = Math.min(nearest, hoopDistance(me.pos));
          }
          speed.x = me.vel.x;
          speed.z = me.vel.z;
          return has(s, 'land');
        },
      );
      const what = `from ${x}, ${z}`;
      expect(find(seen, 'shot')!.shot.kind, what).toBe('layup');
      expect(nearest, what).toBeGreaterThan(0.4);
      expect(hardest, what).toBeLessThan(0.5);
      expect(me.pos.z, what).toBeGreaterThan(COURT.baselineZ);
    }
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

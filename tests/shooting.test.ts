import { describe, expect, it } from 'vitest';
import { COURT, FINISH, SHOT } from '../src/config.ts';
import { hoopDistance } from '../src/sim/court.ts';
import { aimFor } from '../src/sim/shooting.ts';
import { percentage } from '../tools/shot-lab.ts';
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
      // From 7 m a perfect one is below 50% itself, so there it has to be most of what there is to lose.
      const least = Math.min(40, perfect * 0.7);
      expect(perfect).toBeGreaterThan(at(-0.2) + least);
      expect(perfect).toBeGreaterThan(at(0.2) + least);
    }
  });

  it('falls smoothly from the top of the jump on, with no step where perfect ends, at the arc or anywhere else', () => {
    const miss = (distance: number, off: number, contest: number): number => {
      const { drift, spread } = aimFor('jumper', distance, off, contest);
      return Math.hypot(drift, spread);
    };
    for (const contest of [0, 0.35, 0.9]) {
      for (const side of [-1, 1]) {
        for (let off = 0; off < 0.25; off += 0.001) {
          const more = miss(5, side * (off + 0.001), contest) - miss(5, side * off, contest);
          expect(more, `${off} s`).toBeGreaterThan(0);
          expect(more, `${off} s`).toBeLessThan(0.006);
        }
      }
      for (let d = 2; d < 9; d += 0.01) {
        const more = miss(d + 0.01, 0, contest) - miss(d, 0, contest);
        expect(more, `${d} m`).toBeGreaterThan(0);
        expect(more, `${d} m`).toBeLessThan(0.001);
      }
    }
  });

  it('says that you shot well with perfect, and promises nothing', () => {
    const open = (distance: number, timingError = 0): number => percentage({ distance, angle: 30, timingError }, 1500);
    for (const [distance, least, most] of [[3, 70, 84], [4.5, 58, 73], [7, 38, 52]] as const) {
      expect(open(distance), `${distance} m`).toBeGreaterThan(least);
      expect(open(distance), `${distance} m`).toBeLessThan(most);
      // Good timing still has to be worth it: a tenth of a second off costs a third of the chance or more.
      for (const off of [-0.1, 0.1]) expect(open(distance, off), `${off} s from ${distance} m`).toBeLessThan(open(distance) * 0.67);
    }
  });

  it('still gives a shot that is a little early or late a fair chance, and a badly timed one hardly any', () => {
    for (const side of [-1, 1]) {
      const at = (distance: number, off: number): number => percentage({ distance, angle: 30, timingError: side * off }, 1500);
      expect(at(4.5, 0.09), `${side * 0.09} s from 4.5 m`).toBeGreaterThan(22);
      expect(at(6.9, 0.09), `${side * 0.09} s from 6.9 m`).toBeGreaterThan(12);
      expect(at(4.5, 0.18), `${side * 0.18} s from 4.5 m`).toBeLessThan(22);
      expect(at(6.9, 0.18), `${side * 0.18} s from 6.9 m`).toBeLessThan(15);
    }
  });

  it('dunks on one tap as soon as the button says so, also a step or two too early', () => {
    for (const tap of [1, 10, 24, 400]) {
      const game = liveGame({ me: [0, 7], foe: AWAY });
      const me = game.players[0];
      let pressed = -1;
      const seen = play(game, 3, (g, i) => {
        if (pressed < 0 && me.pos.z < 5 && g.shotAhead(0) === 'dunk') pressed = i;
        return { moveZ: -1, sprint: true, shoot: pressed >= 0 && i < pressed + tap };
      }, undefined, (_, e) => has(e, 'score'));
      expect(find(seen, 'shot')?.shot.kind, `held for ${tap} steps`).toBe('dunk');
      expect(has(seen, 'score'), `held for ${tap} steps`).toBe(true);
    }
  });

  it('lays the ball up near the top of the jump when somebody steps in the way of a dunk', () => {
    for (const tap of [10, 400]) {
      const game = liveGame({ me: [0, 7], foe: AWAY });
      const [me, foe] = game.players;
      let pressed = -1;
      const seen = play(game, 3, (g, i) => {
        if (pressed < 0 && me.pos.z < 5 && g.shotAhead(0) === 'dunk') pressed = i;
        if (pressed >= 0 && i === pressed + 2) {
          foe.pos.x = 0;
          foe.pos.z = 1.2;
        }
        return { moveZ: -1, sprint: true, shoot: pressed >= 0 && i < pressed + tap };
      }, undefined, (_, e) => has(e, 'shot'));
      const { kind, timingError } = find(seen, 'shot')!.shot;
      expect(kind, `held for ${tap} steps`).toBe('layup');
      expect(Math.abs(timingError)).toBeLessThan(FINISH.brokenOff + 0.02);
      // Worse than what a good thumb does, or nobody would time a layup any more.
      expect(Math.abs(timingError)).toBeGreaterThan(FINISH.perfectWindow);
    }
  });

  it('goes through with a dunk after the tap, also when the stick is pulled back: that picks which one', () => {
    const game = liveGame({ me: [0, 7], foe: AWAY });
    const me = game.players[0];
    let pressed = -1;
    const seen = play(game, 3, (g, i) => {
      if (pressed < 0 && me.pos.z < 5 && g.shotAhead(0) === 'dunk') pressed = i;
      const back = pressed >= 0 && i > pressed;
      return { moveZ: back ? 1 : -1, sprint: true, shoot: pressed >= 0 && i < pressed + 8 };
    });
    expect(pressed).toBeGreaterThan(0);
    expect(find(seen, 'shot')?.shot.form).toBe('behind');
  });

  it('is harder with a hand in the face, for a perfect release just as much', () => {
    const open = percentage({ distance: 6.9, angle: 20 }, 1500);
    const contested = percentage({ distance: 6.9, angle: 20, contest: 0.5 }, 1500);
    const smothered = percentage({ distance: 6.9, angle: 20, contest: 0.9 }, 1500);
    expect(contested).toBeLessThan(open - 7);
    expect(smothered).toBeLessThan(open * 0.72);
    // What a hand adds is the same on both sides of the edge of perfect.
    const added = (off: number): number => aimFor('jumper', 6.9, off, 0.9).spread ** 2 - aimFor('jumper', 6.9, off, 0).spread ** 2;
    expect(added(SHOT.perfectWindow + 0.01)).toBeCloseTo(added(0), 6);
  });

  it('puts a dunk down over somebody who jumps behind you', () => {
    const dunks = (foe: (x: number, z: number) => [number, number]): number => {
      let made = 0;
      for (let seed = 0; seed < 60; seed++) {
        const game = liveGame({ seed, me: [0.6, 6], foe: foe(0.6, 6) });
        const seen = play(
          game,
          3,
          (g) => ({ moveX: -g.players[0].pos.x / 6, moveZ: -1, sprint: true, shoot: g.shotAhead(0) === 'dunk' }),
          (g) => {
            const [me, him] = g.players;
            const [x, z] = foe(me.pos.x, me.pos.z);
            return { moveX: (x - him.pos.x) * 3, moveZ: (z - him.pos.z) * 3, sprint: true, shoot: me.airborne };
          },
          (_, s) => has(s, 'score') || has(s, 'rebound'),
        );
        if (find(seen, 'shot')?.shot.kind === 'dunk' && has(seen, 'score')) made++;
      }
      return made;
    };
    expect(dunks((x, z) => [x + 0.3, z + 0.9])).toBeGreaterThan(52);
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

  it('promises a dunk only where holding on really ends in one, along the baseline too', () => {
    let promised = 0;
    for (const side of [-1, 1]) {
      for (const z of [0, 0.4, 0.8, 1.2, 1.6]) {
        for (const slant of [0, 0.1, 0.2, 0.28]) {
          const game = liveGame({ me: [6.8 * side, z], foe: [-6 * side, 10] });
          let told = false;
          const events = play(game, 2.5, (g) => {
            told ||= hoopDistance(g.players[0].pos) > FINISH.dunkMaxRange && g.shotAhead(0) === 'dunk';
            return { moveX: -side, moveZ: -slant, sprint: true, shoot: told };
          }, undefined, (_, e) => has(e, 'shot'));
          if (!told) continue;
          promised++;
          expect(find(events, 'shot')?.shot.kind, `${side} ${z} ${slant}`).toBe('dunk');
        }
      }
    }
    expect(promised).toBeGreaterThan(8);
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
      expect(find(seen, 'shot')!.shot.kind, what).toBe('dunk');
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

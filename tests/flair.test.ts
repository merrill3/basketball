import { describe, expect, it } from 'vitest';
import type { Flourish } from '../src/config.ts';
import { BALL, FLAIR, HANDLES, STEAL } from '../src/config.ts';
import { caughtBy, looseFrom } from '../src/sim/flair.ts';
import type { Game } from '../src/sim/game.ts';
import { STEP } from '../src/sim/game.ts';
import type { PlayerId } from '../src/sim/types.ts';
import { flatDistance } from '../src/sim/vec.ts';
import { find, has, liveGame, looseBall, play, put } from './support/court.ts';

/** Someone with room dribbles in front of a defender, and plays this from the next bounce on. */
function playing(kinds: Flourish[], id: PlayerId = 0, gap = 2): Game {
  const dribbler: [number, number] = [0, 7.6];
  const foe: [number, number] = [0, 7.6 - gap];
  const game = liveGame({ seed: 3, offense: id, me: id ? foe : dribbler, foe: id ? dribbler : foe });
  const p = game.players[id];
  play(game, 0.3, () => ({}), () => ({}));
  const nudge = (_: Game, i: number): { moveZ: number } => ({ moveZ: i < 6 ? 0.4 : 0 });
  play(game, 0.2, id ? undefined : nudge, id ? nudge : undefined);
  p.routine = kinds;
  p.routineDone = 0;
  return game;
}

/** Until the ball comes out of a change of hands, off the floor. */
const out = (id: PlayerId) => (game: Game): boolean => game.players[id].sinceOut < STEP * 1.5;

/** A crossover at this moment. How far has the defender, who wants to go along, come after a while? */
function cross(game: Game, id: PlayerId, side: 1 | -1): { caught: number; followed: number } {
  const other = id === 0 ? 1 : 0;
  const foe = game.players[other];
  const from = foe.pos.x;
  // From a standstill to the free hand: a push that is there already would send them the other way.
  const press = (_: Game, i: number): object => ({ moveX: i < 3 ? 0 : side, crossover: i < 3 });
  const follow = (_: Game, i: number): object => (i * STEP < 0.12 ? {} : { moveX: side });
  const seen = play(game, 0.42, id === 0 ? press : follow, id === 0 ? follow : press);
  return { caught: find(seen, 'crossover')?.caught ?? -1, followed: (foe.pos.x - from) * side };
}

describe('playing with the ball', () => {
  it('comes by itself with room to do it, everybody in their own way, and never in a sprint', () => {
    const kinds: Record<string, Set<string>> = {};
    for (const handle of ['calm', 'showy', 'quick', 'heavy'] as const) {
      kinds[handle] = new Set();
      for (let seed = 1; seed <= 6; seed++) {
        const game = liveGame({ seed, me: [0, 8], foe: [0, 5.2] });
        const [p] = game.players;
        p.handle = handle;
        play(game, 6, (_, i) => {
          if (p.flourish) kinds[handle].add(p.flourish);
          return i < 400 ? {} : { moveX: i % 240 < 120 ? 0.4 : -0.4 };
        });
      }
      const own = new Set(HANDLES[handle].routines.flat());
      expect([...kinds[handle]].filter((k) => !own.has(k as Flourish))).toEqual([]);
      expect(kinds[handle].size).toBeGreaterThan(1);
    }
    expect(kinds.heavy).toContain('pound');
    expect(kinds.showy).toContain('high');
    const game = liveGame({ me: [0, 9], foe: [6, 9] });
    let played = 0;
    play(game, 1.2, () => {
      if (game.players[0].flourish) played++;
      return { moveX: 0.3, moveZ: -1, sprint: true };
    });
    expect(played).toBe(0);
  });

  it('does nothing to a defender by itself', () => {
    const game = playing(['between', 'behind', 'inOut']);
    const foe = game.players[1];
    const at = { ...foe.pos };
    let changes = 0;
    play(game, 2.4, () => {
      if (game.players[0].flourish) changes++;
      expect(foe.caught + foe.wary + foe.cutTime).toBe(0);
      return {};
    });
    expect(changes).toBeGreaterThan(60);
    expect(Math.hypot(foe.pos.x - at.x, foe.pos.z - at.z)).toBeLessThan(0.02);
  });

  for (const id of [0, 1] as const) {
    it(`holds the defender back when a crossover comes on the beat, for ${id === 0 ? 'you' : 'them'} too`, () => {
      const onBeat = playing(['between'], id);
      play(onBeat, 2, undefined, undefined, out(id));
      expect(out(id)(onBeat)).toBe(true);
      // In the crouch of someone who is moving: feet that are set are a case of their own.
      onBeat.players[id === 0 ? 1 : 0].setFor = 0;
      const side = onBeat.players[id].ballHand > 0 ? -1 : 1;
      const caught = cross(onBeat, id, side);

      const late = playing(['between'], id);
      play(late, 2, undefined, undefined, out(id));
      play(late, FLAIR.beat + 0.05);
      late.players[id === 0 ? 1 : 0].setFor = 0;
      const plain = cross(late, id, side);

      expect(caught.caught).toBeGreaterThan(0.9);
      expect(plain.caught).toBe(0);
      expect(caught.followed).toBeLessThan(plain.followed);
      // Late, not frozen.
      expect(caught.followed).toBeGreaterThan(0);
    });
  }

  it('does less to feet that are set, to someone far away, and to someone it has just been done to', () => {
    const { players } = liveGame();
    const foe = players[1];
    foe.setFor = 0;
    foe.wary = 0;
    expect(caughtBy(foe, 1.5)).toBe(1);
    expect(caughtBy(foe, FLAIR.none)).toBe(0);
    foe.setFor = 1;
    expect(caughtBy(foe, 1.5)).toBeCloseTo(FLAIR.set);
    foe.setFor = 0;
    foe.wary = 1;
    expect(caughtBy(foe, 1.5)).toBeCloseTo(FLAIR.least);
  });

  it('never makes a press wait', () => {
    for (const kind of Object.keys(FLAIR.kinds) as Flourish[]) {
      for (const share of [0.1, 0.3, 0.5, 0.8]) {
        for (const what of ['shoot', 'crossover'] as const) {
          const game = playing([kind], 0, 3);
          const p = game.players[0];
          play(game, 3, undefined, undefined, () => p.flourish === kind && p.flourishFor >= share);
          expect(p.flourish).toBe(kind);
          play(game, STEP * 3, () => ({ [what]: true }));
          expect(p.action, `${what} in ${kind}`).not.toBe('free');
          expect(p.flourish).toBeNull();
        }
      }
    }
  });

  it('leaves the ball open to a hand for longer', () => {
    for (const kind of Object.values(FLAIR.kinds)) expect(kind.loose).toBeLessThan(STEAL.exposedAt);
    const game = playing(['behind']);
    const p = game.players[0];
    expect(looseFrom(p)).toBe(STEAL.exposedAt);
    // With a defender close it only leaves the hand for good near the floor.
    expect(looseFrom({ ...p, cover: 1 })).toBe(STEAL.guardedAt);
    play(game, 2, undefined, undefined, () => p.flourish === 'behind');
    expect(looseFrom(p)).toBe(FLAIR.kinds.behind.loose);
    // Playing with it stays riskier than a plain dribble, but it is no gift.
    expect(looseFrom({ ...p, cover: 1 })).toBe(STEAL.playingAt);
    expect(STEAL.playingAt).toBeLessThan(STEAL.guardedAt);
  });

  it('stops when somebody gets close, and when the ball is gone', () => {
    const game = playing(['between', 'between', 'between', 'between']);
    const p = game.players[0];
    play(game, 2, undefined, undefined, () => p.flourish === 'between');
    put(game, 1, p.pos.x, p.pos.z - 0.8);
    play(game, 0.8, undefined, () => ({}));
    expect(p.flourish).toBeNull();
    const seen = play(game, 1, () => ({ shoot: true }));
    expect(has(seen, 'dribble')).toBe(false);
    expect(p.routine).toEqual([]);
  });

  it('starts anew after the ball was lost', () => {
    const game = playing(['between', 'behind', 'between']);
    const p = game.players[0];
    play(game, 2, undefined, undefined, () => p.flourish === 'behind' && p.flourishFor > 0.3);
    looseBall(game, [p.pos.x, 0.5, p.pos.z - 0.3], [0, 0, 0], 1);
    play(game, 1, undefined, undefined, () => game.ball.owner === 0);
    expect(game.ball.owner).toBe(0);
    expect(p.flourish).toBeNull();
    expect(p.routine).toEqual([]);
    const seen = play(game, 1, undefined, undefined, () => {
      const lands = game.events.some((e) => e.type === 'dribble');
      if (lands) expect(game.ball.pos.y).toBeLessThan(BALL.radius + 0.06);
      return lands;
    });
    expect(has(seen, 'dribble')).toBe(true);
  });

  it('never makes the ball jump off the floor faster than it came down', () => {
    for (const handle of ['calm', 'showy', 'quick', 'heavy'] as const) {
      for (const moveX of [0, 0.5]) {
        const game = liveGame({ seed: 5, me: [0, 8], foe: [0, 5] });
        const { ball } = game;
        const [p, foe] = game.players;
        p.handle = handle;
        let rises = 0;
        let fast = 0;
        play(game, 14, (_, i) => {
          foe.pos.x = p.pos.x;
          foe.pos.z = p.pos.z - 3;
          // Right off the floor, before a hand has anything to do with it.
          if (p.action === 'free' && !p.holding && i > 120 && p.dribblePhase > 0.48 && p.dribblePhase < 0.6) {
            rises++;
            if (ball.vel.y > p.landed) fast++;
          }
          return { moveX: Math.floor(i / 260) % 2 ? moveX : -moveX };
        });
        expect(rises).toBeGreaterThan(100);
        expect(fast / rises, `${handle} ${moveX}`).toBeLessThan(0.02);
      }
    }
  });

  it('gives a crossover from a standstill the ball where it is, not where it was going', () => {
    for (const kind of ['between', 'behind', 'front'] as const) {
      for (const share of [0.05, 0.2, 0.35]) {
        const game = playing([kind], 0, 2.6);
        const p = game.players[0];
        play(game, 2, undefined, undefined, () => p.flourish === kind && p.flourishFor >= share);
        const from = Math.sign(p.handSide);
        play(game, 0.35, (_, i) => ({ crossover: i < 3 }));
        expect(p.ballHand, `${kind} ${share}`).toBe(-from);
      }
    }
  });

  it('brings the ball around the body into a shot, not through it', () => {
    for (const kind of ['between', 'behind'] as const) {
      for (const share of [0.15, 0.25, 0.35, 0.6]) {
        const game = playing([kind], 0, 3);
        const p = game.players[0];
        play(game, 2, undefined, undefined, () => p.flourish === kind && p.flourishFor >= share);
        let nearest = Infinity;
        play(game, 0.35, () => {
          const { pos } = game.ball;
          if (pos.y > 0.8 && pos.y < 1.4) nearest = Math.min(nearest, flatDistance(pos, p.pos));
          return { shoot: true };
        });
        expect(p.shot).not.toBeNull();
        expect(nearest, `${kind} ${share}`).toBeGreaterThan(0.17);
      }
    }
  });

  it('catches nobody who is in the air', () => {
    const game = playing(['between']);
    const foe = game.players[1];
    expect(caughtBy(foe, 1.5)).toBeGreaterThan(0.3);
    foe.airborne = true;
    expect(caughtBy(foe, 1.5)).toBe(0);
  });
});

describe('the shooting hand', () => {
  const shoots = (hand: 1 | -1, z: number, drive: number): { hand: number; kind: string } => {
    const game = liveGame({ seed: 2, me: [0, z], foe: [-6, 10] });
    const p = game.players[0];
    play(game, 0.5, () => ({ moveZ: -drive }));
    p.ballHand = hand;
    p.handSide = hand;
    play(game, 0.8, () => ({ moveZ: -drive, shoot: true }), undefined, () => p.airborne);
    return { hand: p.ballHand, kind: p.shot?.kind ?? 'none' };
  };

  it('is always the same one for a jump shot, whichever hand had the ball', () => {
    for (const hand of [1, -1] as const) expect(shoots(hand, 6, 0)).toEqual({ hand: 1, kind: 'jumper' });
  });

  it('is the one with the ball close to the hoop', () => {
    for (const hand of [1, -1] as const) expect(shoots(hand, 4.6, 0.9)).toEqual({ hand, kind: 'layup' });
  });
});

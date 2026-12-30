import { describe, expect, it } from 'vitest';
import type { PersonId } from '../src/config.ts';
import { OWN_LEVEL, STEAL } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { ViewBuffer } from '../src/render/view.ts';
import { canReachFor } from '../src/render/guard.ts';
import { holdsOn, looseFrom } from '../src/sim/flair.ts';
import { BODIES } from '../src/sim/body.ts';
import type { Body } from '../src/sim/body.ts';
import type { Game } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import type { PlayerId } from '../src/sim/types.ts';
import { find, has, liveGame, play, put } from './support/court.ts';

/** Somebody dribbles on the spot with a defender in front, who only stands there. */
const dribbles = (offense: PlayerId, seconds: number, seed = 1): Game => {
  const game = liveGame({ seed, offense, me: [0, offense === 0 ? 7.4 : 6.4], foe: [0, offense === 0 ? 6.4 : 7.4] });
  const step = (_: Game, i: number) => ({ moveZ: i < 6 ? 0.5 : 0 });
  play(game, seconds, offense === 0 ? step : undefined, offense === 1 ? step : undefined);
  return game;
};

/** A hand on the ball: the outcome of many, for a dribbler who minds it this much. */
const outcomes = (offense: PlayerId, idle: number): { kept: number; lost: number } => {
  const count = { kept: 0, lost: 0 };
  const thief = (1 - offense) as PlayerId;
  for (let seed = 1; seed <= 120; seed++) {
    const game = dribbles(offense, 0.3, seed);
    const hand = game.players[offense];
    (game as unknown as { keepsFromBall(): null }).keepsFromBall = () => null;
    const reach = (_: Game, i: number) => ({ steal: i === 0 });
    const seen = play(
      game,
      0.4,
      offense === 0 ? undefined : reach,
      offense === 0 ? reach : undefined,
      (_, s) => {
        hand.idle = idle;
        return has(s, 'steal') || has(s, 'touch');
      },
    );
    if (has(seen, 'steal')) count.lost++;
    else if (find(seen, 'touch')?.player === thief) count.kept++;
  }
  return count;
};

describe('a hand on the dribble', () => {
  it('wins the ball from somebody careless, and often only touches it otherwise, for both players alike', () => {
    for (const offense of [0, 1] as const) {
      expect(outcomes(offense, 3).lost).toBeGreaterThan(95);
      const minds = outcomes(offense, 0);
      expect(minds.kept + minds.lost).toBe(120);
      expect(minds.kept).toBeGreaterThan(120 * (STEAL.held - 0.15));
      expect(minds.kept).toBeLessThan(120 * (STEAL.held + 0.15));
    }
  });

  it('is harder to keep away from quick hands, and those are back sooner after a miss', () => {
    const { zlata, lesia } = BODIES;
    expect(zlata.hands).toBeGreaterThan(1.3);
    const game = dribbles(0, 0.3);
    const [me, foe] = game.players;
    const usual = holdsOn(me, foe);
    foe.body = zlata;
    expect(holdsOn(me, foe)).toBeLessThan(usual * 0.8);
    /** From the press until the hand can go out again. */
    const pause = (body: Body): number => {
      const far = dribbles(0, 0.3);
      far.players[1].body = body;
      put(far, 1, 0, 3);
      play(far, 0.1, undefined, (_, i) => ({ steal: i === 0 }));
      return far.players[1].stealCooldown;
    };
    expect(pause(zlata)).toBeLessThan(pause(lesia) - 0.2);
  });

  it('says what made the ball easy to take: running at the thief is one thing, being caught from behind another', () => {
    /** The dribbler, who looks at the hoop, runs with this speed toward it, and the thief stands on that side of them or on the other. */
    const reason = (speed: number, side: 1 | -1): unknown => {
      for (let seed = 1; seed <= 40; seed++) {
        const game = dribbles(0, 0.3, seed);
        (game as unknown as { keepsFromBall(): null }).keepsFromBall = () => null;
        const [me, foe] = game.players;
        const reach = (_: Game, i: number) => ({ steal: i === 0 });
        const seen = play(game, 0.4, undefined, reach, (_, s) => {
          me.vel.x = 0;
          me.vel.z = -speed;
          me.idle = 0;
          put(game, 1, me.pos.x, me.pos.z - side * 0.9);
          foe.facing = side === 1 ? Math.PI : 0;
          return has(s, 'steal') || has(s, 'touch');
        });
        const steal = find(seen, 'steal');
        if (steal) return steal.left;
      }
      return 'never';
    };
    expect(reason(4, 1)).toBe('fast');
    expect(reason(4, -1)).toBe('behind');
    // Backing off with the thief in front is neither.
    expect(reason(-4, 1)).toBeNull();
    expect(reason(0.5, 1)).toBeNull();
  });

  it('makes the dribbler mind the ball for a moment, so reaching again at once is worth little', () => {
    for (const offense of [0, 1] as const) {
      const game = dribbles(offense, 0.6);
      const p = game.players[offense];
      const before = { loose: looseFrom(p), holds: holdsOn(p, game.players[1 - offense]) };
      p.alert = STEAL.alert;
      p.idle = 0;
      play(game, 0.5);
      expect(p.cover).toBeGreaterThan(1.3);
      expect(looseFrom(p)).toBeGreaterThan(before.loose);
      expect(holdsOn(p, game.players[1 - offense])).toBeGreaterThan(before.holds + 0.15);
      // The button does not call for it then.
      if (offense === 1) {
        put(game, 0, p.pos.x, p.pos.z - 0.9);
        const views = new ViewBuffer(game);
        views.capture(game);
        expect(canReachFor(views.sample(1))).toBe(false);
        p.alert = 0;
        views.capture(game);
        views.capture(game);
        expect(canReachFor(views.sample(1))).toBe(true);
      }
    }
  });

  it('is easier to get in when the dribbler stands around, for both players alike', () => {
    for (const offense of [0, 1] as const) {
      const soon = dribbles(offense, 0.8).players[offense];
      const late = dribbles(offense, 2.4).players[offense];
      expect(soon.cover).toBeGreaterThan(0.8);
      expect(late.cover).toBeLessThan(0.45);
      expect(looseFrom(late)).toBeLessThan(looseFrom(soon) - 0.1);
    }
  });
});

describe('a reach that fails', () => {
  const reach = (gap: number, change?: (g: Game) => void) => {
    const game = dribbles(1, 0.6);
    const { x, z } = game.players[1].pos;
    put(game, 0, x, z - gap);
    change?.(game);
    const seen = play(game, 0.5, (_, i) => ({ steal: i === 0 }), undefined, (_, s) => has(s, 'miss'));
    return find(seen, 'miss')?.why;
  };

  it('says what kept it from the ball', () => {
    expect(reach(2.4)).toBe('far');
    const keep = (why: string | null) => (g: Game) => {
      (g as unknown as { keepsFromBall(): string | null }).keepsFromBall = () => why;
    };
    expect(reach(1, keep('body'))).toBe('body');
    expect(reach(1, keep('hand'))).toBe('hand');
    expect(
      reach(1, (g) => {
        keep('hand')(g);
        g.players[1].alert = STEAL.alert;
      }),
    ).toBe('ready');
  });

  it('leaves the arm out for a moment after a touch', () => {
    let found = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const game = dribbles(1, 0.3, seed);
      (game as unknown as { keepsFromBall(): null }).keepsFromBall = () => null;
      const seen = play(game, 0.4, (_, i) => ({ steal: i === 0 }), undefined, (_, s) => has(s, 'touch') || has(s, 'steal'));
      if (!has(seen, 'touch')) continue;
      found++;
      play(game, STEAL.touchTime / 2);
      expect(game.players[0].action).toBe('steal');
      expect(has(play(game, STEAL.touchTime), 'touch')).toBe(false);
      expect(game.players[0].action).toBe('stumble');
    }
    expect(found).toBeGreaterThan(3);
  });
});

describe('an opponent who sees a chance', () => {
  /** So many plays each: with fewer, luck alone moves a share by more than the differences below. */
  const PLAYS = 360;

  /** Share of plays in which the ball is gone within five seconds. */
  const gone = (person: PersonId, moves: boolean, level = OWN_LEVEL[person]): { share: number; left: number } => {
    let lost = 0;
    let left = 0;
    for (let seed = 1; seed <= PLAYS; seed++) {
      // At the top, on both wings and close in: the way around the dribbler is another one everywhere.
      const [x, z] = [[0, 7.9], [5.5, 5], [-5.5, 5], [1, 5]][seed % 4];
      const near = 1 - 1.5 / Math.hypot(x, z);
      const game = liveGame({ seed, me: [x, z], foe: [x * near, z * near], who: ['you', person] });
      const foe = new Opponent(1, tuningOf(person, level), seed);
      const seen = play(
        game,
        5,
        (_, i) => ({ moveZ: i < 6 ? 0.5 : 0, moveX: moves && i >= 6 ? (Math.floor(i / 100) % 2 ? 0.8 : -0.8) : 0 }),
        (g) => foe.update(g),
        (_, s) => has(s, 'steal'),
      );
      const steal = find(seen, 'steal');
      if (steal) lost++;
      if (steal?.left === 'idle') left++;
    }
    return { share: lost / PLAYS, left: left / PLAYS };
  };

  // Ihor does not come out for it.
  it.each(['lesia', 'halyna', 'zlata', 'ostap'] as const)(
    'steps up and takes the ball from somebody who only stands there with it: %s',
    { timeout: 60_000 },
    (level) => {
      const stands = gone(level, false);
      expect(stands.share, level).toBeGreaterThan(0.3);
      expect(stands.left, level).toBeGreaterThan(10 / 90);
      expect(gone(level, true).share, level).toBeLessThan(stands.share - 0.15);
    },
  );

  it('sees it as Tymko, too, but seldom', { timeout: 60_000 }, () => {
    expect(gone('tymko', false).share).toBeGreaterThan(0.08);
  });

  it('does not get worse at that on a higher level', { timeout: 60_000 }, () => {
    for (const person of ['lesia', 'halyna', 'zlata'] as const) {
      const [easy, hard] = [gone(person, false, 'easy').share, gone(person, false, 'hard').share];
      expect(hard, person).toBeGreaterThan(easy - 0.12);
    }
    expect(gone('zlata', false, 'hard').share).toBeGreaterThan(0.45);
  });
});

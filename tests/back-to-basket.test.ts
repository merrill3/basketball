import { describe, expect, it } from 'vitest';
import type { Build, Who } from '../src/config.ts';
import { BUILDS, LEVELS, POST } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { NEIGHBORS } from '../src/people.ts';
import type { Body } from '../src/sim/body.ts';
import { bodyOf } from '../src/sim/body.ts';
import { hoopDistance } from '../src/sim/court.ts';
import type { Game } from '../src/sim/game.ts';
import { exposure } from '../src/sim/hands.ts';
import type { GameEvent } from '../src/sim/types.ts';
import { forwardX, forwardZ } from '../src/sim/vec.ts';
import { scriptedMatch } from '../tools/match.ts';
import { liveGame, play, type Script } from './support/court.ts';

/** Halyna with the way of playing that waits for its step. It is switched off in the game. */
const REVERSE: Build = { ...BUILDS.halyna, posts: true };
const POSTER = bodyOf(REVERSE);

const PUSH: Script = () => ({ moveZ: -0.6 });

/** The neighbor has the ball five meters out, you stand right in front of them. */
const meet = (foe: Who | Body = POSTER, me: Who = 'you'): Game => liveGame({ offense: 1, me: [0, 4], foe: [0, 5], who: [me, foe] });

/** Until they have leaned on you for so many seconds. */
function leanOn(game: Game, seconds: number, me?: Script): GameEvent[] {
  return play(game, 4, me, PUSH, (g) => g.players[1].leaned >= seconds);
}

/** Meters that they get closer in so many seconds with the back turned already. */
function gain(game: Game, seconds: number, me?: Script): number {
  leanOn(game, 0.05, me);
  const from = hoopDistance(game.players[1].pos);
  play(game, seconds, me, PUSH);
  return from - hoopDistance(game.players[1].pos);
}

const chairs = (seen: GameEvent[]): GameEvent[] => seen.filter((e) => e.type === 'stumble' && e.cause === 'chair');

describe('a back to the basket', () => {
  it('is for a build that says so, and nobody in the game has it yet', () => {
    expect(NEIGHBORS.filter((id) => BUILDS[id].posts)).toEqual([]);
    for (const who of ['you', ...NEIGHBORS, POSTER] as const) {
      const game = meet(who);
      let most = 0;
      play(game, 1.5, undefined, PUSH, (g) => {
        most = Math.max(most, g.players[1].post);
        return false;
      });
      expect(most).toBe(who === POSTER ? 1 : 0);
    }
  });

  it('turns away from the hoop, with the ball on the far side of the body', () => {
    const game = meet();
    leanOn(game, 0.3);
    const [me, foe] = game.players;
    // The chest looks away from the defender.
    expect(forwardX(foe.facing) * (me.pos.x - foe.pos.x) + forwardZ(foe.facing) * (me.pos.z - foe.pos.z)).toBeLessThan(-0.5);
    expect(hoopDistance(game.ball.pos)).toBeGreaterThan(hoopDistance(foe.pos) + 0.1);
  });

  it('gains ground with every bounce, and less against a heavy body or one that pushes back', () => {
    const still = gain(meet(), 1.2);
    expect(still).toBeGreaterThan(0.35);
    expect(still).toBeLessThan(1.6);
    expect(gain(meet(POSTER, 'ostap'), 1.2)).toBeLessThan(still * 0.95);
    expect(gain(meet(POSTER, 'lesia'), 1.2)).toBeGreaterThan(still * 1.05);
    expect(gain(meet(), 1.2, () => ({ moveZ: 0.6 }))).toBeLessThan(still);
  });

  it('pushes while the ball goes down, and hardly between two bounces', () => {
    const game = meet();
    leanOn(game, 0.2);
    const steps: { open: number; gone: number }[] = [];
    let z = game.players[0].pos.z;
    play(game, 1.5, undefined, PUSH, (g) => {
      steps.push({ open: exposure(g.players[1]), gone: z - g.players[0].pos.z });
      z = g.players[0].pos.z;
      return false;
    });
    const mean = (of: typeof steps): number => of.reduce((sum, s) => sum + s.gone, 0) / of.length;
    expect(mean(steps.filter((s) => s.open > 0.35 && s.open < 0.65))).toBeGreaterThan(2 * mean(steps.filter((s) => s.open < 0.03)));
  });

  it('ends when they pull the ball back out', () => {
    const game = meet();
    leanOn(game, 0.3);
    play(game, 0.6, undefined, () => ({ moveZ: 1 }));
    expect(game.players[1].post).toBe(0);
  });
});

describe('pulling the chair', () => {
  const away: Script = () => ({ moveZ: -1 });

  it('sits them down when you step away while they push', () => {
    const game = meet();
    leanOn(game, POST.leansAfter + 0.1);
    const seen = play(game, 1, away, PUSH, (_, all) => chairs(all).length > 0);
    expect(chairs(seen)).toHaveLength(1);
    expect(game.players[1].sits).toBe(true);
    // Nobody loses the ball by that alone, and they get up again.
    expect(game.ball.owner).toBe(1);
    play(game, POST.falls + 0.05);
    expect(game.players[1].sits).toBe(false);
    expect(game.players[1].action).toBe('free');
  });

  it('does nothing if they only rest on you, or have just begun', () => {
    const early = meet();
    leanOn(early, 0.05);
    expect(chairs(play(early, 0.35, away, PUSH))).toHaveLength(0);
    const rests = meet();
    leanOn(rests, POST.leansAfter + 0.1);
    expect(chairs(play(rests, 0.8, away))).toHaveLength(0);
  });

  it('does not count when they shove you off themselves', () => {
    const game = meet();
    expect(chairs(play(game, 2.5, undefined, PUSH))).toHaveLength(0);
  });
});

describe('the hook', () => {
  const HOOK_IT: Script = () => ({ moveZ: -0.6, shoot: true });

  it('comes only out of a back to the basket, near the hoop', () => {
    const near = liveGame({ offense: 1, me: [0, 2], foe: [0, 3], who: ['you', POSTER] });
    leanOn(near, 0.1);
    expect(near.finishGives(1)).toBe('hook');
    play(near, 0.4, undefined, HOOK_IT, (g) => g.players[1].shot !== null);
    expect(near.players[1].shot?.form).toBe('hook');
    const open = liveGame({ offense: 1, me: [6, 9], foe: [0, 3], who: ['you', POSTER] });
    expect(open.finishGives(1)).not.toBe('hook');
  });

  it('is what they score with, on every level, and nobody else takes one', { timeout: 60_000 }, () => {
    const hooks = (person: 'halyna' | 'ostap', build: Build, level: (typeof LEVELS)[number]): number => {
      let taken = 0;
      const count = (e: GameEvent): void => {
        if (e.type === 'shot' && e.shot.shooter === 1 && e.shot.form === 'hook') taken++;
      };
      for (let seed = 1; seed <= 6; seed++) scriptedMatch(seed, tuningOf(person, level), undefined, build, count);
      return taken / 6;
    };
    for (const level of LEVELS) expect(hooks('halyna', REVERSE, level), level).toBeGreaterThan(2);
    expect(hooks('ostap', BUILDS.ostap, 'medium')).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import { BUILDS, FINISH, SIM } from '../src/config.ts';
import type { Who } from '../src/config.ts';
import { personFrom } from '../src/people.ts';
import { BODIES, bodyOf, girth, overTheTop, shoveOf } from '../src/sim/body.ts';
import type { Body } from '../src/sim/body.ts';
import { STEP } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { separate, speedOf } from '../src/sim/movement.ts';
import type { PlayerId } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { flatDistance } from '../src/sim/vec.ts';
import { playMatch } from '../tools/match.ts';
import { find, has, liveGame, play, put, shootWith } from './support/court.ts';

const EVERYBODY = Object.keys(BODIES) as Who[];
const { you, tymko, lesia, ostap } = BODIES;
const idle = idleInput();
const rises = (b: Body): number => b.jump ** 2 / (2 * SIM.gravity);

describe('a body', () => {
  it('gets higher and longer with height', () => {
    const tall = bodyOf({ ...BUILDS.you, height: 2.05 });
    const short = bodyOf({ ...BUILDS.you, height: 1.75 });
    for (const what of ['reach', 'release', 'grab', 'poke', 'catches', 'exposed'] as const) {
      expect(tall[what], what).toBeGreaterThan(you[what]);
      expect(short[what], what).toBeLessThan(you[what]);
    }
    expect(tall.reach + rises(tall)).toBeGreaterThan(short.reach + rises(short) + 0.2);
  });

  it('gets stronger with weight, and slower to start, to stop and to leave the ground', () => {
    const heavy = bodyOf({ ...BUILDS.you, mass: 110 });
    const light = bodyOf({ ...BUILDS.you, mass: 70 });
    for (const what of ['sprint', 'start', 'stop', 'dash', 'jump'] as const) {
      expect(heavy[what], what).toBeLessThan(you[what]);
      expect(light[what], what).toBeGreaterThan(you[what]);
    }
    for (const what of ['strength', 'radius', 'effort'] as const) {
      expect(heavy[what], what).toBeGreaterThan(you[what]);
      expect(light[what], what).toBeLessThan(you[what]);
    }
  });

  it('stays within what people are like, for everybody in the game', () => {
    for (const who of EVERYBODY) {
      const b = BODIES[who];
      expect(b.mass / b.height ** 2, `${who}: weight for the height`).toBeGreaterThan(18.5);
      expect(b.mass / b.height ** 2, `${who}: weight for the height`).toBeLessThan(31);
      expect(rises(b), `${who}: jump`).toBeGreaterThan(0.3);
      // The best get about a meter up from a stand.
      expect(rises(b), `${who}: jump`).toBeLessThan(0.95);
      // Fingertips are a hand's length above the palm that is measured here.
      expect(b.reach / b.height, `${who}: reach`).toBeGreaterThan(1.2);
      expect(b.reach / b.height, `${who}: reach`).toBeLessThan(1.36);
      expect(Math.abs(b.sprint / you.sprint - 1), `${who}: speed`).toBeLessThan(0.051);
    }
  });

  it('decides who can dunk, by a margin that nobody has to argue about', () => {
    expect(EVERYBODY.filter((who) => !BODIES[who].dunks)).toEqual(['vasyl', 'lesia', 'halyna', 'zlata']);
    for (const who of EVERYBODY) {
      const touch = BODIES[who].reach + BODIES[who].dunkJump ** 2 / (2 * SIM.gravity);
      expect(Math.abs(touch - FINISH.dunkTouch), who).toBeGreaterThan(0.03);
    }
  });
});

describe('height and weight on the court', () => {
  /** Where a sprint to the side ends up after letting go, and how long it takes to get there. */
  const run = (who: Who): { after: number; stop: number } => {
    const game = liveGame({ offense: 1, me: [-5, 6], foe: [6, 9], who: [who, 'you'] });
    const p = game.players[0];
    play(game, 0.4, () => ({ moveX: 1 }));
    const after = p.pos.x + 5;
    play(game, 0.6, () => ({ moveX: 1 }));
    const from = p.pos.x;
    play(game, 1.2);
    expect(speedOf(p)).toBeLessThan(0.1);
    return { after, stop: p.pos.x - from };
  };

  it('gets a light one going sooner, and lets a heavy one slide on', () => {
    const [quick, usual, heavy] = [run('lesia'), run('you'), run('ostap')];
    expect(quick.after).toBeGreaterThan(usual.after);
    expect(usual.after).toBeGreaterThan(heavy.after);
    expect(quick.stop).toBeLessThan(usual.stop);
    expect(usual.stop).toBeLessThan(heavy.stop);
  });

  /** How far player 1 is moved while both push at each other for a second. */
  const pushed = (me: Who, foe: Who): number => {
    const game = liveGame({ me: [0, 5.5], foe: [0, 4.6], who: [me, foe] });
    const [a, b] = game.players;
    a.wantZ = -2;
    b.wantZ = 2;
    const from = b.pos.z;
    for (let i = 0; i < 120; i++) {
      a.vel.z = Math.max(-2, a.vel.z - 12 * STEP);
      b.vel.z = Math.min(2, b.vel.z + 12 * STEP);
      separate(a, b, 0, STEP);
      a.pos.z += a.vel.z * STEP;
      b.pos.z += b.vel.z * STEP;
    }
    return from - b.pos.z;
  };

  it('lets the stronger one gain ground, slowly', () => {
    const even = pushed('you', 'you');
    expect(Math.abs(even)).toBeLessThan(0.1);
    expect(pushed('ostap', 'you')).toBeGreaterThan(even + 0.1);
    expect(pushed('you', 'ostap')).toBeLessThan(even - 0.1);
    expect(pushed('ostap', 'tymko')).toBeGreaterThan(pushed('ostap', 'you'));
    expect(pushed('ostap', 'tymko')).toBeLessThan(1.5);
  });

  it('moves set feet as well, but only when somebody stronger leans on them, and less', () => {
    const lean = (who: Who): number => {
      const game = liveGame({ offense: 1, me: [0, 5.6], foe: [0, 6.32], who: ['you', who] });
      play(game, 1.5, () => ({}), () => ({ moveZ: -1 }));
      return 5.6 - game.players[0].pos.z;
    };
    expect(lean('ostap')).toBeGreaterThan(0.2);
    expect(lean('ostap')).toBeLessThan(0.45);
    for (const who of ['bot', 'lesia', 'tymko'] as const) expect(lean(who), who).toBeLessThan(0.1);
  });

  it('moves a light one farther with a shoulder than a heavy one', () => {
    expect(shoveOf(ostap, tymko)).toBeGreaterThan(shoveOf(you, tymko));
    expect(shoveOf(you, tymko)).toBeGreaterThan(1);
    expect(shoveOf(you, ostap)).toBeLessThan(1);
    expect(shoveOf(you, you)).toBe(1);
  });

  it('moves even set feet back a step when the one who pushes is much stronger', () => {
    const back = (pusher: Who, pushed: Who): number => {
      const game = liveGame({ me: [0, 7], foe: [0, 6], who: [pusher, pushed] });
      play(game, 0.3, (_, i) => ({ moveZ: i < 5 ? 0.4 : 0 }));
      put(game, 0, 0, 6.7);
      put(game, 1, 0, 6.7 - 0.9 - girth(game.players[0].body, game.players[1].body));
      const from = game.players[1].pos.z;
      const seen = play(game, 0.9, (_, i) => ({ moveZ: -1, crossover: i === 6 }));
      expect(find(seen, 'shoulder')).toMatchObject({ held: true });
      return from - game.players[1].pos.z;
    };
    expect(back('you', 'you')).toBeLessThan(0.08);
    expect(back('ostap', 'you')).toBeGreaterThan(0.2);
    expect(back('you', 'ostap')).toBeLessThan(0.05);
  });

  it('makes a long arm in the face count for more, and a short one for less', () => {
    expect(overTheTop(lesia, ostap)).toBeGreaterThan(overTheTop(you, ostap));
    expect(overTheTop(you, ostap)).toBeGreaterThan(1);
    expect(overTheTop(you, you)).toBe(1);
    expect(overTheTop(you, lesia)).toBeLessThan(1);
    const contest = (shooter: Who, defender: Who): number => {
      const game = liveGame({ me: [0, 5.5], foe: [0, 4.4], who: [shooter, defender] });
      const seen = play(game, 1.2, shootWith(0), undefined, (_, s) => has(s, 'shot'));
      return find(seen, 'shot')!.shot.contest;
    };
    expect(contest('lesia', 'ostap')).toBeGreaterThan(contest('you', 'you'));
    expect(contest('you', 'you')).toBeGreaterThan(contest('ostap', 'lesia'));
  });

  it('takes a hand to a ball that is out of reach for a shorter one', () => {
    const catches = (who: Who, y: number): boolean => {
      const game = liveGame({ me: [0, 5], foe: [6, 9], who: [who, 'you'] });
      const { ball } = game;
      Object.assign(ball, { owner: null, shot: null, lastTouch: 1, freeTime: 1 });
      Object.assign(ball.pos, { x: 0.1, y, z: 5 });
      Object.assign(ball.vel, { x: 0, y: 0, z: 0 });
      game.step([{ ...idle }, { ...idle }]);
      return game.ball.owner === 0;
    };
    const between = (lesia.reach + ostap.reach) / 2;
    expect(catches('ostap', between)).toBe(true);
    expect(catches('lesia', between)).toBe(false);
    expect(catches('lesia', lesia.reach - 0.1)).toBe(true);
  });

  /** A run at an empty hoop, and the button in time. */
  const attack = (who: Who, id: PlayerId = 0): string => {
    const at: [number, number] = [0, 6];
    const far: [number, number] = [6, 9];
    const pair: [Who, Who] = id === 0 ? [who, 'you'] : ['you', who];
    const game = liveGame({ offense: id, me: id === 0 ? at : far, foe: id === 0 ? far : at, who: pair });
    const p = game.players[id];
    put(game, id, 0, 6);
    let promised = false;
    const drive = (): { moveZ: number; sprint: boolean; shoot: boolean } => {
      promised ||= game.shotAhead(id) === 'dunk';
      return { moveZ: -1, sprint: true, shoot: flatDistance(p.pos, { x: 0, y: 0, z: 0 }) < 2.9 };
    };
    const seen = play(game, 2.5, id === 0 ? drive : undefined, id === 1 ? drive : undefined, (_, s) => has(s, 'shot'));
    const kind = find(seen, 'shot')?.shot.kind ?? 'none';
    expect(promised, `${who}: the word on the button`).toBe(kind === 'dunk');
    return kind;
  };

  it('gives a dunk to whoever gets that high, and a layup to whoever does not', () => {
    for (const id of [0, 1] as const) {
      for (const who of ['you', 'tymko', 'ostap'] as const) expect(attack(who, id), who).toBe('dunk');
      expect(attack('lesia', id)).toBe('layup');
    }
  });
});

describe('the neighbors as they are', () => {
  it('are treated the same on both sides of the court', () => {
    const games = 60;
    let wins = 0;
    for (let seed = 0; seed < games; seed++) {
      const swapped = seed % 2 === 1;
      const [a, b] = swapped ? (['ostap', 'lesia'] as const) : (['lesia', 'ostap'] as const);
      const r = playMatch(seed, [new Opponent(0, a, seed * 3 + 1), new Opponent(1, b, seed * 5 + 2)], ((seed >> 1) % 2) as PlayerId, undefined, undefined, undefined, [BODIES[a], BODIES[b]]);
      expect(r.finished).toBe(true);
      if (r.winner === 0) wins++;
    }
    // Everybody plays as many games on this side as on the other one.
    expect(wins / games).toBeGreaterThan(0.3);
    expect(wins / games).toBeLessThan(0.7);
  });

  it('are found again after an update, also by the level that used to be saved', () => {
    expect(personFrom('ostap', null)).toBe('ostap');
    expect(personFrom('tymko', 'hard')).toBe('tymko');
    expect(personFrom(null, 'easy')).toBe('tymko');
    expect(personFrom(null, 'hard')).toBe('ostap');
    expect(personFrom('nobody', null)).toBe('lesia');
  });
});

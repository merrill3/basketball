import { describe, expect, it } from 'vitest';
import { COURT, RULES } from '../src/config.ts';
import { isBeyondArc } from '../src/sim/court.ts';
import { STEP } from '../src/sim/game.ts';
import type { Game } from '../src/sim/game.ts';
import { exposure } from '../src/sim/hands.ts';
import type { GameEvent, PlayerId, ShotFlight } from '../src/sim/types.ts';
import { set } from '../src/sim/vec.ts';
import { find, has, liveGame, looseBall, play, put, shootWith } from './support/court.ts';

/** Puts a shot by `shooter` in the air, straight above the ring. */
function dropIn(game: Game, shooter: PlayerId, value: 1 | 2, legal = true): void {
  const shot: ShotFlight = {
    shooter,
    kind: 'jumper',
    value,
    timing: 'perfect',
    timingError: 0,
    contest: 0,
    pressure: 'open',
    distance: value === 2 ? 7 : 4,
    legal,
    touchedRim: false,
    touchedBoard: false,
    touchedFloor: false,
    blocked: false,
  };
  looseBall(game, [0, 3.7, 0], [0, -1, 0], shooter);
  game.ball.shot = shot;
}

const settled = (_: Game, seen: GameEvent[]): boolean => has(seen, 'score') || has(seen, 'violation');

/** Takes real jump shots from one spot until one goes in, and returns that basket. */
function firstBasketFrom(x: number, z: number) {
  for (let seed = 1; seed < 40; seed++) {
    const game = liveGame({ seed, me: [x, z] });
    const seen = play(game, 4, shootWith(0), undefined, (g, s) => settled(g, s) || has(s, 'rebound'));
    const basket = find(seen, 'score');
    if (basket) return { basket, game };
  }
  throw new Error('no basket in 40 tries');
}

describe('scoring', () => {
  it('gives 1 inside the arc and 2 outside it', () => {
    const inside = firstBasketFrom(0, COURT.arcRadius - 0.35);
    expect(inside.basket.points).toBe(1);
    expect(inside.game.score).toEqual([1, 0]);
    const outside = firstBasketFrom(0, COURT.arcRadius + 0.25);
    expect(outside.basket.points).toBe(2);
    expect(outside.game.score).toEqual([2, 0]);
  });

  it('draws the arc like the painted line, with straight corners', () => {
    expect(isBeyondArc(0, 6.7)).toBe(false);
    expect(isBeyondArc(0, 6.8)).toBe(true);
    expect(isBeyondArc(6.5, 0.5)).toBe(false);
    expect(isBeyondArc(6.7, 0.5)).toBe(true);
    // Under the hoop is never outside, however far behind the ring.
    expect(isBeyondArc(0, -1.5)).toBe(false);
  });

  it('sends the ball to the other player at the top after a basket', () => {
    const game = liveGame({ offense: 0 });
    dropIn(game, 0, 1);
    const seen = play(game, 6, undefined, undefined, (_, s) => has(s, 'live'));
    expect(find(seen, 'score')!.player).toBe(0);
    expect(find(seen, 'check')!.offense).toBe(1);
    expect(game.ball.owner).toBe(1);
    expect(isBeyondArc(game.players[1].pos.x, game.players[1].pos.z)).toBe(true);
    expect(game.players[0].pos.z).toBeLessThan(game.players[1].pos.z);
    expect(game.needsClear).toBe(false);
    expect(game.shotClock).toBe(RULES.shotClock);
  });

  it('counts a basket once', () => {
    const game = liveGame({ offense: 0 });
    dropIn(game, 0, 2);
    const seen = play(game, 1.4);
    expect(seen.filter((e) => e.type === 'score')).toHaveLength(1);
    expect(game.score).toEqual([2, 0]);
    expect(game.stats[0].outsideMade).toBe(1);
  });
});

describe('taking the ball back', () => {
  /** Player 1 misses, player 0 collects the rebound inside the arc. */
  const rebound = (): Game => {
    const game = liveGame({ offense: 1, me: [1, 3], foe: [-5, 8] });
    dropIn(game, 1, 1);
    set(game.ball.pos, 1, 1.8, 3);
    set(game.ball.vel, 0, 0, 0);
    game.ball.shot!.touchedRim = true;
    const seen = play(game, 0.5, undefined, undefined, (_, s) => has(s, 'rebound'));
    expect(find(seen, 'rebound')).toMatchObject({ player: 0, offensive: false });
    return game;
  };

  it('is needed after a defensive rebound, and going past the arc clears it', () => {
    const game = rebound();
    expect(game.offense).toBe(0);
    expect(game.needsClear).toBe(true);
    const seen = play(game, 3, () => ({ moveZ: 1 }), undefined, (_, s) => has(s, 'cleared'));
    expect(has(seen, 'cleared')).toBe(true);
    expect(game.needsClear).toBe(false);
    expect(isBeyondArc(game.players[0].pos.x, game.players[0].pos.z)).toBe(true);
  });

  it('cancels a basket scored before that and gives the ball away', () => {
    for (let seed = 0; seed < 5; seed++) {
      const game = rebound();
      play(game, 0.4);
      const seen = play(game, 4, shootWith(0), undefined, (g, s) => settled(g, s) || g.phase !== 'live');
      const call = find(seen, 'violation');
      expect(has(seen, 'score')).toBe(false);
      if (!call) continue;
      expect(call).toMatchObject({ player: 0, kind: 'notCleared' });
      expect(game.score).toEqual([0, 0]);
      const next = play(game, 5, undefined, undefined, (_, s) => has(s, 'live'));
      expect(find(next, 'live')!.offense).toBe(1);
      return;
    }
    throw new Error('the shot never went in');
  });

  it('is needed after a steal, but not when the dribbler gets a poked ball back', () => {
    const outcomes = new Set<string>();
    for (let seed = 1; seed < 60 && outcomes.size < 3; seed++) {
      const game = liveGame({ seed, offense: 1, me: [0.35, 6], foe: [0, 6.9] });
      const reach = play(
        game,
        1,
        (g) => ({ steal: exposure(g.players[1]) > 0.5 }),
        undefined,
        (_, s) => has(s, 'steal'),
      );
      expect(has(reach, 'steal')).toBe(true);
      const clean = game.ball.owner === 0;
      const chaser = (seed % 2) as PlayerId;
      for (let i = 0; i < 240 && game.ball.owner === null; i++) {
        put(game, chaser, game.ball.pos.x, game.ball.pos.z);
        play(game, STEP);
      }
      const kept = game.ball.owner === 1;
      expect(game.offense).toBe(kept ? 1 : 0);
      expect(game.needsClear).toBe(!kept);
      expect(game.stats[0].steals).toBe(kept ? 0 : 1);
      expect(game.stats[1].turnovers).toBe(kept ? 0 : 1);
      outcomes.add(clean ? 'clean' : kept ? 'got it back' : 'poked away');
    }
    expect([...outcomes].sort()).toEqual(['clean', 'got it back', 'poked away']);
  });

  it('is not needed after an offensive rebound', () => {
    const game = liveGame({ offense: 0, me: [1, 3], foe: [-5, 8] });
    dropIn(game, 0, 1);
    set(game.ball.pos, 1, 1.8, 3);
    set(game.ball.vel, 0, 0, 0);
    game.ball.shot!.touchedRim = true;
    const seen = play(game, 0.5, undefined, undefined, (_, s) => has(s, 'rebound'));
    expect(find(seen, 'rebound')!.offensive).toBe(true);
    expect(game.needsClear).toBe(false);
  });
});

describe('shot clock', () => {
  it('turns the ball over after 14 seconds', () => {
    const game = liveGame({ offense: 0 });
    let elapsed = 0;
    const seen = play(game, 20, undefined, undefined, (_, s) => {
      elapsed += STEP;
      return has(s, 'violation');
    });
    expect(find(seen, 'violation')).toMatchObject({ player: 0, kind: 'shotClock' });
    expect(elapsed).toBeCloseTo(RULES.shotClock, 1);
    const next = play(game, 5, undefined, undefined, (_, s) => has(s, 'live'));
    expect(find(next, 'live')!.offense).toBe(1);
    expect(game.score).toEqual([0, 0]);
  });

  it('does not count a shot let go after the whistle', () => {
    const game = liveGame({ me: [0, 5] });
    game.shotClock = 0.3;
    const seen = play(game, 1.1, () => ({ shoot: true }));
    expect(find(seen, 'violation')).toMatchObject({ player: 0, kind: 'shotClock' });
    expect(has(seen, 'jump')).toBe(true);
    expect(game.ball.owner).toBe(null);
    expect(has(seen, 'shot')).toBe(false);
    expect(game.stats[0].insideTaken).toBe(0);
  });

  it('lets a shot that is already in the air count', () => {
    const game = liveGame({ offense: 0 });
    game.shotClock = 0.05;
    dropIn(game, 0, 1);
    set(game.ball.pos, 0, 5, 0);
    set(game.ball.vel, 0, 0, 0);
    const seen = play(game, 3, undefined, undefined, settled);
    expect(find(seen, 'score')?.points).toBe(1);
  });

  it('starts again after a rebound off the ring, but not after an air ball', () => {
    for (const rim of [true, false]) {
      const game = liveGame({ offense: 0, me: [1, 3] });
      game.shotClock = 5;
      dropIn(game, 0, 1);
      set(game.ball.pos, 1, 1.8, 3);
      set(game.ball.vel, 0, 0, 0);
      game.ball.shot!.touchedRim = rim;
      game.ball.shot!.touchedFloor = true;
      play(game, 0.5, undefined, undefined, (_, s) => has(s, 'rebound'));
      if (rim) expect(game.shotClock).toBeGreaterThan(13.9);
      else expect(game.shotClock).toBeLessThanOrEqual(5);
    }
  });

  it('starts again when the other side wins the ball', () => {
    const game = liveGame({ offense: 1, me: [1, 3], foe: [-5, 8] });
    game.shotClock = 3;
    looseBall(game, [1, 1, 3], [0, 0, 0], 1);
    play(game, 0.3, undefined, undefined, (_, s) => has(s, 'pickup'));
    expect(game.ball.owner).toBe(0);
    expect(game.shotClock).toBeGreaterThan(13.9);
  });
});

describe('out of bounds', () => {
  it('is called on a dribbler who crosses any line', () => {
    const lines: [string, [number, number], { moveX?: number; moveZ?: number }][] = [
      ['left sideline', [-6.5, 5], { moveX: -1 }],
      ['right sideline', [6.5, 5], { moveX: 1 }],
      ['baseline', [4, -0.8], { moveZ: -1 }],
      ['far line', [2, 10.2], { moveZ: 1 }],
    ];
    for (const [name, spot, input] of lines) {
      const game = liveGame({ offense: 0, me: spot, foe: [0, 4] });
      const seen = play(game, 2, () => input, undefined, (_, s) => has(s, 'violation'));
      expect(find(seen, 'violation'), name).toMatchObject({ player: 0, kind: 'outOfBounds' });
      const next = play(game, 5, undefined, undefined, (_, s) => has(s, 'live'));
      expect(find(next, 'live')!.offense, name).toBe(1);
    }
  });

  it('goes against whoever touched a loose ball last', () => {
    for (const last of [0, 1] as const) {
      const game = liveGame({ offense: 0, me: [-6, 9], foe: [-6, 2] });
      looseBall(game, [6.8, 1, 5], [4, 1, 0], last);
      const seen = play(game, 2, undefined, undefined, (_, s) => has(s, 'violation'));
      expect(find(seen, 'violation')).toMatchObject({ player: last, kind: 'outOfBounds' });
      const next = play(game, 5, undefined, undefined, (_, s) => has(s, 'live'));
      expect(find(next, 'live')!.offense).toBe(last === 0 ? 1 : 0);
    }
  });

  it('is a turnover for a lost dribble, but not for a shot that bounces out', () => {
    const lost = liveGame({ me: [0, 7.7] });
    looseBall(lost, [COURT.halfWidth + 0.5, 0.4, 5], [2, 0, 0], 0);
    expect(find(play(lost, 1), 'violation')).toMatchObject({ player: 0, kind: 'outOfBounds' });
    expect(lost.stats[0].turnovers).toBe(1);

    const missed = liveGame({ me: [0, 7.7] });
    dropIn(missed, 0, 1);
    set(missed.ball.pos, COURT.halfWidth + 0.5, 0.4, 5);
    set(missed.ball.vel, 2, 0, 0);
    expect(find(play(missed, 1), 'violation')).toMatchObject({ player: 0, kind: 'outOfBounds' });
    expect(missed.stats[0].turnovers).toBe(0);
  });

  it('only counts once the ball lands, not while it is over the line', () => {
    const game = liveGame({ offense: 0, me: [-6, 9], foe: [-6, 2] });
    looseBall(game, [7.8, 3, 5], [-3, 1, 0], 0);
    const seen = play(game, 0.6);
    expect(has(seen, 'violation')).toBe(false);
  });

  it('lets a player without the ball step out', () => {
    const game = liveGame({ offense: 1, me: [6.8, 5], foe: [0, 8] });
    const seen = play(game, 1, () => ({ moveX: 1 }));
    expect(game.players[0].pos.x).toBeGreaterThan(COURT.halfWidth);
    expect(has(seen, 'violation')).toBe(false);
  });
});

describe('winning', () => {
  const after = (score: [number, number], scorer: PlayerId, value: 1 | 2) => {
    const game = liveGame({ offense: scorer });
    game.score[0] = score[0];
    game.score[1] = score[1];
    dropIn(game, scorer, value);
    const seen = play(game, 6, undefined, undefined, (_, s) => has(s, 'over') || has(s, 'live'));
    return { game, over: find(seen, 'over') };
  };

  it('takes 11 points', () => {
    expect(after([9, 4], 0, 1).over).toBeUndefined();
    expect(after([10, 4], 0, 1).over?.winner).toBe(0);
    expect(after([4, 10], 1, 1).over?.winner).toBe(1);
    // A two can jump past 11.
    const jump = after([10, 8], 0, 2);
    expect(jump.over?.winner).toBe(0);
    expect(jump.game.score).toEqual([12, 8]);
  });

  it('takes a lead of 2', () => {
    expect(after([10, 10], 0, 1).over).toBeUndefined();
    expect(after([11, 10], 1, 1).over).toBeUndefined();
    expect(after([11, 10], 0, 1).over?.winner).toBe(0);
    expect(after([10, 10], 1, 2).over?.winner).toBe(1);
    expect(after([14, 14], 0, 1).over).toBeUndefined();
    expect(after([15, 14], 0, 1).over?.winner).toBe(0);
  });

  it('stops play for good', () => {
    const { game } = after([10, 4], 0, 1);
    expect(game.phase).toBe('over');
    dropIn(game, 1, 2);
    const seen = play(game, 3, () => ({ shoot: true, moveX: 1 }));
    expect(game.score).toEqual([11, 4]);
    expect(has(seen, 'check')).toBe(false);
  });
});

describe('the game as a whole', () => {
  it('replays exactly from the same seed and inputs', () => {
    const run = (): string => {
      const game = liveGame({ seed: 77 });
      play(
        game,
        12,
        (_, i) => ({ moveX: Math.sin(i / 60), moveZ: -Math.cos(i / 90), shoot: i % 200 > 150, sprint: i % 400 > 250 }),
        (_, i) => ({ moveX: Math.cos(i / 80), moveZ: Math.sin(i / 50), steal: i % 300 === 9, shoot: i % 170 > 160 }),
      );
      return JSON.stringify([game.players, game.ball, game.score, game.time]);
    };
    expect(run()).toBe(run());
  });

  it('waits on the marks until it is told to begin', async () => {
    const { Game } = await import('../src/sim/game.ts');
    const { idleInput } = await import('../src/sim/types.ts');
    const game = new Game({ seed: 1, waitForStart: true });
    for (let i = 0; i < 120 * 5; i++) game.step([idleInput(), idleInput()]);
    expect(game.phase).toBe('check');
    game.begin();
    for (let i = 0; i < 120 * 2; i++) game.step([idleInput(), idleInput()]);
    expect(game.phase).toBe('live');
  });

  it('restarts play when nobody goes for a loose ball', () => {
    const game = liveGame({ offense: 0, me: [-6, 9], foe: [6, 9] });
    looseBall(game, [0, 1, 2], [0, 0, 0], 0);
    const seen = play(game, RULES.deadBallTime + 4, undefined, undefined, (_, s) => has(s, 'live'));
    expect(find(seen, 'live')!.offense).toBe(0);
  });
});

describe('separation of logic and graphics', () => {
  it('keeps drawing code and browser objects out of the simulation', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    for (const file of readdirSync('src/sim')) {
      const code = readFileSync(`src/sim/${file}`, 'utf8');
      expect(code, file).not.toMatch(/from 'three|\/render\/|\/ui\/|\/audio\//);
      expect(code, file).not.toMatch(/\b(document|window|performance|Date\.now|Math\.random)\b/);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { BALL, HAND_MOVES, HESITATION, SPIN, STEP_BACK } from '../src/config.ts';
import type { Game } from '../src/sim/game.ts';
import { STEP } from '../src/sim/game.ts';
import { exposure } from '../src/sim/hands.ts';
import { speedOf } from '../src/sim/movement.ts';
import type { GameEvent, HandMove, PlayerInput } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { flatDistance, forwardX, forwardZ } from '../src/sim/vec.ts';
import { liveGame, put } from './support/court.ts';

type Keys = Partial<PlayerInput>;

/** Plays on with the given keys and returns what happened. */
function play(game: Game, seconds: number, mine: (i: number) => Keys, theirs: (i: number) => Keys = () => ({})): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let i = 0; i < seconds / STEP; i++) {
    game.step([{ ...idleInput(), ...mine(i) }, { ...idleInput(), ...theirs(i) }]);
    seen.push(...game.events);
  }
  return seen;
}

const said = (keys: Keys, me: [number, number], foe: [number, number], after = 2): HandMove => {
  const game = liveGame({ me, foe });
  play(game, after * STEP, () => keys);
  return game.handMove(0);
};
const did = (events: GameEvent[]): string[] => events.flatMap((e) => (e.type === 'move' ? [e.move] : e.type === 'crossover' ? ['cross'] : []));

describe('the stick picks the move of the hands', () => {
  it('and the button says which one it will be', () => {
    expect(said({ moveZ: -1 }, [0, 6], [0, 4.5])).toBe('spin');
    expect(said({ moveZ: 1 }, [0, 6], [0, 4.5])).toBe('stepBack');
    expect(said({ moveX: 1 }, [0, 6], [0, 4.5])).toBe('cross');
    expect(said({}, [0, 6], [0, 4.5])).toBe('cross');
    // Nobody there to roll around.
    expect(said({ moveZ: -1 }, [0, 6], [-5, 8])).toBe('cross');
  });

  it('is what then happens, from anywhere and in any direction', () => {
    for (let a = 0; a < Math.PI * 2; a += 0.3) {
      for (const gap of [1.1, 1.5, 2.2, 2.8]) {
        const keys = { moveX: Math.sin(a), moveZ: Math.cos(a) };
        const pressed = (press: number): [Game, GameEvent[]] => {
          const game = liveGame({ me: [1, 6], foe: [1, 6 - gap] });
          return [game, play(game, 12 * STEP, (i) => ({ ...keys, crossover: i === press }))];
        };
        expect(did(pressed(11)[1]), `${a} ${gap}`).toEqual([pressed(-1)[0].pressGives(0)]);
      }
    }
  });

  it('keeps a promised spin for as long as a thumb needs, and is a shoulder only after that', () => {
    const lean = (wait: number): GameEvent[] => {
      const game = liveGame({ me: [0, 6], foe: [0, 4.6] });
      return play(game, wait + 0.15, (i) => ({ moveZ: -1, crossover: i === Math.round(wait / STEP) }));
    };
    for (const wait of [0.05, 0.15, 0.25, 0.35]) expect(did(lean(wait)), `${wait}`).toEqual(['spin']);
    const late = lean(0.7);
    expect(did(late)).toEqual([]);
    expect(late.some((e) => e.type === 'shoulder')).toBe(true);
  });

  it('gives what the button just said if only the players moved, and what the thumb just asked for if it moved', () => {
    const game = liveGame({ me: [-5, 3], foe: [-5, 5] });
    play(game, 0.3, () => ({ moveX: 1 }));
    expect(game.handMove(0)).toBe('cross');
    put(game, 1, game.players[0].pos.x + 1.4, game.players[0].pos.z - 0.2);
    play(game, 2 * STEP, () => ({ moveX: 1 }));
    expect(game.handMove(0)).toBe('spin');
    expect(game.pressGives(0)).toBe('cross');
    play(game, 2 * STEP, () => ({ moveX: -1 }));
    expect(game.pressGives(0)).toBe(game.handMove(0));
  });

  it('stays up long enough to be read', () => {
    // Runs up to a defender who then steps back and to the side: without a rest the button would say something else each time.
    const game = liveGame({ me: [0, 9], foe: [0, 6.4] });
    const words: [HandMove, number][] = [];
    for (let i = 0; i < 2 / STEP; i++) {
      const far = Math.floor(i / 9) % 2 ? 2.1 : 1.5;
      put(game, 1, 0, Math.max(1.6, game.players[0].pos.z - far));
      play(game, STEP, () => ({ moveZ: -0.4 }));
      const now = game.handMove(0);
      if (words.at(-1)?.[0] === now) words.at(-1)![1] += STEP;
      else words.push([now, STEP]);
    }
    expect(words.length).toBeGreaterThan(2);
    for (const [word, seconds] of words.slice(0, -1)) expect(seconds, word).toBeGreaterThan(HAND_MOVES.stays - 0.02);
  });

  it('gives the spin you could read, even if it turned into a shoulder just now', () => {
    const lean = (wait: number): string[] => {
      const game = liveGame({ me: [0, 6], foe: [0, 4.6] });
      let changed = -1;
      return play(game, 1.5, (i) => {
        if (changed < 0 && game.handMove(0) === 'shoulder') changed = i;
        return { moveZ: -1, crossover: changed >= 0 && i === changed + Math.round(wait / STEP) };
      }).flatMap((e) => (e.type === 'move' ? [e.move] : e.type === 'shoulder' ? ['shoulder'] : []));
    };
    expect(lean(0)).toEqual(['spin']);
    expect(lean(HAND_MOVES.grace / 2)).toEqual(['spin']);
    expect(lean(HAND_MOVES.grace + 0.05)).toEqual(['shoulder']);
  });

  it('starts anew after a fake', () => {
    // Run, let go, fake, and then the small button: nothing on the stick is a crossover.
    for (let press = 1.06; press < 1.4; press += 0.04) {
      const game = liveGame({ me: [0, 10], foe: [-6, 9] });
      const seen = play(game, press + 0.1, (i) => {
        const t = i * STEP;
        return { moveZ: t < 0.62 ? -1 : 0, sprint: true, shoot: t > 0.7 && t < 0.76, crossover: i === Math.round(press / STEP) };
      });
      expect(seen.some((e) => e.type === 'fake')).toBe(true);
      expect(did(seen), `${press}`).toEqual(['cross']);
    }
  });

  it('stays a shoulder long enough for a thumb once the button says so', () => {
    for (const [x, z] of [[0.7, -0.7], [1, 0], [0, 0]]) {
      const game = liveGame({ me: [0, 6], foe: [0, 4.8] });
      let since = -1;
      const seen = play(game, 1.4, (i) => {
        if (since < 0 && game.handMove(0) === 'shoulder') since = i;
        const after = since < 0 ? 0 : (i - since) * STEP;
        return { moveX: after > 0.02 ? x : 0, moveZ: after > 0.02 ? z : -1, crossover: since >= 0 && i === since + 30 };
      });
      if (x === 0) expect(seen.some((e) => e.type === 'shoulder')).toBe(true);
      expect(since).toBeGreaterThan(0);
    }
  });

  it('is ready again soon after a hesitation that ended early', () => {
    const game = liveGame({ me: [0, 10.4], foe: [-6, 9] });
    const seen = play(game, 1.7, (i) => {
      const t = i * STEP;
      return { moveZ: t < 0.6 || t > 0.8 ? -1 : 0, sprint: true, crossover: i === 75 || i === Math.round(1.34 / STEP) };
    });
    expect(did(seen)).toEqual(['hesitation', 'cross']);
  });

  it('is no step back for somebody who has long been running away', () => {
    const game = liveGame({ me: [0, 3], foe: [0, 1.6] });
    play(game, STEP_BACK.within + 0.15, () => ({ moveZ: 1 }));
    expect(game.handMove(0)).toBe('cross');
  });
});

describe('a spin', () => {
  it('goes all the way around, even after running away from the hoop', () => {
    for (const lean of [-0.4, 0.4]) {
      const game = liveGame({ me: [0, 6], foe: [0, 4.5] });
      const me = game.players[0];
      me.facing -= Math.sign(lean) * 2.6;
      const press = { moveZ: -1, moveX: lean, crossover: true };
      const seen = play(game, 2 * STEP, () => press);
      expect(did(seen)).toEqual(['spin']);
      expect(Math.abs(me.spinBy)).toBeGreaterThan(2 * Math.PI);
    }
  });

  it('turns the back to the defender, keeps the ball away from them and ends past them', () => {
    const game = liveGame({ me: [0, 6], foe: [0, 4.6] });
    const [me, foe] = game.players;
    let back = 1;
    let shield = 0;
    let n = 0;
    play(game, 0.12, () => ({ moveZ: -0.3 }));
    play(game, SPIN.time + 0.35, (i) => {
      if (me.action === 'spin' && me.actionTime / SPIN.time > 0.3 && me.actionTime / SPIN.time < 0.6) {
        const gap = Math.max(0.01, flatDistance(me.pos, foe.pos));
        back = Math.min(back, (forwardX(me.facing) * (foe.pos.x - me.pos.x) + forwardZ(me.facing) * (foe.pos.z - me.pos.z)) / gap);
        shield += flatDistance(game.ball.pos, foe.pos) > gap ? 1 : 0;
        n++;
      }
      return { moveZ: -1, crossover: i === 0 };
    });
    expect(n).toBeGreaterThan(5);
    expect(back).toBeLessThan(-0.5);
    expect(shield / n).toBeGreaterThan(0.8);
    expect(me.pos.z).toBeLessThan(foe.pos.z + 0.3);
    expect(game.ball.owner).toBe(0);
  });

  it('goes to the side the stick leans to, and the ball ends up in that hand', () => {
    for (const side of [1, -1] as const) {
      const game = liveGame({ me: [0, 6], foe: [0, 4.6] });
      play(game, 0.5, (i) => ({ moveX: 0.45 * side, moveZ: -0.89, crossover: i === 1 }));
      expect(Math.sign(game.players[0].pos.x)).toBe(side);
      expect(game.players[0].ballHand).toBe(side);
    }
  });

  it('never leaves the court', () => {
    for (let x = 5; x < 7.1; x += 0.15) {
      for (const lean of [-0.4, 0, 0.4]) {
        const game = liveGame({ me: [x, 5], foe: [x * 0.78, 3.95] });
        const d = Math.hypot(x, 5);
        const seen = play(game, SPIN.time + 0.1, (i) => ({
          moveX: i < 4 ? -x / d + lean : 0,
          moveZ: i < 4 ? -5 / d : 0,
          crossover: i === 1,
        }));
        expect(seen.some((e) => e.type === 'violation'), `${x} ${lean}`).toBe(false);
      }
    }
  });
});

describe('a step back', () => {
  const keys = (i: number): Keys => ({ moveZ: 1, crossover: i === 1, shoot: i > 30 && i < 80 });

  it('makes room and flows into a shot with the feet set', () => {
    const game = liveGame({ me: [0, 5.6], foe: [0, 4.6] });
    const seen = play(game, 1.2, keys);
    const shot = seen.find((e) => e.type === 'shot');
    expect(did(seen)).toEqual(['stepBack']);
    expect(game.players[0].pos.z).toBeGreaterThan(6.4);
    expect(shot?.type === 'shot' && shot.shot.run).toBeLessThan(0.3);
  });

  it('trips a defender who keeps backing up', () => {
    const game = liveGame({ me: [0, 6], foe: [0, 4.9] });
    const seen = play(game, 0.8, keys, () => ({ moveZ: -1, sprint: true }));
    expect(seen.some((e) => e.type === 'stumble' && e.player === 1)).toBe(true);
  });

  it('stops in front of a line', () => {
    for (let x = 5; x < 7; x += 0.2) {
      const game = liveGame({ me: [x, 5], foe: [x - 1.1, 4.4] });
      const seen = play(game, STEP_BACK.time, (i) => ({ moveX: i < 5 ? 1 : 0, crossover: i === 1 }));
      expect(did(seen)).toEqual(['stepBack']);
      expect(seen.some((e) => e.type === 'violation'), `${x}`).toBe(false);
    }
  });
});

describe('a hesitation', () => {
  const run = 72;
  const keys =
    (rest: number) =>
    (i: number): Keys =>
      i < run ? { moveZ: -1, sprint: true } : i < run + rest ? { crossover: i === run + 2 } : { moveZ: -1, sprint: true };

  it('slows down, and then starts faster than a dribbler who really stopped', () => {
    const game = liveGame({ me: [0, 10], foe: [-6, 9] });
    let slowest = Infinity;
    const seen = play(game, (run + 36) * STEP, (i) => {
      if (i > run) slowest = Math.min(slowest, speedOf(game.players[0]));
      return keys(36)(i);
    });
    expect(did(seen)).toEqual(['hesitation']);
    expect(slowest).toBeLessThan(3);
    play(game, 0.3, () => ({ moveZ: -1, sprint: true }));
    const plain = liveGame({ me: [0, 10], foe: [-6, 9] });
    play(plain, (run + 36) * STEP, (i) => (i < run ? { moveZ: -1, sprint: true } : {}));
    play(plain, 0.3, () => ({ moveZ: -1, sprint: true }));
    expect(speedOf(game.players[0])).toBeGreaterThan(speedOf(plain.players[0]) + 0.3);
  });

  it('ends by itself, and right away in a shot', () => {
    const game = liveGame({ me: [0, 10], foe: [-6, 9] });
    play(game, run * STEP + HESITATION.most + 0.1, keys(500));
    expect(game.players[0].action).toBe('free');
    const other = liveGame({ me: [0, 10], foe: [-6, 9] });
    const seen = play(other, run * STEP + 0.5, (i) => ({ ...keys(500)(i), shoot: i > run + 10 }));
    expect(did(seen)).toEqual(['hesitation']);
    expect(['gather', 'shoot']).toContain(other.players[0].action);
  });
});

describe('the ball at the start of a move', () => {
  const spin = { at: [0, 6], foe: [0, 4.6], before: {}, push: { moveZ: -1 } };
  const stepBack = { at: [0, 6], foe: [0, 4.6], before: {}, push: { moveZ: 1 } };
  const hesitation = { at: [0, 10.4], foe: [-6, 9], before: { moveZ: -1, sprint: true }, push: {} };

  it.each([
    ['spin', spin],
    ['stepBack', stepBack],
    ['hesitation', hesitation],
  ] as const)('goes on with its bounce in a %s, and does not jump into the hand', (move, { at, foe, before, push }) => {
    let falling = 0;
    let rising = 0;
    for (let press = 60; press < 130; press += 3) {
      const game = liveGame({ me: [at[0], at[1]], foe: [foe[0], foe[1]] });
      const { ball } = game;
      const me = game.players[0];
      play(game, press * STEP, (i) => (i < 4 && move !== 'hesitation' ? { moveZ: -0.3 } : before));
      play(game, 2 * STEP, () => push);
      const out = exposure(me);
      const falls = ball.vel.y < 0;
      if (me.dribblePhase === 0 || out < 0.35 || out > 0.9) continue;
      const seen = play(game, STEP, () => ({ ...push, crossover: true }));
      expect(did(seen), `${press}`).toEqual([move]);
      if (falls) falling++;
      else rising++;
      let landed = !falls;
      for (let i = 0; i < 40 && me.action === move; i++) {
        if (ball.pos.y < BALL.radius + 0.05) landed = true;
        // It was pulled up at 7 to 12 meters per second before, from anywhere.
        else if (!landed) expect(ball.vel.y, `${press} ${i}`).toBeLessThan(0.3);
        if (me.actionTime < (me.bounceLeft?.handIn ?? 0)) expect(ball.vel.y, `${press} ${i}`).toBeLessThan(6.5);
        play(game, STEP, () => push);
      }
      expect(landed, `${press}`).toBe(true);
    }
    expect(falling).toBeGreaterThan(1);
    expect(rising).toBeGreaterThan(1);
  });
});

describe('a thumb that sweeps to the other side', () => {
  it('passes the middle on its way, and still gets the crossover', () => {
    for (const middle of [0, 1, 3, 10]) {
      for (const wait of [0.02, 0.1, 0.3, 0.5]) {
        const game = liveGame({ me: [-3, 8], foe: [-1.4, 5.6] });
        const at = 60 + middle + Math.round(wait / STEP);
        const seen = play(game, 1.4, (i) => ({ moveX: i < 60 ? 1 : i < 60 + middle ? 0 : -1, crossover: i >= at && i < at + 3 }));
        expect(did(seen), `${middle} steps in the middle, ${wait} s later`).toEqual(['cross']);
      }
    }
  });
});

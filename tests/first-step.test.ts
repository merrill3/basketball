import { describe, expect, it } from 'vitest';
import type { PersonId } from '../src/config.ts';
import { FIRST_STEP, OPPONENT } from '../src/config.ts';
import { STEP } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import type { PlayerId, PlayerInput } from '../src/sim/types.ts';
import type { Setup } from './support/court.ts';
import { find, liveGame, play } from './support/court.ts';

/** Dribbles in front of the defender for a moment, on the spot. */
function facing(setup: Setup = {}) {
  const game = liveGame({ me: [0, 7], foe: [0, 5.2], ...setup });
  const id = setup.offense ?? 0;
  const touch = (_: unknown, i: number): Partial<PlayerInput> => ({ moveZ: i < 5 ? 0.4 : 0 });
  play(game, 0.6, id === 0 ? touch : undefined, id === 0 ? undefined : touch);
  return game;
}

describe('the first step', () => {
  const steps = (input: Partial<PlayerInput>, setup?: Setup): number => {
    const game = facing(setup);
    play(game, 0.3, () => input);
    return game.players[0].steps;
  };

  it('is a firm push to the side, out of a slow dribble, with a defender near', () => {
    expect(steps({ moveX: 1 })).toBe(1);
    expect(steps({ moveX: -0.8, moveZ: -0.5 })).toBe(1);
    expect(steps({ moveX: 0.5 })).toBe(0);
    expect(steps({ moveZ: -1 })).toBe(0);
    expect(steps({ moveZ: 1 })).toBe(0);
    expect(steps({ moveX: 1 }, { foe: [0, 3.5] })).toBe(0);
  });

  it('is one as well out of a slow walk to that side, and with a thumb that takes its time', () => {
    const walks = facing();
    play(walks, 0.4, () => ({ moveX: 0.25 }));
    play(walks, 0.2, () => ({ moveX: 1 }));
    expect(walks.players[0].steps).toBe(1);
    const slow = facing();
    play(slow, 0.4, (_, i) => ({ moveX: Math.min(1, (i * STEP) / 0.3) }));
    expect(slow.players[0].steps).toBe(1);
  });

  it('is none for somebody who runs already, or holds the stick there anyway', () => {
    const game = facing();
    play(game, 1.6, () => ({ moveX: 1 }));
    expect(game.players[0].steps).toBe(1);
    play(game, 0.3, () => ({ moveX: 0.4, moveZ: 1 }));
    expect(game.players[0].steps).toBe(1);
  });

  it('looks the same whether it is meant or not, until the press', () => {
    const real = facing();
    const fake = facing();
    for (let i = 0; i < 0.25 / STEP; i++) {
      play(real, STEP, () => ({ moveX: 1 }));
      play(fake, STEP, () => ({ moveX: 1 }));
      expect(fake.players[0]).toEqual(real.players[0]);
    }
    expect(real.players[0].firstStep).toBe(1);
    play(fake, STEP, () => ({ moveX: 1, crossover: true }));
    expect(fake.players[0].action).toBe('crossover');
  });

  it('never jumps, and ends in the middle, however it ends', () => {
    const ends: Record<string, (i: number) => Partial<PlayerInput>> = {
      goesOn: () => ({ moveX: 1 }),
      letsGo: (i) => ({ moveX: i < 20 ? 1 : 0 }),
      crosses: (i) => ({ moveX: i < 40 ? 1 : 0, crossover: i === 24 }),
      shoots: (i) => ({ moveX: i < 20 ? 1 : 0, shoot: i > 24 }),
      turns: (i) => ({ moveX: i < 20 ? 1 : -1 }),
    };
    for (const [how, input] of Object.entries(ends)) {
      const game = facing();
      const [p] = game.players;
      let before = 0;
      let least = 0;
      let most = 0;
      play(game, 1.4, (_, i) => input(i), undefined, () => {
        expect(Math.abs(p.firstStep - before), how).toBeLessThan((STEP / FIRST_STEP.turns) * 1.3);
        before = p.firstStep;
        least = Math.min(least, before);
        most = Math.max(most, before);
        return false;
      });
      expect(most, how).toBeGreaterThan(0.9);
      expect(before, how).toBe(0);
      // Only the crossover carries the body over to the other side.
      if (how === 'crosses') expect(least).toBeCloseTo(-FIRST_STEP.over, 1);
      else expect(least, how).toBe(0);
    }
  });
});

describe('Cross after a push to the side', () => {
  it('cuts the other way, at once, however soon it comes and whoever does it', () => {
    for (const offense of [0, 1] as PlayerId[]) {
      for (const side of [1, -1]) {
        for (const wait of [0, 0.03, 0.08, 0.15, 0.25, 0.4]) {
          const game = facing({ offense, me: offense === 0 ? [0, 7] : [0, 5.2], foe: offense === 0 ? [0, 5.2] : [0, 7] });
          const at = Math.round(wait / STEP);
          const script = (_: unknown, i: number): Partial<PlayerInput> => ({ moveX: side, crossover: i >= at && i < at + 4 });
          let pressed = -1;
          let ticks = 0;
          const seen = play(game, 0.5, offense === 0 ? script : undefined, offense === 0 ? undefined : script, () => {
            if (pressed < 0 && game.players[offense].action === 'crossover') pressed = ticks;
            ticks++;
            return false;
          });
          expect(find(seen, 'crossover')?.side, `${offense} ${side} ${wait}`).toBe(-side);
          expect(pressed, `${offense} ${side} ${wait}`).toBe(at);
        }
      }
    }
  });

  it('does so as well when the thumb is on its way back already', () => {
    for (const back of [0.02, 0.06, 0.1, 0.14]) {
      const game = facing();
      const turns = Math.round(0.2 / STEP);
      const at = turns + Math.round(back / STEP);
      const seen = play(game, 0.6, (_, i) => ({ moveX: i < turns ? 1 : -1, crossover: i === at }));
      expect(find(seen, 'crossover')?.side, `${back}`).toBe(-1);
    }
  });

  it('does so when the thumb has let go of the stick, and is no fake stop then', () => {
    for (const push of [0.1, 0.2, 0.3]) {
      for (const wait of [0.02, 0.1]) {
        const game = facing();
        const lifts = Math.round(push / STEP);
        const at = lifts + Math.round(wait / STEP);
        const seen = play(game, 0.6, (_, i) => ({ moveX: i < lifts ? 1 : 0, crossover: i === at }));
        expect(find(seen, 'crossover')?.side, `${push} ${wait}`).toBe(-1);
      }
    }
  });

  it('goes against the run again once they really run the other way', () => {
    for (const there of [0.08, 0.12, 0.2]) {
      for (const back of [0.25, 0.3, 0.36]) {
        const game = facing();
        const turns = Math.round(there / STEP);
        const at = turns + Math.round(back / STEP);
        const seen = play(game, 0.9, (_, i) => ({ moveX: i < turns ? 1 : -1, crossover: i === at }));
        const cross = find(seen, 'crossover');
        expect(cross?.side, `${there} ${back}`).toBe(1);
        expect(cross?.fake).toBe(false);
      }
    }
  });

  it('keeps the ball in the same hand toward the side it is on, and it never jumps', () => {
    for (const side of [1, -1]) {
      for (const wait of [0, 0.05, 0.2]) {
        const game = facing();
        const [p] = game.players;
        const hand = p.ballHand;
        const at = Math.round(wait / STEP);
        let before = p.handSide;
        let inside = 1;
        play(game, 0.6, (_, i) => ({ moveX: i <= at + 2 ? side : 0, crossover: i === at }), undefined, () => {
          expect(Math.abs(p.handSide - before)).toBeLessThan(0.2);
          before = p.handSide;
          inside = Math.min(inside, p.handSide * hand);
          return false;
        });
        // They face the hoop, so their right is the right of the court.
        const keeps = -side === hand;
        expect(p.ballHand, `${side} ${wait}`).toBe(keeps ? hand : -hand);
        if (keeps) expect(inside).toBeGreaterThan(0.25);
      }
    }
  });

  /** The defender's own push to the side, 1 the way of the step, a moment late as people are, and what the crossover did to them. */
  const fool = (follows: number, wary = 0) => {
    const game = facing();
    const [, foe] = game.players;
    foe.wary = wary;
    const seen = play(
      game,
      0.62,
      (_, i) => ({ moveX: i < 30 ? 1 : 0, crossover: i === 26 }),
      (_, i) => ({ moveX: i > 26 && i < 60 ? follows : 0 }),
    );
    return { bought: foe.bought!, fooled: seen.some((e) => e.type === 'fooled'), arms: seen.length && foe.armsMiss, x: foe.pos.x, wary: foe.wary };
  };

  it('fools whoever goes along with the step, even if their eyes and legs are late, and nobody who stays', () => {
    const went = fool(1);
    const stayed = fool(0);
    expect(went.bought).toBeGreaterThan(0.6);
    expect(went.fooled).toBe(true);
    expect(stayed.bought).toBe(0);
    expect(stayed.fooled).toBe(false);
    expect(stayed.wary).toBeLessThan(0.01);
    expect(went.x).toBeGreaterThan(stayed.x + 0.5);
    // A little drift to the side is not a mistake.
    expect(fool(0.25).fooled).toBe(false);
  });

  it('fools them less the next time', () => {
    const first = fool(1);
    expect(first.wary).toBeGreaterThan(0.1);
    expect(fool(1, 1).bought).toBeLessThan(first.bought * 0.75);
  });

  it('is an ordinary crossover without a step', () => {
    const game = facing();
    const seen = play(game, 0.2, (_, i) => ({ crossover: i === 0 }));
    expect(find(seen, 'crossover')?.fake).toBe(false);
    expect(game.players[1].bought).toBeNull();
  });
});

describe('an opponent', () => {
  /** How far across they have come after a step that was meant, on average, when so many before it were fakes. */
  const follows = (person: PersonId, fakes: number): number => {
    let sum = 0;
    const seeds = 200;
    for (let seed = 1; seed <= seeds; seed++) {
      const game = facing({ seed });
      const foe = new Opponent(1, { ...OPPONENT[person], stealRate: 0, chanceRead: 0 }, seed);
      for (let i = 0; i < fakes; i++) {
        game.events.length = 0;
        game.events.push({ type: 'crossover', player: 0, side: 1, caught: 0, fake: true });
        foe.update(game);
      }
      game.events.length = 0;
      play(game, 0.3, undefined, (g) => foe.update(g));
      const from = game.players[1].pos.x;
      play(game, 0.5, () => ({ moveX: 1 }), (g) => foe.update(g));
      sum += game.players[1].pos.x - from;
    }
    return sum / seeds;
  };

  it('goes along with a first step, and holds back once it has been fooled a few times', () => {
    const trusting = follows('ostap', 0);
    const careful = follows('ostap', 5);
    expect(trusting).toBeGreaterThan(0.4);
    expect(careful).toBeLessThan(trusting - 0.1);
    // It is careful, not frozen.
    expect(careful).toBeGreaterThan(0.2);
  });

  it('fakes now and then itself, with the same push and the same button', () => {
    const fakes = (stepFake: number): number => {
      let count = 0;
      for (let seed = 1; seed <= 100; seed++) {
        // Close enough that it would rather drive than shoot.
        const game = facing({ seed, offense: 1, me: [0, 5.9], foe: [0, 7] });
        const foe = new Opponent(1, { ...OPPONENT.zlata, stepFake }, seed);
        const seen = play(game, 4, undefined, (g) => foe.update(g), (g) => g.phase !== 'live');
        if (seen.some((e) => e.type === 'crossover' && e.player === 1 && e.fake)) count++;
      }
      return count;
    };
    // Most of these drives begin out of another move. Without the plan a crossover comes right after a step only by chance.
    expect(fakes(1)).toBeGreaterThan(fakes(0) + 3);
  });
});

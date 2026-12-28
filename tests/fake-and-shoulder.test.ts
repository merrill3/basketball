import { describe, expect, it } from 'vitest';
import { SHOT, SHOULDER } from '../src/config.ts';
import { STEP } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { flatDistance } from '../src/sim/vec.ts';
import { find, has, liveGame, play } from './support/court.ts';

describe('a fake', () => {
  const tapFor = (seconds: number) => {
    const game = liveGame({ me: [0, 5], foe: [-5, 9] });
    let highest = 0;
    let feet = 0;
    const seen = play(game, 1, (_, i) => ({ shoot: i * STEP < seconds }), undefined, () => {
      highest = Math.max(highest, game.ball.pos.y);
      feet = Math.max(feet, game.players[0].pos.y);
      return false;
    });
    return { game, seen, highest, feet };
  };

  it('is a press that ends before the feet leave the ground', () => {
    const { game, seen, highest, feet } = tapFor(SHOT.windUp * 0.6);
    expect(has(seen, 'fake')).toBe(true);
    expect(has(seen, 'jump') || has(seen, 'shot')).toBe(false);
    expect(feet).toBe(0);
    expect(highest).toBeGreaterThan(1.6);
    // And then the dribble goes on.
    expect(game.ball.owner).toBe(0);
    expect(game.players[0].action).toBe('free');
  });

  it('is a shot when the button is held a little longer', () => {
    const { seen } = tapFor(SHOT.windUp + 0.1);
    expect(has(seen, 'fake')).toBe(false);
    expect(has(seen, 'shot')).toBe(true);
  });

  it('sends an opponent up now and then, and less often the more you do it', () => {
    const bites = (before: number): number => {
      let jumps = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const game = liveGame({ me: [0, 5], foe: [0, 3.9] });
        const foe = new Opponent(1, 'medium', seed);
        for (let i = 0; i < before; i++) {
          game.events.length = 0;
          game.events.push({ type: 'fake', player: 0 });
          foe.update(game);
        }
        game.events.length = 0;
        const seen = play(game, 1.1, (_, i) => ({ shoot: i * STEP > 0.3 && i * STEP < 0.4 }), (g) => ({ ...foe.update(g) }));
        if (find(seen, 'jump')?.player === 1) jumps++;
      }
      return jumps / 60;
    };
    const fresh = bites(0);
    expect(fresh).toBeGreaterThan(0.15);
    expect(fresh).toBeLessThan(0.7);
    expect(bites(5)).toBeLessThan(fresh - 0.08);
  });
});

describe('a shoulder', () => {
  /** Leans on a defender for a moment and presses the small button. */
  const lean = (defender: (i: number) => object, push = -1) => {
    const game = liveGame({ me: [0, 5], foe: [0, 4.25] });
    const at = Math.round(0.4 / STEP);
    let ahead = false;
    let gap = 0;
    const seen = play(
      game,
      1,
      (_, i) => ({ moveZ: i <= at + 1 ? push : 0, crossover: i === at }),
      (_, i) => defender(i),
      () => {
        ahead ||= game.shoulderAhead(0);
        gap = Math.max(gap, flatDistance(game.players[0].pos, game.players[1].pos));
        return false;
      },
    );
    return { seen, gap, ahead };
  };

  it('makes room against a defender who is on the move', () => {
    const { seen, gap, ahead } = lean(() => ({ moveZ: 0.6 }));
    expect(ahead).toBe(true);
    expect(find(seen, 'shoulder')).toMatchObject({ player: 0, held: false });
    expect(find(seen, 'stumble')).toMatchObject({ player: 1, cause: 'shoulder' });
    expect(has(seen, 'crossover')).toBe(false);
    expect(gap).toBeGreaterThan(1.3);
  });

  it('gets nowhere against set feet, and costs the stride', () => {
    const { seen, gap } = lean(() => ({}));
    expect(find(seen, 'shoulder')).toMatchObject({ player: 0, held: true });
    expect(has(seen, 'stumble')).toBe(false);
    expect(gap).toBeLessThan(1.3);
  });

  it('stays a crossover unless the stick pushes into them', () => {
    const { seen, ahead } = lean(() => ({}), 0);
    expect(ahead).toBe(false);
    expect(has(seen, 'shoulder')).toBe(false);
    expect(has(seen, 'crossover')).toBe(true);
  });

  it('cannot be used again at once', () => {
    const game = liveGame({ me: [0, 7], foe: [0, 6.25] });
    let count = 0;
    play(game, SHOULDER.cooldown - 0.05, (_, i) => ({ moveZ: -1, crossover: i % 10 < 5 }), () => ({ moveZ: 1 }), (_, seen) => {
      count = seen.filter((e) => e.type === 'shoulder').length;
      return false;
    });
    expect(count).toBe(1);
  });
});

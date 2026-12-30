import { describe, expect, it } from 'vitest';
import { guardHint } from '../src/render/shot-note.ts';
import { ViewBuffer } from '../src/render/view.ts';
import { Game } from '../src/sim/game.ts';

const view = (closing: number | null, hands: number, good: readonly boolean[] = [], part: 'shooting' | 'defense' = 'defense', counted = false) => {
  const { players } = new ViewBuffer(new Game({ seed: 1 })).sample(1);
  const [you, them] = players;
  const tries = good.map((each) => ({ x: 0, z: 5, off: each ? 0 : -0.4, good: each, progress: 1 }));
  return guardHint({ round: { part, closing, counted, tries, total: 11 }, phase: 'live', players: [{ ...you, hands }, { ...them, hasBall: true }] });
};

describe('the hint in Defense practice', () => {
  it('says to hold Guard first, and then to let go in time for a thumb', () => {
    expect(view(null, 0)).toBe('Hold\nGuard');
    expect(view(0.2, 0)).toBe('Hold\nGuard');
    expect(view(0.2, 1)).toBeNull();
    expect(view(0.5, 1)).toBe('Let\ngo');
  });

  it('is gone once you have let go in time, and before the circle leaves', () => {
    expect(view(null, 0, [false, false])).toBe('Hold\nGuard');
    expect(view(null, 0, [false, true])).toBeNull();
    expect(view(0.6, 1, [false, false, false, false])).toBeNull();
  });

  it('does not ask for Guard again while the ball of a try that is counted is still in play', () => {
    expect(view(null, 0, [false], 'defense', true)).toBeNull();
  });

  it('never comes in Shooting', () => {
    expect(view(null, 0, [], 'shooting')).toBeNull();
  });
});

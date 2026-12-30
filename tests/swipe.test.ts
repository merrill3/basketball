import { describe, expect, it } from 'vitest';
import { Swipe } from '../src/ui/swipe.ts';

const COUNT = 8;
const STEP = 100;
const MIDDLE = 220;

/** A thumb that goes from one place to another in so many seconds, `down` pixels lower. */
function swipe(from: number, x0: number, x1: number, seconds: number, down = 0): number {
  const thumb = new Swipe(COUNT, from, x0, 300, 5);
  for (let i = 1; i < 10; i++) thumb.move(x0 + ((x1 - x0) * i) / 10, 300 + (down * i) / 10, 5 + (seconds * i) / 10, STEP);
  return thumb.end(x1, 300 + down, 5 + seconds, STEP, MIDDLE);
}

describe('a thumb on the row of games', () => {
  it('moves at least one box with every swipe, however short, slow or crooked', () => {
    for (const seconds of [0.08, 0.3, 1.2]) {
      for (const down of [-20, 0, 20]) {
        expect(swipe(3, 260, 260 - 30, seconds, down)).toBe(4);
        expect(swipe(3, 200, 200 + 30, seconds, down)).toBe(2);
      }
    }
  });

  it('goes as far as a slow thumb, and up to three boxes farther after a quick one', () => {
    expect(swipe(1, 350, 150, 1.5)).toBe(3);
    const flung = swipe(1, 350, 250, 0.1);
    expect(flung).toBeGreaterThan(2);
    expect(flung).toBeLessThanOrEqual(5);
  });

  it('takes the box that is tapped, also when the thumb slips a little', () => {
    expect(swipe(3, MIDDLE - 90, MIDDLE - 86, 0.1, 5)).toBe(2);
    expect(swipe(3, MIDDLE + 130, MIDDLE + 130, 0.1)).toBe(4);
    expect(swipe(3, MIDDLE + 30, MIDDLE + 33, 0.1)).toBe(3);
  });

  it('stays in the list, and gives way a little at its ends', () => {
    expect(swipe(0, 100, 400, 0.1)).toBe(0);
    expect(swipe(COUNT - 1, 400, 20, 0.1)).toBe(COUNT - 1);
    expect(swipe(0, MIDDLE - 200, MIDDLE - 200, 0.1)).toBe(0);
    const at = new Swipe(COUNT, 0, 100, 300, 0).move(400, 300, 0.2, STEP);
    expect(at).toBeLessThan(0);
    expect(at).toBeGreaterThan(-0.5);
  });

  it('changes nothing when the thumb goes up or down, or comes back', () => {
    expect(swipe(3, 220, 250, 0.2, 90)).toBe(3);
    const thumb = new Swipe(COUNT, 3, 220, 300, 0);
    thumb.move(120, 300, 0.3, STEP);
    thumb.move(218, 300, 1, STEP);
    expect(thumb.end(218, 300, 1.4, STEP, MIDDLE)).toBe(3);
  });
});

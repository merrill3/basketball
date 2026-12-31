import { Color, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DAYLIGHT } from '../src/config.ts';
import { lampOn, moodAt, shadeOf, sunAt } from '../src/render/daylight/moods.ts';

const STEP = 0.05;
const HOURS = Array.from({ length: 24 / STEP }, (_, i) => i * STEP);
const bright = (color: number): number => {
  const c = new Color(color);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};

describe('daylight', () => {
  it('has a light for every hour, and never jumps, not even at midnight', () => {
    for (const hour of HOURS) {
      const [a, b] = [moodAt(hour), moodAt((hour + STEP) % 24)];
      for (const key of ['sunK', 'lamp', 'aroundK', 'frontK', 'homes', 'stars'] as const) {
        expect(Number.isFinite(a[key]), `${key} at ${hour}`).toBe(true);
        expect(Math.abs(a[key] - b[key]), `${key} at ${hour}`).toBeLessThan(0.35);
      }
      expect(Math.abs(bright(a.sky[3]) - bright(b.sky[3])), `sky at ${hour}`).toBeLessThan(0.05);
      expect(Math.abs(shadeOf(hour) - shadeOf((hour + STEP) % 24)), `shade at ${hour}`).toBeLessThan(0.03);
    }
  });

  it('always lights the court, by the sun or by the lamp', () => {
    for (const hour of HOURS) {
      const m = moodAt(hour);
      expect(lampOn(hour) ? m.lamp : m.sunK, `at ${hour}`).toBeGreaterThan(0.35);
    }
  });

  it('keeps the sun above the ground and behind the camera, so that faces and the board are lit', () => {
    for (const hour of HOURS) {
      const at = sunAt(hour, new Vector3());
      expect(at.length()).toBeCloseTo(1);
      expect(at.y, `height at ${hour}`).toBeGreaterThan(0.3);
      expect(at.z, `side at ${hour}`).toBeGreaterThan(0.3);
    }
  });

  it('starts a game in the sun and ends it under the lamp', () => {
    const end = (DAYLIGHT.start + DAYLIGHT.hours) % 24;
    expect(lampOn(DAYLIGHT.start)).toBe(false);
    expect(shadeOf(DAYLIGHT.start)).toBe(0);
    expect(lampOn(end)).toBe(true);
    expect(shadeOf(end)).toBe(1);
  });
});

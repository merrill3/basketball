import { readFileSync } from 'node:fs';
import { Color, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { COURTS } from '../src/render/court/courts.ts';
import { PAGE_LIGHT } from '../src/render/daylight/daylight.ts';
import { GameClock, hoursFrom } from '../src/render/daylight/game-clock.ts';
import { lampOn, moodAt, phoneHour, shadeOf, sunAt } from '../src/render/daylight/moods.ts';
import { DIM } from '../src/render/scene.ts';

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

  it('takes a game from any hour of the day through the next hours without a jump', () => {
    for (let start = 0; start < 24; start += 0.5) {
      let before = moodAt(start);
      for (let part = 0; part <= 1; part += 0.01) {
        const m = moodAt((start + hoursFrom(start) * part) % 24);
        expect(Math.abs(bright(m.sky[3]) - bright(before.sky[3])), `from ${start}, part ${part}`).toBeLessThan(0.05);
        before = m;
      }
    }
  });

  it('brings the sun around to the other side without a jump', () => {
    for (const hour of HOURS) {
      const [a, b] = [sunAt(hour, new Vector3()), sunAt((hour + STEP) % 24, new Vector3())];
      expect(a.angleTo(b), `at ${hour}`).toBeLessThan(0.05);
    }
  });

  it('gives the title the color of the picture that the app opens with', () => {
    const opening = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')).background_color as string;
    expect(readFileSync('src/ui/pages.css', 'utf8')).toContain(`background: ${opening};`);
    const shown = new Color(COURTS.olive.court).multiply(PAGE_LIGHT).multiplyScalar(DIM.title?.[0] ?? 0);
    const apart = [shown.getHex(), new Color(opening).getHex()].map((c) => [c >> 16, (c >> 8) & 255, c & 255]);
    apart[0].forEach((part, i) => expect(Math.abs(part - apart[1][i]), `${shown.getHexString()} instead of ${opening}`).toBeLessThan(3));
  });

  it('reads the time on the phone, in the zone the phone is in', () => {
    const zone = process.env.TZ;
    process.env.TZ = 'Asia/Kathmandu';
    try {
      expect(phoneHour(new Date(Date.UTC(2026, 5, 1, 12, 0, 0)))).toBe(17.75);
      expect(phoneHour(new Date(Date.UTC(2026, 5, 1, 18, 14, 59)))).toBeLessThan(24);
      expect(phoneHour(new Date(Date.UTC(2026, 5, 1, 18, 15, 0)))).toBe(0);
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });
});

describe('the clock of a game', () => {
  const clockAt = (hour: number): { clock: GameClock; phone: (hour: number) => void } => {
    const clock = new GameClock();
    let phone = hour;
    clock.now = () => phone;
    clock.follow(0, 0, false, 0.02);
    return { clock, phone: (h) => { phone = h; } };
  };

  it('goes with the phone on the title, though the game behind it already runs', () => {
    const { clock, phone } = clockAt(23.99);
    phone(0.01);
    clock.follow(0, 40, false, 0.02);
    expect(clock.hour).toBe(0.01);
  });

  it('starts a game at the hour of the phone and then follows only the game', () => {
    const { clock, phone } = clockAt(17);
    clock.follow(0, 1, true, 0.02);
    phone(18);
    clock.follow(0, 60, true, 0.02);
    expect(clock.hour).toBe(17);
    clock.follow(0.5, 90, true, 60);
    expect(clock.hour).toBeCloseTo(17 + clock.hours / 2, 3);
  });

  it('lets a game begun late in the evening end at sunrise, and every other one after five hours', () => {
    const endOf = (start: number): number => {
      const { clock } = clockAt(start);
      clock.follow(0, 1, true, 0.02);
      clock.follow(1, 90, true, 60);
      return clock.hour;
    };
    for (const start of [21, 22, 23.99, 0, 0.5, 1]) expect(endOf(start), `from ${start}`).toBeCloseTo(6, 3);
    for (const start of [1.5, 5, 8, 12.5, 17, 19]) expect(endOf(start), `from ${start}`).toBeCloseTo((start + 5) % 24, 3);
  });

  it('makes no two kinds of game out of a few minutes', () => {
    for (let start = 0; start < 24; start += 0.1) {
      const [a, b] = [start, start + 0.1].map((h) => h + hoursFrom(h % 24));
      expect(Math.abs(b - a), `from ${start.toFixed(1)}`).toBeLessThan(0.55);
      expect(b, `from ${start.toFixed(1)}`).toBeGreaterThanOrEqual(a - 1e-6);
    }
  });

  it('keeps the hour while a game at 0:0 is paused and somebody opens Settings', () => {
    const { clock, phone } = clockAt(22);
    clock.follow(0, 5, true, 0.02);
    phone(23);
    clock.follow(0, 5 - 1 / 120, false, 0.02);
    expect(clock.hour).toBe(22);
  });

  it('asks the phone again for every new game, after 0:0 as after a full one', () => {
    for (const part of [0, 1]) {
      const { clock, phone } = clockAt(17);
      clock.follow(part, 5, true, 60);
      phone(20);
      clock.follow(0, 0, true, 0.02);
      expect(clock.hour).toBe(20);
      phone(21);
      clock.follow(0, 1, true, 0.02);
      expect(clock.hour).toBe(20);
    }
  });
});

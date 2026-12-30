import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { COURT, PRACTICE } from '../src/config.ts';
import { CameraRig } from '../src/render/camera.ts';
import { closingAt, RING } from '../src/render/court/ground-shader.ts';
import type { RowPart } from '../src/render/court/row.ts';
import { placeFor, rowOf, sizeOf } from '../src/render/court/row.ts';
import type { TitleFrame } from '../src/render/stage.ts';
import { framedRow } from '../src/render/title-yard.ts';
import { ViewBuffer } from '../src/render/view.ts';
import { Game } from '../src/sim/game.ts';
import type { Try } from '../src/sim/types.ts';
import { FLOORS } from '../src/sim/rules.ts';
import { planTitle } from '../src/ui/hopscotch.ts';

const at = (off: number, good = Math.abs(off) <= 0.05): Try => ({ x: 0, z: 5, off, good, progress: 1 + off / 0.55 });
const many = (off: (i: number) => number, count: number = PRACTICE.tries): Try[] => Array.from({ length: count }, (_, i) => at(off(i)));
/** A whole practice of somebody who hits it every time, who is always much too early or too late, and of everybody else. */
const ROWS: [string, Try[], RowPart?][] = [
  ['always good', many(() => 0)],
  ['always far too early', many(() => -0.4)],
  ['always far too late', many(() => 0.4)],
  ['a bit of everything', many((i) => [-0.3, 0, 0.2, -0.07, 0.03, 0.06][i % 6])],
  ['Defense, fooled by every fake', many((i) => (i % 2 ? -1.6 : 0)).map((each) => ({ ...each, good: each.off === 0 })), 'defense'],
  ['Defense, never let go', many(() => 1), 'defense'],
  ['Defense, a bit of everything', many((i) => [-0.9, 0, 0.2, -0.22, 0.1, -0.3][i % 6]).map((each) => ({ ...each, good: each.off > -0.2 && each.off < 0.15 })), 'defense'],
];

describe('the row of a practice', () => {
  it('has as many tries as there are floors', () => {
    expect(PRACTICE.tries).toBe(FLOORS);
  });

  it.each(ROWS)('lies on the court with every circle next to the last one: %s', (_, tries, part) => {
    const { links, head } = rowOf(tries, part);
    expect(links).toHaveLength(tries.length);
    [...links, head].forEach((link, i, all) => {
      if (i === 0) return;
      const gap = Math.hypot(link.x - all[i - 1].x, link.z - all[i - 1].z) - link.r - all[i - 1].r;
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThan(0.05);
      // It never comes back to touch itself.
      for (const other of all.slice(0, i - 1)) expect(Math.hypot(link.x - other.x, link.z - other.z)).toBeGreaterThan(link.r + other.r);
    });
    for (const { x, z, r } of links) {
      expect(Math.abs(x) + r).toBeLessThan(COURT.halfWidth);
      expect(z - r).toBeGreaterThan(COURT.baselineZ);
    }
  });

  it.each(ROWS)('has you shoot from open places at about the same distance, never from behind the board: %s', (_, tries, part) => {
    for (let done = 0; done < tries.length; done++) {
      const { x, z } = placeFor(tries.slice(0, done), part);
      expect(Math.abs(Math.hypot(x, z) - PRACTICE.shotsFrom)).toBeLessThan(0.25);
      expect(z).toBeGreaterThan(0.3);
    }
  });

  it('does not move a place once somebody has shot from it', () => {
    const [, tries] = ROWS[3];
    const whole = rowOf(tries).links;
    for (let done = 1; done < tries.length; done++) expect(rowOf(tries.slice(0, done)).links).toEqual(whole.slice(0, done));
  });

  it('shows what was early and what was late in the size of the circle, the farther off the more', () => {
    expect(sizeOf(at(0.03))).toBe(RING);
    const early = [-0.06, -0.1, -0.15, -0.3].map((off) => sizeOf(at(off)));
    const late = [0.06, 0.1, 0.15, 0.3].map((off) => sizeOf(at(off)));
    early.forEach((size, i) => expect(size).toBeGreaterThan(i === 0 ? RING * 1.15 : early[i - 1] - 1e-9));
    late.forEach((size, i) => expect(size).toBeLessThan(i === 0 ? RING * 0.85 : late[i - 1] + 1e-9));
    // The same way around as the circle that closes in on you.
    expect(closingAt(0.9)).toBeGreaterThan(RING);
    expect(closingAt(1)).toBeCloseTo(RING);
    expect(closingAt(1.1)).toBeLessThan(RING);
  });

  it('shows the same in Defense, where a fake comes long before the shot', () => {
    expect(sizeOf(at(-0.19, true), 'defense')).toBe(RING);
    const early = [-0.21, -0.35, -0.6, -1.7].map((off) => sizeOf(at(off, false), 'defense'));
    const late = [0.16, 0.25, 0.34, 1].map((off) => sizeOf(at(off, false), 'defense'));
    early.forEach((size, i) => expect(size).toBeGreaterThan(i === 0 ? RING * 1.15 : early[i - 1]));
    late.forEach((size, i) => expect(size).toBeLessThan(i === 0 ? RING * 0.85 : late[i - 1]));
    // However long before: the circle does not start off as large as the court.
    expect(closingAt(-1.5)).toBe(closingAt(0));
  });
});

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const SCREENS = [[780, 360], [844, 390], [667, 375], [568, 320], [932, 380], [390, 844], [360, 740], [320, 568], [1024, 768], [820, 1180], [1280, 720], [1920, 1080]] as const;

describe('the end of a practice', () => {
  it.each(SCREENS)('on %i by %i shows the whole row from above, with nothing of the page on it', (width, height) => {
    const { unit, upright, play, row, back } = planTitle(width, height, NONE);
    const covered = [{ ...play, h: row.y + row.h - play.y }, back].map(({ x, y, w, h }) => ({ x: x * unit, y: y * unit, w: w * unit, h: h * unit }));
    const frame = { unit, upright, covered } as unknown as TitleFrame;
    for (const [name, tries, part] of ROWS) {
      const { links, head } = rowOf(tries, part);
      const rig = new CameraRig();
      rig.calm = true;
      rig.resize(width, height);
      rig.framings.row = framedRow([...links, head], frame, width, height);
      rig.setShot('row');
      rig.update(new ViewBuffer(new Game({ seed: 1, firstBall: 0, waitForStart: true })).sample(1), 1 / 60);
      const seen = (x: number, z: number): [number, number] => {
        const p = new Vector3(x, 0, z).project(rig.camera);
        return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
      };
      for (const { x, z, r } of [...links, head]) {
        for (let i = 0; i < 8; i++) {
          const [sx, sy] = seen(x + Math.cos((i * Math.PI) / 4) * r, z + Math.sin((i * Math.PI) / 4) * r);
          expect(sx, name).toBeGreaterThan(0);
          expect(sx, name).toBeLessThan(width);
          expect(sy, name).toBeGreaterThan(0);
          expect(sy, name).toBeLessThan(height);
          for (const c of covered) expect(sx > c.x && sx < c.x + c.w && sy > c.y && sy < c.y + c.h, `${name}: ${sx.toFixed()}, ${sy.toFixed()}`).toBe(false);
        }
      }
      // Large enough to see a face.
      expect((seen(head.x + head.r, head.z)[0] - seen(head.x - head.r, head.z)[0]), name).toBeGreaterThan(30);
    }
  });
});

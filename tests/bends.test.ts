import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { COURT, PRACTICE, ROUND } from '../src/config.ts';
import { CameraRig } from '../src/render/camera.ts';
import { BODY, groundOf, outOf, pointOn, snakeOf, startOf } from '../src/render/court/bends.ts';
import { placeFor } from '../src/render/court/row.ts';
import { crossHint, crossWord } from '../src/render/shot-note.ts';
import type { TitleFrame } from '../src/render/stage.ts';
import { framedAlong } from '../src/render/title-yard.ts';
import { ViewBuffer } from '../src/render/view.ts';
import { Game } from '../src/sim/game.ts';
import type { Asks, Part, Try } from '../src/sim/types.ts';
import { planTitle } from '../src/ui/hopscotch.ts';

const [SOONEST, LATEST] = ROUND.dribbling.good;
const HALF = (LATEST - SOONEST) / 2;
const at = (off: number, side: 1 | -1 = 1): Try => ({ x: 0, z: 5, off, good: Math.abs(off) <= HALF, progress: 1, side });
const many = (off: (i: number) => number, side: (i: number) => 1 | -1 = (i) => (i % 2 ? -1 : 1)): Try[] => Array.from({ length: PRACTICE.tries }, (_, i) => at(off(i), side(i)));
const ROUNDS: [string, Try[]][] = [
  ['always in time', many(() => 0)],
  ['always at once', many(() => -0.35)],
  ['never pressed Cross', many(() => 0.65)],
  ['always to the same side', many((i) => [0, 0.3, -0.3][i % 3], () => 1)],
];

describe('the snake of Dribbling practice', () => {
  it('goes out farther the later you press', () => {
    const outs = [-0.35, -0.25, -0.16, 0, 0.16, 0.3].map((off) => outOf(at(off)));
    outs.forEach((out, i) => i > 0 && expect(out).toBeGreaterThan(outs[i - 1]));
    expect(outOf(at(-0.14))).toBe(outOf(at(0.14)));
    // Early, good and late are easy to tell apart.
    expect(outs[3] / outs[2]).toBeGreaterThan(1.5);
    expect(outs[4] / outs[3]).toBeGreaterThan(1.3);
  });

  it('goes out to the side you pushed to', () => {
    for (const side of [1, -1] as const) expect(pointOn(snakeOf([at(0, side)]).bends[0], 0.5).x * side).toBeGreaterThan(0.5);
  });

  it.each(ROUNDS)('is one body on the court, from far out up to the hoop: %s', (_, tries) => {
    const { bends, head } = snakeOf(tries);
    bends.forEach((bend, i) => {
      const next = i + 1 < bends.length ? pointOn(bends[i + 1], 0) : startOf(tries.length);
      expect(pointOn(bend, 1).x).toBeCloseTo(next.x);
      expect(pointOn(bend, 1).z).toBeCloseTo(next.z);
      for (let k = 0; k <= 10; k++) {
        const { x, z } = pointOn(bend, k / 10);
        expect(Math.abs(x) + BODY).toBeLessThan(COURT.halfWidth);
        expect(z).toBeLessThan(COURT.topZ);
      }
    });
    expect(head.z).toBeLessThan(startOf(tries.length).z);
    expect(head.z).toBeGreaterThan(1);
  });

  it('begins every try where its bend begins, with room for the bot before the hoop', () => {
    for (let done = 0; done < PRACTICE.tries; done++) {
      const place = placeFor(many(() => 0).slice(0, done), 'dribbling');
      expect(place).toEqual(startOf(done));
      expect(place.z - ROUND.dribbling.gap).toBeGreaterThan(1.2);
    }
  });
});

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const SCREENS = [[780, 360], [844, 390], [667, 375], [568, 320], [932, 380], [390, 844], [360, 740], [320, 568], [1024, 768], [820, 1180], [1280, 720], [1920, 1080]] as const;

describe('the end of Dribbling practice', () => {
  it.each(SCREENS)('on %i by %i shows the whole snake, with nothing of the page on it', (width, height) => {
    const { unit, upright, play, row, back } = planTitle(width, height, NONE);
    const covered = [{ ...play, h: row.y + row.h - play.y }, back].map(({ x, y, w, h }) => ({ x: x * unit, y: y * unit, w: w * unit, h: h * unit }));
    for (const [name, tries] of ROUNDS) {
      const ground = groundOf(tries);
      const rig = new CameraRig();
      rig.calm = true;
      rig.resize(width, height);
      rig.framings.row = framedAlong(ground, { unit, upright, covered } as unknown as TitleFrame, width, height);
      rig.setShot('row');
      rig.update(new ViewBuffer(new Game({ seed: 1, firstBall: 0, waitForStart: true })).sample(1), 1 / 60);
      const seen = (x: number, z: number): [number, number] => {
        const p = new Vector3(x, 0, z).project(rig.camera);
        return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
      };
      for (const { x, z, r } of ground) {
        for (let i = 0; i < 8; i++) {
          const [sx, sy] = seen(x + Math.cos((i * Math.PI) / 4) * r, z + Math.sin((i * Math.PI) / 4) * r);
          expect(sx > 0 && sx < width && sy > 0 && sy < height, name).toBe(true);
          for (const c of covered) expect(sx > c.x && sx < c.x + c.w && sy > c.y && sy < c.y + c.h, `${name}: ${sx.toFixed()}, ${sy.toFixed()}`).toBe(false);
        }
      }
      // Along the longer side of the screen, with the hoop to the right or at the top.
      const tail = seen(0, startOf(0).z);
      const hoop = seen(0, 0);
      if (width > height) expect(hoop[0] - tail[0], name).toBeGreaterThan(width * 0.3);
      else expect(tail[1] - hoop[1], name).toBeGreaterThan(height * 0.3);
    }
  });
});

describe('the words in Dribbling practice', () => {
  const hint = (asks: Asks | null, tries: Try[] = [], part: Part = 'dribbling') => crossHint({ round: { part, asks, closing: null, tries, total: 11 }, phase: 'live' });

  it('says what the round waits for, one side after the other', () => {
    expect(hint('side')).toBe('Go\nright');
    expect(hint('side', [at(0.4)])).toBe('Go\nleft');
    expect(hint('cross')).toBe('Cross');
    expect(hint(null)).toBeNull();
  });

  it('is quiet once it has worked, but always tells a thumb that does not go far enough', () => {
    expect(hint('side', [at(0)])).toBeNull();
    expect(hint('cross', [0.4, 0.4, 0.4, 0.4].map((off) => at(off)))).toBeNull();
    expect(hint('farther', [at(0)])).toBe('Farther');
    expect(hint('side', [], 'defense')).toBeNull();
  });

  it('calls no early press wrong', () => {
    expect([-0.3, 0, 0.3].map((off) => crossWord(at(off)))).toEqual(['Wait\nlonger', 'It fell\nfor it', 'Late']);
  });
});

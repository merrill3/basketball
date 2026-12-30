import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/config.ts';
import { NEIGHBORS, PEOPLE } from '../src/people.ts';
import { CameraRig } from '../src/render/camera.ts';
import type { TitleFrame } from '../src/render/stage.ts';
import { framedAbove, framedNear, framedPause, rowOnScreen, TitleYard } from '../src/render/title-yard.ts';
import { ViewBuffer } from '../src/render/view.ts';
import { Game } from '../src/sim/game.ts';
import { FLOORS } from '../src/sim/rules.ts';
import type { Rect } from '../src/ui/hopscotch.ts';
import { divide, planTitle } from '../src/ui/hopscotch.ts';
import { LESSONS, wordsOf } from '../src/ui/lessons.ts';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
/** Phones on their side and upright, one with a notch, a tablet both ways, and a computer. */
const SCREENS = [
  [780, 360, NONE], [844, 390, { ...NONE, left: 47, right: 47, bottom: 21 }], [667, 375, NONE], [568, 320, NONE], [932, 380, NONE],
  [390, 844, { ...NONE, top: 47, bottom: 34 }], [360, 740, NONE], [360, 780, NONE], [320, 568, NONE], [390, 664, NONE],
  [1024, 768, NONE], [820, 1180, NONE], [1280, 720, NONE], [1920, 1080, NONE], [800, 800, NONE],
] as const;
/** The least a thumb needs, in CSS pixels. */
const THUMB = 44;

const apart = (a: Rect, b: Rect): boolean =>
  a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01;

const frameOf = (width: number, height: number, insets: typeof NONE): TitleFrame => {
  const { unit, upright, line, person, boxes, ball, free, play, row, back } = planTitle(width, height, insets);
  const inPixels = ({ x, y, w, h }: Rect): Rect => ({ x: x * unit, y: y * unit, w: w * unit, h: h * unit });
  return {
    upright,
    unit,
    line: line * unit,
    person: { x: person.x * unit, head: person.head * unit, feet: person.feet * unit },
    ball: { x: (boxes[6].x + boxes[6].w - ball.right) * unit, y: (boxes[6].y + ball.top) * unit },
    free: inPixels(free),
    covered: [{ ...play, h: row.y + row.h - play.y }, back].map(inPixels),
  };
};

/** Where a point of the yard is on the screen, in CSS pixels. */
function onScreen(shot: 'title' | 'pick', width: number, height: number, frame: TitleFrame): (x: number, y: number, z: number) => [number, number] {
  const rig = new CameraRig();
  rig.calm = true;
  rig.resize(width, height);
  rig.framings.title = framedAbove(frame, width, height);
  rig.framings.pick = framedNear(frame, width, height);
  rig.setShot(shot);
  rig.update(new ViewBuffer(new Game({ seed: 1, firstBall: 0, waitForStart: true })).sample(1), 1 / 60);
  return (x, y, z) => {
    const p = new Vector3(x, y, z).project(rig.camera);
    return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
  };
}

describe('the hopscotch', () => {
  it('has a box for every floor, and nobody shares one', () => {
    expect(planTitle(780, 360, NONE).boxes).toHaveLength(FLOORS);
    const floors = NEIGHBORS.map((each) => PEOPLE[each].floor);
    expect(new Set(floors).size).toBe(NEIGHBORS.length);
    expect(Math.min(...floors)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...floors)).toBeLessThanOrEqual(FLOORS);
  });

  it.each(SCREENS)('on %i by %i leaves everything inside, apart, and big enough for a thumb', (width, height, insets) => {
    const { unit, boxes, play, row, words, back, before, after, name, art, pager, wideRow, paused, parts } = planTitle(width, height, insets);
    // Two lines of capitals, each a little under 0.7 of the size high.
    const named = { x: name.x, y: name.y - name.size * 1.56, w: name.size * 6.35, h: name.size * 1.56 };
    // The levels are as many boxes in one row as there are levels.
    const level = { ...row, w: (row.w - 8 * (LEVELS.length - 1)) / LEVELS.length };
    // The pause has four, and the shortest word needs no less than its fifth.
    const choice = { ...wideRow, w: wideRow.w / 5 };
    for (const pressed of [...boxes, play, level, back, before, after, pager, choice, ...parts]) {
      expect(Math.min(pressed.w, pressed.h) * unit).toBeGreaterThanOrEqual(THUMB);
    }
    // The title, a neighbor, How to play with Settings, the pause, and Practice.
    for (const page of [[...boxes, play, row, named], [play, row, words, back, before, after], [play, row, words, art, pager], [play, wideRow, paused], parts]) {
      page.forEach((a, i) => {
        expect(a.x * unit).toBeGreaterThanOrEqual(-0.01);
        expect(a.y * unit).toBeGreaterThanOrEqual(insets.top - 0.01);
        expect((a.x + a.w) * unit).toBeLessThanOrEqual(width + 0.01);
        expect((a.y + a.h) * unit).toBeLessThanOrEqual(height - insets.bottom + 0.01);
        for (const b of page.slice(i + 1)) expect(apart(a, b), `${JSON.stringify(a)} and ${JSON.stringify(b)}`).toBe(true);
      });
    }
    expect(play.x * unit + play.w * unit).toBeLessThanOrEqual(width - insets.right + 2);
  });

  it.each(SCREENS)('on %i by %i has room for two or three switches, with Install below them or not', (width, height, insets) => {
    const plan = planTitle(width, height, insets);
    expect(divide(plan, plan.parts.length, false)).toEqual(plan.parts.map((part) => expect.objectContaining({ x: expect.closeTo(part.x), y: expect.closeTo(part.y), w: expect.closeTo(part.w), h: expect.closeTo(part.h) })));
    for (const count of [2, 3]) {
      const page = [...divide(plan, count, true), plan.row];
      page.forEach((a, i) => {
        expect(Math.min(a.w, a.h) * plan.unit).toBeGreaterThanOrEqual(THUMB);
        for (const b of page.slice(i + 1)) expect(apart(a, b), `${JSON.stringify(a)} and ${JSON.stringify(b)}`).toBe(true);
      });
    }
  });

  it('has Play in the same place on the title and on the page of a neighbor', () => {
    for (const [width, height, insets] of SCREENS) {
      const { play, words } = planTitle(width, height, insets);
      expect(words.y + words.h).toBeLessThan(play.y);
    }
  });
});

describe('the yard under the title', () => {
  it.each(SCREENS)('on %i by %i has the far line and the ball where the page wants them', (width, height, insets) => {
    const frame = frameOf(width, height, insets);
    const at = onScreen('title', width, height, frame);
    if (!frame.upright) expect(at(0, 0, 11.02)[1]).toBeCloseTo(frame.line, 0);
    const yard = new TitleYard();
    yard.layBall(frame.ball.x, frame.ball.y, frame, width, height);
    const { ball } = yard.still(new ViewBuffer(new Game({ seed: 1, firstBall: 0, waitForStart: true })).sample(1), 1 / 60);
    const [x, y] = at(ball.x, ball.y, ball.z);
    expect(Math.hypot(x - frame.ball.x, y - frame.ball.y)).toBeLessThan(1.5);
  });

  it.each(SCREENS)('on %i by %i has a whole neighbor and their box in the picture, clear of the words', (width, height, insets) => {
    const frame = frameOf(width, height, insets);
    const { unit, words } = planTitle(width, height, insets);
    const at = onScreen('pick', width, height, frame);
    const head = at(0, 2.08, 8.68);
    expect(head[1]).toBeGreaterThan(0);
    const corners = [at(-0.95, 0, 10.05), at(0.95, 0, 10.05), at(-0.95, 0, 8.15), at(0.95, 0, 8.15)];
    for (const [x, y] of corners) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(frame.upright ? width : words.x * unit);
      expect(y).toBeLessThan(frame.upright ? words.y * unit : height);
    }
  });
});

describe('the row of games', () => {
  it.each(SCREENS)('on %i by %i lies in the picture, clear of the words, with boxes for a thumb that is not exact', (width, height, insets) => {
    const frame = frameOf(width, height, insets);
    const { unit, words, play, before } = planTitle(width, height, insets);
    const { middle, step, top, bottom } = rowOnScreen(frame, width, height);
    expect(step).toBeGreaterThanOrEqual(THUMB * 1.3);
    // The place for thumbs begins a little above the row and goes down to the edge of the screen, or to the words.
    const ends = frame.upright ? words.y * unit : height;
    expect(ends - top + 10).toBeGreaterThanOrEqual(THUMB);
    expect(bottom).toBeLessThanOrEqual(ends + 1);
    expect(top - 10).toBeGreaterThanOrEqual((before.y + before.h) * unit);
    // Your game is there to see, and at least a good part of the ones beside it.
    expect(middle - step * 0.95).toBeGreaterThan(0);
    expect(middle + step / 2).toBeLessThan(frame.upright ? width : play.x * unit);
    // The same place as in the picture that the camera takes.
    const [x, y] = onScreen('pick', width, height, frame)(0.86, 0, 10.15);
    expect(Math.abs(x - middle - step)).toBeLessThan(step * 0.12);
    expect(Math.abs(y - top)).toBeLessThan(6 * unit);
  });
});

describe('the pause', () => {
  const NEAR = [[0, 5], [0.8, 6], [0.5, 5.4]] as const;
  const FAR = [[-6, 1], [6, 10], [6, 9.6]] as const;

  it.each(SCREENS)('on %i by %i shows both players and the ball from above, beside the words', (width, height, insets) => {
    const frame = frameOf(width, height, insets);
    const { free } = frame;
    for (const spots of [NEAR, FAR]) {
      for (const yaw of [0, 0.7, -2.4]) {
        const view = new ViewBuffer(new Game({ seed: 1, firstBall: 0, waitForStart: true })).sample(1);
        [...view.players, view.ball].forEach((each, i) => ([each.x, each.z] = spots[i]));
        const rig = new CameraRig();
        rig.calm = true;
        rig.resize(width, height);
        rig.framings.pause = framedPause(view, yaw, frame, width, height);
        rig.setShot('pause');
        rig.update(view, 1 / 60);
        const seen = spots.map(([x, z]) => {
          const p = new Vector3(x, 0, z).project(rig.camera);
          return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
        });
        // When they are too far apart for one picture, you are the one in the middle.
        for (const [x, y] of spots === NEAR ? seen : seen.slice(0, 1)) {
          expect(x).toBeGreaterThan(free.x);
          expect(x).toBeLessThan(free.x + free.w);
          expect(y).toBeGreaterThan(free.y);
          expect(y).toBeLessThan(free.y + free.h);
        }
      }
    }
  });
});

describe('How to play', () => {
  it('has one thing for every floor, each short enough to read at once', () => {
    expect(LESSONS).toHaveLength(FLOORS);
    const points = { inside: 1, outside: 2, goal: 'First to 11 wins' };
    for (const { name, say, also } of LESSONS) {
      for (const controls of ['touch', 'keys'] as const) {
        expect([wordsOf(say, controls, points), also ? wordsOf(also, controls, points) : ''].join(' ').split(/\s+/).filter(Boolean).length, name).toBeLessThanOrEqual(26);
      }
    }
  });
});

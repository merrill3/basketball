import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { PersonId } from '../src/config.ts';
import { CameraRig } from '../src/render/camera.ts';
import type { GameView } from '../src/render/view.ts';
import { ViewBuffer } from '../src/render/view.ts';
import { Game } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { practiceRules } from '../src/sim/rules.ts';
import type { GameEvent } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { ScriptedPlayer } from '../tools/scripted-player.ts';
import { liveGame, put } from './support/court.ts';

/** Pictures per second, and game steps in each of them. */
const FPS = 60;
const STEPS = 2;
/** A phone on its side and upright, and a computer. */
const SCREENS = [[844, 390], [390, 664], [1280, 720]] as const;

type OnScreen = (x: number, y: number, z: number) => [number, number];

/** Watches a whole game. `onScreen` says where a point of the court is, in pixels from the middle of the picture. */
function watch(
  [width, height]: readonly [number, number],
  level: PersonId,
  seed: number,
  show: (view: GameView, onScreen: OnScreen) => void,
): void {
  const game = new Game({ seed, firstBall: 0 });
  const me = new ScriptedPlayer(0, seed + 1);
  const foe = new Opponent(1, level, seed + 2);
  const views = new ViewBuffer(game);
  const rig = new CameraRig();
  rig.calm = true;
  rig.resize(width, height);
  const point = new Vector3();
  const onScreen: OnScreen = (x, y, z) => {
    point.set(x, y, z).project(rig.camera);
    return [(point.x * width) / 2, (point.y * height) / 2];
  };
  while (game.phase !== 'over' && game.time < 600) {
    const events: GameEvent[] = [];
    for (let k = 0; k < STEPS; k++) {
      game.step([me.update(game), foe.update(game)]);
      views.capture(game);
      events.push(...game.events);
    }
    const view = views.sample(1);
    rig.react(events);
    rig.update(view, 1 / FPS);
    show(view, onScreen);
  }
}

describe('camera', () => {
  it.each(SCREENS)('keeps the ball, both players and the hoop in a picture of %i by %i', (width, height) => {
    let pictures = 0;
    let missing = 0;
    const check = ([x, y]: [number, number]): void => {
      if (Math.abs(x) > width / 2 || Math.abs(y) > height / 2) missing++;
    };
    for (const level of ['tymko', 'vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap'] as const) {
      watch([width, height], level, 5, (view, onScreen) => {
        pictures++;
        for (const p of view.players) {
          check(onScreen(p.x, p.y, p.z));
          check(onScreen(p.x, p.y + p.body.height, p.z));
        }
        check(onScreen(view.ball.x, view.ball.y, view.ball.z));
        check(onScreen(0, 3.05, 0));
      });
    }
    expect(missing / pictures).toBeLessThan(0.002);
  });

  it('steps aside while the neighbor has the ball at the top, so that they do not cover you', () => {
    const [width, height] = SCREENS[0];
    const game = liveGame({ offense: 1, me: [0, 6.2], foe: [0, 7.4] });
    put(game, 0, 0, 6.2);
    put(game, 1, 0, 7.4);
    const views = new ViewBuffer(game);
    views.capture(game);
    const rig = new CameraRig();
    rig.calm = true;
    rig.resize(width, height);
    for (let i = 0; i < 180; i++) rig.update(views.sample(1), 1 / FPS);
    const head = (id: 0 | 1): Vector3 => {
      const { x, z } = game.players[id].pos;
      return new Vector3(x, 1.8, z).project(rig.camera);
    };
    const across = ((head(0).x - head(1).x) * width) / 2;
    const up = ((head(0).y - head(1).y) * height) / 2;
    expect(Math.abs(across)).toBeGreaterThan(10);
    expect(Math.hypot(across, up)).toBeGreaterThan(22);
  });

  it('shows who defends beside you in every try of Dribbling practice, before you push', () => {
    const [width, height] = SCREENS[0];
    const placeFor = (done: readonly unknown[]): { x: number; z: number } => ({ x: 0, z: 10.1 - 0.7 * done.length });
    const game = new Game({ seed: 3, rules: practiceRules('11'), round: { part: 'dribbling', tries: 11, placeFor } });
    const views = new ViewBuffer(game);
    const rig = new CameraRig();
    rig.calm = true;
    rig.resize(width, height);
    const point = new Vector3();
    let live = 0;
    let seen = 0;
    for (let i = 0; i < 60 * FPS && game.phase !== 'over'; i++) {
      const push = game.phase === 'live' && game.time - live > 0.5;
      const asked = game.round!.tries.length % 2 ? -1 : 1;
      let begins = false;
      for (let k = 0; k < STEPS; k++) {
        game.step([{ ...idleInput(), moveX: push && game.round!.asks ? asked : 0 }, idleInput()]);
        views.capture(game);
        if (game.events.some(({ type }) => type === 'live')) live = game.time;
        begins ||= game.events.some(({ type }) => type === 'live');
      }
      rig.update(views.sample(1), 1 / FPS);
      if (!begins) continue;
      seen++;
      const [me, foe] = game.players.map(({ pos }) => (point.set(pos.x, 1, pos.z).project(rig.camera).x * width) / 2);
      // A trunk is about 20 of these wide there, and the way that is asked for stays free.
      expect((me - foe) * asked).toBeGreaterThan(9);
    }
    expect(seen).toBe(11);
  });

  it('does not start or stop with a jerk, not even when the ball changes hands', () => {
    // Points on the ground left and right of the lane, and the hoop. How far they move from one
    // picture to the next, and how much that changes.
    const marks = [[-4, 0, 5], [4, 0, 5], [0, 3.05, 0]] as const;
    let hardest = 0;
    for (const seed of [1, 4, 6]) {
      let before: number[] | null = null;
      let moved: number[] | null = null;
      watch(SCREENS[0], 'lesia', seed, (_, onScreen) => {
        const now = marks.flatMap(([x, y, z]) => onScreen(x, y, z));
        const moves = before?.map((at, i) => now[i] - at) ?? null;
        if (moves && moved) moves.forEach((m, i) => (hardest = Math.max(hardest, Math.abs(m - moved![i]))));
        moved = moves;
        before = now;
      });
    }
    expect(hardest).toBeLessThan(4);
  });
});

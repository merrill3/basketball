import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Difficulty } from '../src/config.ts';
import { CameraRig } from '../src/render/camera.ts';
import type { GameView } from '../src/render/view.ts';
import { ViewBuffer } from '../src/render/view.ts';
import { Game } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import type { GameEvent } from '../src/sim/types.ts';
import { ScriptedPlayer } from '../tools/scripted-player.ts';

/** Pictures per second, and game steps in each of them. */
const FPS = 60;
const STEPS = 2;
/** A phone on its side and upright, and a computer. */
const SCREENS = [[844, 390], [390, 664], [1280, 720]] as const;

type OnScreen = (x: number, y: number, z: number) => [number, number];

/** Watches a whole game. `onScreen` says where a point of the court is, in pixels from the middle of the picture. */
function watch(
  [width, height]: readonly [number, number],
  level: Difficulty,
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
    for (const level of ['easy', 'medium', 'hard'] as const) {
      watch([width, height], level, 5, (view, onScreen) => {
        pictures++;
        for (const p of view.players) {
          check(onScreen(p.x, p.y, p.z));
          check(onScreen(p.x, p.y + 1.9, p.z));
        }
        check(onScreen(view.ball.x, view.ball.y, view.ball.z));
        check(onScreen(0, 3.05, 0));
      });
    }
    expect(missing / pictures).toBeLessThan(0.002);
  });

  it('does not start or stop with a jerk, not even when the ball changes hands', () => {
    // Points on the ground left and right of the lane, and the hoop. How far they move from one
    // picture to the next, and how much that changes.
    const marks = [[-4, 0, 5], [4, 0, 5], [0, 3.05, 0]] as const;
    let hardest = 0;
    for (const seed of [1, 4, 6]) {
      let before: number[] | null = null;
      let moved: number[] | null = null;
      watch(SCREENS[0], 'medium', seed, (_, onScreen) => {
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

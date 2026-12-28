import type { Difficulty } from '../config.ts';
import type { GameEvent } from '../sim/types.ts';
import type { Footfall, GameView } from './view.ts';

/** Which picture the camera composes. */
export type Shot = 'title' | 'play' | 'results';

/**
 * Everything the app needs from the graphics. The app hands over what to show;
 * nothing here can change the game.
 */
export interface Stage {
  /** Direction the camera looks along the ground, so W always means up the screen. */
  readonly cameraYaw: number;
  /** Share of the full resolution it draws at. Below 1 on devices that need it to keep up. */
  readonly sharpness: number;
  /** Feet that came down in the last frame drawn. */
  readonly steps: readonly Footfall[];
  resize(width: number, height: number): void;
  /** Dresses the opponent for a difficulty. */
  setOpponent(level: Difficulty): void;
  /** Changes the picture and returns how many seconds the camera needs to get there. */
  setShot(shot: Shot): number;
  /** Where that neighbor's window is on screen, in CSS pixels. */
  windowOnScreen(level: Difficulty): { x: number; y: number };
  /**
   * Draws one frame. `events` are the game events since the last frame. `dt` is
   * real time, `gameDt` is game time and is 0 while paused.
   */
  render(view: GameView, events: readonly GameEvent[], dt: number, gameDt: number): void;
}

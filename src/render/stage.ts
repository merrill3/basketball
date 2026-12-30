import type { PersonId, Rival } from '../config.ts';
import type { GameEvent, PlayerId } from '../sim/types.ts';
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
  /** Puts that opponent on the court. */
  setOpponent(rival: Rival): void;
  /** Changes the picture and returns how many seconds the camera needs to get there. */
  setShot(shot: Shot): number;
  /** How clearly the circle for the timing of your shot shows, 0..1. */
  showTimingHelp(strength: number): void;
  /** Whose paintings stay beside the court: everybody you have ever beaten. */
  showBeaten(people: readonly string[]): void;
  /** Where a score belongs on screen, in CSS pixels: at the outer edge of that block, on top of so many lit floors. */
  scoreOnScreen(player: PlayerId, floors: number): { x: number; y: number };
  /** Where that neighbor's window is on screen, in CSS pixels. */
  windowOnScreen(person: PersonId): { x: number; y: number };
  /**
   * Draws one frame. `events` are the game events since the last frame. `dt` is
   * real time, `gameDt` is game time and is 0 while paused.
   */
  render(view: GameView, events: readonly GameEvent[], dt: number, gameDt: number): void;
}

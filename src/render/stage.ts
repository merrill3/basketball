import type { Rival } from '../config.ts';
import type { GameEvent } from '../sim/types.ts';
import type { Footfall, GameView } from './view.ts';

/** Which picture the camera composes: the title from straight above, one neighbor up close, the game, the same from above while it waits, the winner, or the row of a finished practice from above. */
export type Shot = 'title' | 'pick' | 'play' | 'pause' | 'results' | 'row';

/** A word for the court. */
export interface Call {
  word: string;
  /** How long it lies there. */
  seconds: number;
  /** Why you lost the ball. If it was loose first and they got it, the court says this afterward. */
  why: boolean;
}

/** How the page is laid out over the yard on the title, in CSS pixels. See src/ui/hopscotch.ts. */
export interface TitleFrame {
  upright: boolean;
  /** Size of a unit of that layout. */
  unit: number;
  /** The far line of the court goes here. */
  line: number;
  /** Where a neighbor stands on their own page: their middle, and on an upright phone the lines for head and feet. */
  person: { x: number; head: number; feet: number };
  /** The ball lies here. */
  ball: { x: number; y: number };
  /** The part of the page that a pause leaves to the players. */
  free: { x: number; y: number; w: number; h: number };
  /** What stands on the page after a practice: nothing of the row may lie under it. */
  covered: readonly { x: number; y: number; w: number; h: number }[];
}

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
  /** Shows play as `setShot` does, but by way of the sky: the page goes under in a cloud, and the camera comes down through the clouds over the town.
   * `again` takes a shorter way. Not for people who asked for less motion. */
  comeDown(again: boolean): void;
  /** The camera is on that way, and the yard still far below. */
  readonly flies: boolean;
  /** Somebody cannot wait: the rest of that way goes quickly. */
  hurry(): void;
  /** Seconds until the camera has arrived, on that way or any other. */
  readonly arrivesIn: number;
  /** How clearly the circle for the timing of your shot shows, 0..1. */
  showTimingHelp(strength: number): void;
  /** A short call like "Stolen", in chalk on the court. */
  say(call: Call): void;
  /** Whose paintings stay beside the court: everybody you have ever beaten. */
  showBeaten(people: readonly string[]): void;
  /** Fits the yard to the page of the title. */
  frameTitle(frame: TitleFrame): void;
  /** On the page of a neighbor: which kind of game is in the middle of the row, by its place in the list. Between two while a thumb holds it. */
  slideGames(to: number, held: boolean): void;
  /** Builds a neighbor before they are needed, which takes a moment. Returns false when that was done already. */
  prepare(rival: Rival): boolean;
  /**
   * Draws one frame. `events` are the game events since the last frame. `dt` is
   * real time, `gameDt` is game time and is 0 while paused.
   */
  render(view: GameView, events: readonly GameEvent[], dt: number, gameDt: number): void;
}

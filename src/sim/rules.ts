import { GAME_LENGTHS, SCORING } from '../config.ts';

export type GameLength = (typeof GAME_LENGTHS)[number];
export type Scoring = (typeof SCORING)[number];

/** What one game is played for. Another mode is another set of these. */
export interface GameRules {
  /** Points for a basket from inside and from outside the arc. */
  inside: number;
  outside: number;
  /** Whoever gets this many points first wins at once. Null: only the clock ends the game. Without either it is practice, and never ends. */
  target: number | null;
  /** Seconds on the clock, which runs only while the ball is in play. Null: no clock. */
  seconds: number | null;
}

/** "11" is a number of points to win, "3:00" a time on the clock. */
export function rulesOf(length: GameLength, scoring: Scoring): GameRules {
  const [inside, outside] = scoring.split('-').map(Number);
  const [minutes, seconds] = length.split(':').map(Number);
  return seconds === undefined
    ? { inside, outside, target: minutes, seconds: null }
    : { inside, outside, target: null, seconds: minutes * 60 + seconds };
}

/** Nobody wins and nothing runs out: play for as long as you like. */
export const practiceRules = (scoring: Scoring): GameRules => ({ ...rulesOf(GAME_LENGTHS[0], scoring), target: null, seconds: null });

export const isPractice = ({ target, seconds }: GameRules): boolean => target === null && seconds === null;

/** The game everybody starts with. */
export const STREET_RULES: GameRules = rulesOf(GAME_LENGTHS[0], SCORING[0]);

/** A game with more seconds than this on the clock is a long one. */
const LONG_GAME = 200;

/** The blocks that keep score have this many floors. */
export const FLOORS = 11;

/**
 * How many floors of your block these points light. The top floor is for the winner. More than the
 * block has go on as lamps on the roof. With a clock, nobody knows the end: one floor for every
 * basket from inside, or for every two of them in a long game, so that there is still room at the end.
 */
export function floorsFor(points: number, { target, inside, seconds }: GameRules): number {
  if (target === null) return Math.ceil(points / inside / ((seconds ?? 0) > LONG_GAME ? 2 : 1));
  if (points >= target) return FLOORS + points - target;
  return Math.min(FLOORS - 1, Math.ceil((points * FLOORS) / target));
}

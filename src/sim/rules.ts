import { GAMES, USUAL_GAME } from '../config.ts';

export type GameName = (typeof GAMES)[number]['name'];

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

/** The rules of a game from the list in src/config.ts. */
export function rulesOf(name: GameName): GameRules {
  const game = GAMES.find((each) => each.name === name)!;
  return {
    inside: game.inside,
    outside: game.outside,
    target: 'points' in game ? game.points : null,
    seconds: 'seconds' in game ? game.seconds : null,
  };
}

/** What was chosen last time, or the usual game if this version does not have it any more. */
export const gameFrom = (stored: string | null): GameName => GAMES.find(({ name }) => name === stored)?.name ?? USUAL_GAME;

/** Nobody wins and nothing runs out: play for as long as you like. Baskets count as in the game you chose. */
export const practiceRules = (name: GameName): GameRules => ({ ...rulesOf(name), target: null, seconds: null });

export const isPractice = ({ target, seconds }: GameRules): boolean => target === null && seconds === null;

/** The game everybody starts with. */
export const STREET_RULES: GameRules = rulesOf(USUAL_GAME);

/** A game with more seconds than this on the clock is a long one. */
const LONG_GAME = 120;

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

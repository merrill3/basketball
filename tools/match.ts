/** Plays whole games without graphics. Used by the balance report and the tests. */
import type { Difficulty, OpponentTuning } from '../src/config.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import type { GameEvent, PlayerId, PlayerInput, PlayerStats } from '../src/sim/types.ts';
import { ScriptedPlayer } from './scripted-player.ts';

export interface Controller {
  update(game: Game): PlayerInput;
}

export interface MatchResult {
  finished: boolean;
  winner: PlayerId | null;
  score: [number, number];
  /** Minutes of play. */
  minutes: number;
  stats: [PlayerStats, PlayerStats];
  counts: Record<string, number>;
}

/** A game this long counts as stuck. A normal one takes three to six minutes. */
export const MAX_MINUTES = 40;

export function playMatch(
  seed: number,
  players: [Controller, Controller],
  firstBall: PlayerId,
  onEvent?: (e: GameEvent, game: Game) => void,
): MatchResult {
  const game = new Game({ seed, firstBall });
  const counts: Record<string, number> = {};
  const limit = (MAX_MINUTES * 60) / STEP;
  for (let i = 0; i < limit && game.phase !== 'over'; i++) {
    game.step([players[0].update(game), players[1].update(game)]);
    for (const e of game.events) {
      const key = e.type === 'violation' ? `violation:${e.kind}` : e.type === 'shot' ? `shot:${e.shot.kind}` : e.type;
      counts[key] = (counts[key] ?? 0) + 1;
      onEvent?.(e, game);
    }
  }
  return {
    finished: game.phase === 'over',
    winner: game.winner,
    score: [game.score[0], game.score[1]],
    minutes: game.time / 60,
    stats: game.stats,
    counts,
  };
}

/** The scripted player (side 0) against the computer opponent (side 1). */
export function scriptedMatch(seed: number, level: Difficulty | OpponentTuning): MatchResult {
  return playMatch(
    seed,
    [new ScriptedPlayer(0, seed * 7 + 1), new Opponent(1, level, seed * 13 + 5)],
    (seed % 2) as PlayerId,
  );
}

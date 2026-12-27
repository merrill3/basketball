import type { Difficulty } from '../../src/config.ts';
import { scriptedMatch } from '../../tools/match.ts';

export interface Series {
  played: number;
  finished: number;
  /** Share of games won by the scripted player, 0..100. */
  winRate: number;
  longestMinutes: number;
  scores: [number, number][];
}

export function playSeries(level: Difficulty, games: number): Series {
  const series: Series = { played: games, finished: 0, winRate: 0, longestMinutes: 0, scores: [] };
  let wins = 0;
  for (let seed = 1; seed <= games; seed++) {
    const r = scriptedMatch(seed, level);
    if (r.finished) series.finished++;
    if (r.winner === 0) wins++;
    series.longestMinutes = Math.max(series.longestMinutes, r.minutes);
    series.scores.push(r.score);
  }
  series.winRate = (100 * wins) / games;
  return series;
}

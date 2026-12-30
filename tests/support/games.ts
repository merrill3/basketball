import type { PersonId } from '../../src/config.ts';
import { scriptedMatch } from '../../tools/match.ts';
import type { MatchResult } from '../../tools/match.ts';
import { gamesToJudge, Run } from './more-games.ts';

/** The scripted player against the same opponent, many times. */
export class Series {
  private readonly run: Run<MatchResult>;
  private readonly level: PersonId;
  /** Games that are always played. */
  private readonly games: number;

  constructor(level: PersonId, games: number) {
    this.level = level;
    this.games = games;
    this.run = new Run((seed) => scriptedMatch(seed, level));
  }

  /** The games that are always played, one by one. */
  get results(): readonly MatchResult[] {
    return this.run.first(this.games);
  }

  /** Share of games won by the scripted player, 0..100. After many games if it does not fit after the usual ones. */
  winRate(fits: (rate: number) => boolean): number {
    return this.judge('win rate', fits, (r) => (r.winner === 0 ? 100 : 0));
  }

  /** How often the opponent took the ball away, per game, in the same way. */
  steals(fits: (perGame: number) => boolean): number {
    return this.judge('steals', fits, (r) => r.stats[1].steals);
  }

  private judge(what: string, fits: (value: number) => boolean, of: (r: MatchResult) => number): number {
    const mean = (games: number): number => this.run.mean(games, of);
    return mean(gamesToJudge(this.games, `${what} against ${this.level}`, (n) => fits(mean(n))));
  }
}

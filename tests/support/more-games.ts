/**
 * A result that is outside its band after the first games may only be bad luck. Then the same seeds go on up to this many
 * games, and all of them together are judged by the same band. What is really outside stays outside.
 */
export const MANY_GAMES = 600;

/** A run of games that can be longer later. The ones that are played already are not played again. */
export class Run<Result> {
  private readonly played: Result[] = [];
  private readonly play: (seed: number) => Result;

  constructor(play: (seed: number) => Result) {
    this.play = play;
  }

  /** The games with the seeds 1 to `games`. */
  first(games: number): readonly Result[] {
    while (this.played.length < games) this.played.push(this.play(this.played.length + 1));
    return this.played.slice(0, games);
  }

  mean(games: number, of: (result: Result) => number): number {
    return this.first(games).reduce((sum, r) => sum + of(r), 0) / games;
  }
}

/** How many games to judge: `games` if that `fits`, and otherwise all of them. Says so, because it takes longer. */
export function gamesToJudge(games: number, what: string, fits: (games: number) => boolean): number {
  if (fits(games)) return games;
  console.warn(`${what}: outside its band after ${games} games, playing on to ${MANY_GAMES}`);
  return MANY_GAMES;
}

/** Milliseconds that a test may take when it plays on, also on a busy computer. */
export const PLAYING_ON = 400_000;

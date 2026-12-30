import type { GameView } from './view.ts';

/** A ball that nobody has counts as loose below this height: above it, it is still on its way to the hoop. */
const BELOW = 2.6;
/** It stays loose at least this long, so that the word never only flashes. */
const LEAST = 0.4;

/** Whether the ball can be picked up right now. */
export class LooseBall {
  private left = 0;

  watch(view: GameView, dt: number): boolean {
    if (view.phase !== 'live') this.left = 0;
    else if (view.ball.owner !== null) this.left -= dt;
    else if (view.upForGrabs && view.ball.y < BELOW) this.left = LEAST;
    return this.left > 0;
  }
}

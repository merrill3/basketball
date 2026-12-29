import { MOVE, USUAL } from '../config.ts';
import type { Footfall, GameView } from '../render/view.ts';
import { clamp01, lerp } from '../sim/vec.ts';
import type { Deck } from './deck.ts';
import { LEVEL, SHOES } from './tuning.ts';

/** Gives every foot that comes down its sound: a step, a sole that scrapes, or rubber that squeals. */
export class Footwork {
  private readonly deck: Deck;
  private time = 0;
  /** Seconds until each player may squeal again, and until anyone may. */
  private readonly rest = [0, 0];
  private restBoth = 0;

  constructor(deck: Deck) {
    this.deck = deck;
  }

  update(view: GameView, steps: readonly Footfall[]): void {
    const gone = Math.max(0, view.time - this.time);
    this.time = view.time;
    this.restBoth -= gone;
    this.rest.forEach((left, i) => (this.rest[i] = left - gone));
    for (const step of steps) this.hear(step, view.phase === 'live', view.players[step.player].body.mass / USUAL.mass);
  }

  /** `heavy` is the weight compared to the usual: more of it sounds lower and louder. */
  private hear(step: Footfall, live: boolean, heavy: number): void {
    const { x, z, player, strain } = step;
    const speed = Math.hypot(step.vx, step.vz);
    const close = player === 0 ? SHOES.yours : 0;
    const quick = clamp01((speed - 2) / 4);
    // Speeding up is quiet. Slowing down and turning is what costs rubber.
    const worn = strain * speed;
    if (live && worn > SHOES.squealAt && this.rest[player] <= 0 && this.restBoth <= 0) {
      this.rest[player] = SHOES.rest;
      this.restBoth = SHOES.restBoth;
      this.deck.play('squeak', LEVEL.squeak + close + lerp(-4, 1, quick), { x, z, rate: lerp(1.12, 0.92, quick) });
      return;
    }
    if (live && worn > SHOES.scrapeAt) {
      this.deck.play('step', LEVEL.step + close + 4, { x, z, rate: 0.9 });
      return;
    }
    const pace = clamp01(speed / MOVE.sprintSpeed);
    const level = LEVEL.step + close + lerp(-7, 3, pace) + SHOES.louder * Math.log2(heavy);
    this.deck.play('step', level, { x, z, rate: lerp(1.08, 0.94, pace) * heavy ** SHOES.lower });
  }
}

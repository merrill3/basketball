import { MOVE } from '../config.ts';
import type { GameView, PlayerView } from '../render/view.ts';
import { clamp01, lerp } from '../sim/vec.ts';
import type { Deck } from './deck.ts';
import { LEVEL, SHOES } from './tuning.ts';

interface Feet {
  vx: number;
  vz: number;
  /** Meters since the last footfall. */
  walked: number;
  /** Speed braked away or turned aside in the last moment. */
  strain: number;
  /** Seconds until the next squeal may come. */
  rest: number;
}

const feet = (): Feet => ({ vx: 0, vz: 0, walked: 0, strain: 0, rest: 0 });

/** Meters until the next footfall. */
function stepOf(p: PlayerView): number {
  const run = clamp01((p.speed - 1.4) / (MOVE.runSpeed * 0.9 - 1.4));
  // Defenders face the ball and shuffle with short quick steps, until they have to turn and run.
  if (!p.hasBall && !p.sprinting) return lerp(SHOES.slide, SHOES.run, clamp01(p.speed / MOVE.runSpeed) ** 4);
  return lerp(lerp(SHOES.walk, SHOES.run, run), SHOES.sprint, clamp01((p.speed - MOVE.runSpeed) / (MOVE.sprintSpeed - MOVE.runSpeed)));
}

/** Hears shoes in how the players move: steps by distance, and rubber that scrapes and squeals on stops and cuts. */
export class Footwork {
  private readonly deck: Deck;
  private readonly pairs: [Feet, Feet] = [feet(), feet()];
  private time = 0;
  /** Seconds until anyone may squeal again. */
  private rest = 0;

  constructor(deck: Deck) {
    this.deck = deck;
  }

  update(view: GameView): void {
    const gone = view.time - this.time;
    this.time = view.time;
    // A new game starts its clock again.
    const jumped = gone < 0 || gone > 0.2;
    this.rest -= gone;
    for (const p of view.players) {
      const f = this.pairs[p.id];
      if (!jumped && gone > 0 && !p.airborne) this.walk(p, f, view.phase === 'live', gone);
      f.vx = p.vx;
      f.vz = p.vz;
    }
  }

  private walk(p: PlayerView, f: Feet, live: boolean, gone: number): void {
    const close = p.id === 0 ? SHOES.yours : 0;
    f.rest -= gone;
    f.strain *= Math.exp(-gone / SHOES.forget);
    const before = Math.hypot(f.vx, f.vz);
    if (before > 1.5) {
      const ux = f.vx / before;
      const uz = f.vz / before;
      const dx = p.vx - f.vx;
      const dz = p.vz - f.vz;
      // Speeding up is quiet. Slowing down and turning is what costs rubber.
      f.strain += Math.hypot(Math.min(0, dx * ux + dz * uz), dx * uz - dz * ux);
    }
    if (live && f.rest <= 0 && this.rest <= 0 && f.strain > SHOES.scrapeAt) {
      const squeals = f.strain > SHOES.squealAt;
      // Wait a moment to see whether a scrape grows into a squeal.
      if (squeals || f.strain < SHOES.squealAt * 0.85) {
        const hard = clamp01((before - 2) / 4);
        if (squeals) this.deck.play('squeak', LEVEL.squeak + close + lerp(-4, 1, hard), { x: p.x, z: p.z, rate: lerp(1.12, 0.92, hard) });
        else this.deck.play('step', LEVEL.step + close + 4, { x: p.x, z: p.z, rate: 0.9 });
        f.rest = SHOES.rest * (squeals ? 1 : 0.5);
        this.rest = SHOES.restBoth;
        f.strain = 0;
      }
    }

    if (p.speed < SHOES.slowest) {
      f.walked = 0;
      return;
    }
    f.walked += p.speed * gone;
    if (f.walked < stepOf(p)) return;
    f.walked = 0;
    const pace = clamp01(p.speed / MOVE.sprintSpeed);
    this.deck.play('step', LEVEL.step + close + lerp(-7, 3, pace), { x: p.x, z: p.z, rate: lerp(1.08, 0.94, pace) });
  }
}

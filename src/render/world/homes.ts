import type { Rng } from '../../sim/rng.ts';
import type { Lamps } from './lamps.ts';

/** Seconds between two changes: someone comes home, goes to bed or fetches a glass of water. */
const PAUSE: [number, number] = [2.5, 7];
/** Share of the windows that is lit until the light says otherwise. Never much more, or the side blocks would draw the eye from the score. */
const BUSY = 0.24;
/** One flat has the television on. Speeds of the two waves that make it flicker, in radians per second. */
const TELEVISION = { color: 0x7f8b94, bright: 0.34, flicker: 0.1, fast: 7.9, slow: 2.3 };

/** Windows of a side block, with the brightness each one has when somebody is home. */
export interface Homes {
  lamps: number[];
  bright: number[];
}

/** The evening in the side blocks: now and then a window goes on or off. */
export class HomeLights {
  private readonly lamps: Lamps;
  private readonly rng: Rng;
  private readonly all: Homes = { lamps: [], bright: [] };
  private readonly on: boolean[] = [];
  private readonly television: number;
  private lit = 0;
  /** At most this share of the windows is lit. */
  private busy = BUSY;
  private wait = PAUSE[0];
  private time = 0;

  constructor(lamps: Lamps, homes: readonly Homes[], rng: Rng) {
    this.lamps = lamps;
    this.rng = rng;
    for (const h of homes) {
      this.all.lamps.push(...h.lamps);
      this.all.bright.push(...h.bright);
    }
    this.television = Math.floor(rng.next() * this.all.lamps.length);
    lamps.color(this.all.lamps[this.television], TELEVISION.color);
    for (let i = 0; i < this.all.lamps.length; i++) {
      this.on.push(false);
      if (rng.chance(BUSY * 0.8)) this.turn(i);
    }
  }

  /** This share of the windows is lit from now on. */
  settle(share: number): void {
    this.busy = share;
    const goal = share * this.on.length;
    for (let tries = 0; tries < this.on.length * 4 && Math.abs(this.lit - goal) > 1; tries++) {
      const i = Math.floor(this.rng.next() * this.on.length);
      if (this.on[i] === this.lit > goal) this.turn(i);
    }
  }

  private turn(i: number): void {
    if (i === this.television) return;
    this.on[i] = !this.on[i];
    this.lit += this.on[i] ? 1 : -1;
    this.lamps.set(this.all.lamps[i], this.on[i] ? this.all.bright[i] : 0);
  }

  update(dt: number): void {
    this.time += dt;
    const { bright, flicker, fast, slow } = TELEVISION;
    this.lamps.set(this.all.lamps[this.television], bright + flicker * Math.sin(this.time * fast) * Math.sin(this.time * slow));
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = this.rng.range(...PAUSE);
    const i = Math.floor(this.rng.next() * this.on.length);
    if (this.on[i] || this.lit < this.on.length * this.busy) this.turn(i);
  }
}

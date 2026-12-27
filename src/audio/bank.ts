import { FEEL } from '../config.ts';
import type { Rng } from '../sim/rng.ts';
import { Rng as Random } from '../sim/rng.ts';
import { lerp } from '../sim/vec.ts';
import { toBuffer } from './mixer.ts';
import { bounce, slap } from './synth/ball.ts';
import { bump, landing, scuffle, squeak, step, swing, takeOff } from './synth/body.ts';
import { applause, cheer, groan, hope, lone, murmur, wow } from './synth/crowd.ts';
import { board, rim } from './synth/hoop.ts';
import { dunk, fence, pole } from './synth/metal.ts';
import { swish } from './synth/net.ts';
import { carHorn, floorLight, lastWhistle, tick, whistle } from './synth/signals.ts';
import type { Clip, Steps } from './synth/strip.ts';
import { air, crickets, dog, road, tram } from './synth/yard.ts';

interface Recipe {
  /** How many versions to make. The ear notices a repeat quickly in sounds that come often. */
  versions: number;
  make: (rng: Rng, version: number) => Clip | Steps;
}

/** The winning basket runs in slow motion, and its swish is stretched to match. */
const SLOW = 1 / FEEL.winSlowMotion;

/** Everything that can be heard. */
const RECIPES = {
  dribble: { versions: 7, make: (rng, i) => bounce(rng, lerp(0.5, 0.8, (i % 4) / 3)) },
  crossover: { versions: 3, make: (rng) => bounce(rng, 0.3) },
  drop: { versions: 4, make: (rng) => bounce(rng, 1) },
  tap: { versions: 3, make: (rng) => bounce(rng, 0.05) },
  rim: { versions: 5, make: (rng) => rim(rng, 1) },
  rimSoft: { versions: 5, make: (rng) => rim(rng, 0) },
  board: { versions: 3, make: (rng) => board(rng, 1) },
  boardSoft: { versions: 2, make: (rng) => board(rng, 0.1) },
  pole: { versions: 2, make: pole },
  fence: { versions: 3, make: fence },
  swish: { versions: 4, make: (rng) => swish(rng, 1) },
  rattledIn: { versions: 3, make: (rng) => swish(rng, 0) },
  lastSwish: { versions: 1, make: (rng) => swish(rng, 1, SLOW) },
  dunk: { versions: 3, make: dunk },
  block: { versions: 3, make: (rng) => slap(rng, 1) },
  steal: { versions: 2, make: (rng) => slap(rng, 0.55) },
  catch: { versions: 4, make: (rng) => slap(rng, 0) },
  bump: { versions: 3, make: bump },
  reach: { versions: 3, make: swing },
  step: { versions: 9, make: step },
  squeak: { versions: 7, make: squeak },
  scuffle: { versions: 2, make: scuffle },
  takeOff: { versions: 4, make: takeOff },
  landing: { versions: 4, make: landing },
  light: { versions: 3, make: floorLight },
  tick: { versions: 2, make: tick },
  whistle: { versions: 2, make: whistle },
  lastWhistleWon: { versions: 1, make: (rng) => lastWhistle(rng, true) },
  lastWhistleLost: { versions: 1, make: (rng) => lastWhistle(rng, false) },
  horn: { versions: 1, make: carHorn },

  air: { versions: 1, make: (rng) => air(rng, 11) },
  road: { versions: 1, make: (rng) => road(rng, 23) },
  crickets: { versions: 2, make: (rng, i) => crickets(rng, [6.7, 8.9][i], [3, 4][i]) },

  murmur: { versions: 3, make: (rng, i) => murmur(rng, [11.3, 8.7, 13.9][i], false) },
  excited: { versions: 1, make: (rng) => murmur(rng, 7.1, true) },
  cheer: { versions: 4, make: (rng, i) => cheer(rng, { people: 14, seconds: 2.6, joy: 0.9, spread: 0.32, whistles: i % 2 }) },
  polite: { versions: 3, make: (rng) => cheer(rng, { people: 6, seconds: 1.7, joy: 0.25, spread: 0.45, whistles: 0 }) },
  lastCheer: { versions: 1, make: (rng) => cheer(rng, { people: 34, seconds: 8, joy: 1, spread: 5, whistles: 5 }) },
  claps: { versions: 3, make: (rng) => applause(rng, 11, 2.8) },
  lastClaps: { versions: 1, make: (rng) => applause(rng, 16, 8.5) },
  groan: { versions: 3, make: (rng) => groan(rng, 11) },
  wow: { versions: 2, make: (rng) => wow(rng, 9) },
  hope: { versions: 2, make: (rng) => hope(rng, 8) },
  lone: { versions: 6, make: (rng, i) => lone(rng, i % 2 === 0) },

  dog: { versions: 2, make: dog },
  tram: { versions: 1, make: tram },
} satisfies Record<string, Recipe>;

export type SoundName = keyof typeof RECIPES;

const NAMES = Object.keys(RECIPES) as SoundName[];

/**
 * A computer that is busy drawing never has a spare moment. So that it gets its
 * sounds too, a turn comes at least this often, and lasts at least this long.
 * Both are in milliseconds.
 */
const TURN = { every: 40, least: 6 };

/** Runs `work` when the browser has a moment, and tells it when the moment is over. Safari never says, so it gets the shortest turns. */
function whenIdle(work: (until: number) => void): void {
  const least = (): number => performance.now() + TURN.least;
  if (typeof requestIdleCallback === 'function') {
    // Leaves a little of the spare time unused, because one step can take a while.
    requestIdleCallback((idle) => work(Math.max(least(), performance.now() + idle.timeRemaining() - 4)), { timeout: TURN.every });
  } else {
    setTimeout(() => work(least()), TURN.every);
  }
}

/**
 * Makes every sound once and keeps it. The work is done in small pieces while
 * the title is up: first one version of everything, then the variety.
 */
export class Bank {
  private readonly shelves = new Map<SoundName, AudioBuffer[]>();
  private readonly lastTaken = new Map<SoundName, number>();
  private readonly orders: (() => void | Steps)[] = [];
  private current: Steps | null = null;
  private working = false;
  private wanted = false;
  private readonly rng = new Random(1987);

  constructor() {
    const most = Math.max(...NAMES.map((name) => RECIPES[name].versions));
    for (let version = 0; version < most; version++) {
      for (const [i, name] of NAMES.entries()) {
        const recipe: Recipe = RECIPES[name];
        if (version >= recipe.versions) continue;
        this.orders.push(() => {
          const made = recipe.make(new Random(100 * i + version + 1), version);
          if ('channels' in made) this.store(name, made);
          else return this.follow(name, made);
        });
      }
    }
  }

  private store(name: SoundName, clip: Clip): void {
    const shelf = this.shelves.get(name);
    if (shelf) shelf.push(toBuffer(clip));
    else this.shelves.set(name, [toBuffer(clip)]);
  }

  /** Long recipes come in steps. The finished sound is put away after the last one. */
  private *follow(name: SoundName, steps: Steps): Steps {
    const clip = yield* steps;
    this.store(name, clip);
    return clip;
  }

  /** Puts a job in front of all others. */
  first(job: () => void): void {
    this.orders.unshift(job);
    this.setWorking(this.wanted);
  }

  setWorking(on: boolean): void {
    this.wanted = on;
    if (!on || this.working || (this.orders.length === 0 && !this.current)) return;
    this.working = true;
    whenIdle((until) => {
      this.working = false;
      if (!this.wanted) return;
      do this.workOn();
      while (performance.now() < until && (this.current || this.orders.length > 0));
      this.setWorking(true);
    });
  }

  private workOn(): void {
    if (this.current) {
      if (this.current.next().done) this.current = null;
      return;
    }
    this.current = this.orders.shift()?.() ?? null;
  }

  /** One version of a sound, never the same twice in a row. Null while it is not made yet. */
  take(name: SoundName): AudioBuffer | null {
    const shelf = this.shelves.get(name);
    if (!shelf) return null;
    let i = Math.floor(this.rng.next() * shelf.length);
    if (i === this.lastTaken.get(name)) i = (i + 1) % shelf.length;
    this.lastTaken.set(name, i);
    return shelf[i];
  }

  /** All versions made so far, for beds that play side by side. */
  all(name: SoundName): readonly AudioBuffer[] {
    return this.shelves.get(name) ?? [];
  }
}

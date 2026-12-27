import { COURT } from '../config.ts';
import { Rng } from '../sim/rng.ts';
import { clamp, clamp01, lerp } from '../sim/vec.ts';
import type { Bank, SoundName } from './bank.ts';
import type { Bus, Mixer, Voice } from './mixer.ts';
import { PLACE, VARY } from './tuning.ts';

/** Where and how a sound is played. Everything can be left out. */
export interface Take {
  /** Place on the court, in meters. */
  x?: number;
  z?: number;
  /** Speed, and with it pitch. */
  rate?: number;
  /** Treble above this is lost, on top of what the distance takes. */
  dull?: number;
  /** Seconds to skip at the start. */
  from?: number;
  bus?: Bus;
}

/** Things that have one pitch. A ring that rings differently each time would be a different ring. */
const STEADY: ReadonlySet<SoundName> = new Set<SoundName>(['rim', 'rimSoft', 'dunk', 'pole', 'light', 'tick', 'whistle', 'lastWhistleWon', 'lastWhistleLost', 'horn']);

/** Plays sounds from the bank where they happen, never twice exactly the same. */
export class Deck {
  readonly mixer: Mixer;
  private readonly bank: Bank;
  private readonly rng = new Rng(404);

  constructor(bank: Bank, mixer: Mixer) {
    this.bank = bank;
    this.mixer = mixer;
  }

  play(name: SoundName, level: number, take: Take = {}): Voice | null {
    const clip = this.bank.take(name);
    if (!clip) return null;
    const { rng } = this;
    const { x = 0, z = 0 } = take;
    // Far ends of the court lose a little treble. The hoop is far away too, but its sounds are made for that.
    const far = clamp01((PLACE.nearZ - z) / (PLACE.nearZ - PLACE.farZ));
    const air = lerp(PLACE.nearTreble, PLACE.farTreble, far);
    return this.mixer.play(
      clip,
      {
        level: level + rng.range(-VARY.level, VARY.level),
        rate: (take.rate ?? 1) * (STEADY.has(name) ? 1 : rng.range(1 - VARY.rate, 1 + VARY.rate)),
        pan: clamp(x / (COURT.halfWidth + COURT.fenceMargin), -1, 1) * PLACE.width,
        dull: Math.min(air, take.dull ?? air),
        from: take.from,
      },
      take.bus,
    );
  }
}

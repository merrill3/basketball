import { Spring } from './spring.ts';

/** What a person can feel. Each fades in and out by itself, so they blend. */
export type Feeling = 'cheer' | 'clap' | 'slump' | 'gasp' | 'tense';
const FEELINGS: readonly Feeling[] = ['cheer', 'clap', 'slump', 'gasp', 'tense'];

/** Quickness of the springs, on the way in and on the way out. */
const PACE: Record<Feeling, readonly [rise: number, fall: number]> = {
  cheer: [13, 6],
  clap: [11, 7],
  slump: [6.5, 4.5],
  gasp: [13, 6],
  tense: [6, 8],
};

interface Track {
  from: number;
  until: number;
  level: Spring;
}
const track = (): Track => ({ from: 0, until: 0, level: new Spring() });

/** One person's feelings over time. */
export class Mood {
  private clock = 0;
  private readonly tracks: Record<Feeling, Track> = {
    cheer: track(),
    clap: track(),
    slump: track(),
    gasp: track(),
    tense: track(),
  };

  /** Starts a feeling after `delay` seconds. It replaces whatever they felt until then. */
  feel(feeling: Feeling, delay: number, length: number): void {
    const at = this.clock + delay;
    for (const f of FEELINGS) this.tracks[f].until = Math.min(this.tracks[f].until, at);
    this.follow(feeling, delay, length);
  }

  /** Plans one more feeling, after the one that `feel` started. */
  follow(feeling: Feeling, delay: number, length: number): void {
    const t = this.tracks[feeling];
    t.from = this.clock + delay;
    t.until = t.from + length;
  }

  /** Lets go of the breath they were holding. */
  relax(): void {
    this.tracks.tense.until = Math.min(this.tracks.tense.until, this.clock);
  }

  /** How strongly they feel it now, from 0 to 1. */
  level(feeling: Feeling): number {
    return this.tracks[feeling].level.value;
  }

  /** Nothing is going on and nothing is planned. */
  get calm(): boolean {
    for (const f of FEELINGS) {
      const { until, level } = this.tracks[f];
      if (until > this.clock || level.value > 0.01) return false;
    }
    return true;
  }

  advance(dt: number): void {
    this.clock += dt;
    for (const f of FEELINGS) {
      const { from, until, level } = this.tracks[f];
      const active = this.clock >= from && this.clock < until;
      level.follow(active ? 1 : 0, PACE[f][active ? 0 : 1], dt);
    }
  }
}

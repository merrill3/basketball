import type { Sound } from '../app.ts';
import type { Footfall, GameView } from '../render/view.ts';
import { Rng } from '../sim/rng.ts';
import type { GameEvent } from '../sim/types.ts';
import type { Screen } from '../ui/ui.ts';
import { Agenda } from './agenda.ts';
import { Bank } from './bank.ts';
import { Deck } from './deck.ts';
import { Evening } from './evening.ts';
import { Footwork } from './footwork.ts';
import { Mixer } from './mixer.ts';
import { Neighbors } from './neighbors.ts';
import { PlayByPlay } from './play-by-play.ts';
import { yardEcho } from './synth/yard.ts';

/** Everyone who makes sound, once the browser has allowed it. */
interface Cast {
  mixer: Mixer;
  play: PlayByPlay;
  shoes: Footwork;
  neighbors: Neighbors;
  evening: Evening;
}

/**
 * All sound in the game, made in code. Without sound support, or before the
 * first click, every call simply does nothing.
 */
export class CourtSound implements Sound {
  private readonly open: () => AudioContext;
  private readonly bank = new Bank();
  private readonly agenda = new Agenda();
  private cast: Cast | null = null;
  private wanted = true;
  private allowed = false;
  private broken = typeof AudioContext === 'undefined';
  private screen: Screen = 'title';
  private time = 0;

  /** `open` is only given by tools that listen in on the sound. */
  constructor(open = (): AudioContext => new AudioContext()) {
    this.open = open;
    this.bank.setWorking(!this.broken);
  }

  get on(): boolean {
    return this.wanted;
  }

  unlock(): void {
    this.allowed = true;
    this.apply();
  }

  setOn(on: boolean): void {
    this.wanted = on;
    if (!on) this.forget();
    this.apply();
  }

  /** Drops what was still about to sound, and sends the neighbors home until play goes on. */
  private forget(): void {
    this.agenda.clear();
    this.cast?.neighbors.away();
  }

  /** Brings the sound card in line with what is wanted, allowed, and visible. */
  private apply(): void {
    if (this.broken) return;
    this.bank.setWorking(this.wanted);
    if (this.wanted && this.allowed && !this.cast) this.cast = this.setUp();
    this.cast?.mixer.setAwake(this.wanted && !document.hidden);
  }

  private setUp(): Cast | null {
    try {
      const mixer = new Mixer(this.open());
      const deck = new Deck(this.bank, mixer);
      this.bank.first(() => mixer.setEcho(yardEcho(new Rng(5), mixer.ctx.sampleRate)));
      // A hidden tab stops drawing, and should not go on murmuring either.
      document.addEventListener('visibilitychange', () => this.apply());
      return {
        mixer,
        play: new PlayByPlay(deck, this.agenda),
        shoes: new Footwork(deck),
        neighbors: new Neighbors(deck, this.bank, this.agenda),
        evening: new Evening(deck, this.bank),
      };
    } catch {
      // The browser refused. The game runs silent.
      this.broken = true;
      this.bank.setWorking(false);
      return null;
    }
  }

  update(view: GameView, events: readonly GameEvent[], steps: readonly Footfall[], dt: number, screen: Screen): void {
    const { cast } = this;
    // Only a new game turns its clock back. What the last one had planned must not sound in it.
    if (view.time < this.time) this.forget();
    this.time = view.time;
    if (screen !== this.screen) cast?.mixer.setMuffled(screen === 'paused');
    this.screen = screen;
    if (!cast) return;
    if (screen === 'paused' || !this.wanted || !cast.mixer.running) return;
    this.agenda.advance(dt);
    cast.evening.update(dt, screen !== 'title');
    if (screen === 'title') return;
    cast.play.update(view, events, dt);
    cast.shoes.update(view, steps);
    cast.neighbors.update(view, events, dt);
  }
}

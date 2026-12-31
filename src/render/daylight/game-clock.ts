import { MathUtils } from 'three';
import { DAYLIGHT } from '../../config.ts';
import { phoneHour } from './moods.ts';

/** More than this many seconds back means another game: a picture between two steps can lie one step behind the last. */
const ANOTHER = 0.02;

/**
 * What time it is in the yard. The phone's clock counts until somebody plays the game that waits, and again for a new
 * game. From then on only the game moves the hour, also while it is paused and somebody reads another page.
 */
export class GameClock {
  /** Tells the hour, and how many pass from the first throw to the last point. */
  now = (): number => DAYLIGHT.start ?? phoneHour();
  hours = DAYLIGHT.hours;
  /** The hour at the first throw of this game, and how far the light has followed it, 0..1. */
  private start = this.now();
  private gone = 0;
  /** Seconds this game has run; behind the title it runs too, with nobody playing. */
  private played = 0;
  private begun = false;

  get hour(): number {
    // Around midnight the clock starts again, so what is eased is the part of the game, not the hour.
    return (this.start + this.hours * this.gone) % 24;
  }

  /** `part` is how much of the game is over, 0..1, `played` its seconds, `live` whether the screen shows play. */
  follow(part: number, played: number, live: boolean, dt: number): void {
    if (played < this.played - ANOTHER) this.begun = false;
    this.played = played;
    if (!this.begun) this.start = this.now();
    this.begun ||= live;
    // A new game snaps back to its start: time does not run backward.
    this.gone = part < this.gone ? part : MathUtils.lerp(this.gone, part, dt === 0 ? 1 : 1 - Math.exp(-dt / DAYLIGHT.ease));
  }
}

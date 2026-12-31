import { MathUtils } from 'three';
import { DAYLIGHT } from '../../config.ts';
import { phoneHour } from './moods.ts';

/** More than this many seconds back means another game: a picture between two steps can lie one step behind the last. */
const ANOTHER = 0.02;

/** How many hours pass in a game begun at this hour: always as many, but the later in the evening, the closer to sunrise it ends. */
export function hoursFrom(start: number, hours: number = DAYLIGHT.hours): number {
  const { late, sunrise } = DAYLIGHT;
  if (hours === 0) return 0;
  if (start < sunrise - hours) return sunrise - start;
  const share = MathUtils.clamp((start - late[0]) / (late[1] - late[0]), 0, 1);
  return MathUtils.lerp(hours, 24 + sunrise - start, share);
}

/**
 * What time it is in the yard. The phone's clock counts until somebody plays the game that waits, and again for a new
 * game. From then on only the game moves the hour, also while it is paused and somebody reads another page.
 */
export class GameClock {
  /** Tells the hour, and how many pass in a game that does not start late. */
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
    return (this.start + hoursFrom(this.start, this.hours) * this.gone) % 24;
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

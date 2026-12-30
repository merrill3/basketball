import { ROUND, SHOT } from '../config.ts';
import type { Rng } from './rng.ts';
import { STEP } from './game.ts';
import type { PlayerInput, PlayerState } from './types.ts';
import { idleInput } from './types.ts';

/** Who shoots in Defense practice: waits for your thumb, and then shoots at a moment nobody can know, sometimes after a fake. */
export class Shooter {
  /** Game time at which the feet leave the ground, or null as long as it still waits for you. */
  feetAt: number | null = null;
  /** The ball has left the hands, at this game time. */
  thrownAt: number | null = null;
  /** You have let go in this try. */
  counted = false;
  private readonly input = idleInput();
  private readonly rng: Rng;
  private readonly total: number;
  private readyAt = 0;
  private shootsAt = Infinity;
  private fakeAt = Infinity;
  private fakesLeft: number = ROUND.defense.fakes;
  private withFake = false;
  private pressed = false;

  constructor(rng: Rng, total: number) {
    this.rng = rng;
    this.total = total;
  }

  /** The ball is in play for the next try. */
  begin(time: number, done: number): void {
    this.feetAt = this.thrownAt = null;
    this.counted = this.pressed = false;
    this.fakeAt = this.shootsAt = Infinity;
    this.readyAt = time + ROUND.defense.waits;
    // So many fakes among the tries without a circle, and nobody knows in which.
    this.withFake = done >= ROUND.defense.circles && this.rng.chance(this.fakesLeft / (this.total - done));
    if (this.withFake) this.fakesLeft--;
  }

  /** Watches your button. Returns true in the step in which it is let go for the first time. */
  letsGo(time: number, button: boolean): boolean {
    if (this.feetAt === null && (button || time >= this.readyAt)) {
      let at = time + this.rng.range(...ROUND.defense.first);
      if (this.withFake) {
        this.fakeAt = at;
        at += this.rng.range(...ROUND.defense.afterFake);
      }
      this.shootsAt = at;
      // Pressed in one step, off the ground in the one after the knees are bent.
      this.feetAt = at + SHOT.windUp + STEP;
    }
    const letGo = this.pressed && !button && !this.counted;
    this.pressed = button;
    return letGo;
  }

  play(time: number, { shot, action, actionTime }: PlayerState): PlayerInput {
    const { fakeAt, input } = this;
    const shoots = this.thrownAt === null && time >= this.shootsAt;
    const atTop = shot !== null && action === 'shoot' && actionTime >= shot.apexTime - STEP * 1.5;
    input.shoot = shoots ? !atTop : time >= fakeAt && time < fakeAt + ROUND.defense.fakeFor;
    return input;
  }

  /** How far the shot has come for the circle, 1 as the feet leave the ground, or null if there is none to see. */
  closing(time: number, done: number): number | null {
    if (this.feetAt === null || this.counted || this.thrownAt !== null || done >= ROUND.defense.circles) return null;
    const closing = comeAt(time - this.feetAt);
    return closing < 0 ? null : closing;
  }
}

/** The same for a moment so many seconds from the one in which the feet leave the ground. */
export const comeAt = (off: number): number => 1 + off / ROUND.defense.closes;

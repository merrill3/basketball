import type { Sound } from '../app.ts';

/** All sound in the game, made in code. */
export class CourtSound implements Sound {
  on = true;

  unlock(): void {}

  setOn(on: boolean): void {
    this.on = on;
  }

  update(): void {}
}

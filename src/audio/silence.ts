import type { Sound } from '../app.ts';

/** Stands in for sound until the real thing is built. */
export class Silence implements Sound {
  on = false;
  unlock(): void {}
  setOn(on: boolean): void {
    this.on = on;
  }
  update(): void {}
}

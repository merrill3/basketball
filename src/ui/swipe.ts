import { clamp } from '../sim/vec.ts';

/** A thumb that moved less than this, in CSS pixels, has tapped. */
const TAP = 10;
/** One that went at least this far wants another one, even if the row is not halfway there. */
const MEANT = 24;
/** Seconds that the row carries on at the speed of the thumb, and how many boxes that may be. */
const CARRIES = 0.16;
const FARTHEST = 3;
/** The speed is that of the last moment, in seconds. */
const LATELY = 0.09;
/** Past the ends the row gives way this far, in boxes. */
const GIVES = 0.35;

interface Spot {
  x: number;
  time: number;
}

/** One thumb on a row of boxes. It need not be exact: every swipe moves at least one box, every tap takes the nearest. No page in here, so that it can be tested. */
export class Swipe {
  private readonly count: number;
  /** The box in the middle when the thumb came down. */
  private readonly from: number;
  private readonly start: { x: number; y: number };
  private readonly spots: Spot[];
  private does: 'waits' | 'slides' | 'nothing' = 'waits';

  constructor(count: number, from: number, x: number, y: number, time: number) {
    this.count = count;
    this.from = from;
    this.start = { x, y };
    this.spots = [{ x, time }];
  }

  /** The place in the row that is in the middle now. `step` is the width of a box on the screen; times are in seconds. */
  move(x: number, y: number, time: number, step: number): number {
    this.spots.push({ x, time });
    while (this.spots.length > 2 && time - this.spots[1].time > LATELY) this.spots.shift();
    const right = Math.abs(x - this.start.x);
    const down = Math.abs(y - this.start.y);
    // Up or down is not for the row.
    if (this.does === 'waits' && Math.max(right, down) >= TAP) this.does = right >= down ? 'slides' : 'nothing';
    return this.does === 'slides' ? clamp(this.place(x, step), -GIVES, this.count - 1 + GIVES) : this.from;
  }

  /** The box it comes to rest on. `middle` is where the middle of the row is on the screen. */
  end(x: number, y: number, time: number, step: number, middle: number): number {
    this.move(x, y, time, step);
    const { from, does, spots } = this;
    const last = this.count - 1;
    if (does === 'nothing') return from;
    if (does === 'waits') return clamp(Math.round(from + (x - middle) / step), 0, last);
    const [first] = spots;
    const speed = (first.x - x) / step / Math.max(0.02, time - first.time);
    const rests = Math.round(this.place(x, step) + clamp(speed * CARRIES, -FARTHEST, FARTHEST));
    const went = this.start.x - x;
    return clamp(rests === from && Math.abs(went) >= MEANT ? from + Math.sign(went) : rests, 0, last);
  }

  private place(x: number, step: number): number {
    return this.from + (this.start.x - x) / step;
  }
}

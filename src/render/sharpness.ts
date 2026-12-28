/** Seconds after loading or a new window size that say nothing yet. */
const SETTLING = 0.8;
/** Seconds of frames to look at before judging, and the shorter look at a size that may be too much. */
const WINDOW = 1.2;
const SHORT_WINDOW = 0.4;
/** Slower than this per frame and it is worth drawing fewer pixels. */
const SLOW_FRAME = 1 / 56;
/** Each cut keeps this share of the pixels along each side. */
const CUT = 0.8;
const LOWEST = 0.5;
/** After this many smooth seconds it tries the next larger size, and waits this much longer after each failed try. */
const RETRY = 12;
const RETRY_GROWTH = 4;

/** Average without the slowest tenth, so a few hitches do not count. */
function typical(frames: number[]): number {
  frames.sort((a, b) => a - b);
  const kept = Math.max(1, Math.floor(frames.length * 0.9));
  let sum = 0;
  for (let i = 0; i < kept; i++) sum += frames[i];
  return sum / kept;
}

/**
 * Keeps the game smooth on slow graphics cards by drawing fewer pixels.
 *
 * A frame lasts a whole number of screen refreshes, so one cut may change
 * nothing and the next one may double the frame rate. That is why it goes
 * through all sizes before it decides that pixels are not the problem.
 */
export class Sharpness {
  /** Share of the full resolution to draw at, along each side. */
  scale = 1;
  private readonly frames: number[] = [];
  /** Seconds since the last judgment. Below zero while things still settle. */
  private elapsed = -SETTLING;
  /** Frame time at full size. */
  private full = 0;
  private smoothFor = 0;
  private patience = RETRY;
  /** Went up a size not long ago, and it is not yet clear that the card can take it. */
  private trying = false;
  private settled = false;

  reset(): void {
    this.scale = 1;
    this.frames.length = 0;
    this.elapsed = -SETTLING;
    this.full = 0;
    this.smoothFor = 0;
    this.patience = RETRY;
    this.trying = false;
    this.settled = false;
  }

  /** Call with the length of every frame. Returns true when the picture size should change. */
  watch(dt: number): boolean {
    if (this.settled || dt <= 0) return false;
    this.elapsed += dt;
    if (this.elapsed < 0) return false;
    this.frames.push(dt);
    const justUp = this.trying && this.smoothFor < WINDOW;
    if (this.elapsed < (justUp ? SHORT_WINDOW : WINDOW)) return false;
    const frame = typical(this.frames);
    this.frames.length = 0;
    const looked = this.elapsed;
    this.elapsed = 0;
    return frame <= SLOW_FRAME ? this.smooth(looked) : this.slow(frame);
  }

  private smooth(seconds: number): boolean {
    this.smoothFor += seconds;
    if (this.smoothFor >= RETRY) this.trying = false;
    if (this.scale === 1 || this.smoothFor < this.patience) return false;
    // It may have been slow for another reason, such as a busy computer.
    this.scale = Math.min(1, this.scale / CUT);
    this.trying = true;
    this.smoothFor = 0;
    return true;
  }

  private slow(frame: number): boolean {
    this.smoothFor = 0;
    if (this.trying) {
      this.trying = false;
      this.patience *= RETRY_GROWTH;
      this.scale *= CUT;
      return true;
    }
    if (this.scale === 1) this.full = frame;
    if (this.scale * CUT >= LOWEST) {
      this.scale *= CUT;
      return true;
    }
    if (frame < this.full * 0.93) return false;
    // Not even the smallest picture helped, so the slowness comes from somewhere else.
    this.scale = 1;
    this.settled = true;
    return true;
  }
}

/** Seconds of frames to look at before judging. */
const WINDOW = 1.2;
/** Slower than this per frame and it is worth drawing fewer pixels. */
const SLOW_FRAME = 1 / 52;
/** Each cut keeps this share of the pixels along each side. */
const CUT = 0.8;
const LOWEST = 0.5;

/**
 * Keeps the game smooth on slow graphics cards by drawing fewer pixels. It only
 * keeps a cut that really made frames faster.
 */
export class Sharpness {
  /** Share of the full resolution to draw at, along each side. */
  scale = 1;
  private readonly frames: number[] = [];
  private elapsed = 0;
  private before = 0;
  private settled = false;

  reset(): void {
    this.scale = 1;
    this.frames.length = 0;
    this.elapsed = 0;
    this.before = 0;
    this.settled = false;
  }

  /** Call with the length of every frame. Returns true when the picture size should change. */
  watch(dt: number): boolean {
    if (this.settled || dt <= 0) return false;
    this.frames.push(dt);
    this.elapsed += dt;
    if (this.elapsed < WINDOW) return false;

    // The middle value, so a few hitches, such as compiling shaders, do not count.
    const typical = this.frames.sort((a, b) => a - b)[this.frames.length >> 1];
    this.frames.length = 0;
    this.elapsed = 0;

    if (this.before > 0 && typical > this.before * 0.93) {
      // Fewer pixels did not help, so the slowness comes from somewhere else.
      this.scale = Math.min(1, this.scale / CUT);
      this.settled = true;
      return true;
    }
    if (typical < SLOW_FRAME || this.scale * CUT < LOWEST) {
      this.before = 0;
      return false;
    }
    this.before = typical;
    this.scale *= CUT;
    return true;
  }
}

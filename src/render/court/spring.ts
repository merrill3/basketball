/** Something that swings back to rest: a ring, a board. Exact for any frame length. */
export class Spring {
  value = 0;
  speed = 0;
  private readonly damp: number;
  private readonly turn: number;

  /** `beats` is swings per second. `loss` is 0 for endless swinging and 1 for none at all. */
  constructor(beats: number, loss: number) {
    const w = beats * Math.PI * 2;
    this.damp = loss * w;
    this.turn = w * Math.sqrt(1 - loss * loss);
  }

  step(dt: number): void {
    const { value: x, speed: v, damp, turn } = this;
    const fade = Math.exp(-damp * dt);
    const c = Math.cos(turn * dt);
    const s = Math.sin(turn * dt);
    const b = (v + damp * x) / turn;
    this.value = fade * (x * c + b * s);
    this.speed = fade * (v * c - (x * turn + b * damp) * s);
    if (Math.abs(this.value) < 1e-5 && Math.abs(this.speed) < 1e-3) this.value = this.speed = 0;
  }
}

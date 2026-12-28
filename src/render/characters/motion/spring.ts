/**
 * One step of a spring that goes to `target` as fast as it can without
 * swinging past it. Exact for any step length, so it looks the same at any
 * frame rate. `rate` is in 1/seconds: it covers most of the way in 4 / rate.
 * Moves the numbers from place `from` up to `to`.
 */
export function settle(
  values: Float64Array,
  speeds: Float64Array,
  targets: Float64Array,
  rate: number,
  dt: number,
  from = 0,
  to = values.length,
): void {
  const fade = Math.exp(-rate * dt);
  for (let i = from; i < to; i++) {
    const gap = values[i] - targets[i];
    const push = speeds[i] + rate * gap;
    values[i] = targets[i] + (gap + push * dt) * fade;
    speeds[i] = (speeds[i] - rate * push * dt) * fade;
  }
}

/**
 * The same for loose parts: it swings past the target once and comes back.
 * `loose` is 0 for none of that and close to 1 for a pendulum.
 */
export function sway(
  values: Float64Array,
  speeds: Float64Array,
  targets: Float64Array,
  rate: number,
  loose: number,
  dt: number,
  from = 0,
  to = values.length,
): void {
  const hold = rate * (1 - loose);
  const swing = rate * Math.sqrt(1 - (1 - loose) ** 2);
  const fade = Math.exp(-hold * dt);
  const c = Math.cos(swing * dt) * fade;
  const s = Math.sin(swing * dt) * fade;
  for (let i = from; i < to; i++) {
    const gap = values[i] - targets[i];
    const push = (speeds[i] + hold * gap) / swing;
    values[i] = targets[i] + gap * c + push * s;
    speeds[i] = (push * swing - hold * gap) * c - (gap * swing + hold * push) * s;
  }
}

/** The same for a single number. */
export class Spring {
  value: number;
  speed = 0;

  constructor(value = 0) {
    this.value = value;
  }

  update(target: number, rate: number, dt: number): number {
    const fade = Math.exp(-rate * dt);
    const gap = this.value - target;
    const push = this.speed + rate * gap;
    this.value = target + (gap + push * dt) * fade;
    this.speed = (this.speed - rate * push * dt) * fade;
    return this.value;
  }

  /** Swings past the target and back: see `sway`. */
  sway(target: number, rate: number, loose: number, dt: number): number {
    if (dt <= 0) return this.value;
    const hold = rate * (1 - loose);
    const swing = rate * Math.sqrt(1 - (1 - loose) ** 2);
    const fade = Math.exp(-hold * dt);
    const c = Math.cos(swing * dt) * fade;
    const s = Math.sin(swing * dt) * fade;
    const gap = this.value - target;
    const push = (this.speed + hold * gap) / swing;
    this.value = target + gap * c + push * s;
    this.speed = (push * swing - hold * gap) * c - (gap * swing + hold * push) * s;
    return this.value;
  }

  reset(value = 0): void {
    this.value = value;
    this.speed = 0;
  }
}

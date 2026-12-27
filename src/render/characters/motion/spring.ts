/**
 * One step of a spring that goes to `target` as fast as it can without
 * swinging past it. Exact for any step length, so it looks the same at any
 * frame rate. `rate` is in 1/seconds: it covers most of the way in 4 / rate.
 */
export function settle(
  values: Float64Array,
  speeds: Float64Array,
  targets: Float64Array,
  rate: number,
  dt: number,
): void {
  const fade = Math.exp(-rate * dt);
  for (let i = 0; i < values.length; i++) {
    const gap = values[i] - targets[i];
    const push = speeds[i] + rate * gap;
    values[i] = targets[i] + (gap + push * dt) * fade;
    speeds[i] = (speeds[i] - rate * push * dt) * fade;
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

  reset(value = 0): void {
    this.value = value;
    this.speed = 0;
  }
}

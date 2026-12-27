/** A value that follows a target without a jump in place or speed. Steps of any length give the same motion. */
export class Spring {
  value: number;
  private speed = 0;

  constructor(value = 0) {
    this.value = value;
  }

  /** `quickness` is about 5 divided by the seconds it takes to arrive. */
  follow(target: number, quickness: number, dt: number): number {
    const off = this.value - target;
    const drift = (this.speed + quickness * off) * dt;
    const keep = Math.exp(-quickness * dt);
    this.value = target + (off + drift) * keep;
    this.speed = (this.speed - quickness * drift) * keep;
    return this.value;
  }
}

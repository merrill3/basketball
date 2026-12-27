import { describe, expect, it } from 'vitest';
import { Sharpness } from '../src/render/sharpness.ts';

/** Runs frames for a while. `cost` gives the frame time at a picture size. */
function run(sharpness: Sharpness, seconds: number, cost: (scale: number, frame: number) => number): number {
  let changes = 0;
  let frame = 0;
  for (let t = 0; t < seconds; frame++) {
    const dt = cost(sharpness.scale, frame);
    t += dt;
    if (sharpness.watch(dt)) changes++;
  }
  return changes;
}

describe('sharpness', () => {
  it('stays full on a fast computer, even when the first frames stall', () => {
    const s = new Sharpness();
    const changes = run(s, 20, (_, frame) => (frame < 6 || frame % 200 === 0 ? 0.1 : 1 / 60));
    expect(changes).toBe(0);
    expect(s.scale).toBe(1);
  });

  it('draws fewer pixels until a slow graphics card keeps up', () => {
    const s = new Sharpness();
    run(s, 20, (scale) => Math.max(1 / 60, 0.028 * scale * scale));
    expect(s.scale).toBeLessThan(1);
    expect(0.028 * s.scale * s.scale).toBeLessThan(1 / 52);
  });

  it('goes back to full when fewer pixels do not help', () => {
    const s = new Sharpness();
    run(s, 20, () => 1 / 30);
    expect(s.scale).toBe(1);
  });

  it('never goes below half', () => {
    const s = new Sharpness();
    run(s, 60, (scale) => 0.09 * scale * scale);
    expect(s.scale).toBeGreaterThanOrEqual(0.5);
  });
});

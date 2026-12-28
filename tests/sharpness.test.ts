import { describe, expect, it } from 'vitest';
import { Sharpness } from '../src/render/sharpness.ts';

const REFRESH = 1 / 60;

/** The next refresh of the screen after a card has worked this long: a frame is never shown in between. */
const shown = (work: number): number => Math.ceil(work / REFRESH - 1e-6) * REFRESH;

/** Runs frames for a while. `work` gives the seconds the card needs at a picture size. */
function run(sharpness: Sharpness, seconds: number, work: (scale: number, t: number, frame: number) => number) {
  let changes = 0;
  let slow = 0;
  let last = 0;
  let frame = 0;
  for (let t = 0; t < seconds; frame++) {
    const dt = shown(work(sharpness.scale, t, frame));
    t += dt;
    last = dt;
    if (dt > REFRESH * 1.5) slow += dt;
    if (sharpness.watch(dt)) changes++;
  }
  return { changes, slow, last };
}

describe('sharpness', () => {
  it('stays full on a fast computer, even when the first frames stall', () => {
    const s = new Sharpness();
    const { changes } = run(s, 20, (_scale, _t, frame) => (frame < 6 || frame % 200 === 0 ? 0.1 : 0.01));
    expect(changes).toBe(0);
    expect(s.scale).toBe(1);
  });

  // Several of these show no gain at all from the first cut.
  it.each([18, 22, 28, 32, 36, 42, 48, 55])('gets a card that needs %i ms per frame to 60 fps', (ms) => {
    const s = new Sharpness();
    const { last } = run(s, 11, (scale) => (ms / 1000) * scale * scale);
    expect(last).toBeCloseTo(REFRESH, 6);
    expect(s.scale).toBeLessThan(1);
  });

  it('goes back to full when fewer pixels do not help', () => {
    const s = new Sharpness();
    run(s, 20, () => 1 / 30);
    expect(s.scale).toBe(1);
  });

  it('gets sharp again when the computer was only busy for a while', () => {
    const s = new Sharpness();
    run(s, 4, () => 0.045);
    expect(s.scale).toBeLessThan(1);
    run(s, 60, () => 0.01);
    expect(s.scale).toBe(1);
  });

  it('does not keep disturbing a slow card with a size it cannot draw', () => {
    const s = new Sharpness();
    const work = (scale: number): number => 0.028 * scale * scale;
    run(s, 10, work);
    const { slow } = run(s, 300, work);
    expect(slow).toBeLessThan(2);
  });

  it('never goes below half', () => {
    const s = new Sharpness();
    run(s, 60, (scale) => 0.2 * scale * scale);
    expect(s.scale).toBeGreaterThanOrEqual(0.5);
  });
});

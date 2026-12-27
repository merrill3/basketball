import type { Rng } from '../../sim/rng.ts';
import { lerp, smooth } from '../../sim/vec.ts';
import { finish } from './finish.ts';
import type { Clip } from './strip.ts';
import { Strip, hit } from './strip.ts';

/** Seconds from the ring to the bottom of the net, where the cords snap back. */
const THROUGH = 0.125;

/**
 * Swells while the ball pushes into the net, flutters over the rows of knots,
 * and thins out toward the bottom. `t` is in seconds of the game, which run
 * slower in slow motion.
 */
function slide(t: number, rows: number, phase: number): number {
  const swell = smooth(t / 0.052) ** 1.3;
  const knots = 0.8 + 0.2 * Math.sin(2 * Math.PI * (rows * t + phase));
  const fall = Math.exp(-Math.max(0, t - 0.055) / 0.085);
  const past = Math.exp(-Math.max(0, t - THROUGH) / 0.03);
  return swell * knots * fall * past;
}

/**
 * Cord sliding over the ball: air and friction from 2 to 8 kHz, quick to rise
 * and quick to fall, with a soft snap when the net springs back up. `clean` is
 * 1 for a ball that touched nothing else and 0 for one that rattled in. `slow`
 * stretches it for slow motion and keeps its brightness.
 */
export function swish(rng: Rng, clean: number, slow = 1): Clip {
  const rows = rng.range(44, 52);
  const phase = rng.next();
  const peak = lerp(3100, rng.range(4300, 4900), clean);
  const sides = [0, 1].map((side) => {
    const s = new Strip(lerp(0.5, 0.62, clean) + (slow - 1) * 0.3);
    const shape = (t: number): number => slide(t / slow, rows, phase + side * 0.12);
    // The body of it rises in pitch as the cords tighten, then falls as they let go.
    s.hiss(rng, {
      length: 0.42 * slow,
      hz: (t) => {
        const up = smooth((t * 0.42) / 0.085);
        const down = smooth((t * 0.42 - 0.1) / 0.16);
        return lerp(lerp(1900, peak, up), 2300, down);
      },
      q: 0.95,
      gain: 1,
      shape,
    });
    s.hiss(rng, { length: 0.4 * slow, hz: 7600, q: 0.9, gain: lerp(0.22, 0.5, clean), shape: (t) => shape(t) ** 1.3 });
    // Single cords ticking over the pebbled leather keep it from being plain noise.
    s.shower(rng, {
      length: 0.34 * slow,
      perSecond: (t) => 2600 * slide(t / slow, rows, phase),
      shape,
      hz: [2600, 9000],
      decay: [0.0003, 0.0012],
      tones: 1,
      gain: lerp(1.1, 0.9, clean),
    });
    // A soft push of air gives it body.
    s.hiss(rng, { length: 0.3 * slow, hz: 260, q: 0.9, gain: 0.3, shape: (t) => shape(t) });
    // The snap of the net.
    const snap = THROUGH * slow + 0.012 + side * 0.0015;
    s.hiss(rng, { at: snap, length: 0.12, hz: (t) => lerp(1700, 850, t), q: 0.9, gain: 0.72, shape: hit(0.005, 0.017) });
    s.hiss(rng, { at: snap + 0.004, length: 0.1, hz: 5600, q: 0.8, gain: 0.4, shape: hit(0.003, 0.011) });
    // The cords settle.
    s.shower(rng, {
      at: snap + 0.03,
      length: 0.3,
      perSecond: (t) => 420 * Math.exp(-t / 0.09),
      shape: (t) => Math.exp(-t / 0.1),
      hz: [2200, 7000],
      decay: [0.0005, 0.002],
      tones: 1,
      gain: 0.5,
    });
    return s;
  }) as [Strip, Strip];
  return finish(sides, { fade: 0.1 });
}

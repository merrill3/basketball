import type { Rng } from '../../sim/rng.ts';
import { lerp } from '../../sim/vec.ts';
import { AIR } from './ball.ts';
import { finish } from './finish.ts';
import type { Clip, Mode } from './strip.ts';
import { Strip, hit, push, pushes } from './strip.ts';

/**
 * Bending tones of a steel ring: 57.4 Hz times n(n^2 - 1) / sqrt(n^2 + 1) for a
 * 16 mm rod bent to the size of the hoop. They are not a musical row, which is
 * what makes it sound like steel. [tone, seconds to fade, strength]
 */
const RING: readonly [number, number, number][] = [
  [154, 0.09, 0.42],
  [436, 0.15, 0.95],
  [835, 0.165, 1.05],
  [1351, 0.15, 1.3],
  [1982, 0.125, 1.5],
  [2728, 0.1, 1.45],
  [3590, 0.08, 1.25],
  [4565, 0.06, 1],
  [5656, 0.045, 0.75],
  [6860, 0.035, 0.5],
];

/**
 * The bracket holds the ring on one side. That splits every tone in two that
 * beat against each other, and pulls the up-and-down swings lower than the
 * sideways ones. It is always the same ring: where it is hit only decides how
 * loud each tone is.
 */
export function ringOf(rng: Rng): Mode[] {
  return RING.flatMap(([hz, decay, gain], i) => {
    const split = 0.006 + 0.01 * ((i * 0.62) % 1);
    const upright = 0.9 + 0.015 * ((i * 0.38) % 1);
    const share = rng.range(0.25, 0.75);
    const strength = gain * rng.range(0.7, 1.25);
    return [
      { hz: hz * (1 - split), decay, gain: strength * share },
      { hz: hz * (1 + split), decay: decay * 0.85, gain: strength * (1 - share) },
      { hz: hz * upright, decay: decay * 0.6, gain: strength * rng.range(0.35, 0.6) },
    ];
  });
}

type Push = readonly [at: number, ms: number, strength: number];

/** Loose bolts and net hooks shaking against the ring: small hard taps, each a little weaker. */
export function rattle(s: Strip, rng: Rng, from: number, hits: number, gap: number, strength: number): Push[] {
  const taps: Push[] = [];
  let at = from;
  let level = strength;
  for (let i = 0; i < hits; i++) {
    const loud = level * rng.range(0.6, 1.2);
    taps.push([at, 0.2, loud]);
    s.hiss(rng, { at, length: 0.02, hz: rng.range(3800, 6200), q: 1.2, gain: loud * 0.4, shape: hit(0.0003, 0.0022) });
    at += gap * rng.range(0.55, 1.45);
    level *= 0.68;
  }
  return taps;
}

/** The ball on the ring. `hard` runs from 0, a last little tap, to 1, a clanged jump shot. */
export function rim(rng: Rng, hard: number): Clip {
  const s = new Strip(lerp(0.8, 1.1, hard));
  const taps = rattle(s, rng, lerp(0.022, 0.03, hard), hard > 0.5 ? 4 : 6, lerp(0.024, 0.034, hard), lerp(0.42, 0.26, hard));
  s.strike(pushes([[0, lerp(1.1, 0.6, hard), 1], ...taps]), ringOf(rng));
  // Rubber meets the steel, and the board behind it answers.
  s.thump({ hz: 118, drop: 0.3, attack: 0.002, decay: 0.028, gain: lerp(0.25, 0.5, hard) });
  s.strike(push(1.6), [
    { hz: 212, decay: 0.03, gain: 0.6 },
    { hz: 307, decay: 0.024, gain: 0.7 },
  ]);
  s.strike(push(0.6), AIR, 0.08);
  s.hiss(rng, { length: 0.03, hz: 2100, q: 0.6, gain: lerp(0.16, 0.34, hard), shape: hit(0.0004, 0.003) });
  return finish(s, { fade: 0.12 });
}

/** A wooden board on a steel frame: a short boom, and the frame buzzing for as long as the wood still swings. */
export function board(rng: Rng, hard: number): Clip {
  const s = new Strip(0.6);
  const tune = rng.range(0.97, 1.03);
  const wood = [
    [94, 0.062, 0.85],
    [149, 0.052, 0.8],
    [223, 0.044, 1],
    [318, 0.036, 1.15],
    [437, 0.03, 1.2],
    [612, 0.022, 1.1],
    [874, 0.016, 0.9],
    [1240, 0.011, 0.7],
  ].map(([hz, decay, gain]) => ({ hz: hz * tune, decay, gain: gain * rng.range(0.75, 1.25) }));
  s.strike(push(lerp(3, 2, hard)), wood, 1.3);
  s.hiss(rng, { length: 0.04, hz: (t) => lerp(1800, 800, t), q: 0.6, gain: lerp(0.18, 0.4, hard), shape: hit(0.0005, 0.005) });
  s.strike(push(0.6), AIR, 0.07);

  // The frame only touches the wood at the far end of each swing, so the buzz comes in pulses.
  const swing = new Strip(0.6);
  swing.strike(push(3), wood.slice(0, 3), 1);
  const frame = new Strip(0.6);
  frame.hiss(rng, { length: 0.5, hz: 1150, q: 5, gain: 1, shape: () => 1 });
  frame.hiss(rng, { length: 0.5, hz: 1870, q: 6, gain: 0.8, shape: () => 1 });
  frame.hiss(rng, { length: 0.5, hz: 3050, q: 5, gain: 0.55, shape: () => 1 });
  const { data } = s;
  for (let i = 0; i < data.length; i++) {
    const touch = Math.max(0, swing.data[i] - 0.05);
    data[i] += frame.data[i] * Math.min(0.5, touch) * lerp(0.4, 0.9, hard);
  }
  return finish(s.warm(1.3), { fade: 0.08 });
}

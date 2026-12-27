import type { Rng } from '../../sim/rng.ts';
import { lerp } from '../../sim/vec.ts';
import { finish } from './finish.ts';
import type { Clip, Mode } from './strip.ts';
import { Strip, hit, push } from './strip.ts';

/**
 * Air closed inside a ball rings at fixed tones. For a basketball the lowest is
 * near 970 Hz: the faint "pong" that tells a basketball from any other ball.
 * These are the tones of a hollow sphere with a 0.117 m inner radius.
 */
export const AIR: readonly Mode[] = [2.08, 3.34, 4.49, 4.51, 5.65, 5.94, 6.76, 7.29, 7.85, 8.58, 9.21].map(
  (root, i) => ({ hz: root * 467, decay: 0.046 / (1 + i * 0.16), gain: 1 / (1 + i * 0.35) }),
);

/** The rubber skin: short, dull knocks that small speakers can still play. */
const skin = (rng: Rng, tune: number): Mode[] =>
  [
    [126, 0.026, 0.55],
    [204, 0.022, 0.8],
    [322, 0.018, 1.15],
    [471, 0.015, 1.35],
    [688, 0.012, 1.25],
    [905, 0.009, 1.05],
  ].map(([hz, decay, gain]) => ({
    hz: hz * tune * rng.range(0.96, 1.04),
    decay: decay * rng.range(0.85, 1.15),
    gain: gain * rng.range(0.75, 1.25),
  }));

/** A basketball on asphalt. `hard` runs from 0, a tap, to 1, dropped from the hoop. */
export function bounce(rng: Rng, hard: number): Clip {
  const s = new Strip(0.36);
  const tune = lerp(1.12, 0.95, hard);
  s.thump({
    hz: 78 * tune * rng.range(0.97, 1.03),
    drop: lerp(0.35, 0.6, hard),
    dropTime: 0.013,
    attack: 0.002,
    decay: lerp(0.022, 0.032, hard),
    gain: 0.8,
  });
  s.strike(push(lerp(3, 1.7, hard)), skin(rng, tune), 1.15);
  s.strike(push(0.55), AIR, lerp(0.1, 0.16, hard) * rng.range(0.8, 1.2));
  // Rubber slaps down on rough ground, and the grit under it crackles.
  s.hiss(rng, {
    length: 0.06,
    hz: (t) => lerp(2300, 900, t),
    q: 0.55,
    gain: lerp(0.32, 0.85, hard),
    shape: hit(0.0005, 0.0042),
  });
  s.hiss(rng, { length: 0.05, hz: 4800, q: 0.8, gain: lerp(0.03, 0.09, hard), shape: hit(0.0004, 0.0024) });
  s.shower(rng, {
    length: 0.05,
    perSecond: (t) => 1600 * Math.exp(-t / 0.016),
    shape: (t) => Math.exp(-t / 0.014),
    hz: [1700, 6500],
    decay: [0.0004, 0.0016],
    tones: 1,
    gain: lerp(0.07, 0.16, hard),
  });
  return finish(s.warm(lerp(1.2, 1.9, hard)));
}

/**
 * An open hand on the ball. `hard` is 0 for a two-handed catch and 1 for a
 * block swatted out of the air, where the whole ball rings.
 */
export function slap(rng: Rng, hard: number): Clip {
  const s = new Strip(0.34);
  s.hiss(rng, {
    length: 0.09,
    hz: (t) => lerp(lerp(1500, 2500, hard), 900, Math.sqrt(t)),
    q: 0.7,
    gain: lerp(0.5, 1, hard),
    shape: hit(0.0006, lerp(0.0065, 0.0085, hard)),
  });
  s.hiss(rng, { length: 0.05, hz: 5600, q: 0.8, gain: 0.26 * hard, shape: hit(0.0003, 0.003) });
  // The hollow of the palm.
  s.strike(push(1.1), [
    { hz: rng.range(520, 620), decay: 0.009, gain: 1.3 },
    { hz: rng.range(860, 1050), decay: 0.006, gain: 0.8 },
  ]);
  s.strike(push(2.2), skin(rng, 1.1), lerp(0.35, 0.8, hard));
  s.strike(push(0.5), AIR, lerp(0.08, 0.3, hard));
  s.thump({ hz: lerp(150, 104, hard), drop: 0.4, attack: 0.0015, decay: lerp(0.014, 0.026, hard), gain: lerp(0.2, 0.7, hard) });
  return finish(s.warm(lerp(1, 1.8, hard)));
}

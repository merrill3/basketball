import type { Rng } from '../../sim/rng.ts';
import { lerp } from '../../sim/vec.ts';
import { AIR } from './ball.ts';
import { finish } from './finish.ts';
import { rattle, ringOf } from './hoop.ts';
import type { Clip } from './strip.ts';
import { Strip, hit, push, pushes } from './strip.ts';

/** Links knocking against each other: a crash at first, then jingling that comes and goes as the mesh swings. */
function links(s: Strip, rng: Rng, crash: number, gain: number): void {
  const swing = rng.range(6.2, 8);
  s.shower(rng, {
    length: 0.9,
    perSecond: (t) => 1700 * crash * Math.exp(-t / 0.035) + 380 * Math.exp(-t / 0.35),
    shape: (t) => Math.exp(-t / 0.23) * (0.35 + 0.65 * Math.cos(Math.PI * swing * t) ** 2) + 0.7 * crash * Math.exp(-t / 0.03),
    hz: [1500, 8200],
    decay: [0.003, 0.022],
    tones: 3,
    gain,
  });
}

/** The ball in the chain-link fence. */
export function fence(rng: Rng): Clip {
  const s = new Strip(1);
  s.thump({ hz: 62, drop: 0.5, attack: 0.004, decay: 0.045, gain: 0.55 });
  links(s, rng, 1, 0.34);
  s.hiss(rng, { length: 0.12, hz: (t) => lerp(3600, 2200, t), q: 0.6, gain: 0.3, shape: hit(0.002, 0.02) });
  // A post takes the pull.
  s.strike(push(1.4), [
    { hz: 341, decay: 0.09, gain: 0.35 },
    { hz: 612, decay: 0.07, gain: 0.3 },
    { hz: 1187, decay: 0.05, gain: 0.2 },
  ], 1, 0.012);
  s.strike(push(0.8), AIR, 0.06);
  return finish(s, { fade: 0.15 });
}

/** The ball against the steel pole: a hollow tube, with the fence behind it shivering along. */
export function pole(rng: Rng): Clip {
  const s = new Strip(1);
  const tune = rng.range(0.97, 1.03);
  const tube = [
    [121, 0.07, 0.7],
    [268, 0.16, 1],
    [505, 0.17, 0.8],
    [866, 0.12, 0.55],
    [1335, 0.09, 0.4],
    [1910, 0.06, 0.26],
    [2790, 0.04, 0.15],
  ].flatMap(([hz, decay, gain]) => [
    { hz: hz * tune, decay, gain: gain * 0.6 },
    { hz: hz * tune * 1.017, decay, gain: gain * 0.4 },
  ]);
  s.strike(push(1.5), tube, 1);
  s.thump({ hz: 96, drop: 0.3, decay: 0.03, gain: 0.5 });
  s.strike(push(0.6), AIR, 0.08);
  links(s, rng, 0.15, 0.1);
  return finish(s, { fade: 0.15 });
}

/** The ring swings 3.6 times a second when it is pulled down and let go, just as it does in the picture. */
const SWING = 0.139;

/**
 * Two hands and the ball come down on the ring. It clanks and bends, the board
 * and the pole take the weight, and then the ring springs back and knocks on
 * every swing until it is still.
 */
export function dunk(rng: Rng): Clip {
  const s = new Strip(1.35);
  s.hiss(rng, { length: 0.05, hz: 2600, q: 0.6, gain: 0.9, shape: hit(0.0004, 0.005) });
  // The weight: low enough to feel, with a wooden knock above it for small speakers.
  s.thump({ hz: 58, drop: 0.9, dropTime: 0.02, attack: 0.003, decay: 0.07, gain: 1.35 });
  s.strike(push(1.9), [
    { hz: 97, decay: 0.08, gain: 1 },
    { hz: 152, decay: 0.065, gain: 1 },
    { hz: 229, decay: 0.052, gain: 1.2 },
    { hz: 341, decay: 0.04, gain: 1.4 },
    { hz: 478, decay: 0.03, gain: 1.4 },
    { hz: 702, decay: 0.022, gain: 1.2 },
  ], 1.3);

  const force: (readonly [number, number, number])[] = [[0, 0.5, 2.2], ...rattle(s, rng, 0.028, 3, 0.026, 0.75)];
  let level = 1;
  for (let i = 1; i <= 6; i++) {
    const at = i * SWING * rng.range(0.97, 1.03);
    // Up past level it hits the stop of its bracket, down again it only rattles.
    force.push([at, 0.6, level * 1.5], ...rattle(s, rng, at + 0.006, i % 2 ? 4 : 2, 0.013, level * 0.7));
    if (i === 1) s.thump({ at, hz: 88, drop: 0.4, attack: 0.002, decay: 0.04, gain: 0.6 });
    level *= 0.58;
  }
  s.strike(pushes(force), ringOf(rng));
  return finish(s.warm(1.5), { fade: 0.2 });
}

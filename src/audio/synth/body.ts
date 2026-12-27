import type { Rng } from '../../sim/rng.ts';
import { lerp, smooth } from '../../sim/vec.ts';
import { finish } from './finish.ts';
import type { Clip } from './strip.ts';
import { FULL_RATE, NOISE_WRAP, Strip, hit, noiseStart, push, whiteNoise } from './strip.ts';

/** Grit under a sole: rough noise broken up into grains. */
function scrape(s: Strip, rng: Rng, at: number, length: number, hz: number, gain: number): void {
  const shape = (t: number): number => {
    const x = t / length;
    return x >= 1 ? 0 : smooth(x / 0.16) * (1 - x) ** 1.4;
  };
  s.hiss(rng, { at, length, hz: (t) => hz * lerp(1.15, 0.8, t), q: 0.8, gain: gain * 0.55, shape });
  s.shower(rng, {
    at,
    length,
    perSecond: () => 2200,
    shape,
    hz: [hz * 0.5, hz * 2.6],
    decay: [0.0004, 0.002],
    tones: 1,
    gain: gain * 1.5,
  });
}

/** One light footfall. */
export function step(rng: Rng): Clip {
  const s = new Strip(0.16);
  s.thump({ hz: rng.range(105, 135), drop: 0.4, attack: 0.003, decay: 0.012, gain: 0.8 });
  s.strike(push(3), [
    { hz: rng.range(230, 290), decay: 0.012, gain: 1.1 },
    { hz: rng.range(420, 540), decay: 0.01, gain: 1.5 },
  ]);
  s.hiss(rng, { length: 0.05, hz: 900, q: 0.6, gain: 0.4, shape: hit(0.0015, 0.007) });
  scrape(s, rng, 0.004, rng.range(0.04, 0.075), rng.range(2100, 3000), 0.22);
  return finish(s.warm(1.3));
}

/** Pushing off for a jump: a grind of the soles and then nothing. */
export function takeOff(rng: Rng): Clip {
  const s = new Strip(0.24);
  scrape(s, rng, 0, 0.1, 2400, 0.8);
  scrape(s, rng, 0.055, 0.07, 3100, 0.7);
  s.thump({ at: 0.012, hz: 98, drop: 0.2, attack: 0.006, decay: 0.022, gain: 0.8 });
  s.strike(push(4), [{ hz: 210, decay: 0.014, gain: 0.8 }], 1, 0.012);
  return finish(s);
}

/** Two feet coming down, one a little after the other. */
export function landing(rng: Rng): Clip {
  const s = new Strip(0.34);
  const second = rng.range(0.016, 0.034);
  for (const [at, strength] of [[0, 1], [second, rng.range(0.6, 0.85)]] as const) {
    s.thump({ at, hz: rng.range(74, 88), drop: 0.7, dropTime: 0.012, attack: 0.002, decay: 0.03, gain: strength });
    s.strike(push(2.6), [
      { hz: rng.range(158, 190), decay: 0.022, gain: 0.9 },
      { hz: rng.range(300, 360), decay: 0.017, gain: 1.4 },
      { hz: rng.range(520, 640), decay: 0.013, gain: 1.6 },
      { hz: rng.range(900, 1050), decay: 0.008, gain: 1.2 },
    ], strength, at);
    s.hiss(rng, { at, length: 0.05, hz: 1300, q: 0.55, gain: 0.42 * strength, shape: hit(0.0006, 0.0055) });
  }
  scrape(s, rng, second + 0.008, 0.11, 2500, 0.26);
  return finish(s.warm(1.4));
}

/**
 * A rubber sole that sticks and slips: a chirp that climbs, wavers and drops
 * off, over the scrape of the same foot.
 */
export function squeak(rng: Rng): Clip {
  const length = rng.range(0.07, 0.15);
  const s = new Strip(length + 0.1);
  const { data, rate } = s;
  const from = rng.range(1500, 1950);
  const top = from * rng.range(1.22, 1.5);
  const end = from * rng.range(0.92, 1.2);
  const peak = rng.range(0.35, 0.7);
  const chatter = rng.range(85, 140);
  const noise = whiteNoise();
  let at = noiseStart(rng);
  const n = Math.round(length * rate);
  let phase = 0;
  let waver = 0;
  for (let i = 0; i < n; i++) {
    const x = i / n;
    waver += (noise[at++ & NOISE_WRAP] - waver) * 0.02;
    const hz = x < peak ? lerp(from, top, smooth(x / peak)) : lerp(top, end, smooth((x - peak) / (1 - peak)));
    phase += (2 * Math.PI * hz * (1 + waver * 0.22)) / rate;
    // Slipping is quick and sticking is slow, which gives the tone its rasp.
    const tone = Math.sin(phase) + 0.42 * Math.sin(2 * phase + 0.6) + 0.26 * Math.sin(3 * phase + 1.1) + 0.12 * Math.sin(4 * phase);
    const rasp = 0.72 + 0.28 * Math.sin((2 * Math.PI * chatter * i) / rate) + waver * 1.6;
    data[i] += tone * rasp * smooth(x / 0.12) * smooth((1 - x) / 0.22) * 0.34;
  }
  scrape(s, rng, 0, length + 0.05, 2700, 0.3);
  return finish(s);
}

/** Soles dragging and catching, for someone who has lost their balance. */
export function scuffle(rng: Rng): Clip {
  const s = new Strip(0.55);
  let at = 0;
  for (let i = 0; i < 3; i++) {
    const length = rng.range(0.07, 0.13);
    scrape(s, rng, at, length, rng.range(1900, 2900), rng.range(0.6, 1));
    s.thump({ at: at + 0.01, hz: rng.range(100, 125), attack: 0.004, decay: 0.014, gain: 0.45 });
    at += rng.range(0.12, 0.17);
  }
  return finish(s);
}

/** Two bodies: dull, with cloth over it and a breath knocked out. */
export function bump(rng: Rng): Clip {
  const s = new Strip(0.34);
  s.thump({ hz: rng.range(92, 108), drop: 0.55, dropTime: 0.018, attack: 0.004, decay: 0.036, gain: 1 });
  s.strike(push(4.5), [
    { hz: rng.range(170, 200), decay: 0.026, gain: 1 },
    { hz: rng.range(290, 340), decay: 0.016, gain: 0.7 },
  ]);
  s.hiss(rng, { length: 0.08, hz: 520, q: 0.7, gain: 0.5, shape: hit(0.003, 0.014) });
  s.hiss(rng, { at: 0.004, length: 0.14, hz: 2600, q: 0.7, gain: 0.07, shape: hit(0.01, 0.028) });
  // "Hff": air through an open mouth.
  const breath = (t: number): number => smooth(t / 0.025) * Math.exp(-Math.max(0, t - 0.04) / 0.045);
  for (const [hz, gain] of [[560, 0.16], [1450, 0.12], [2600, 0.06]] as const) {
    s.hiss(rng, { at: 0.03, length: 0.26, hz, q: 4, gain, shape: breath });
  }
  return finish(s);
}

/** An arm cutting through the air. */
export function swing(rng: Rng): Clip {
  const length = rng.range(0.17, 0.21);
  const s = new Strip(length + 0.03, FULL_RATE);
  const top = rng.range(1150, 1450);
  const shape = (t: number): number => Math.sin(Math.PI * Math.min(1, t / length) ** 0.8) ** 2;
  s.hiss(rng, { length, hz: (t) => lerp(420, top, Math.sin(Math.PI * t ** 0.8)), q: 1.5, gain: 1, shape });
  s.hiss(rng, { length, hz: 3200, q: 0.7, gain: 0.16, shape: (t) => shape(t) ** 2 });
  return finish(s);
}

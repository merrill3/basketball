import type { Rng } from '../../sim/rng.ts';
import { clamp01, lerp, smooth } from '../../sim/vec.ts';
import { finish } from './finish.ts';
import type { Clip } from './strip.ts';
import { NOISE_WRAP, Strip, hit, noiseStart, push, whiteNoise } from './strip.ts';

const TAU = Math.PI * 2;

/** The shot clock: a dry wooden tick, like a kitchen timer on the bench. */
export function tick(rng: Rng): Clip {
  const s = new Strip(0.12);
  s.strike(push(0.32), [
    { hz: 1130, decay: 0.011, gain: 1 },
    { hz: 1790, decay: 0.008, gain: 0.8 },
    { hz: 2870, decay: 0.005, gain: 0.55 },
    { hz: 4350, decay: 0.003, gain: 0.35 },
  ]);
  s.strike(push(1.2), [{ hz: 415, decay: 0.012, gain: 0.7 }]);
  // The catch of the wheel, just before the tick itself settles.
  s.strike(push(0.2), [{ hz: 3300, decay: 0.003, gain: 0.4 }], 1, 0.013);
  s.hiss(rng, { length: 0.02, hz: 3600, q: 0.8, gain: 0.16, shape: hit(0.0003, 0.0012) });
  return finish(s);
}

/** One blast of a pea whistle. `trill` is how strongly the pea chops the tone. */
function blow(s: Strip, rng: Rng, at: number, length: number, hz: number, trill: number, gain: number): void {
  const { data, rate } = s;
  const start = Math.round(at * rate);
  const n = Math.round(length * rate);
  const noise = whiteNoise();
  let from = noiseStart(rng);
  let phase = 0;
  let pea = rng.next();
  let waver = 0;
  let peaHz = 0;
  for (let i = 0; i < n && start + i < data.length; i++) {
    const t = i / rate;
    const left = (n - i) / rate;
    waver += (noise[from++ & NOISE_WRAP] - waver) * 0.004;
    // The pea gets up to speed with the breath, and slows with it.
    peaHz = 41 * smooth(t / 0.05) * lerp(0.75, 1, smooth(left / 0.08));
    pea += (peaHz * (1 + waver * 1.5)) / rate;
    const chop = 0.5 + 0.5 * Math.cos(TAU * pea);
    const breath = smooth(t / 0.014) * smooth(left / 0.035);
    // Weak breath sounds flat, so the tone scoops up into pitch and sags at the end.
    const pitch = hz * lerp(0.93, 1, smooth(t / 0.03)) * lerp(0.965, 1, smooth(left / 0.05));
    phase += (TAU * pitch * (1 + trill * 0.022 * (chop - 0.5) + waver * 0.03)) / rate;
    const tone = Math.sin(phase) + 0.09 * Math.sin(2 * phase) + 0.035 * Math.sin(3 * phase);
    data[start + i] += tone * breath * (1 - trill * 0.62 * chop) * gain;
  }
  s.hiss(rng, {
    at,
    length,
    hz: hz * 1.05,
    q: 2.4,
    gain: gain * 0.11,
    shape: (t) => smooth(t / 0.012) * smooth((length - t) / 0.03),
  });
}

/** A short blast that stops play. */
export function whistle(rng: Rng): Clip {
  const s = new Strip(0.36);
  blow(s, rng, 0, 0.27, 2620, 0.8, 1);
  return finish(s);
}

/** Two notes for the final score: up for a win, down for a loss. */
export function lastWhistle(rng: Rng, won: boolean): Clip {
  const s = new Strip(1.2);
  blow(s, rng, 0, 0.2, won ? 2230 : 2660, 0.5, 0.9);
  blow(s, rng, 0.27, 0.74, won ? 2790 : 2110, 0.75, 1);
  return finish(s, { fade: 0.08 });
}

/** One turn of a tone with many overtones. `overtone` gives strength and phase of each, and null after the last. */
function cycle(size: number, overtone: (k: number) => readonly [number, number] | null): Float32Array {
  const out = new Float32Array(size);
  for (let k = 1; ; k++) {
    const o = overtone(k);
    if (!o) return out;
    for (let i = 0; i < size; i++) out[i] += o[0] * Math.sin((TAU * k * i) / size + o[1]);
  }
}

/**
 * An old small car: two horns a third apart. Each plate is slammed against its
 * stop once per swing, so the tone is a row of sharp edges, loudest around 2 to 3 kHz.
 */
export function carHorn(rng: Rng): Clip {
  const s = new Strip(0.95);
  const { data, rate } = s;
  const beeps = [[0, 0.13], [0.21, 0.55]] as const;
  for (const hz of [409, 511]) {
    const detune = rng.range(0.995, 1.005);
    const swing = cycle(2048, (k) => {
      const f = k * hz;
      if (f > 8500) return null;
      const bump = (at: number, wide: number): number => Math.exp(-(((f - at) / wide) ** 2));
      return [0.5 / (1 + f / 700) + 0.4 * bump(2150, 480) + 0.26 * bump(3150, 420), rng.range(0, 0.9)];
    });
    for (const [at, length] of beeps) {
      const start = Math.round(at * rate);
      const n = Math.round((length + 0.05) * rate);
      let turn = 0;
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        // The plate needs a few swings to get going, and rings down flat.
        const on = smooth(t / 0.018) * smooth((length + 0.05 - t) / 0.05);
        turn += (hz * detune * lerp(0.94, 1, smooth(t / 0.03)) * lerp(1, 0.975, smooth((t - length) / 0.05))) / rate;
        const spot = (turn % 1) * swing.length;
        const before = Math.floor(spot);
        data[start + i] += lerp(swing[before], swing[(before + 1) % swing.length], spot - before) * on;
      }
    }
  }
  return finish(s, { fade: 0.1 });
}

/** A floor lights up: the clunk of a big switch, a tube that flickers awake, and mains hum that settles. */
export function floorLight(rng: Rng): Clip {
  const s = new Strip(1.5);
  // The lever, then the contacts.
  s.strike(push(0.4), [
    { hz: 1620, decay: 0.007, gain: 0.8 },
    { hz: 2740, decay: 0.005, gain: 0.7 },
  ]);
  const shut = 0.021;
  s.thump({ at: shut, hz: 82, drop: 0.5, attack: 0.002, decay: 0.04, gain: 0.8 });
  s.strike(push(1.3), [
    { hz: 143, decay: 0.05, gain: 0.7 },
    { hz: 236, decay: 0.045, gain: 0.95 },
    { hz: 397, decay: 0.034, gain: 1.1 },
    { hz: 655, decay: 0.026, gain: 1.15 },
    { hz: 1120, decay: 0.018, gain: 1.1 },
    { hz: 1930, decay: 0.012, gain: 1 },
    { hz: 3050, decay: 0.008, gain: 0.8 },
  ], 1.2, shut);
  s.hiss(rng, { at: shut, length: 0.03, hz: 2400, q: 0.7, gain: 0.5, shape: hit(0.0004, 0.003) });

  // Mains is 50 Hz, and a lamp hums at twice that.
  const { data, rate } = s;
  const from = Math.round((shut + 0.03) * rate);
  const flicker = [0, 0.07, 0.11, 0.17, 0.21].map((t) => t * rng.range(0.9, 1.1));
  const strengths = [0.55, 1, 0.8, 0.62, 0.42, 0.34, 0.22, 0.16, 0.1];
  const hum = cycle(Math.round(rate / 100), (k) => (k > strengths.length ? null : [strengths[k - 1], k * 1.7]));
  for (let i = from; i < data.length; i++) {
    const t = (i - from) / rate;
    const steady = smooth((t - flicker[4]) / 0.05);
    const blink = (t > flicker[0] && t < flicker[1]) || (t > flicker[2] && t < flicker[3]) ? 1 : 0;
    const on = Math.max(steady, blink * 0.8) * Math.exp(-Math.max(0, t - 0.25) / 0.33) * clamp01(t / 0.004);
    data[i] += hum[(i - from) % hum.length] * on * 0.075;
  }
  return finish(s, { fade: 0.25 });
}

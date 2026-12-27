import type { Rng } from '../../sim/rng.ts';
import { clamp01, lerp, smooth } from '../../sim/vec.ts';
import { finish } from './finish.ts';
import type { Clip, Samples, Steps } from './strip.ts';
import { HALF_RATE, NOISE_WRAP, Strip, noiseStart, whiteNoise } from './strip.ts';
import { Speech, speak } from './voice.ts';

const TAU = Math.PI * 2;

/** Joins the end of a bed to its beginning: the last `overlap` seconds fade into the first ones. */
function seam(s: Strip, overlap: number): Strip {
  const n = Math.round(overlap * s.rate);
  const size = s.data.length - n;
  const out = new Strip(size / s.rate, s.rate);
  out.data.set(s.data.subarray(0, out.data.length));
  for (let i = 0; i < n; i++) {
    const x = i / n;
    out.data[i] = s.data[i] * Math.sin((x * Math.PI) / 2) + s.data[size + i] * Math.cos((x * Math.PI) / 2);
  }
  return out;
}

/** Evening air: leaves barely moving, and the low breath of a city around it. */
export function* air(rng: Rng, seconds: number): Steps {
  const sides: Strip[] = [];
  for (let side = 0; side < 2; side++) {
    const s = new Strip(seconds + 1.5, HALF_RATE);
    const a = rng.range(0, TAU);
    const b = rng.range(0, TAU);
    // Slow gusts that fit a whole number of times into the bed.
    const gust = (t: number): number => 0.62 + 0.25 * Math.sin((TAU * 2 * t) / seconds + a) + 0.13 * Math.sin((TAU * 5 * t) / seconds + b);
    s.hiss(rng, { length: seconds + 1.5, hz: 260, q: 0.4, gain: 0.7, shape: gust });
    yield;
    s.hiss(rng, { length: seconds + 1.5, hz: 2900, q: 0.5, gain: 0.3, shape: (t) => gust(t) ** 2.4 });
    sides.push(seam(s, 1.5));
    yield;
  }
  return finish(sides as [Strip, Strip], { loop: true });
}

/** A road two blocks away: tires as a dull wash, with a car now and then. */
export function* road(rng: Rng, seconds: number): Steps {
  const passes = [0.16, 0.45, 0.82].map((x) => ({ at: x * seconds, wide: rng.range(1.1, 1.7), loud: rng.range(0.55, 1), side: rng.chance(0.5) ? 1 : -1 }));
  const sides: Strip[] = [];
  for (const ear of [-1, 1]) {
    const s = new Strip(seconds + 1.5, HALF_RATE / 2);
    s.hiss(rng, { length: seconds + 1.5, hz: 105, q: 0.5, gain: 0.3, shape: () => 1 });
    yield;
    for (const p of passes) {
      s.hiss(rng, {
        at: Math.max(0, p.at - p.wide * 2.5),
        length: p.wide * 5,
        hz: (t) => lerp(430, 260, t),
        q: 0.55,
        gain: p.loud,
        shape: (t) => {
          const x = t / (p.wide * 5);
          const pan = 0.5 + 0.35 * ear * p.side * (2 * x - 1);
          return Math.sin(Math.PI * clamp01(x)) ** 4 * pan;
        },
      });
    }
    sides.push(seam(s, 1.5));
    yield;
  }
  return finish(sides as [Strip, Strip], { loop: true });
}

/**
 * Field crickets: a chirp is three or four quick rubs of the wing at one
 * steady tone. Each insect keeps its own tone, beat and place.
 */
export function* crickets(rng: Rng, seconds: number, count: number): Steps {
  const rate = 32000;
  const sides: [Strip, Strip] = [new Strip(seconds, rate), new Strip(seconds, rate)];
  const size = sides[0].data.length;
  for (let c = 0; c < count; c++) {
    const hz = rng.range(4250, 4950);
    const rubs = 3 + Math.floor(rng.next() * 2);
    const rub = rng.range(0.031, 0.037);
    // A whole number of chirps per bed, so the beat does not trip at the seam.
    const chirps = Math.round(seconds * rng.range(1.7, 2.7));
    const near = c === 0 ? 1 : rng.range(0.16, 0.5);
    const x = rng.range(-0.9, 0.9);
    const gains = [near * Math.cos(((x + 1) * Math.PI) / 4), near * Math.sin(((x + 1) * Math.PI) / 4)];
    const rest = Math.floor(rng.next() * chirps);
    for (let i = 0; i < chirps; i++) {
      // Everyone takes a breather once per round.
      if ((i - rest + chirps) % chirps < 3) continue;
      const at = ((i + rng.range(-0.05, 0.05)) * seconds) / chirps;
      for (let r = 0; r < rubs; r++) {
        const start = Math.round((at + r * rub) * rate);
        const n = Math.round(rng.range(0.017, 0.021) * rate);
        const level = lerp(0.55, 1, r / (rubs - 1)) * rng.range(0.85, 1);
        for (let j = 0; j < n; j++) {
          const p = j / n;
          const t = j / rate;
          const tone = Math.sin(TAU * hz * (t - 1.1 * t * t)) * Math.sin(Math.PI * p) ** 1.4 * level;
          const to = (start + j + size) % size;
          sides[0].data[to] += tone * gains[0];
          sides[1].data[to] += tone * gains[1];
        }
      }
    }
    yield;
  }
  return finish(sides, { loop: true });
}

/** A dog a few yards over. The same voice machine as the neighbors, with a longer snout. */
export function dog(rng: Rng): Clip {
  const barks = 2 + Math.floor(rng.next() * 3);
  const s = new Strip(barks * 0.5 + 0.7, HALF_RATE);
  const who = { pitch: rng.range(230, 330), tract: 0.92, effort: 0.95, breath: 0.9 };
  let at = 0.02;
  for (let i = 0; i < barks; i++) {
    const length = rng.range(0.13, 0.19);
    const bark = new Speech(length + 0.05);
    bark.say(0, 0.025, { mouth: [420, 1050, 2300], voice: 0.8, air: 0.5 });
    bark.say(0.025, length * 0.6, { mouth: [820, 1450, 2600], voice: 1, air: 0.7 });
    bark.say(length * 0.6, length, { mouth: [520, 980, 2350], voice: 0.6, air: 0.35 });
    bark.tune((t) => 0.85 + 0.75 * Math.sin(Math.PI * clamp01(t / length) ** 0.7)).glide();
    s.add(speak(bark, who, rng), at, rng.range(0.75, 1));
    at += rng.range(0.3, 0.52);
  }
  return finish(s, { fade: 0.1 });
}

/** A tram on the avenue: a rumble that comes and goes, wheels over the rail joints, and two strokes of its bell. */
export function* tram(rng: Rng): Steps {
  const length = 7.5;
  const s = new Strip(length, HALF_RATE);
  const pass = (t: number): number => Math.sin(Math.PI * clamp01(t / length)) ** 2.4;
  s.hiss(rng, { length, hz: 88, q: 0.8, gain: 1, shape: pass });
  s.hiss(rng, { length, hz: 300, q: 0.9, gain: 0.34, shape: pass });
  // Two axles per truck, two trucks per car: ta-tam, ta-tam.
  for (let t = 1.1; t < length - 1.2; t += 1.24) {
    for (const [late, loud] of [[0, 1], [0.13, 0.85], [0.5, 0.95], [0.63, 0.8]] as const) {
      s.strike(new Float32Array(40).fill(1 / 40), [
        { hz: 132, decay: 0.03, gain: 1 },
        { hz: 246, decay: 0.022, gain: 0.8 },
        { hz: 540, decay: 0.012, gain: 0.35 },
      ], 2.6 * loud * pass(t + late), t + late);
    }
  }
  yield;
  // Steel wheels singing in the bend.
  const noise = whiteNoise();
  let from = noiseStart(rng);
  let phase = 0;
  let drift = 0;
  for (let i = Math.round(2.6 * s.rate); i < 5.4 * s.rate; i++) {
    const t = i / s.rate - 2.6;
    drift += (noise[from++ & NOISE_WRAP] - drift) * 0.0012;
    phase += (TAU * (1730 + 900 * drift)) / s.rate;
    s.data[i] += Math.sin(phase + 0.7 * Math.sin(phase * 2.003)) * 0.16 * smooth(t / 0.9) * smooth((2.8 - t) / 1.2) * (0.6 + 6 * Math.abs(drift));
  }
  yield;
  const bell = [
    [785, 0.5, 1],
    [1575, 0.34, 0.6],
    [2140, 0.22, 0.45],
    [3320, 0.12, 0.25],
  ].map(([hz, decay, gain]) => ({ hz, decay, gain }));
  for (const at of [1.35, 1.72]) s.strike(new Float32Array(8).fill(1 / 8), bell, 0.75, at);
  return finish(s, { fade: 0.5 });
}

/** Seconds, strength, treble that survives, and how much more it is heard on the right. */
const WALLS = [
  [0.031, 0.5, 5200, -0.4],
  [0.058, 0.42, 4300, 0.5],
  [0.094, 0.36, 3700, -0.1],
  [0.137, 0.27, 3100, 0.45],
  [0.204, 0.2, 2600, -0.5],
  [0.318, 0.12, 2100, 0.2],
  [0.77, 0.085, 1500, -0.3],
  [0.815, 0.08, 1500, 0.35],
] as const;

/**
 * What the yard does to every sound: a few hard answers from the nearest walls,
 * a late one from the two blocks, and a thin tail in between. Made at the rate
 * of the sound card, because the echo has to match it.
 */
export function yardEcho(rng: Rng, rate: number): [Samples, Samples] {
  const length = 1.35;
  const noise = whiteNoise();
  const low = 1 - Math.exp((-TAU * 420) / rate);
  const ear = (side: number): Samples => {
    const out = new Float32Array(Math.ceil(length * rate));
    // Noise with its treble worn off, fading at its own pace. `energy` is the loudness it adds up to.
    const add = (at: number, energy: number, treble: number, swell: number, decay: number): void => {
      let from = noiseStart(rng);
      const start = Math.round(at * rate);
      const n = Math.min(out.length - start, Math.ceil(decay * 8 * rate));
      const k = 1 - Math.exp((-TAU * treble) / rate);
      // Filtering takes away loudness, which is put back here.
      const scale = energy * Math.sqrt((3 * 2 * (2 - k) ** 1.5) / (k * decay * rate * 1.6));
      let a = 0;
      let b = 0;
      let bass = 0;
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        a += (noise[from++ & NOISE_WRAP] - a) * k;
        b += (a - b) * k;
        // Balconies are too small to throw back low tones, and a booming dribble would blur the beat.
        bass += (b - bass) * low;
        out[start + i] += (b - bass) * scale * smooth(t / swell) * Math.exp(-t / decay);
      }
    };
    for (const [at, strength, treble, right] of WALLS) {
      // Balconies and trees smear each answer, the far ones more.
      add(at + side * right * 0.0007, strength * (1 + 0.5 * side * right), treble, 0.0012, 0.0035 + at * 0.03);
    }
    add(0.02, 0.16, 1700, 0.05, 0.17);
    return out;
  };
  return [ear(-1), ear(1)];
}

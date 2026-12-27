import type { Rng } from '../../sim/rng.ts';
import { Rng as Random } from '../../sim/rng.ts';

/**
 * The workbench every sound is made on: a strip of samples that can be struck,
 * thumped and hissed into. Recipes are lists of such steps.
 */

/** Samples per second for sounds with treble, and for voices and far sounds, which have little. */
export const FULL_RATE = 44100;
export const HALF_RATE = 22050;

const TAU = Math.PI * 2;

export type Samples = Float32Array<ArrayBuffer>;

/** A finished sound: one channel, or two for left and right. */
export interface Clip {
  rate: number;
  channels: Samples[];
}

/** Recipes that take long are made in steps, with a pause after each, so the picture never stutters. */
export type Steps = Generator<void, Clip>;

/** One tone of a struck object. */
export interface Mode {
  hz: number;
  /** Seconds until it has lost two thirds of its strength. */
  decay: number;
  gain: number;
}

export interface Hiss {
  at?: number;
  length: number;
  /** Middle of the band in hertz. A function gets the share of the length that has passed. */
  hz: number | ((t: number) => number);
  /** How narrow the band is: 0.5 is wide, 5 begins to whistle. */
  q: number;
  gain: number;
  /** Loudness 0..1 at a time in seconds. */
  shape: (t: number) => number;
}

export interface Thump {
  at?: number;
  hz: number;
  /** Extra pitch at the first moment as a share, and how fast it falls away. */
  drop?: number;
  dropTime?: number;
  attack?: number;
  decay: number;
  gain: number;
}

export interface Shower {
  at?: number;
  length: number;
  /** Tiny hits per second, at a time in seconds. */
  perSecond: (t: number) => number;
  /** Loudness 0..1 at a time in seconds. */
  shape: (t: number) => number;
  /** Range of tones, and of how long each rings. */
  hz: [number, number];
  decay: [number, number];
  /** Tones per hit. */
  tones: number;
  gain: number;
}

const NOISE_SIZE = 2 ** 18;
let noiseStrip: Float32Array | null = null;

/** One long strip of white noise, made once. Every sound reads it from its own random spot. */
export function whiteNoise(): Float32Array {
  if (!noiseStrip) {
    const rng = new Random(11);
    noiseStrip = new Float32Array(NOISE_SIZE);
    for (let i = 0; i < NOISE_SIZE; i++) noiseStrip[i] = rng.next() * 2 - 1;
  }
  return noiseStrip;
}

/** A random place to start reading the noise. Step through it with `NOISE_WRAP`. */
export const noiseStart = (rng: Rng): number => Math.floor(rng.next() * NOISE_SIZE);
export const NOISE_WRAP = NOISE_SIZE - 1;

/** Rises over `attack` seconds and falls away with time constant `decay`. */
export const hit =
  (attack: number, decay: number) =>
  (t: number): number =>
    t < attack ? t / attack : Math.exp((attack - t) / decay);

/**
 * How hard two things push on each other while they touch: up quickly, then
 * back more slowly. A short push wakes up high tones, a long soft one only low
 * tones. Adds up to 1.
 */
export function push(ms: number, rate = FULL_RATE): Samples {
  const peak = Math.max(0.4, ((ms / 4000) * rate));
  const force = new Float32Array(Math.ceil(peak * 9));
  let sum = 0;
  for (let i = 0; i < force.length; i++) {
    const x = (i + 0.5) / peak;
    force[i] = x * Math.exp(-x);
    sum += force[i];
  }
  for (let i = 0; i < force.length; i++) force[i] /= sum;
  return force;
}

/** Several pushes in a row as one force: [seconds, length in ms, strength]. */
export function pushes(list: readonly (readonly [number, number, number])[], rate = FULL_RATE): Samples {
  const end = Math.max(...list.map(([at, ms]) => at + (ms * 2.5) / 1000));
  const force = new Float32Array(Math.ceil(end * rate) + 8);
  for (const [at, ms, strength] of list) {
    const one = push(ms, rate);
    const start = Math.round(at * rate);
    for (let i = 0; i < one.length && start + i < force.length; i++) force[start + i] += one[i] * strength;
  }
  return force;
}

export class Strip {
  readonly data: Samples;
  readonly rate: number;

  constructor(seconds: number, rate = FULL_RATE) {
    this.data = new Float32Array(Math.ceil(seconds * rate));
    this.rate = rate;
  }

  /** Lays finished samples over what is there. With `loop`, what runs past the end comes in again at the start, so a bed has no seam. */
  add(samples: Samples, at: number, gain: number, loop = false): this {
    const { data } = this;
    const start = Math.round(at * this.rate);
    const n = loop ? samples.length : Math.min(samples.length, data.length - start);
    for (let i = 0; i < n; i++) data[(start + i) % data.length] += samples[i] * gain;
    return this;
  }

  /** Lets a push ring a set of tones. */
  strike(force: Float32Array, modes: readonly Mode[], gain = 1, at = 0): this {
    const { data, rate } = this;
    const start = Math.round(at * rate);
    for (const m of modes) {
      if (m.hz > rate * 0.46) continue;
      const w = (TAU * m.hz) / rate;
      const r = Math.exp(-1 / (m.decay * rate));
      const a1 = 2 * r * Math.cos(w);
      const a2 = -r * r;
      const b = Math.sin(w) * m.gain * gain;
      const end = Math.min(data.length, start + force.length + Math.ceil(m.decay * rate * 8));
      let y1 = 0;
      let y2 = 0;
      for (let i = start, j = 0; i < end; i++, j++) {
        const y = (j < force.length ? b * force[j] : 0) + a1 * y1 + a2 * y2;
        y2 = y1;
        y1 = y;
        data[i] += y;
      }
    }
    return this;
  }

  /** A low tone that starts a little sharp and settles, like something heavy meeting the ground. */
  thump(o: Thump): this {
    const { data, rate } = this;
    const start = Math.round((o.at ?? 0) * rate);
    const attack = o.attack ?? 0.0015;
    const drop = o.drop ?? 0;
    const dropTime = o.dropTime ?? 0.012;
    const end = Math.min(data.length, start + Math.ceil((attack + o.decay * 9) * rate));
    let phase = 0;
    for (let i = start; i < end; i++) {
      const t = (i - start) / rate;
      phase += (TAU * o.hz * (1 + drop * Math.exp(-t / dropTime))) / rate;
      data[i] += Math.sin(phase) * (1 - Math.exp(-t / attack)) * Math.exp(-t / o.decay) * o.gain;
    }
    return this;
  }

  /** Noise through a band that may move. `gain` is its loudness where `shape` is 1. */
  hiss(rng: Rng, o: Hiss): this {
    const { data, rate } = this;
    const noise = whiteNoise();
    let at = noiseStart(rng);
    const start = Math.round((o.at ?? 0) * rate);
    const n = Math.min(data.length - start, Math.ceil(o.length * rate));
    const hzAt = typeof o.hz === 'number' ? null : o.hz;
    const k = 1 / o.q;
    let low = 0;
    let band = 0;
    let level = o.shape(0);
    for (let i = 0; i < n; i += 32) {
      const hz = Math.min(rate * 0.45, hzAt ? hzAt(i / n) : (o.hz as number));
      const g = Math.tan((Math.PI * hz) / rate);
      const norm = 1 / (1 + g * (g + k));
      // Evens out the loudness of wide and narrow bands.
      const scale = o.gain * k * Math.sqrt((3 * rate) / ((Math.PI * hz) / o.q));
      const next = o.shape((i + 32) / rate);
      const stop = Math.min(n, i + 32);
      for (let j = i; j < stop; j++) {
        const x = noise[at++ & NOISE_WRAP];
        const high = (x - (g + k) * band - low) * norm;
        const b = g * high + band;
        band = g * high + b;
        const l = g * b + low;
        low = g * b + l;
        data[start + j] += b * scale * (level + ((next - level) * (j - i)) / 32);
      }
      level = next;
    }
    return this;
  }

  /** Many tiny ringing hits at random moments: links of a fence, grit, cords. */
  shower(rng: Rng, o: Shower): this {
    const { data, rate } = this;
    const from = o.at ?? 0;
    const lowest = Math.log(o.hz[0]);
    const span = Math.log(o.hz[1]) - lowest;
    let t = 0;
    while (t < o.length) {
      t += -Math.log(1 - rng.next()) / Math.max(1, o.perSecond(t));
      const level = o.shape(t) * o.gain * rng.next() ** 1.5;
      if (t >= o.length || level < 1e-4) continue;
      const start = Math.round((from + t) * rate);
      for (let tone = 0; tone < o.tones; tone++) {
        const w = (TAU * Math.exp(lowest + span * rng.next())) / rate;
        const life = rng.range(o.decay[0], o.decay[1]);
        const r = Math.exp(-1 / (life * rate));
        const a1 = 2 * r * Math.cos(w);
        const a2 = -r * r;
        let y1 = level * Math.sin(w) * (rng.next() < 0.5 ? -1 : 1);
        let y2 = 0;
        const end = Math.min(data.length, start + Math.ceil(life * rate * 7));
        for (let i = start; i < end; i++) {
          data[i] += y1;
          const y = a1 * y1 + a2 * y2;
          y2 = y1;
          y1 = y;
        }
      }
    }
    return this;
  }

  /**
   * Rounds off the highest peaks, which adds overtones. Deep thumps get louder
   * without getting taller, and small speakers can at least hint at them.
   */
  warm(drive: number): this {
    const { data } = this;
    let top = 0;
    for (const x of data) top = Math.max(top, Math.abs(x));
    if (top > 0) for (let i = 0; i < data.length; i++) data[i] = Math.tanh((data[i] / top) * drive);
    return this;
  }
}

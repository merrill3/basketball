import type { Rng } from '../../sim/rng.ts';
import { clamp01, lerp } from '../../sim/vec.ts';
import type { Samples } from './strip.ts';
import { HALF_RATE, NOISE_WRAP, noiseStart, whiteNoise } from './strip.ts';

/**
 * A talking machine. Vocal cords make a buzz, breath makes a hiss, and a chain
 * of mouth resonances turns both into vowels. This is what makes the crowd
 * sound like people: nothing in it is a recording.
 */

/** A person, as far as the ear can tell. */
export interface Speaker {
  /** Usual pitch in hertz: men are near 115, women near 205, children near 290. */
  pitch: number;
  /** Moves all mouth tones: 1 for a grown man, 1.35 for a small child. */
  tract: number;
  /** 0 murmurs, 1 shouts at the top of the lungs. */
  effort: number;
  /** Share of air in the voice. */
  breath: number;
}

export type Vowel = 'a' | 'e' | 'y' | 'i' | 'o' | 'u';

/** The three lowest mouth tones of each vowel for a grown man, in hertz. */
const VOWELS: Record<Vowel, readonly [number, number, number]> = {
  a: [740, 1270, 2500],
  e: [560, 1780, 2480],
  y: [420, 1850, 2500],
  i: [290, 2230, 2950],
  o: [510, 900, 2420],
  u: [330, 760, 2300],
};

/** Seconds between two settings of the mouth. */
export const FRAME = 0.005;

interface Sound {
  /** A vowel, or the mouth tones themselves. */
  mouth?: Vowel | readonly [number, number, number];
  /** Strength of the vocal cords, of plain breath, and of hiss at the teeth. */
  voice?: number;
  air?: number;
  hiss?: number;
  hissHz?: number;
}

/** What the mouth and the voice do over time. */
export class Speech {
  readonly frames: number;
  readonly pitch: Float32Array;
  readonly f1: Float32Array;
  readonly f2: Float32Array;
  readonly f3: Float32Array;
  readonly voice: Float32Array;
  readonly air: Float32Array;
  readonly hiss: Float32Array;
  readonly hissHz: Float32Array;

  constructor(seconds: number) {
    const n = Math.max(4, Math.ceil(seconds / FRAME));
    this.frames = n;
    this.pitch = new Float32Array(n).fill(1);
    this.f1 = new Float32Array(n).fill(500);
    this.f2 = new Float32Array(n).fill(1450);
    this.f3 = new Float32Array(n).fill(2450);
    this.voice = new Float32Array(n);
    this.air = new Float32Array(n);
    this.hiss = new Float32Array(n);
    this.hissHz = new Float32Array(n).fill(4500);
  }

  /** Holds one sound from `from` to `to` seconds. The mouth stays put afterwards until the next one. */
  say(from: number, to: number, s: Sound): this {
    const a = Math.max(0, Math.round(from / FRAME));
    const b = Math.min(this.frames, Math.round(to / FRAME));
    if (s.mouth) {
      const [f1, f2, f3] = typeof s.mouth === 'string' ? VOWELS[s.mouth] : s.mouth;
      this.f1.fill(f1, a);
      this.f2.fill(f2, a);
      this.f3.fill(f3, a);
    }
    this.voice.fill(s.voice ?? 0, a, b);
    this.air.fill(s.air ?? 0, a, b);
    this.hiss.fill(s.hiss ?? 0, a, b);
    if (s.hissHz) this.hissHz.fill(s.hissHz, a);
    return this;
  }

  /** Sets the pitch, as a multiple of the speaker's own, from a function of seconds. */
  tune(f: (t: number) => number): this {
    for (let i = 0; i < this.frames; i++) this.pitch[i] = f(i * FRAME);
    return this;
  }

  /** Rounds off every corner, because a mouth cannot jump from one sound to the next. */
  glide(): this {
    for (const [track, time] of [
      [this.f1, 0.016],
      [this.f2, 0.018],
      [this.f3, 0.018],
      [this.voice, 0.009],
      [this.air, 0.01],
      [this.hiss, 0.006],
      [this.pitch, 0.02],
    ] as const) {
      const k = 1 - Math.exp(-FRAME / time);
      let v = track[0];
      for (let i = 0; i < track.length; i++) track[i] = v += (track[i] - v) * k;
      for (let i = track.length - 1; i >= 0; i--) track[i] = v += (track[i] - v) * k;
    }
    return this;
  }
}

/** Width in hertz of the five mouth resonances. */
const WIDTHS = [80, 110, 160, 260, 340] as const;

/** Every voice comes out this loud, as an average sample size while it sounds. */
const EVEN = 0.1;

/**
 * Turns speech into samples at HALF_RATE. Everyone ends up equally loud:
 * a pitch that falls right on a mouth tone would ring out over all others,
 * and real people even that out without noticing.
 */
export function speak(speech: Speech, who: Speaker, rng: Rng): Samples {
  const rate = HALF_RATE;
  const perFrame = Math.round(FRAME * rate);
  const out = new Float32Array(speech.frames * perFrame);
  const powers = new Float32Array(speech.frames);
  const noise = whiteNoise();
  let from = noiseStart(rng);

  // Pressed voices snap shut faster, which adds bright overtones, and a raised
  // voice is aimed: treble carries further than the rest.
  const open = lerp(0.68, 0.48, who.effort);
  const carry = 2.2 * who.effort ** 1.5;
  const dull = 1 - Math.exp((-2 * Math.PI * lerp(1000, 7000, who.effort ** 1.3)) / rate);
  const a = new Float64Array(5);
  const b = new Float64Array(5);
  const c = new Float64Array(5);
  const y1 = new Float64Array(5);
  const y2 = new Float64Array(5);
  for (let k = 3; k < 5; k++) {
    const hz = Math.min(rate * 0.46, (k === 3 ? 3450 : 4400) * who.tract);
    const r = Math.exp((-Math.PI * WIDTHS[k]) / rate);
    b[k] = 2 * r * Math.cos((2 * Math.PI * hz) / rate);
    c[k] = -r * r;
    a[k] = 1 - b[k] - c[k];
  }

  let phase = rng.next();
  let soft = 0;
  let last = 0;
  let wander = 0;
  let shake = 1;
  let quiver = 0;
  let h1 = 0;
  let h2 = 0;
  const tremble = rng.range(4.6, 6.2);
  let voice = 0;
  let air = 0;
  let hiss = 0;

  for (let f = 0; f < speech.frames; f++) {
    // Nobody holds a note perfectly still.
    wander += (rng.next() * 2 - 1 - wander) * 0.09;
    const vibrato = 0.012 * who.effort * Math.sin(2 * Math.PI * tremble * f * FRAME);
    const hz = who.pitch * speech.pitch[f] * (1 + wander * 0.075 + vibrato);
    const tones = [speech.f1[f], speech.f2[f], speech.f3[f]];
    for (let k = 0; k < 3; k++) {
      // A shout opens the mouth wider than speech, and must stay above the pitch itself.
      const lift = k === 0 ? 1 + 0.16 * who.effort : 1;
      const tone = Math.min(rate * 0.45, Math.max(tones[k] * who.tract * lift, k === 0 ? hz * 1.04 : 0));
      const r = Math.exp((-Math.PI * WIDTHS[k] * (1 + 0.5 * who.effort)) / rate);
      b[k] = 2 * r * Math.cos((2 * Math.PI * tone) / rate);
      c[k] = -r * r;
      a[k] = 1 - b[k] - c[k];
    }
    // Hiss at the teeth skips the chain and has its own narrow band.
    const hr = Math.exp((-Math.PI * 1300) / rate);
    const hb = 2 * hr * Math.cos((2 * Math.PI * Math.min(rate * 0.44, speech.hissHz[f] * lerp(1, who.tract, 0.5))) / rate);
    const hc = -hr * hr;

    const dVoice = (speech.voice[f] - voice) / perFrame;
    const dAir = (speech.air[f] - air) / perFrame;
    const dHiss = (speech.hiss[f] - hiss) / perFrame;
    if (voice + air + hiss + speech.voice[f] + speech.air[f] + speech.hiss[f] < 1e-4) continue;
    let power = 0;
    for (let i = f * perFrame, end = i + perFrame; i < end; i++) {
      voice += dVoice;
      air += dAir;
      hiss += dHiss;
      const step = (hz * shake) / rate;
      phase += step;
      if (phase >= 1) {
        phase -= 1;
        shake = 1 + (rng.next() - 0.5) * 0.022;
        quiver = 1 + (rng.next() - 0.5) * 0.14;
      }
      // Air flow through the cords: opens slowly, shuts with a snap.
      let buzz = 0;
      if (phase < open) {
        const x = phase / open;
        buzz = x * (2 - 3 * x);
      }
      const since = (phase - open) / step;
      if (since >= -1 && since < 0) buzz += 0.5 * (since + 1) * (since + 1);
      else if (since >= 0 && since < 1) buzz -= 0.5 * (1 - since) * (1 - since);
      soft += (buzz * quiver - soft) * dull;
      const n = noise[from++ & NOISE_WRAP];
      let x = soft * voice + n * (air + voice * who.breath * (phase < open ? 0.5 : 0.18)) * 0.5;
      for (let k = 0; k < 5; k++) {
        const y = a[k] * x + b[k] * y1[k] + c[k] * y2[k];
        y2[k] = y1[k];
        y1[k] = y;
        x = y;
      }
      const s = n * hiss + hb * h1 + hc * h2;
      h2 = h1;
      h1 = s;
      const sample = x + carry * (x - last) + (s - h2) * 0.15;
      last = x;
      out[i] = sample;
      power += sample * sample;
    }
    powers[f] = power;
  }

  // Pauses and quiet ends do not count.
  const loud = powers.reduce((most, p) => Math.max(most, p), 0) * 0.1;
  const sounding = powers.filter((p) => p > loud);
  const level = Math.sqrt(sounding.reduce((sum, p) => sum + p, 0) / Math.max(1, sounding.length * perFrame));
  const gain = level > 0 ? EVEN / level : 0;
  for (let i = 0; i < out.length; i++) out[i] *= gain;
  return out;
}

/** Everyday talk: syllables of a consonant and a vowel, with stress, small breaks, and a tune that falls or asks. */
export function talk(rng: Rng, seconds: number, lively: number): Speech {
  const s = new Speech(seconds);
  const accents: number[] = [];
  const vowels = 'aaaeeoooyyiiu';
  let t = 0.02;
  while (t < seconds - 0.2) {
    const stressed = rng.chance(0.4);
    const vowel = vowels[Math.floor(rng.next() * vowels.length)] as Vowel;
    const strength = stressed ? 1 : rng.range(0.45, 0.7);
    const gap = rng.range(0.045, 0.085);
    const kind = rng.next();
    if (kind < 0.34) {
      // p t k b d g: the mouth shuts, then a small burst.
      const place = Math.floor(rng.next() * 3);
      const loud = rng.chance(0.4) ? 0.16 : 0;
      s.say(t, t + gap - 0.012, { mouth: [260, [800, 1700, 2050][place], 2400], voice: loud });
      s.say(t + gap - 0.012, t + gap, { hiss: 0.5, hissHz: [1300, 4200, 2300][place], voice: loud, air: 0.2 });
    } else if (kind < 0.58) {
      // s sh kh f
      const place = Math.floor(rng.next() * 4);
      s.say(t, t + gap + 0.03, {
        mouth: [330, [1650, 1800, 1500, 900][place], 2500],
        hiss: [0.8, 0.95, 0.4, 0.22][place] * strength,
        hissHz: [6200, 3300, 1900, 5200][place],
        air: 0.08,
      });
      t += 0.03;
    } else if (kind < 0.76) {
      // m n: hummed through the nose.
      s.say(t, t + gap, { mouth: [260, rng.chance(0.5) ? 1050 : 1500, 2250], voice: 0.42 });
    } else if (kind < 0.95) {
      // l r v j
      const place = Math.floor(rng.next() * 4);
      s.say(t, t + gap, { mouth: [330, [1050, 1350, 750, 2150][place], 2450], voice: 0.5, air: 0.03 });
    }
    t += gap;
    const length = rng.range(0.085, 0.15) * (stressed ? 1.4 : 1);
    s.say(t, t + length, { mouth: vowel, voice: strength, air: 0.02 });
    if (stressed) accents.push(t + length * 0.4);
    t += length;
    if (rng.chance(0.09)) t += rng.range(0.05, 0.16);
  }
  const asks = rng.chance(0.28);
  return s
    .tune((at) => {
      const x = at / seconds;
      let p = lerp(1.13, 0.86, x) + (asks ? 0.34 * clamp01((x - 0.78) / 0.22) : 0);
      for (const a of accents) p += 0.2 * lively * Math.exp(-(((at - a) / 0.075) ** 2));
      return p;
    })
    .glide();
}

/** Ha ha ha: puffs of breath with a bit of voice, falling in pitch and running out of air. */
export function laugh(rng: Rng): Speech {
  const count = 4 + Math.floor(rng.next() * 4);
  const beat = rng.range(0.155, 0.19);
  const s = new Speech(count * beat + 0.2);
  const vowel: Vowel = rng.chance(0.6) ? 'a' : 'e';
  for (let i = 0; i < count; i++) {
    const t = 0.03 + i * beat * rng.range(0.96, 1.04);
    const level = Math.sin(Math.PI * clamp01((i + 1.2) / (count + 1.2))) ** 0.7;
    s.say(t, t + beat * 0.42, { mouth: vowel, air: 0.42 * level });
    s.say(t + beat * 0.42, t + beat * 0.86, { voice: 0.95 * level, air: 0.22 * level });
  }
  return s.tune((t) => lerp(1.75, 1.15, t / (count * beat)) + 0.12 * Math.sin((2 * Math.PI * t) / beat - 1.2)).glide();
}

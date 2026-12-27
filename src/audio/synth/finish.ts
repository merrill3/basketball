import type { Clip, Samples, Strip } from './strip.ts';

/** Every finished sound is this loud in its loudest tenth of a second, as an average sample size. */
const EVEN = 0.1;
/** The ear and small speakers barely hear below this, so it counts for little when sounds are evened out. */
const EAR_HZ = 110;
/** Rumble below this is taken out. It only eats room. */
const RUMBLE_HZ = 24;

/** A two-pole high-pass, straight over the samples. */
function highpass(data: Samples, hz: number, rate: number): Samples {
  const out = new Float32Array(data.length);
  const w = (2 * Math.PI * hz) / rate;
  const alpha = Math.sin(w) / Math.SQRT2;
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  const b = (1 + cos) / 2 / a0;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y = b * (x - 2 * x1 + x2) - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

/** How loud the ear finds the loudest `window` seconds, over all channels. */
function loudest(channels: readonly Samples[], rate: number, window: number): number {
  const block = Math.max(1, Math.round(rate / 100));
  const blocks = Math.ceil(channels[0].length / block);
  const energy = new Float32Array(blocks);
  for (const data of channels) {
    const heard = highpass(data, EAR_HZ, rate);
    for (let i = 0; i < heard.length; i++) energy[(i / block) | 0] += heard[i] * heard[i];
  }
  const span = Math.max(1, Math.round(window * 100));
  let sum = 0;
  let most = 0;
  for (let i = 0; i < blocks; i++) {
    sum += energy[i];
    if (i >= span) sum -= energy[i - span];
    if (sum > most) most = sum;
  }
  return Math.sqrt(most / (Math.min(span, blocks) * block));
}

export interface Ending {
  /** Fade at the very end, in seconds. */
  fade?: number;
  /** A bed that repeats: no fades, and evened out over its whole length. */
  loop?: boolean;
}

/** Turns one strip, or a left and a right one, into a sound that is as loud as all the others and cannot click. */
export function finish(strips: Strip | readonly [Strip, Strip], ending: Ending = {}): Clip {
  const parts = Array.isArray(strips) ? (strips as readonly Strip[]) : [strips as Strip];
  const { rate } = parts[0];
  const length = parts[0].data.length;
  const channels = parts.map((s) => (ending.loop ? s.data : highpass(s.data, RUMBLE_HZ, rate)));
  const level = loudest(channels, rate, ending.loop ? length / rate : 0.1);
  const gain = level > 0 ? EVEN / level : 0;
  const lead = Math.round(0.0004 * rate);
  const tail = Math.min(length, Math.round((ending.fade ?? 0.03) * rate));
  for (const data of channels) {
    for (let i = 0; i < length; i++) data[i] *= gain;
    if (ending.loop) continue;
    for (let i = 0; i < lead; i++) data[i] *= i / lead;
    for (let i = 0; i < tail; i++) data[length - 1 - i] *= (0.5 - 0.5 * Math.cos((Math.PI * i) / tail));
  }
  return { rate, channels };
}

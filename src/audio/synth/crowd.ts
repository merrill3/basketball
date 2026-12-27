import type { Rng } from '../../sim/rng.ts';
import { clamp01, lerp, smooth } from '../../sim/vec.ts';
import { finish } from './finish.ts';
import type { Clip, Samples, Steps } from './strip.ts';
import { HALF_RATE, NOISE_WRAP, Strip, hit, noiseStart, push, whiteNoise } from './strip.ts';
import type { Speaker } from './voice.ts';
import { FRAME, Speech, laugh, speak, talk } from './voice.ts';

type Sides = readonly [Strip, Strip];

const stereo = (seconds: number): Sides => [new Strip(seconds, HALF_RATE), new Strip(seconds, HALF_RATE)];

/** Puts a voice, or a clap, somewhere between left (-1) and right (1). */
function place(sides: Sides, sound: Samples, at: number, x: number, loud: number, loop = false): void {
  const turn = ((x + 1) * Math.PI) / 4;
  sides[0].add(sound, at, loud * Math.cos(turn), loop);
  sides[1].add(sound, at, loud * Math.sin(turn), loop);
}

const anywhere = (rng: Rng): number => rng.range(-0.95, 0.95);

/** Someone from the yard: a man, a woman or a child. */
function neighbor(rng: Rng, effort: number): Speaker {
  const roll = rng.next();
  const breath = rng.range(0.12, 0.4);
  if (roll < 0.42) return { pitch: rng.range(98, 138), tract: rng.range(0.96, 1.05), effort, breath };
  if (roll < 0.8) return { pitch: rng.range(180, 235), tract: rng.range(1.12, 1.2), effort, breath };
  return { pitch: rng.range(260, 330), tract: rng.range(1.24, 1.36), effort, breath };
}

/**
 * A group that chats, as an endless bed. Two talks go on side by side, and in
 * each people take turns, so it has the stop and go of real talk.
 */
export function* murmur(rng: Rng, seconds: number, excited: boolean): Steps {
  const sides = stereo(seconds);
  for (let group = 0; group < (excited ? 3 : 2); group++) {
    const people = Array.from({ length: 3 }, () => {
      const who = neighbor(rng, excited ? rng.range(0.5, 0.75) : rng.range(0.1, 0.35));
      if (excited) who.pitch *= 1.45;
      return { who, x: anywhere(rng), loud: rng.range(0.55, 1) };
    });
    let t = rng.range(0, 0.6);
    let last = -1;
    while (t < seconds - 0.4) {
      let next = Math.floor(rng.next() * people.length);
      if (next === last) next = (next + 1) % people.length;
      last = next;
      const { who, x, loud } = people[next];
      const length = excited ? rng.range(0.45, 1.3) : rng.range(0.8, 2.7);
      const spoken = !excited && rng.chance(0.09) ? laugh(rng) : talk(rng, length, excited ? 1.7 : 1);
      place(sides, speak(spoken, who, rng), t, x, loud, true);
      // People answer quickly, and now and then talk over each other.
      t += spoken.frames * FRAME + (excited ? rng.range(-0.35, 0.25) : rng.range(-0.2, 0.55));
      yield;
    }
  }
  return finish(sides, { loop: true });
}

/** A shout grates in the throat, which adds a little noise around 5 kHz. */
const RASP = 0.16;

/** Swells over the first share of a call and runs out of air after the second one. */
function breathe(s: Speech, length: number, rise: number, fall: number): void {
  for (let i = 0; i < s.frames; i++) {
    const x = (i * FRAME) / length;
    const level = smooth(x / rise) * (1 - smooth((x - fall) / (1 - fall)));
    s.voice[i] *= level;
    s.air[i] *= level;
    s.hiss[i] *= level;
  }
}

/** "Ye!" and "Tak!" are what a Ukrainian yard shouts when it goes in. */
const CALLS = ['ye', 'ye', 'hey', 'woo', 'ah', 'tak'] as const;

/** One person letting it out. */
function call(rng: Rng, seconds: number): Speech {
  const s = new Speech(seconds + 0.12);
  const kind = CALLS[Math.floor(rng.next() * CALLS.length)];
  const end = seconds;
  switch (kind) {
    case 'ye':
      s.say(0, 0.07, { mouth: 'i', voice: 0.7, air: 0.1 });
      s.say(0.07, 0.19, { mouth: 'e', voice: 1, air: 0.08, hiss: RASP });
      s.say(0.19, end, { mouth: rng.chance(0.5) ? 'a' : [690, 1560, 2500], voice: 1, air: 0.1, hiss: RASP });
      break;
    case 'hey':
      s.say(0, 0.05, { mouth: 'e', air: 0.5 });
      s.say(0.05, end * 0.62, { mouth: 'e', voice: 1, air: 0.1, hiss: RASP });
      s.say(end * 0.62, end, { mouth: 'y', voice: 0.9, air: 0.1, hiss: RASP });
      break;
    case 'woo':
      s.say(0, 0.05, { mouth: [300, 620, 2200], voice: 0.7 });
      s.say(0.05, end, { mouth: [380, 820, 2300], voice: 1, air: 0.06 });
      break;
    case 'tak':
      s.say(0, 0.03, { mouth: [420, 1700, 2600], hiss: 0.8, hissHz: 4200, air: 0.2 });
      s.say(0.03, end, { mouth: 'a', voice: 1, air: 0.08, hiss: RASP });
      break;
    case 'ah':
      s.say(0, end, { mouth: 'a', voice: 1, air: 0.12, hiss: RASP });
      break;
  }
  breathe(s, end, 0.06 / end, rng.range(0.55, 0.75));
  const up = kind === 'woo' ? rng.range(1.25, 1.6) : rng.range(1.04, 1.2);
  const top = rng.range(0.14, 0.3);
  const low = rng.range(0.72, 0.9);
  const tune = (t: number): number =>
    t < top ? lerp(0.9, up, smooth(t / top)) : lerp(up, low, clamp01((t - top) / (end - top)) ** 1.3);
  return s.tune(tune).glide();
}

/** Two fingers in the mouth: a pure loud tone that swoops up and down. No pea in it, so nobody takes it for the referee. */
function fingers(rng: Rng): Samples {
  const length = rng.range(0.34, 0.6);
  const low = rng.range(1500, 1800);
  const high = low * rng.range(1.45, 1.8);
  const turn = rng.range(0.35, 0.55);
  const noise = whiteNoise();
  let from = noiseStart(rng);
  let phase = 0;
  let waver = 0;
  const out = new Float32Array(Math.round(length * HALF_RATE));
  for (let i = 0; i < out.length; i++) {
    const x = i / out.length;
    const n = noise[from++ & NOISE_WRAP];
    waver += (n - waver) * 0.02;
    const hz = x < turn ? lerp(low, high, smooth(x / turn)) : lerp(high, low * 1.12, smooth((x - turn) / (1 - turn)));
    phase += (2 * Math.PI * hz * (1 + waver * 0.05)) / HALF_RATE;
    const level = smooth(x / 0.08) * smooth((1 - x) / 0.2) * (0.85 + waver);
    out[i] = (Math.sin(phase) + 0.12 * Math.sin(2 * phase) + n * 0.06) * level * 0.14;
  }
  return out;
}

export interface Cheer {
  people: number;
  seconds: number;
  /** 0 is polite, 1 is beside themselves. */
  joy: number;
  /** Seconds over which everyone joins in. */
  spread: number;
  /** How many whistle through their fingers. */
  whistles: number;
}

/** Everyone at once, each with their own shout, and never in step. */
export function* cheer(rng: Rng, o: Cheer): Steps {
  const sides = stereo(o.seconds);
  for (let i = 0; i < o.people; i++) {
    const who = neighbor(rng, clamp01(lerp(0.45, 0.8, o.joy) + rng.range(-0.12, 0.15)));
    who.pitch *= lerp(1.55, 2.25, o.joy) * rng.range(0.9, 1.12);
    who.breath += 0.1;
    const x = anywhere(rng);
    const loud = rng.range(0.5, 1);
    // Most join in at once, a few are slow. The keen ones shout again before they are out of breath.
    let at = rng.next() ** 2 * o.spread;
    for (let round = 0; round < 3; round++) {
      const length = Math.min(o.seconds - at - 0.15, rng.range(0.5, 1.05) * lerp(0.75, 1.35, o.joy));
      if (length < 0.3) break;
      place(sides, speak(call(rng, length), who, rng), at, x, loud * 0.72 ** round);
      yield;
      if (!rng.chance(0.2 + 0.55 * o.joy)) break;
      at += length * rng.range(0.6, 1.1) + rng.range(0, 0.25);
    }
  }
  for (let i = 0; i < o.whistles; i++) {
    const at = rng.range(0.15, 0.6) * Math.min(o.seconds - 0.7, o.spread + 1.2);
    place(sides, fingers(rng), at, anywhere(rng), rng.range(0.75, 1.2));
  }
  return finish(sides, { fade: 0.25 });
}

/** "Ohh": the ball rattled out. Everyone's voice sinks together. */
export function* groan(rng: Rng, people: number): Steps {
  const sides = stereo(1.7);
  for (let i = 0; i < people; i++) {
    const who = neighbor(rng, rng.range(0.5, 0.75));
    who.pitch *= rng.range(1.25, 1.5);
    who.breath += 0.25;
    const length = rng.range(0.6, 1.05);
    const s = new Speech(length + 0.15);
    const open = [rng.range(560, 680), rng.range(960, 1130), 2430] as const;
    s.say(0, length * 0.6, { mouth: open, voice: 1, air: 0.14, hiss: RASP * 0.5 });
    s.say(length * 0.6, length, { mouth: [470, 860, 2380], voice: 0.8, air: 0.2, hiss: RASP * 0.4 });
    breathe(s, length, 0.14, 0.45);
    const drop = rng.range(0.62, 0.74);
    s.tune((t) => lerp(1.06, drop, smooth((t / length - 0.12) / 0.88))).glide();
    place(sides, speak(s, who, rng), rng.next() ** 1.4 * 0.28, anywhere(rng), rng.range(0.45, 1));
    yield;
  }
  return finish(sides, { fade: 0.2 });
}

/** "Oho!": someone lost their balance or got swatted. A quick climb, and a slide back down. */
export function* wow(rng: Rng, people: number): Steps {
  const sides = stereo(1.6);
  for (let i = 0; i < people; i++) {
    const who = neighbor(rng, rng.range(0.6, 0.85));
    who.pitch *= rng.range(1.35, 1.7);
    who.breath += 0.15;
    const length = rng.range(0.6, 1);
    const s = new Speech(length + 0.15);
    // Every other one says "oho!", the rest just hold the vowel.
    const second = i % 2 ? rng.range(0.13, 0.18) : 0;
    if (second) {
      s.say(0, second - 0.055, { mouth: 'o', voice: 0.75, air: 0.08 });
      s.say(second - 0.055, second, { air: 0.5 });
    }
    const open = [rng.range(540, 640), rng.range(930, 1080), 2430] as const;
    s.say(second, length * 0.6, { mouth: open, voice: 1, air: 0.12, hiss: RASP * 0.7 });
    s.say(length * 0.6, length, { mouth: [490, 900, 2380], voice: 0.85, air: 0.16, hiss: RASP * 0.5 });
    breathe(s, length, 0.08, 0.5);
    const top = rng.range(1.25, 1.45);
    const peak = length * 0.4;
    s.tune((t) => (t < peak ? lerp(0.85, top, smooth(t / peak)) : lerp(top, 0.92, smooth((t - peak) / (length - peak))))).glide();
    place(sides, speak(s, who, rng), rng.next() ** 1.4 * 0.22, anywhere(rng), rng.range(0.45, 1));
    yield;
  }
  return finish(sides, { fade: 0.2 });
}

/** The held breath while a long shot is in the air: "ooOOH", climbing. */
export function* hope(rng: Rng, people: number): Steps {
  const sides = stereo(1.9);
  for (let i = 0; i < people; i++) {
    const who = neighbor(rng, rng.range(0.35, 0.55));
    who.pitch *= rng.range(1.1, 1.3);
    who.breath += 0.2;
    const from = rng.next() * 0.35;
    const length = 1.75 - from;
    const s = new Speech(length);
    s.say(0, length, { mouth: rng.chance(0.7) ? 'o' : 'u', voice: 1, air: 0.12 });
    breathe(s, length, 0.8, 0.86);
    const climb = rng.range(1.28, 1.5);
    s.tune((t) => lerp(0.95, climb, (t / length) ** 1.5)).glide();
    place(sides, speak(s, who, rng), from, anywhere(rng), rng.range(0.45, 1));
    yield;
  }
  return finish(sides, { fade: 0.15 });
}

/** Hands clapping, each pair with its own size and pace. */
export function* applause(rng: Rng, people: number, seconds: number): Steps {
  const sides = stereo(seconds);
  const claps = Array.from({ length: 8 }, () => {
    const s = new Strip(0.05, HALF_RATE);
    const palm = rng.range(850, 2100);
    s.hiss(rng, { length: 0.045, hz: palm, q: 1.3, gain: 1, shape: hit(0.0006, rng.range(0.0045, 0.008)) });
    s.hiss(rng, { length: 0.02, hz: 4800, q: 0.7, gain: 0.45, shape: hit(0.0004, 0.002) });
    s.strike(push(1, HALF_RATE), [{ hz: palm * 0.52, decay: 0.006, gain: 0.8 }]);
    return s.data;
  });
  yield;
  for (let i = 0; i < people; i++) {
    const clap = claps[Math.floor(rng.next() * claps.length)];
    const beat = 1 / rng.range(3.3, 4.8);
    const x = anywhere(rng);
    const loud = rng.range(0.4, 1);
    const stop = seconds * rng.range(0.5, 0.97) - 0.05;
    for (let t = rng.range(0.02, 0.5); t < stop; t += beat * rng.range(0.92, 1.08)) {
      place(sides, clap, t, x, loud * rng.range(0.7, 1) * (1 - 0.7 * smooth(t / stop)));
    }
    yield;
  }
  return finish(sides, { fade: 0.2 });
}

/** A lone voice from the crowd: a laugh, or a word called across the court. */
export function lone(rng: Rng, laughs: boolean): Clip {
  const spoken = laughs ? laugh(rng) : talk(rng, rng.range(0.45, 0.8), 1.8);
  const who = neighbor(rng, laughs ? 0.4 : 0.62);
  if (!laughs) who.pitch *= 1.5;
  const s = new Strip(spoken.frames * FRAME + 0.12, HALF_RATE);
  return finish(s.add(speak(spoken, who, rng), 0.01, 1), { fade: 0.06 });
}

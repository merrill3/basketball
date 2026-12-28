import type { Clip, Samples } from './synth/strip.ts';
import { MIX } from './tuning.ts';

/** Which part of the scene a sound belongs to. */
export type Bus = 'court' | 'crowd' | 'yard';

const BUSES: readonly Bus[] = ['court', 'crowd', 'yard'];

/** How to play one sound. */
export interface Cue {
  /** Decibels, see LEVEL in tuning.ts. */
  level: number;
  /** 1 plays it as made, 2 an octave higher and twice as fast. */
  rate?: number;
  /** -1 is left, 1 is right. */
  pan?: number;
  /** Treble above this many hertz gets lost on the way to the ear. */
  dull?: number;
  /** Seconds to skip at the start. */
  from?: number;
}

export const gainOf = (decibels: number): number => 10 ** (decibels / 20);

/** Heads for a new value at once and arrives after about `time` seconds, from wherever the old one was. */
function ease(param: AudioParam, value: number, now: number, time: number): void {
  param.setTargetAtTime(value, now, Math.max(0.001, time / 4));
}

/** Browsers add volume behind every compressor by a fixed rule. This is that rule, so it can be taken out again. */
const madeUp = (c: { threshold: number; ratio: number }): number => -0.6 * c.threshold * (1 - 1 / c.ratio);

/** One sound that is playing. */
export class Voice {
  readonly level: number;
  readonly since: number;
  private readonly source: AudioBufferSourceNode;
  private readonly gain: GainNode;
  private readonly nodes: readonly AudioNode[];
  private readonly ctx: BaseAudioContext;

  constructor(ctx: BaseAudioContext, clip: AudioBuffer, cue: Cue, into: AudioNode, done: (v: Voice) => void) {
    this.ctx = ctx;
    this.level = cue.level;
    this.since = ctx.currentTime;
    this.source = ctx.createBufferSource();
    this.source.buffer = clip;
    this.source.playbackRate.value = cue.rate ?? 1;
    this.gain = ctx.createGain();
    const loud = gainOf(cue.level);
    if (cue.from) {
      // Starting in the middle needs a short fade, or it clicks.
      this.gain.gain.value = 0;
      ease(this.gain.gain, loud, ctx.currentTime, 0.06);
    } else {
      this.gain.gain.value = loud;
    }
    const chain: AudioNode[] = [this.source];
    if (cue.dull !== undefined && cue.dull < MIX.treble) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cue.dull;
      filter.Q.value = -3;
      chain.push(filter);
    }
    chain.push(this.gain);
    if (cue.pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = cue.pan;
      chain.push(panner);
    }
    chain.push(into);
    for (let i = 1; i < chain.length; i++) chain[i - 1].connect(chain[i]);
    this.nodes = chain.slice(0, -1);
    this.source.onended = () => {
      this.release();
      done(this);
    };
    this.source.start(0, cue.from ?? 0);
  }

  /** Fades out and ends. */
  stop(time = 0.02): void {
    const now = this.ctx.currentTime;
    ease(this.gain.gain, 0, now, time);
    this.source.stop(now + time * 1.6);
  }

  private release(): void {
    this.source.onended = null;
    for (const n of this.nodes) n.disconnect();
  }
}

/** A long sound that goes around and around, and can swell, sink, and clear up. */
export class Bed {
  private readonly ctx: BaseAudioContext;
  private readonly gain: GainNode;
  private readonly filter: BiquadFilterNode;
  private level = 0;
  private treble: number = MIX.treble;

  constructor(ctx: BaseAudioContext, clip: AudioBuffer, into: AudioNode) {
    this.ctx = ctx;
    const source = ctx.createBufferSource();
    source.buffer = clip;
    source.loop = true;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = this.treble;
    this.filter.Q.value = -3;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    source.connect(this.filter).connect(this.gain).connect(into);
    source.start();
  }

  /** Moves toward a loudness, as a factor, and a brightness in hertz. Changes too small to hear are skipped. */
  set(level: number, treble: number, time: number): void {
    const now = this.ctx.currentTime;
    if (Math.abs(level - this.level) > 0.03 * Math.max(level, this.level)) {
      this.level = level;
      ease(this.gain.gain, level, now, time);
    }
    if (Math.abs(treble - this.treble) > 0.04 * this.treble) {
      this.treble = treble;
      ease(this.filter.frequency, treble, now, time);
    }
  }
}

/**
 * Everything between the sounds and the speakers. Three groups with their own
 * share of echo run into one master with a gentle compressor and a limiter.
 */
export class Mixer {
  readonly ctx: AudioContext;
  private readonly buses: Record<Bus, GainNode>;
  private readonly echo: ConvolverNode;
  private readonly muffler: BiquadFilterNode;
  private readonly hush: GainNode;
  private readonly out: GainNode;
  private voices: Voice[] = [];
  private sleep = 0;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    const treble = Math.min(MIX.treble, ctx.sampleRate * 0.45);
    this.muffler = ctx.createBiquadFilter();
    this.muffler.type = 'lowpass';
    this.muffler.frequency.value = treble;
    this.muffler.Q.value = -3;
    this.hush = ctx.createGain();
    this.echo = ctx.createConvolver();
    this.echo.normalize = false;
    this.echo.connect(this.muffler);
    this.buses = { court: ctx.createGain(), crowd: ctx.createGain(), yard: ctx.createGain() };
    for (const name of BUSES) {
      const send = ctx.createGain();
      send.gain.value = MIX.echo[name];
      this.buses[name].connect(this.muffler);
      this.buses[name].connect(send).connect(this.echo);
    }

    const compressor = this.dynamics(MIX.compressor);
    const limiter = this.dynamics(MIX.limiter);
    const drive = ctx.createGain();
    drive.gain.value = gainOf(MIX.master);
    const between = ctx.createGain();
    between.gain.value = gainOf(MIX.lift - madeUp(MIX.compressor));
    // Whatever the limiter is too slow for is rounded off. Half scale leaves the shaper room to see it.
    const half = ctx.createGain();
    half.gain.value = 0.5 * gainOf(-madeUp(MIX.limiter));
    const guard = ctx.createWaveShaper();
    guard.curve = roundOff(MIX.ceiling);
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.muffler.connect(this.hush).connect(drive).connect(compressor).connect(between).connect(limiter);
    limiter.connect(half).connect(guard).connect(this.out).connect(ctx.destination);
  }

  private dynamics(c: { threshold: number; ratio: number; attack: number; release: number }): DynamicsCompressorNode {
    const node = this.ctx.createDynamicsCompressor();
    node.threshold.value = c.threshold;
    node.ratio.value = c.ratio;
    node.attack.value = c.attack;
    node.release.value = c.release;
    node.knee.value = 0;
    return node;
  }

  get running(): boolean {
    return this.ctx.state === 'running';
  }

  /** The sound of the yard's walls. */
  setEcho(echo: readonly [Samples, Samples]): void {
    const buffer = this.ctx.createBuffer(2, echo[0].length, this.ctx.sampleRate);
    echo.forEach((data, side) => buffer.copyToChannel(data, side));
    this.echo.buffer = buffer;
  }

  play(clip: AudioBuffer, cue: Cue, bus: Bus = 'court'): Voice | null {
    if (this.voices.length >= MIX.voices && !this.makeRoom(cue.level)) return null;
    const voice = new Voice(this.ctx, clip, cue, this.buses[bus], (v) => {
      this.voices = this.voices.filter((each) => each !== v);
    });
    this.voices.push(voice);
    return voice;
  }

  bed(clip: AudioBuffer, bus: Bus): Bed {
    return new Bed(this.ctx, clip, this.buses[bus]);
  }

  /** Ends the sound that is missed least: quiet ones first, and old ones before new ones. */
  private makeRoom(level: number): boolean {
    const now = this.ctx.currentTime;
    let least: Voice | null = null;
    let worth = level;
    for (const v of this.voices) {
      const w = v.level - (now - v.since) * 8;
      if (w < worth) {
        worth = w;
        least = v;
      }
    }
    if (!least) return false;
    least.stop();
    this.voices.splice(this.voices.indexOf(least), 1);
    return true;
  }

  /** Lets something on top come through: one group sinks for a moment and comes back. */
  duck(bus: Bus, decibels: number, hold: number, back: number): void {
    const now = this.ctx.currentTime;
    const { gain } = this.buses[bus];
    ease(gain, gainOf(decibels), now, 0.04);
    ease(gain, 1, now + hold, back);
  }

  /** While the game is paused everything sounds as if through a closed window. */
  setMuffled(muffled: boolean): void {
    const now = this.ctx.currentTime;
    ease(this.muffler.frequency, muffled ? MIX.paused.treble : Math.min(MIX.treble, this.ctx.sampleRate * 0.45), now, MIX.paused.time);
    ease(this.hush.gain, muffled ? gainOf(MIX.paused.level) : 1, now, MIX.paused.time);
  }

  /** Fades in, or fades out and then lets the sound card sleep, so silence costs nothing. */
  setAwake(awake: boolean): void {
    const { ctx, out } = this;
    window.clearTimeout(this.sleep);
    if (awake) {
      if (ctx.state !== 'running') void ctx.resume().catch(() => {});
      ease(out.gain, 1, ctx.currentTime, MIX.fadeIn);
      return;
    }
    ease(out.gain, 0, ctx.currentTime, MIX.fadeOut);
    this.sleep = window.setTimeout(() => {
      this.silence();
      void ctx.suspend().catch(() => {});
    }, MIX.fadeOut * 1000 + 30);
  }

  /** Cuts off every single sound at once. The beds go on. */
  silence(): void {
    // They have to end, not just be cut from the output: a source that plays on is never cleaned up.
    for (const v of this.voices) v.stop(0);
    this.voices = [];
  }
}

/** Straight up to three quarters of the ceiling, then a soft bend that never reaches past it. */
function roundOff(ceiling: number): Samples {
  const curve = new Float32Array(4097);
  const knee = ceiling * 0.75;
  const room = ceiling - knee;
  for (let i = 0; i < curve.length; i++) {
    // The shaper sees half scale, so its ends stand for twice full volume.
    const x = (i / (curve.length - 1)) * 4 - 2;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a <= knee ? a : knee + room * Math.tanh((a - knee) / room));
  }
  return curve;
}

/** Moves a finished sound into the browser's own format. */
export function toBuffer(clip: Clip): AudioBuffer {
  const buffer = new AudioBuffer({
    numberOfChannels: clip.channels.length,
    length: clip.channels[0].length,
    sampleRate: clip.rate,
  });
  clip.channels.forEach((data, i) => buffer.copyToChannel(data, i));
  return buffer;
}

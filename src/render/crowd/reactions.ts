import { Rng } from '../../sim/rng.ts';
import type { GameEvent, PlayerId, ShotFlight } from '../../sim/types.ts';
import { other } from '../../sim/types.ts';
import type { GameView } from '../view.ts';
import type { Feeling } from './mood.ts';
import type { Neighbor } from './neighbor.ts';

/** A reaction starts near the hoop and runs outward. Seconds: at the earliest, at random on top, and per meter. */
const WAVE = { first: 0.05, scatter: 0.24, perMeter: 0.022, latest: 0.55 };
/** Seconds that the big feelings last. */
const LENGTH = { point: 1.05, two: 1.3, dunk: 1.6, claps: 0.6, slump: 1.25, gasp: 0.85, shock: 0.6, small: 0.75 };
/** Below this height a shot that came off the ring is a miss. */
const MISSED = 2.6;
/** Nobody holds their breath longer than this. */
const BREATH = 2.5;
/** Two people chat when they are at most this far apart. */
const TALKING_DISTANCE = 1.35;
/** Seconds between two chats in the yard: while the ball is in play, and while nothing happens. */
const CHAT = { playing: 2.6, waiting: 0.9, shortest: 1.8, longest: 4.5 };

type Score = Extract<GameEvent, { type: 'score' }>;

/** Turns what happens on the court into feelings, a little later for everyone, so waves run through the yard. */
export class Reactions {
  private readonly people: readonly Neighbor[];
  private readonly pairs: readonly (readonly [Neighbor, Neighbor])[];
  private readonly rng = new Rng(23);
  /** When each person starts the next round of the final celebration. */
  private readonly nextRound: Float64Array;
  private clock = 0;
  private nextChat = 0;
  /** The shot everybody is watching. */
  private flight: ShotFlight | null = null;
  private celebrating = false;

  constructor(people: readonly Neighbor[]) {
    this.people = people;
    this.pairs = pairUp(people);
    this.nextRound = new Float64Array(people.length);
  }

  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    this.clock += dt;
    for (const e of events) this.react(e);
    this.watch(view);
    if (view.winner === null) this.celebrating = false;
    else this.celebrate(view.winner);
    this.chat(view);
  }

  private react(e: GameEvent): void {
    switch (e.type) {
      case 'shot':
        if (e.shot.blocked || e.shot.kind === 'dunk') break;
        this.flight = e.shot;
        this.all('tense', 1, BREATH);
        break;
      case 'score':
        this.flight = null;
        this.score(e);
        break;
      case 'block':
        this.flight = null;
        this.half(e.player, 'cheer', 1, LENGTH.point);
        this.half(other(e.player), 'gasp', 1, LENGTH.gasp);
        break;
      case 'steal':
        this.half(e.player, 'clap', 0.7, LENGTH.small);
        break;
      case 'stumble':
        if (e.cause === 'crossover') this.all('gasp', 0.45, LENGTH.shock);
        break;
      case 'violation':
        this.flight = null;
        this.half(e.player, 'slump', 0.6, LENGTH.small);
        this.half(other(e.player), 'clap', 0.5, LENGTH.small);
        break;
      default:
        break;
    }
  }

  private score({ player, points, shot }: Score): void {
    const dunk = shot.kind === 'dunk';
    const cheer = dunk ? LENGTH.dunk : points === 2 ? LENGTH.two : LENGTH.point;
    for (const p of this.people) {
      const at = this.delay(p);
      if (p.side === player) {
        p.mood.feel('cheer', at, cheer);
        if (this.rng.chance(0.55)) p.mood.follow('clap', at + cheer, LENGTH.claps);
      } else if (dunk) {
        p.mood.feel('gasp', at, LENGTH.gasp);
        p.mood.follow('slump', at + LENGTH.gasp, LENGTH.slump * 0.7);
      } else {
        p.mood.feel('slump', at, LENGTH.slump);
      }
    }
  }

  /** Follows the shot until it is clear that it stays out. */
  private watch(view: GameView): void {
    const { flight } = this;
    const { ball } = view;
    if (!flight || ball.inNet) return;
    if (ball.shot === flight && ball.owner === null && (ball.y > MISSED || ball.vy > 0)) return;
    this.flight = null;
    if (flight.touchedRim) {
      this.half(flight.shooter, 'gasp', 1, LENGTH.gasp);
      this.half(other(flight.shooter), 'gasp', 0.35, LENGTH.shock);
    } else {
      this.half(flight.shooter, 'slump', 0.6, LENGTH.small);
      this.half(other(flight.shooter), 'clap', 0.3, LENGTH.small);
    }
    // Whoever stays calm stops holding their breath.
    for (const p of this.people) p.mood.relax();
  }

  /** The winner's half goes on until the next game. The others get over it and clap. */
  private celebrate(winner: PlayerId): void {
    const { people, nextRound, rng } = this;
    if (!this.celebrating) {
      this.celebrating = true;
      // The last basket has already set off the first wave.
      for (let i = 0; i < people.length; i++) nextRound[i] = this.clock + LENGTH.point + rng.range(0, 0.5);
    }
    for (let i = 0; i < people.length; i++) {
      if (this.clock < nextRound[i]!) continue;
      const p = people[i]!;
      const won = p.side === winner;
      const length = rng.range(1.1, 2.2);
      const feeling = won && rng.chance(0.7) ? 'cheer' : 'clap';
      p.mood.feel(feeling, 0, length);
      nextRound[i] = this.clock + length + (won ? rng.range(0, 0.4) : rng.range(1.5, 5));
    }
  }

  private chat(view: GameView): void {
    if (this.clock < this.nextChat || this.pairs.length === 0) return;
    const { rng } = this;
    const pause = view.phase === 'live' ? CHAT.playing : CHAT.waiting;
    this.nextChat = this.clock + pause * rng.range(0.5, 1.5);
    const pair = this.pairs[Math.floor(rng.next() * this.pairs.length)]!;
    if (!pair[0].mood.calm || !pair[1].mood.calm) return;
    const talker = rng.chance(0.5) ? 0 : 1;
    const seconds = rng.range(CHAT.shortest, CHAT.longest);
    pair[talker].chat(seconds, true);
    pair[1 - talker]!.chat(seconds * 0.9, false);
  }

  private all(feeling: Feeling, share: number, length: number): void {
    this.half(0, feeling, share, length);
    this.half(1, feeling, share, length);
  }

  /** `share` is how many people of that half join in. */
  private half(side: PlayerId, feeling: Feeling, share: number, length: number): void {
    for (const p of this.people) {
      if (p.side === side && this.rng.chance(share)) p.mood.feel(feeling, this.delay(p), length);
    }
  }

  private delay(p: Neighbor): number {
    const away = Math.abs(p.rig.root.elements[12]!) * WAVE.perMeter;
    return WAVE.first + Math.min(WAVE.latest, this.rng.range(0, WAVE.scatter) + away);
  }
}

/** Everyone gets at most one friend: the nearest neighbor who has none yet. */
function pairUp(people: readonly Neighbor[]): (readonly [Neighbor, Neighbor])[] {
  const pairs: (readonly [Neighbor, Neighbor])[] = [];
  const distance = (a: Neighbor, b: Neighbor): number => {
    const [p, q] = [a.rig.root.elements, b.rig.root.elements];
    return Math.hypot(p[12]! - q[12]!, p[13]! - q[13]!, p[14]! - q[14]!);
  };
  for (const a of people) {
    if (a.friend || a.rider) continue;
    let best: Neighbor | null = null;
    let nearest = TALKING_DISTANCE;
    for (const b of people) {
      if (b === a || b.friend || b.rider || b.side !== a.side) continue;
      const d = distance(a, b);
      // Somebody at the same spot sits on their shoulders.
      if (d < nearest && d > 0.2) [best, nearest] = [b, d];
    }
    if (!best) continue;
    a.friend = best;
    best.friend = a;
    pairs.push([a, best]);
  }
  return pairs;
}

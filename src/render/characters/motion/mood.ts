import type { GameEvent } from '../../../sim/types.ts';
import { smooth } from '../../../sim/vec.ts';
import type { Moment } from './moment.ts';
import type { Pose } from './pose.ts';
import { STANCES } from './stances.ts';
import { blend } from './pose.ts';
import { stanceOf } from './shows.ts';
import type { Show } from './shows.ts';
import { Spring } from './spring.ts';
import type { Style } from './style.ts';

/** Seconds between a play and the reaction, how fast it comes, and how it goes: at its end, and when play goes on. */
const DELAY = 0.12;
const IN = 0.15;
const OUT = 0.3;
/** A basket this many seconds after the other one lost balance is a big one, and a block is remembered for this long. */
const FRESH = 3;
/** How fast they turn around to the yard and back, in 1/seconds. */
const TURN = 7.5;

/** What a good play, a win or a loss does to a body. */
export class Mood {
  /** How far they are off the ground right now. */
  hop = 0;
  /** 0..1 as they turn from the hoop to the camera. */
  get turned(): number {
    return this.turn.value;
  }
  private readonly turn = new Spring();
  /** Turns on the spot so far, in radians. */
  spin = 0;
  /** 0..1: how much of a show there is, and whether it is meant for the other player. */
  share = 0;
  stares = false;

  private readonly style: Style;
  private readonly pose: Pose = STANCES.stand[1].slice();
  private show: Show | null = null;
  private time = 0;
  /** Shows so far: they take turns. */
  private count = 0;
  /** Where the winner is in their round of shows. */
  private round = 0;
  private won = false;
  private blockedAt = -9;
  private fooledAt = -9;

  constructor(style: Style) {
    this.style = style;
  }

  reset(): void {
    this.show = null;
    this.time = this.hop = this.spin = this.share = this.count = this.round = 0;
    this.turn.reset();
    this.won = false;
    this.blockedAt = this.fooledAt = -9;
  }

  update(m: Moment, events: readonly GameEvent[]): void {
    const { me, foe, view, dt } = m;
    for (const e of events) {
      if (e.type === 'score') {
        const big = e.shot.outside || e.shot.kind === 'dunk' || view.time - this.fooledAt < FRESH;
        if (e.player !== me.id) this.begin(this.style.beaten);
        else this.begin(this.next(big ? this.style.thrilled : this.style.pleased));
      } else if (e.type === 'violation' && e.player === foe.id) {
        // Held them until the clock ran out, or sent the ball over the line.
        if (e.kind === 'shotClock' || view.time - this.blockedAt < FRESH) this.begin(this.next(this.style.stuffed));
      } else if (e.type === 'block' && e.player === me.id) this.blockedAt = view.time;
      else if (e.type === 'stumble' && e.player === foe.id && e.cause === 'crossover') this.fooledAt = view.time;
      else if (e.type === 'live') this.show = null;
      else if (e.type === 'over') {
        this.won = e.winner === me.id;
        this.round = 0;
        this.begin(this.won ? this.style.won[0] : this.style.beaten);
      }
    }
    // Whoever still hangs on the ring has no hands for it.
    if (me.airborne && !this.won) this.time = 0;
    else this.time += dt;
    this.goOn(me.speed);

    const { show } = this;
    const t = this.time - DELAY;
    if (!show || t < 0 || (!this.won && (view.phase === 'live' || me.hasBall))) this.share = 0;
    else {
      const stays = show.stands ? 1 - smooth((me.speed - 0.5) / 1.2) : 1;
      this.share = smooth(t / IN) * (this.won ? 1 : smooth((show.length - t) / OUT) * stays);
    }
    this.stares = show?.stares === true;
    const hops = this.share > 0.5 ? show?.hops : undefined;
    const beat = hops && t > hops.from && t < hops.to ? ((t - hops.from) * hops.rate) % 1 : 1;
    this.hop = hops ? hops.height * Math.max(0, Math.sin(beat * Math.PI * 1.45)) : 0;
    const spin = this.share > 0 ? show?.spin : undefined;
    this.spin = spin ? spin.turns * Math.PI * 2 * smooth((t - spin.from) / (spin.to - spin.from)) : 0;
    // On the way back they face it anyway.
    const turns = this.won ? 1 : show?.turns && this.share > 0.2 && view.phase === 'dead' && me.speed < 1.5 ? 1 : 0;
    this.turn.update(turns, TURN, dt);
  }

  /** Changes a standing or walking pose. Returns false when there is nothing to show. */
  apply(pose: Pose, m: Moment): boolean {
    const { view, me } = m;
    if (view.phase === 'over' && view.winner !== me.id) {
      blend(pose, STANCES.slump[1], 1);
      return true;
    }
    if (this.share <= 0 || !this.show) return false;
    stanceOf(this.show, Math.max(0, this.time - DELAY), this.pose);
    blend(pose, this.pose, this.share);
    return true;
  }

  /** The rhythm of a show, straight onto the body: a spring would swallow it. */
  liven(pose: Pose): void {
    if (this.share <= 0 || !this.show?.live) return;
    const { pose: lively } = this;
    lively.set(pose);
    this.show.live(lively, Math.max(0, this.time - DELAY));
    blend(pose, lively, this.share);
  }

  private begin(show: Show): void {
    this.show = show;
    this.time = 0;
  }

  private next(shows: readonly Show[]): Show {
    return shows[this.count++ % shows.length];
  }

  /** The winner has all the time in the world: one show after the other, once they have walked to their place. */
  private goOn(speed: number): void {
    const { won } = this.style;
    if (!this.won || !this.show || this.time - DELAY < this.show.length) return;
    this.round = speed > 0.5 ? this.round : (this.round + 1) % won.length;
    this.show = won[this.round];
    this.time = DELAY;
  }
}

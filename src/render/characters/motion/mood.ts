import type { GameEvent } from '../../../sim/types.ts';
import { smooth } from '../../../sim/vec.ts';
import type { Moment } from './moment.ts';
import type { Pose } from './pose.ts';
import { POSE_SIZE, blend } from './pose.ts';
import { STANCES } from './stances.ts';
import { stanceOf } from './shows.ts';
import type { Show } from './shows.ts';
import type { Style } from './style.ts';
import { PRIZE_SHOWS, carryAlong, prizeOf, showOf } from './prize.ts';

/** Seconds between a play and the reaction, how fast it comes, and how it goes: at its end, and when play goes on. */
const DELAY = 0.12;
const IN = 0.15;
const OUT = 0.3;
/** A basket this many seconds after the other one lost balance is a big one, and a block is remembered for this long. */
const FRESH = 3;
/** Meters to the other player: from here on there is room for arms that are far out, and from here on for all of them. */
const ROOM = [1, 1.6];
/** Meters per second at which a hop ends that is cut short, and how fast the rest of a rhythm fades, in 1/seconds. */
const FALL = 1.4;
const FADE = 11;

/** What a good play, a win or a loss does to a body. */
export class Mood {
  /** How far they are off the ground right now. */
  hop = 0;
  /** True while they want to look from the hoop to the yard and the camera. */
  turned = false;
  /** Turns on the spot so far, in radians. */
  spin = 0;
  /** 0..1: how much of a show there is, and whether it is meant for the other player. */
  share = 0;
  stares = false;

  private readonly style: Style;
  private readonly pose: Pose = STANCES.stand[1].slice();
  /** What the rhythm adds right now, what was left of another one when this one began, and whose it is. */
  private readonly beat: Pose = new Float64Array(POSE_SIZE);
  private readonly rest: Pose = new Float64Array(POSE_SIZE);
  private beats: Show | null = null;
  /** One show follows another without a stop in between. */
  private flows = false;
  /** A show has begun since the last picture, maybe the same one again. */
  private begun = false;
  /** 0..1: room for arms that are far out. */
  private room = 1;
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

  /** Hands on the knees. */
  get onKnees(): boolean {
    return this.share > 0.5 && this.show?.knees === true;
  }

  reset(): void {
    this.show = this.beats = null;
    this.beat.fill(0);
    this.rest.fill(0);
    this.flows = this.turned = this.begun = false;
    this.time = this.hop = this.spin = this.share = this.count = this.round = 0;
    this.won = false;
    this.blockedAt = this.fooledAt = -9;
  }

  update(m: Moment, events: readonly GameEvent[]): void {
    const { me, foe, view, dt } = m;
    for (const e of events) {
      if (e.type === 'score') {
        const big = e.shot.outside || e.shot.kind === 'dunk' || view.time - this.fooledAt < FRESH;
        if (e.player !== me.id) this.begin(this.style.beaten);
        else this.begin(this.next(big ? this.style.thrilled : this.style.pleased, e.shot.kind === 'dunk'));
      } else if (e.type === 'violation' && e.player === foe.id) {
        // Held them until the clock ran out, or sent the ball over the line.
        if (e.kind === 'shotClock' || view.time - this.blockedAt < FRESH) this.begin(this.next(this.style.stuffed));
      } else if (e.type === 'block' && e.player === me.id) this.blockedAt = view.time;
      else if (e.type === 'stumble' && e.player === foe.id && e.cause === 'crossover') this.fooledAt = view.time;
      else if (e.type === 'live') this.show = null;
      else if (e.type === 'over') {
        this.won = e.winner === me.id;
        this.round = 0;
        if (this.won) this.begin(this.style.won[0]);
        else this.show = null;
      }
    }
    // Whoever still hangs on the ring has no hands for it.
    if (me.airborne && !this.won) this.time = 0;
    else this.time += dt;
    const prize = prizeOf(m);
    const busy = showOf(m);
    if (busy) {
      const own = PRIZE_SHOWS[busy.kind];
      if (this.show !== own && busy.stage === 'show') {
        this.begin(own);
        this.round = -1;
      }
      if (this.show === own) this.time = busy.time + DELAY;
    } else if (prize && prize.stage !== 'done') this.show = null;
    else if (prize && !this.show) this.begin(this.style.won[0]);
    this.goOn(me.speed);

    const { show } = this;
    const t = this.time - DELAY;
    if (!show || t < 0 || (!this.won && (view.phase === 'live' || me.hasBall))) this.share = 0;
    else {
      const stays = show.stands ? 1 - smooth((me.speed - 0.5) / 1.2) : 1;
      this.share = (this.flows ? 1 : smooth(t / IN)) * (this.won ? 1 : smooth((show.length - t) / OUT) * stays);
    }
    this.room = smooth((Math.hypot(m.foeAt.x, m.foeAt.z) - ROOM[0]) / (ROOM[1] - ROOM[0]));
    this.stares = show?.stares === true;
    const hops = this.share > 0.5 ? show?.hops : undefined;
    const hop = hops ? (t - hops.from) * hops.rate : 0;
    const high = hops && hop > 0 && hop < hops.count ? hops.height * Math.max(0, Math.sin((hop % 1) * Math.PI * 1.45)) : 0;
    this.hop = Math.max(high, this.hop - FALL * dt, 0);
    const spin = this.share > 0 ? show?.spin : undefined;
    this.spin = spin ? spin.turns * Math.PI * 2 * smooth((t - spin.from) / (spin.to - spin.from)) : 0;
    // On the way back they face it anyway.
    // With the ball the game itself turns them.
    this.turned = (this.won && !prize) || (show?.turns === true && this.share > 0.2 && view.phase === 'dead' && me.speed < 1.5);
  }

  /** Changes a standing or walking pose. Returns false when there is nothing to show. */
  apply(pose: Pose, m: Moment): boolean {
    const { view, me } = m;
    if (view.phase === 'over' && view.winner !== null && view.winner !== me.id) {
      blend(pose, STANCES.slump[1], 1);
      return true;
    }
    if (this.share <= 0 || !this.show) return false;
    stanceOf(this.show, Math.max(0, this.time - DELAY), this.pose);
    if (this.show.near) blend(this.pose, this.show.near[1], 1 - this.room);
    const busy = showOf(m);
    if (busy) carryAlong(busy, me.ballHand > 0 ? 1 : 0, this.pose);
    blend(pose, this.pose, this.share);
    return true;
  }

  /** The rhythm of a show, straight onto the body: a spring would swallow it. */
  liven(pose: Pose, dt: number): void {
    const { beat, rest, pose: added } = this;
    const show = this.share > 0 ? this.show : null;
    added.fill(0);
    show?.live?.(added, Math.max(0, this.time - DELAY));
    const left = Math.exp(-FADE * dt);
    for (let i = 0; i < pose.length; i++) {
      const now = added[i] * this.share;
      // Another show, or none: nothing jumps, the rest of the last one fades.
      if (show !== this.beats || this.begun) rest[i] += beat[i] - now;
      beat[i] = now;
      rest[i] *= left;
      pose[i] += now + rest[i];
    }
    this.beats = show;
    this.begun = false;
  }

  private begin(show: Show): void {
    this.flows = this.share > 0.9;
    this.begun = true;
    this.show = show;
    this.time = this.flows ? DELAY : 0;
  }

  /** After a dunk they walk on right away: nothing then that needs both feet. */
  private next(shows: readonly Show[], walks = false): Show {
    let show = shows[this.count++ % shows.length];
    for (let i = 1; walks && show.stands && i < shows.length; i++) show = shows[this.count++ % shows.length];
    return show;
  }

  /** The winner has all the time in the world: one show after the other, once they have walked to their place. */
  private goOn(speed: number): void {
    const { won } = this.style;
    if (!this.won || !this.show || this.time - DELAY < this.show.length) return;
    this.round = speed > 0.5 ? this.round : (this.round + 1) % won.length;
    this.begin(won[this.round]);
  }
}

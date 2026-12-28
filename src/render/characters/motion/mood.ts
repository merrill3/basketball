import type { GameEvent } from '../../../sim/types.ts';
import { smooth } from '../../../sim/vec.ts';
import type { Moment } from './moment.ts';
import type { Pose } from './pose.ts';
import { A, P, armAt, blend } from './pose.ts';
import { STANCES } from './stances.ts';
import type { Style } from './style.ts';

type Feeling = 'none' | 'pleased' | 'thrilled' | 'beaten';

/** Seconds between the basket and the reaction, and until it is over. */
const DELAY = 0.12;
const LENGTH = 1.5;
/** Hops of the winner: seconds until the first one, how many per second, and their height. */
const FIRST_HOP = 0.35;
const HOPS = 1.55;
const HOP_HEIGHT = 0.13;

/** What a basket, a win or a loss does to a body. */
export class Mood {
  /** How far the winner is off the ground right now. */
  hop = 0;
  /** 0..1 as the winner turns to the camera. */
  turned = 0;

  private readonly style: Style;
  private feeling: Feeling = 'none';
  private time = 0;

  constructor(style: Style) {
    this.style = style;
  }

  reset(): void {
    this.feeling = 'none';
    this.time = 0;
    this.hop = 0;
    this.turned = 0;
  }

  update(m: Moment, events: readonly GameEvent[]): void {
    const { me, view, dt } = m;
    for (const e of events) {
      if (e.type === 'score') {
        const big = e.shot.outside || e.shot.kind === 'dunk';
        this.feeling = e.player !== me.id ? 'beaten' : big ? 'thrilled' : 'pleased';
        this.time = 0;
      } else if (e.type === 'check' || e.type === 'live') {
        this.feeling = 'none';
      } else if (e.type === 'over') {
        this.time = 0;
      }
    }
    this.time += dt;
    const won = view.phase === 'over' && view.winner === me.id;
    this.turned += ((won ? 1 : 0) - this.turned) * (1 - Math.exp(-dt * 7));
    const beat = ((this.time - FIRST_HOP) * HOPS) % 1;
    this.hop = won && this.time > FIRST_HOP ? HOP_HEIGHT * Math.max(0, Math.sin(beat * Math.PI * 1.45)) : 0;
  }

  /** Changes a standing pose. Returns false when there is nothing to show. */
  apply(pose: Pose, m: Moment, pace: number): boolean {
    const { view, me } = m;
    if (view.phase === 'over') {
      const won = view.winner === me.id;
      blend(pose, (won ? STANCES.cheer : STANCES.slump)[1], 1);
      if (won) {
        // Arms pump against the hops.
        const beat = Math.sin((this.time - FIRST_HOP) * HOPS * Math.PI * 2);
        for (const side of [0, 1] as const) pose[armAt(side) + A.up] += beat * 0.05;
        pose[P.crouch] += this.hop > 0.02 ? -0.02 : 0.09;
      }
      return true;
    }
    if (this.feeling === 'none' || view.phase !== 'dead' || me.hasBall) return false;
    const share = smooth((this.time - DELAY) / 0.15) * smooth((LENGTH - this.time) / 0.3) * (1 - smooth((pace - 0.6) / 1.5));
    if (share <= 0) return false;
    blend(pose, this.style[this.feeling][1], share);
    const shake = Math.sin((this.time - DELAY) * 13) * Math.exp(-this.time * 2.2) * share;
    if (this.style[this.feeling] === STANCES.wave) pose[armAt(1) + A.out] += Math.sin(this.time * 11) * 0.13 * share;
    else if (this.style[this.feeling] === STANCES.clap) {
      const open = Math.max(0, Math.sin(this.time * 12)) * 0.12 * share * smooth((1.05 - this.time) / 0.1);
      for (const side of [0, 1] as const) pose[armAt(side) + A.out] += open;
    } else if (this.style[this.feeling] === STANCES.pound) {
      pose[armAt(1) + A.forward] += Math.max(0, Math.sin(this.time * 13)) * 0.14 * share * smooth((0.95 - this.time) / 0.1);
    } else if (this.style[this.feeling] === STANCES.crossed) return true;
    else if (this.feeling === 'pleased') pose[armAt(1) + A.up] += shake * 0.12;
    if (this.feeling === 'thrilled') {
      for (const side of [0, 1] as const) pose[armAt(side) + A.up] += shake * 0.07;
      pose[P.crouch] += shake * 0.05;
    }
    return true;
  }
}

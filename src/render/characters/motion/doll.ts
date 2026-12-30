import type { GameEvent } from '../../../sim/types.ts';
import { clamp01, lerp, smooth } from '../../../sim/vec.ts';
import { SIDES, signOf } from '../bones.ts';
import type { Moment } from './moment.ts';
import type { Pose } from './pose.ts';
import { A, P, armAt } from './pose.ts';
import { Spring } from './spring.ts';

/**
 * A doll on loose strings: somebody pulls the hips the wrong way, back past the middle and lets go. By seconds since then,
 * the share of the way the hips are pulled to.
 */
const PULLS: readonly (readonly [until: number, to: number])[] = [[0.25, 1], [0.52, -0.6]];
/** How far the hips go, in meters, how fast, in 1/seconds, and how much they tilt, in radians. */
const HIPS = { far: 0.25, rate: 22, roll: 0.3 };
/** The chest hangs on the hips, and arms and head on the chest: how fast each one follows, how far it swings past, and the lean in radians for all of the way. Arms get no higher than `most`, or it looks like cheering. */
const CHEST = { rate: 11, loose: 0.6, lean: 0.85, bow: 0.22 };
const ARMS = { rate: 11, loose: 0.7, lean: 1.9, most: 1.3 };
const HEAD = { rate: 13, loose: 0.65, lean: 0.9, bow: 0.3 };
/** Arms without a muscle: the wrist this far below the shoulder, a little out and ahead, in meters. One that swings in goes past in front, no farther in than `most`,
 * and starts to make room `soft` meters before. */
const LIMP = { long: 0.5, out: 0.05, ahead: 0.06, past: 0.85, most: 0.22, soft: 0.14, elbow: [0.5, 0, -1], twist: 0.2, bend: 0.35, curl: 0.35 } as const;
/** The knees give, in meters, most of all while the feet find the ground again. */
const KNEES = { give: 0.05, catch: 0.09, at: 0.6, wide: 0.16 };
/** The strings go slack and are tight again: seconds from the start. */
const SLACK = { by: 0.13, from: 0.7, until: 1 };

/** What the mannequin does when it fell for a fake in Dribbling practice. Only the picture. */
export class Doll {
  /** How far the head tips to the right, in radians. */
  head = 0;
  private time = Infinity;
  /** The wrong way: 1 is their right. */
  private way: 1 | -1 = 1;
  private readonly hips = new Spring();
  private readonly chest = new Spring();
  private readonly arms = new Spring();
  private readonly neck = new Spring();

  reset(): void {
    this.time = Infinity;
    this.head = 0;
    for (const s of [this.hips, this.chest, this.arms, this.neck]) s.reset();
  }

  /** Lays the swing over a pose. */
  swing(m: Moment, events: readonly GameEvent[], pose: Pose): void {
    const { me, view, dt } = m;
    // Rules that do not know this round yet are fine.
    const part: string | undefined = view.round?.part;
    if (part === 'dribbling' && events.some((e) => e.type === 'fooled' && e.player === me.id)) {
      this.reset();
      this.time = 0;
      // The way their feet still go.
      this.way = (Math.abs(m.velocity.x) > 0.2 ? m.velocity.x : m.want.x) < 0 ? -1 : 1;
    } else this.time += dt;
    const { time: t } = this;
    if (t >= SLACK.until) {
      this.head = 0;
      return;
    }
    const pull = this.way * (PULLS.find(([until]) => t < until)?.[1] ?? 0);
    const hips = this.hips.update(pull, HIPS.rate, dt);
    const chest = this.chest.sway(hips, CHEST.rate, CHEST.loose, dt);
    const arms = this.arms.sway(chest, ARMS.rate, ARMS.loose, dt);
    const neck = this.neck.sway(chest, HEAD.rate, HEAD.loose, dt);
    const slack = smooth(t / SLACK.by) * (1 - smooth((t - SLACK.from) / (SLACK.until - SLACK.from)));

    pose[P.shiftX] += hips * HIPS.far * slack;
    pose[P.hipRoll] -= hips * HIPS.roll * slack;
    const lean = (chest - hips) * CHEST.lean;
    pose[P.chestRoll] = lerp(pose[P.chestRoll], lean, slack);
    pose[P.chestPitch] = lerp(pose[P.chestPitch], CHEST.bow, slack);
    pose[P.nod] += HEAD.bow * slack;
    this.head = (neck - chest) * HEAD.lean * slack;
    pose[P.crouch] += (KNEES.give + KNEES.catch * clamp01(1 - Math.abs(t - KNEES.at) / KNEES.wide)) * slack;

    // Down is down for a loose arm, however the chest leans.
    const hang = ARMS.most * Math.tanh(((arms - chest) * ARMS.lean) / ARMS.most) + lean;
    for (const side of SIDES) {
      const at = armAt(side);
      const out = signOf(side) * Math.sin(hang) * LIMP.long + LIMP.out;
      const put = (i: number, value: number): void => {
        pose[at + i] = lerp(pose[at + i], value, slack);
      };
      // How far in it is, without a corner where that begins.
      const inward = (Math.hypot(out, LIMP.soft) - out) / 2;
      put(A.out, out + inward - LIMP.most * Math.tanh(inward / LIMP.most));
      put(A.up, -Math.cos(hang) * LIMP.long);
      put(A.forward, LIMP.ahead + inward * LIMP.past);
      put(A.elbowOut, LIMP.elbow[0]);
      put(A.elbowUp, LIMP.elbow[1]);
      put(A.elbowForward, LIMP.elbow[2]);
      put(A.twist, LIMP.twist);
      put(A.bend, LIMP.bend);
      put(A.curl, LIMP.curl);
    }
  }
}

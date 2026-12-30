import { Vector3 } from 'three';
import { PRIZE } from '../../../config.ts';
import type { PrizeKind } from '../../../config.ts';
import { palmLifts, wheelAt } from '../../../sim/prize.ts';
import type { Prize } from '../../../sim/prize.ts';
import { clamp01, lerp, smooth } from '../../../sim/vec.ts';
import type { Side } from '../bones.ts';
import { signOf } from '../bones.ts';
import type { Grip, Hold } from './grips.ts';
import { GRIPS, square } from './grips.ts';
import type { Moment } from './moment.ts';
import type { Pose } from './pose.ts';
import { P, blend } from './pose.ts';
import type { Show } from './shows.ts';
import { STANCES } from './stances.ts';

/** What the body does with the ball after a win. Where the ball is by then: src/sim/prize.ts. */

const forever = 1e9;
const { throw: up, punt, seat } = PRIZE;
const sit: Show = {
  length: forever,
  keys: [[0, STANCES.stand], [0.2, STANCES.stand], [0.9, STANCES.seat]],
  live: (pose, t) => {
    // A ball is not a chair: it takes a moment to find the middle of it.
    const settles = smooth((t - 0.9) / 0.3);
    const wobble = Math.sin(t * 5.2) * Math.exp(-Math.max(0, t - 1) * 0.9) + 0.22 * Math.sin(t * 1.7);
    pose[P.shiftX] += wobble * 0.045 * settles;
    pose[P.chestRoll] -= wobble * 0.13 * settles;
  },
};

export const PRIZE_SHOWS: Record<PrizeKind, Show> = {
  throw: { length: up.lets + 1.6, keys: [[0, STANCES.heave], [up.dips * 0.6, STANCES.heave], [up.lets - 0.08, STANCES.thrown]] },
  hug: {
    length: forever,
    keys: [[0, STANCES.hug]],
    live: (pose, t) => {
      const rocks = Math.sin(t * 2.7) * smooth((t - 1.6) / 0.6);
      pose[P.shiftX] += rocks * 0.045;
      pose[P.chestRoll] += rocks * 0.09;
    },
  },
  foot: { length: forever, keys: [[0, STANCES.stand], [0.35, STANCES.stand], [0.85, STANCES.trophy]] },
  seat: sit,
  wheel: { length: forever, keys: [[0, STANCES.steer]] },
  punt: {
    length: punt.strikes + 1.9,
    keys: [[0, STANCES.overIt], [punt.drops, STANCES.overIt], [punt.strikes + 0.12, STANCES.punt], [punt.strikes + 0.5, STANCES.punt], [punt.strikes + 0.95, STANCES.thrown]],
  },
  palm: { length: forever, keys: [[0, STANCES.offer]] },
};

/** What they are at right now with the ball, if this player is. */
export const prizeOf = (m: Moment): Prize | null => {
  const { prize } = m.view;
  return prize?.by === m.me.id && m.view.phase === 'over' ? prize : null;
};
/** The same, once the walking is over. A kicker still has a leg in the air when the ball is gone. */
export const showOf = (m: Moment): Prize | null => {
  const prize = prizeOf(m);
  return prize && (prize.stage === 'show' || prize.kicked) ? prize : null;
};

/** Bends down for a ball on the ground: from the last step on, and until it is up. */
export function bendsFor(m: Moment): boolean {
  const prize = prizeOf(m);
  if (prize?.stage === 'fetch') return Math.hypot(m.ball.x, m.ball.z) < NEAR;
  return prize?.stage === 'bring' && !m.me.dribbling;
}
const NEAR = 1.1;

/** Whatever has to be exactly in time with the ball. */
export function carryAlong(prize: Prize, hand: Side, pose: Pose): void {
  if (prize.kind === 'palm') blend(pose, STANCES.tooHigh[hand], palmLifts(prize.time));
  else if (prize.kind === 'wheel') {
    const turned = wheelAt(prize.time);
    pose[P.chestRoll] -= turned * 0.14;
    pose[P.hipRoll] -= turned * 0.05;
    pose[P.chestYaw] += turned * 0.1;
  }
}

/** 0..1: how far down on the ball they sit. */
export const seated = (prize: Prize | null): number => (prize?.kind === 'seat' ? smooth((prize.time - 0.1) / seat.takes) : 0);

/** What a hand does: it is on the ball, on the knee, or it goes along with the body. */
export function handAt(prize: Prize, main: boolean): 'ball' | 'knee' | 'free' {
  const { kind, time: t } = prize;
  switch (kind) {
    case 'foot':
      return t < 0.12 ? 'ball' : 'free';
    case 'seat':
      return t < (main ? 0.5 : 0.12) ? 'ball' : t > 0.8 ? 'knee' : 'free';
    case 'palm':
      return main || t < 0.25 ? 'ball' : 'free';
    case 'throw':
      return t < up.lets ? 'ball' : 'free';
    case 'punt':
      return t < punt.drops ? 'ball' : 'free';
    default:
      return 'ball';
  }
}

/** Around it from both sides, one arm higher than the other: the palms lie on the far side of the ball. */
const HUG: readonly [Grip, Grip] = [
  { from: [0.12, -0.42, 0.9], fingers: [-1, -0.05, 0.1], elbow: [1, -0.75, -0.1], curl: 0.3 },
  { from: [0.12, 0.42, 0.9], fingers: [-1, 0.05, 0.1], elbow: [1, -0.55, -0.1], curl: 0.3 },
];
const WHEEL: Grip = { from: [1, 0, -0.1], fingers: [0, 0.75, 0.65], elbow: [0.9, -0.8, -0.3], curl: 0.45 };
const UNDER: Grip = { from: [0.05, -0.97, -0.2], fingers: [0.1, -0.2, 1], elbow: [0.5, -1, -0.3], curl: 0.3 };
const OVERHEAD: Grip = { from: [0.1, -0.95, 0.1], fingers: [0.5, 0.1, -0.85], elbow: [1, -0.1, 0.3], curl: 0.3 };
const HEAVE: Grip = { from: [0.72, -0.62, -0.3], fingers: [0.1, 0.55, 0.8], elbow: [1, -0.3, -0.1], curl: 0.2 };

/** How a hand lies on the ball meanwhile. */
export function gripFor(prize: Prize, side: Side, hold: Hold): void {
  const s = signOf(side);
  const k = smooth(prize.time / 0.35);
  if (prize.kind === 'hug') hold.mix(GRIPS.hold, HUG[side], k, s);
  else if (prize.kind === 'palm') {
    const lifted = palmLifts(prize.time);
    if (lifted > 0) hold.mix(UNDER, OVERHEAD, lifted, s);
    else hold.mix(GRIPS.hold, UNDER, k, s);
  } else if (prize.kind === 'throw') hold.mix(GRIPS.hold, HEAVE, smooth(prize.time / 0.2), s);
  else if (prize.kind === 'wheel') {
    hold.mix(GRIPS.hold, WHEEL, k, s);
    const a = wheelAt(prize.time);
    for (const v of [hold.from, hold.fingers]) v.set(v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a), v.z);
    square(hold.from, hold.fingers);
  } else hold.mix(GRIPS.hold, GRIPS.hold, 0, s);
}

/** The ball of the kicking foot: seconds after the strike, and where: right, up, forward. */
const SWING: readonly (readonly [number, number, number, number, number])[] = [
  [-0.42, 0.11, 0, 0.02, 0],
  [-0.17, 0.13, 0.34, -0.42, 1.1],
  [0, 0.05, 0.42, 0.5, 0.5],
  [0.17, 0.0, 1.02, 0.72, 0.35],
  [0.32, 0.0, 0.98, 0.7, 0.3],
  [0.85, 0.11, 0, 0.05, 0],
];

/** A foot that is not where the steps have it. Returns how much of that counts, 0..1, and moves `toes` there. */
export function footFor(prize: Prize | null, side: Side, m: Moment, toes: Vector3): { share: number; pitch: number } {
  still.share = still.pitch = 0;
  if (!prize || side !== 1) return still;
  if (prize.kind === 'foot') {
    const k = clamp01((prize.time - 0.5) / 0.5);
    if (k <= 0) return still;
    const on = smooth(k);
    toes.x = lerp(toes.x, m.ball.x, on);
    toes.z = lerp(toes.z, m.ball.z + 0.01, on);
    // Up first, and then forward onto it.
    toes.y = lerp(toes.y, m.units.ball * 2 + 0.02, smooth(k / 0.6)) + 0.09 * Math.sin(Math.PI * k);
    still.share = on;
    still.pitch = -0.16 * on;
  } else if (prize.kind === 'punt') {
    const t = prize.time - punt.strikes;
    const last = SWING.length - 1;
    if (t <= SWING[0][0] || t >= SWING[last][0]) return still;
    let i = 0;
    while (t > SWING[i + 1][0]) i++;
    const k = (t - SWING[i][0]) / (SWING[i + 1][0] - SWING[i][0]);
    // Through all of these places without a stop in any of them.
    const at = (c: 1 | 2 | 3 | 4): number => {
      const [a, b] = [SWING[i], SWING[i + 1]];
      const slope = (j: number): number => (j <= 0 || j >= last ? 0 : (SWING[j + 1][c] - SWING[j - 1][c]) / (SWING[j + 1][0] - SWING[j - 1][0]));
      const long = b[0] - a[0];
      const [k2, k3] = [k * k, k * k * k];
      return (2 * k3 - 3 * k2 + 1) * a[c] + (k3 - 2 * k2 + k) * long * slope(i) + (3 * k2 - 2 * k3) * b[c] + (k3 - k2) * long * slope(i + 1);
    };
    const share = smooth((t - SWING[0][0]) / 0.1) * smooth((SWING[last][0] - t) / 0.15);
    toes.lerp(swung.set(at(1), Math.max(0, at(2)), -at(3)), share);
    still.share = share;
    still.pitch = at(4) * share;
  }
  return still;
}
const still = { share: 0, pitch: 0 };
const swung = new Vector3();

/** Where they look: at the ball while something happens with it, back at you over the shoulder, or straight ahead. */
export function eyesFor(prize: Prize, m: Moment, goal: Vector3): void {
  const { kind, stage, time: t } = prize;
  if (stage === 'fetch' || kind === 'throw' || (kind === 'punt' && t < punt.strikes + 1.2) || (kind === 'foot' && t < 0.9) || (kind === 'seat' && t < 0.4)) goal.copy(m.ball);
  else if (kind === 'hug' && stage === 'show' && t > 1.4) m.toMe(m.me.x, 1.5, m.me.z + 4, goal);
  else goal.set(0, 1.75, -6);
}

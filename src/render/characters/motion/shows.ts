import { smooth } from '../../../sim/vec.ts';
import type { Side } from '../bones.ts';
import type { Pose, Stances } from './pose.ts';
import { A, P, armAt, blend } from './pose.ts';
import { STANCES } from './stances.ts';

/** A little act for the yard: after a good play, or after the last one. Only the picture, the game never waits for it. */
export interface Show {
  /** Seconds it lasts. The last ones fade out. */
  length: number;
  /** Stances, with the seconds at which the body should be in them. */
  keys: readonly (readonly [time: number, Stances])[];
  /** What is added to that, `t` seconds in: exactly in time, while the body eases from stance to stance. */
  live?: (pose: Pose, t: number) => void;
  /** Hops: seconds until the first one, how many, how many per second, and their height. */
  hops?: { from: number; count: number; rate: number; height: number };
  /** Whole turns on the spot, from one time to another. */
  spin?: { from: number; to: number; turns: number };
  /** The hands rest on the knees, as long as the feet stand still. */
  knees?: true;
  /** Needs both feet: it is over as soon as they walk. The others go on during the way back. */
  stands?: true;
  /** Meant for the yard: the body turns away from the hoop, toward the people and the camera. */
  turns?: true;
  /** Arms far out: what they do with them right beside the other player. */
  near?: Stances;
  /** Eyes on the other player instead of straight ahead. */
  stares?: true;
}

const BOTH: readonly Side[] = [0, 1];
/** Goes in and out again, 0 to 1, between two times. */
const between = (t: number, from: number, to: number, ease = 0.12): number => smooth((t - from) / ease) * smooth((to - t) / ease);
/** 0 to 1 and back, `rate` times a second. */
const pulse = (t: number, rate: number): number => 0.5 - 0.5 * Math.cos(t * rate * Math.PI * 2);

const pump: Show = {
  length: 1.3,
  keys: [[0, STANCES.pump]],
  live: (pose, t) => {
    const shake = Math.sin(t * 13) * Math.exp(-t * 2.2);
    pose[armAt(1) + A.up] += shake * 0.14;
    pose[P.crouch] += shake * 0.03;
  },
};

/** Both arms flexed, with a bounce in the knees. */
const roar: Show = {
  length: 2.1,
  keys: [[0, STANCES.loud], [0.18, STANCES.loud], [0.42, STANCES.roar]],
  live: (pose, t) => {
    const shake = Math.sin((t - 0.42) * 15) * Math.exp(-Math.max(0, t - 0.42) * 2) * smooth((t - 0.4) / 0.05);
    for (const side of BOTH) pose[armAt(side) + A.up] += shake * 0.08;
    pose[P.crouch] += shake * 0.05;
  },
  turns: true,
};

/** Palms up, and up again: the roof has to go higher. */
const roof: Show = {
  length: 2.4,
  keys: [[0, STANCES.roof]],
  live: (pose, t) => {
    const up = pulse(t, 2.1);
    for (const side of BOTH) pose[armAt(side) + A.up] += up * 0.2;
    pose[P.crouch] += (1 - up) * 0.07;
    pose[P.shrug] += up * 0.03;
  },
  turns: true,
};

const sky: Show = { length: 2.2, keys: [[0, STANCES.pump], [0.3, STANCES.sky]], turns: true };

/** One hand up, going from side to side: not in this yard. */
const wag: Show = {
  length: 1.9,
  keys: [[0, STANCES.wag]],
  live: (pose, t) => {
    pose[armAt(1) + A.out] += Math.sin(t * 12) * 0.13;
    pose[P.nod] += Math.sin(t * 12) * 0.03;
  },
  stares: true,
};
const slowWag: Show = {
  ...wag,
  length: 2.2,
  live: (pose, t) => {
    pose[armAt(1) + A.out] += Math.sin(t * 7.5) * 0.16;
  },
};

const wave: Show = {
  length: 1.7,
  keys: [[0, STANCES.wave]],
  live: (pose, t) => {
    pose[armAt(1) + A.out] += Math.sin(t * 11) * 0.13;
  },
  turns: true,
};

/** Tymko is an airplane, all the way back to the mark. */
const plane: Show = {
  length: 3,
  keys: [[0, STANCES.plane]],
  near: STANCES.swept,
  live: (pose, t) => {
    const bank = Math.sin(t * 3.6);
    pose[P.chestRoll] += bank * 0.32;
    pose[P.hipRoll] += bank * 0.08;
    for (const side of BOTH) pose[armAt(side) + A.up] += Math.sin(t * 17 + side) * 0.02;
  },
};

const flap: Show = {
  length: 1.9,
  keys: [[0, STANCES.flap]],
  live: (pose, t) => {
    const beat = Math.sin(t * 17);
    for (const side of BOTH) pose[armAt(side) + A.up] += beat * 0.15;
    pose[P.crouch] -= beat * 0.025;
  },
  hops: { from: 0.1, count: 4, rate: 2.7, height: 0.07 },
  turns: true,
};

const bow: Show = { length: 2.1, keys: [[0, STANCES.flourish], [0.2, STANCES.flourish], [0.5, STANCES.bow], [1.2, STANCES.bow], [1.65, STANCES.flourish]], stands: true, turns: true };

const point: Show = { length: 1.7, keys: [[0, STANCES.point]] };

/** Easy, was it not? */
const easy: Show = {
  length: 1.8,
  keys: [[0, STANCES.shrug]],
  live: (pose, t) => {
    const up = between(t, 0.12, 0.62, 0.16) + 0.8 * between(t, 0.78, 1.3, 0.16);
    pose[P.shrug] += up * 0.05;
    for (const side of BOTH) pose[armAt(side) + A.up] += up * 0.07;
  },
  turns: true,
};

/** Down into the stance, two slaps on the floor: come and try. */
const slap: Show = {
  length: 1.9,
  keys: [[0, STANCES.low], [1.25, STANCES.low], [1.6, STANCES.ready]],
  live: (pose, t) => {
    const lift = between(t, 0.3, 0.56, 0.1) + between(t, 0.68, 0.94, 0.1);
    for (const side of BOTH) {
      pose[armAt(side) + A.up] += lift * 0.22;
      pose[armAt(side) + A.out] += lift * 0.08;
    }
  },
  stands: true,
  turns: true,
};

const clap: Show = {
  length: 1.3,
  keys: [[0, STANCES.clap]],
  live: (pose, t) => {
    const open = Math.max(0, Math.sin(t * 12)) * 0.12 * smooth((1.05 - t) / 0.1);
    for (const side of BOTH) pose[armAt(side) + A.out] += open;
  },
};

const crossed: Show = {
  length: 1.9,
  keys: [[0, STANCES.crossed]],
  turns: true,
  live: (pose, t) => {
    pose[P.nod] += 0.13 * pulse(t, 0.9);
  },
};

/** A flat hand at knee height: that is how tall somebody is. */
const small: Show = {
  length: 1.9,
  keys: [[0, STANCES.small]],
  live: (pose, t) => {
    pose[armAt(1) + A.up] -= 0.07 * Math.max(0, Math.sin(t * 9)) * smooth((1.2 - t) / 0.2);
  },
  stands: true,
  turns: true,
};

const brush: Show = {
  length: 1.9,
  keys: [[0, STANCES.brush]],
  turns: true,
  live: (pose, t) => {
    const off = Math.max(0, Math.sin(t * 8)) * smooth((1.5 - t) / 0.2);
    pose[armAt(1) + A.out] -= off * 0.12;
    pose[armAt(1) + A.up] += off * 0.05;
  },
};

/** The fists go up with every hop. */
const cheer: Show = {
  length: 2.6,
  keys: [[0, STANCES.cheer]],
  live: (pose, t) => {
    const beat = Math.sin((t - 0.35) * 1.55 * Math.PI * 2);
    for (const side of BOTH) pose[armAt(side) + A.up] += beat * 0.05;
  },
  hops: { from: 0.35, count: 3, rate: 1.55, height: 0.13 },
};

/** Arms and hips the wrong way around, and proud of it. */
const dance: Show = {
  length: 5.2,
  keys: [[0, STANCES.dance]],
  live: (pose, t) => {
    const beat = Math.sin(t * Math.PI * 2 * 1.05);
    const bounce = pulse(t, 2.1);
    pose[P.shiftX] += beat * 0.09;
    pose[P.hipRoll] += beat * 0.16;
    pose[P.chestRoll] -= beat * 0.2;
    pose[P.chestYaw] += beat * 0.25;
    pose[P.crouch] += bounce * 0.08;
    for (const side of BOTH) {
      const mine = side === 1 ? beat : -beat;
      pose[armAt(side) + A.up] += mine * 0.33;
      pose[armAt(side) + A.out] += Math.abs(beat) * 0.08;
    }
  },
  spin: { from: 3.3, to: 4.5, turns: 1 },
};

/** The yard is too quiet for this: a hand behind the ear, on one side and then on the other. */
const ear: Show = { length: 3.2, keys: [[0, STANCES.ear], [1.35, STANCES.ear], [1.75, [STANCES.ear[1], STANCES.ear[0]]]] };

/** Come on, louder. */
const louder: Show = {
  length: 2.8,
  keys: [[0, STANCES.loud]],
  live: (pose, t) => {
    const up = pulse(t, 1.5);
    for (const side of BOTH) {
      pose[armAt(side) + A.up] += up * 0.36;
      pose[armAt(side) + A.forward] -= up * 0.12;
    }
    pose[P.crouch] += (1 - up) * 0.05;
  },
};

/** The shooting hand stays up there and bends over the edge of an invisible ring. A left hand: see who does it. */
const held: Show = {
  length: 2.1,
  keys: [[0, [STANCES.held[1], STANCES.held[0]]]],
  live: (pose, t) => {
    pose[armAt(0) + A.bend] += 0.3 * (between(t, 0.35, 0.75) + between(t, 0.95, 1.35));
    pose[P.nod] += 0.08 * pulse(t, 0.95);
  },
  turns: true,
};

/** Hands on the knees, until there is enough breath to stand up again. */
const winded: Show = {
  length: 1.9,
  keys: [[0, STANCES.winded]],
  knees: true,
  live: (pose, t) => {
    const breath = pulse(t, 1.25);
    pose[P.chestPitch] -= breath * 0.07;
    pose[P.shrug] += breath * 0.035;
  },
  stands: true,
};

/** This post, that post, and a hop up to the bar: the goal is still where it was. */
const posts: Show = {
  length: 2.3,
  keys: [[0, STANCES.post], [0.62, [STANCES.post[1], STANCES.post[0]]], [1.22, STANCES.cheer]],
  live: (pose, t) => {
    pose[armAt(1) + A.out] += 0.07 * between(t, 0.3, 0.5, 0.07);
    pose[armAt(0) + A.out] += 0.07 * between(t, 0.92, 1.12, 0.07);
  },
  hops: { from: 1.45, count: 1, rate: 1.7, height: 0.16 },
};

/** One long bend to the left and one to the right, on a wheel that takes both arms and half the back. */
const wheel: Show = {
  length: 2.6,
  keys: [[0, STANCES.steer]],
  live: (pose, t) => {
    const turned = Math.sin(t * 2.6) * 1.25 * smooth(t / 0.3);
    for (const side of BOTH) {
      const s = side === 1 ? 1 : -1;
      pose[armAt(side) + A.out] -= (1 - Math.cos(turned)) * WHEEL;
      pose[armAt(side) + A.forward] += s * Math.sin(turned) * WHEEL * 0.8;
      pose[armAt(side) + A.up] += s * Math.sin(turned) * WHEEL * 0.35;
    }
    pose[P.chestRoll] -= turned * 0.13;
    pose[P.chestYaw] += turned * 0.16;
    pose[P.shiftX] -= turned * 0.05;
  },
  turns: true,
};
/** Half as wide as it is, in meters. */
const WHEEL = 0.27;

/** Please mind the doors: they close, and nobody else gets on. */
const doors: Show = {
  length: 1.9,
  keys: [[0, STANCES.doors]],
  live: (pose, t) => {
    const shut = smooth((t - 0.35) / 0.45);
    const bump = Math.sin(Math.max(0, t - 0.8) * 26) * Math.exp(-Math.max(0, t - 0.8) * 9) * 0.03;
    for (const side of BOTH) pose[armAt(side) + A.out] -= shut * 0.43 + bump;
    pose[P.nod] += 0.16 * between(t, 0.95, 1.35);
  },
  stares: true,
};

const wide: Show = { length: 3, keys: [[0, STANCES.wide]] };
const folded: Show = { ...crossed, length: 3.2 };
const flying: Show = { ...plane, length: 3.2, spin: { from: 0.3, to: 2.7, turns: -1 } };

export const SHOWS = {
  pump, roar, roof, sky, wag, slowWag, wave, plane, flap, bow, point, easy, slap, clap, crossed, small, brush,
  cheer, dance, ear, louder, wide, folded, flying, held, winded, posts, wheel, doors,
  sigh: { length: 1.35, keys: [[0, STANCES.sigh]] },
  headache: { length: 1.35, keys: [[0, STANCES.headache]] },
} satisfies Record<string, Show>;

const next: Pose = STANCES.stand[1].slice();

/** The stance of a show `t` seconds in. */
export function stanceOf(show: Show, t: number, out: Pose): void {
  const { keys } = show;
  out.set(keys[0][1][1]);
  for (let i = 0; i + 1 < keys.length && t > keys[i][0]; i++) {
    out.set(keys[i][1][1]);
    next.set(keys[i + 1][1][1]);
    blend(out, next, smooth((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0])));
  }
}

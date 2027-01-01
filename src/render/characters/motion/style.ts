import type { Look } from '../shape/outfits.ts';
import type { Fall } from './fooled.ts';
import { FALLS } from './fooled.ts';
import { SHOWS } from './shows.ts';
import type { Show } from './shows.ts';

/** What makes one player's way of moving their own. Only the picture: speed and reach come from their body, see src/sim/body.ts. */
export interface Style {
  /** Seconds the shooting arm stays up after the landing of a jump shot. */
  hold: number;
  /** How far the legs swing ahead under a jump shot, in meters. */
  kick: number;
  /** How much deeper the knees are, how much farther the chest leans ahead and how far apart the feet stand: meters, radians, meters. */
  low: number;
  slouch: number;
  wide: number;
  /** How much longer the legs are than the usual ones, in meters. The trunk is that much shorter: height and reach stay. */
  legs?: number;
  /** Elbows away from the body, in meters. */
  bulk: number;
  /** Times the usual: up and down in a run, rolling shoulders, turning chest, swinging arms. */
  bob: number;
  roll: number;
  twist: number;
  swing: number;
  /** How fast the body changes its stance, and how far loose arms swing past, both times the usual. */
  quick: number;
  loose: number;
  /** Playing with the ball: how much of the way down they go for it, 0..1, and how far the shoulders go along, times the usual. */
  sink: number;
  sells: number;
  /** A dribble on the spot: how far the weight goes from leg to leg, times the usual, and after how many bounces it changes over. */
  sway: number;
  every: 1 | 2;
  /** How fast the head turns, in 1/seconds, and seconds between two changes of the leg they rest on. */
  look: number;
  rest: number;
  /** Guards the hoop like a goal: arms out to both sides, and into every block with arms and legs apart. */
  keeps?: true;
  /** A doll on loose strings: see doll.ts. */
  strings?: true;
  /** What it looks like when a crossover or a fake fooled them. Without it only their legs get slower. */
  fooled?: Fall;
  /** After an own basket, after a big one, and after good defense that ended the play. They take turns. */
  pleased: readonly Show[];
  thrilled: readonly Show[];
  stuffed: readonly Show[];
  /** After a basket of the other player. */
  beaten: Show;
  /** After a win: the first on the way to the middle, and then all of them, round and round. */
  won: readonly Show[];
}

const you: Style = {
  hold: 0.34, kick: 0.07, low: 0, slouch: 0, wide: 0, bulk: 0,
  bob: 1, roll: 1.1, twist: 1, swing: 1, quick: 1, loose: 1, sink: 0.72, sells: 1, sway: 1, every: 1, look: 13, rest: 3.1,
  pleased: [SHOWS.pump], thrilled: [SHOWS.roar, SHOWS.roof, SHOWS.sky], stuffed: [SHOWS.wag], beaten: SHOWS.sigh,
  won: [SHOWS.cheer, SHOWS.roof, SHOWS.roar, SHOWS.louder],
};

export const STYLES: Record<Look, Style> = {
  you,
  /** The practice bot: stiff, no swagger, and polite about everything. */
  bot: {
    hold: 0.4, kick: 0, low: -0.03, slouch: 0, wide: 0.01, bulk: 0.03,
    bob: 0.6, roll: 0.3, twist: 0.5, swing: 0.6, quick: 0.7, loose: 0.2, sink: 0.3, sells: 0.3, sway: 0.3, every: 2, look: 6, rest: 7, strings: true,
    pleased: [SHOWS.wave], thrilled: [SHOWS.wave], stuffed: [SHOWS.wave], beaten: SHOWS.clap,
    won: [SHOWS.wave],
  },
  /** Tymko, all arms and legs: tall, a little bent over, everything swings, and the arm stays up to be admired. */
  tymko: {
    hold: 0.62, kick: 0.14, low: -0.035, slouch: 0.1, wide: -0.02, bulk: 0.01,
    bob: 1.3, roll: 1.5, twist: 1.35, swing: 1.45, quick: 0.86, loose: 1.45, sink: 0.55, sells: 1.7, sway: 1.25, every: 1, look: 8.5, rest: 4.4, fooled: FALLS.tangle,
    pleased: [SHOWS.wave], thrilled: [SHOWS.plane, SHOWS.bow, SHOWS.flap], stuffed: [SHOWS.flap], beaten: SHOWS.headache,
    won: [SHOWS.flying, SHOWS.dance, SHOWS.bow, SHOWS.dance, SHOWS.cheer],
  },
  /** Vasyl, old and in no hurry: a little bent, flat feet, short steps, and the left hand stays up until the ball is through. */
  vasyl: {
    hold: 0.85, kick: 0.02, low: -0.02, slouch: 0.13, wide: 0.03, bulk: 0.045,
    bob: 0.55, roll: 1.35, twist: 0.75, swing: 0.6, quick: 0.8, loose: 0.6, sink: 0.4, sells: 0.6, sway: 0.8, every: 2, look: 9, rest: 6, fooled: FALLS.shoulders,
    pleased: [SHOWS.held], thrilled: [SHOWS.held, SHOWS.easy, SHOWS.brush], stuffed: [SHOWS.slowWag], beaten: SHOWS.winded,
    won: [SHOWS.winded, SHOWS.held, SHOWS.easy, SHOWS.wave],
  },
  /** Marko, on springs: up on the toes, a hop in every step, and the biggest show for the smallest man. */
  marko: {
    hold: 0.4, kick: 0.12, low: -0.01, slouch: 0.02, wide: 0.01, bulk: 0.03,
    bob: 1.6, roll: 1.2, twist: 1.1, swing: 1.25, quick: 1.15, loose: 1.15, sink: 0.6, sells: 1.3, sway: 0.75, every: 1, look: 15, rest: 1.6, fooled: FALLS.hop,
    pleased: [SHOWS.pump], thrilled: [SHOWS.roof, SHOWS.plane, SHOWS.small], stuffed: [SHOWS.wag], beaten: SHOWS.headache,
    won: [SHOWS.cheer, SHOWS.roof, SHOWS.flying, SHOWS.ear],
  },
  /** Lesia, low and quick: nothing swings that does not have to, and nothing hangs around longer than it must. */
  lesia: {
    hold: 0.16, kick: 0.05, low: 0.035, slouch: 0.05, wide: 0.02, legs: 0.04, bulk: 0,
    bob: 0.7, roll: 0.6, twist: 0.8, swing: 0.78, quick: 1.2, loose: 0.55, sink: 1, sells: 0.8, sway: 0.9, every: 1, look: 19, rest: 1.9, fooled: FALLS.whirl,
    pleased: [SHOWS.pump], thrilled: [SHOWS.point, SHOWS.easy, SHOWS.slap], stuffed: [SHOWS.slap], beaten: SHOWS.clap,
    won: [SHOWS.pump, SHOWS.ear, SHOWS.easy, SHOWS.louder],
  },
  /** Zlata, never still: on the balls of the feet, a bounce in every step, the head always after the ball. */
  zlata: {
    hold: 0.22, kick: 0.09, low: 0.05, slouch: 0.08, wide: 0.035, legs: 0.03, bulk: 0.02,
    bob: 1.35, roll: 0.8, twist: 1.15, swing: 1.15, quick: 1.28, loose: 0.8, sink: 0.85, sells: 1.4, sway: 1.1, every: 1, look: 22, rest: 1.3, fooled: FALLS.slide,
    pleased: [SHOWS.pump], thrilled: [SHOWS.sky, SHOWS.roar, SHOWS.slap], stuffed: [SHOWS.wag], beaten: SHOWS.clap,
    won: [SHOWS.cheer, SHOWS.dance, SHOWS.louder, SHOWS.pump],
  },
  /** Halyna, heavy and square: short steps, the weight on the heels, the shoulders do the steering, and nothing is worth a hurry. */
  halyna: {
    hold: 0.3, kick: 0, low: 0.015, slouch: 0.06, wide: 0.04, bulk: 0.045,
    bob: 0.75, roll: 1.75, twist: 0.9, swing: 0.75, quick: 0.86, loose: 0.65, sink: 0.4, sells: 0.6, sway: 1, every: 2, look: 10, rest: 4.6, fooled: FALLS.brake,
    pleased: [SHOWS.wheel], thrilled: [SHOWS.wheel, SHOWS.easy], stuffed: [SHOWS.doors], beaten: SHOWS.sigh,
    won: [SHOWS.wheel, SHOWS.doors, SHOWS.wave, SHOWS.wheel],
  },
  /** Ihor, a goalkeeper: long and loose, feet wide, arms out, and the head turns before the rest does. */
  ihor: {
    hold: 0.3, kick: 0.04, low: 0, slouch: 0.07, wide: 0.05, bulk: 0.02,
    bob: 0.8, roll: 0.75, twist: 0.8, swing: 1.1, quick: 0.95, loose: 1.2, sink: 0.45, sells: 0.7, sway: 1.1, every: 2, look: 17, rest: 2.4, fooled: FALLS.dive, keeps: true,
    pleased: [SHOWS.point], thrilled: [SHOWS.sky, SHOWS.cheer], stuffed: [SHOWS.posts], beaten: SHOWS.sigh,
    won: [SHOWS.posts, SHOWS.cheer, SHOWS.sky, SHOWS.wave],
  },
  /** Ostap, a wall: upright and wide, the shoulders roll from side to side, the arms never hang straight down. */
  ostap: {
    hold: 0.28, kick: 0, low: -0.015, slouch: -0.07, wide: 0.045, bulk: 0.06,
    bob: 0.85, roll: 2.1, twist: 1.25, swing: 0.8, quick: 0.92, loose: 0.7, sink: 0.6, sells: 1.15, sway: 1.2, every: 2, look: 10, rest: 5.2, fooled: FALLS.lunge,
    pleased: [SHOWS.crossed], thrilled: [SHOWS.small, SHOWS.brush], stuffed: [SHOWS.slowWag], beaten: SHOWS.sigh,
    won: [SHOWS.folded, SHOWS.wide, SHOWS.brush],
  },
};

import { BALL, BLOCK, COURT, HOOP, SIM } from '../../../config.ts';
import type { Body } from '../../../sim/body.ts';

/**
 * Everybody is drawn with the same figure, made larger or smaller as a whole. Inside of it all lengths are those of
 * a player of the usual height, so the world has to be measured the same way: for somebody short the ring hangs
 * higher, the ball is bigger and the court is wider. Meters and meters per second here are those of the figure.
 */
export interface Units {
  /** How large the figure is drawn. A length in the figure times this is a length in the world. */
  scale: number;
  /** How much longer their arms are than the height explains. */
  arms: number;
  ball: number;
  ringHeight: number;
  ringRadius: number;
  gravity: number;
  halfWidth: number;
  baselineZ: number;
  topZ: number;
  /** Their own take-off and running speeds. */
  jump: number;
  dunkJump: number;
  run: number;
  sprint: number;
  /** How close these two get to each other. */
  touching: number;
  /** Middle of the other one's head above their feet. */
  foeHead: number;
}

/** Middle of a head above the feet. */
const HEAD = 1.7;

export function unitsFor(me: Body, foe: Body): Units {
  const s = me.size;
  return {
    scale: s,
    arms: me.arm / (BLOCK.arm * s),
    ball: BALL.radius / s,
    ringHeight: HOOP.rimHeight / s,
    ringRadius: HOOP.rimRadius / s,
    gravity: SIM.gravity / s,
    halfWidth: COURT.halfWidth / s,
    baselineZ: COURT.baselineZ / s,
    topZ: COURT.topZ / s,
    jump: me.jump / s,
    dunkJump: me.dunkJump / s,
    run: me.run / s,
    sprint: me.sprint / s,
    touching: (me.radius + foe.radius) / s,
    foeHead: (HEAD * foe.size) / s,
  };
}

import { SHOT } from '../config.ts';
import { perfectWindowOf } from '../sim/shooting.ts';
import type { ShotFlight } from '../sim/types.ts';
import { clamp } from '../sim/vec.ts';

/** Seconds from the middle of the timing scale to either end. */
const SCALE_REACH = 0.25;

/** What is chalked on the court about your jump shot or layup. */
export interface ShotNote {
  /** Only a touch off. */
  slight: boolean;
  word: 'Early' | 'Perfect' | 'Late';
  /** The one thing besides the timing that made it hard, or that it was only a touch off. Empty when there is nothing to say. */
  why: string;
  /** -1..1 on the scale: early to late. */
  at: number;
  /** Half the width of the perfect zone on the same scale. */
  zone: number;
}

/** A dunk has no timing, and a block says enough by itself. */
export const hasTiming = (shot: ShotFlight): boolean => shot.kind !== 'dunk' && !shot.blocked;

export function noteOf(shot: ShotFlight): ShotNote {
  const window = perfectWindowOf(shot.kind, shot.form);
  const far = shot.kind === 'jumper' && shot.distance > SHOT.farOut;
  const near = { open: '', contested: 'contested', smothered: 'smothered' }[shot.pressure];
  const slight = shot.timing !== 'perfect' && Math.abs(shot.timingError) < window + (SHOT.closeWindow - SHOT.perfectWindow);
  return {
    slight,
    word: shot.timing === 'perfect' ? 'Perfect' : shot.timing === 'early' ? 'Early' : 'Late',
    why: near || (far ? 'long range' : slight ? 'a touch' : ''),
    at: clamp(shot.timingError / SCALE_REACH, -1, 1),
    zone: window / SCALE_REACH,
  };
}

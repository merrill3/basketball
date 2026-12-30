import { SHOT } from '../config.ts';
import { perfectWindowOf } from '../sim/shooting.ts';
import type { ShotFlight } from '../sim/types.ts';

/** What is chalked on the court about your jump shot or layup. */
export interface ShotNote {
  word: 'Early' | 'Perfect' | 'Late';
  /** Only a touch off. */
  slight: boolean;
}

/** A dunk has no timing, and a block says enough by itself. */
export const hasTiming = (shot: ShotFlight): boolean => shot.kind !== 'dunk' && !shot.blocked;

export function noteOf(shot: ShotFlight): ShotNote {
  const nearly = perfectWindowOf(shot.kind, shot.form) + (SHOT.closeWindow - SHOT.perfectWindow);
  return {
    word: shot.timing === 'perfect' ? 'Perfect' : shot.timing === 'early' ? 'Early' : 'Late',
    slight: shot.timing !== 'perfect' && Math.abs(shot.timingError) < nearly,
  };
}

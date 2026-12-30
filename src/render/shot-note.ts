import { SHOT } from '../config.ts';
import { perfectWindowOf } from '../sim/shooting.ts';
import type { Form, ShotFlight, Try } from '../sim/types.ts';

/** How well your jump shot or layup was timed. */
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

/** The dunks with a name of their own. Short, because they lie on the court. */
const DUNKS: Partial<Record<Form, string>> = { mill: 'Windmill', tomahawk: 'Tomahawk', behind: 'Reverse', around: '360' };

/** The word that lies on the court after your shot. */
export const floorWord = (shot: ShotFlight): string => (shot.kind === 'dunk' ? (DUNKS[shot.form] ?? 'Dunk') : noteOf(shot).word);

/** The same words for letting go of Guard in practice. */
export const tryWord = ({ off, good }: Pick<Try, 'off' | 'good'>): ShotNote['word'] => (good ? 'Perfect' : off < 0 ? 'Early' : 'Late');

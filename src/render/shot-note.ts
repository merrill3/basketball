import { SHOT } from '../config.ts';
import type { GameView } from './view.ts';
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

/** The same for Cross in Dribbling practice. Pressing sooner is no mistake against a neighbor, so it says what to do instead. */
export const crossWord = ({ off, good }: Pick<Try, 'off' | 'good'>): string => (good ? 'It fell\nfor it' : off < 0 ? 'Wait\nlonger' : 'Late');

/** So many tries of Defense and Dribbling practice may get a hint. */
const HINTED = 4;
/** How far their shot has come when the court says to let go. Eyes and thumb need a quarter of a second, and this is a third before the feet leave. */
const TELLS = 0.5;

/** Letting go is what blocks, and nobody guesses that: the court says it until you have done it once. */
export function guardHint({ round, phase, players: [you, them] }: Pick<GameView, 'round' | 'phase' | 'players'>): 'Hold\nGuard' | 'Let\ngo' | null {
  if (round?.part !== 'defense' || phase !== 'live' || !them.hasBall) return null;
  if (round.tries.length >= HINTED || round.tries.some(({ good }) => good)) return null;
  if (round.closing !== null && round.closing >= TELLS) return you.hands > 0 ? 'Let\ngo' : null;
  return you.hands > 0 || you.airborne ? null : 'Hold\nGuard';
}

/** First a push, then Cross: the court says both until it has worked once. A thumb that does not push far enough is told so at any time. */
export function crossHint({ round, phase }: Pick<GameView, 'round' | 'phase'>): 'Go\nright' | 'Go\nleft' | 'Farther' | 'Cross' | null {
  if (round?.part !== 'dribbling' || phase !== 'live') return null;
  if (round.asks === 'farther') return 'Farther';
  if (round.asks === null || round.tries.length >= HINTED || round.tries.some(({ good }) => good)) return null;
  if (round.asks === 'cross') return 'Cross';
  return round.tries.length % 2 ? 'Go\nleft' : 'Go\nright';
}

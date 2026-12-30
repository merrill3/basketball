import type { ShotNote } from '../render/shot-note.ts';

/** Every perfect release takes this much of the circle away. */
const FADE = 0.15;
/** So many bad ones in a row bring some of it back. */
const RUN = 3;
const BACK = 0.45;

/**
 * How clearly the circle for the timing shows in practice: 1 in full, 0 not at all.
 * It fades as you get better, so that you learn the jump and not the circle.
 */
export class TimingHelp {
  private bad = 0;
  strength: number;

  constructor(stored: string | null) {
    const before = stored === null || stored === '' ? 1 : Number(stored);
    this.strength = before >= 0 && before <= 1 ? before : 1;
  }

  /** A touch early or late neither counts for you nor against you. */
  saw({ word, slight }: Pick<ShotNote, 'word' | 'slight'>): void {
    if (word === 'Perfect') {
      this.bad = 0;
      this.strength = this.strength - FADE < 0.05 ? 0 : this.strength - FADE;
    } else if (!slight && ++this.bad >= RUN) {
      this.bad = 0;
      this.strength = Math.min(1, this.strength + BACK);
    }
  }
}

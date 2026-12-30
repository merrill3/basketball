import { byId, setText } from './dom.ts';
import type { TitlePlan } from './hopscotch.ts';
import { drawRow, drawSlab, fitWords, nameSize, pieceOf } from './page.ts';

const CHOICES: readonly [id: string, words: string][] = [['restart', 'Restart'], ['paused-how', 'How to play'], ['paused-settings', 'Settings'], ['quit', 'Leave']];

/** The pause: the players as they stand, seen from above, and what to do now. */
export class PausePage {
  private readonly resume = pieceOf('resume');
  private readonly row = CHOICES.map(([id]) => pieceOf(id));
  private readonly words = byId('paused-words');

  /** `score` says how it stands. */
  draw(plan: TitlePlan, score: string): void {
    setText(byId('paused-score'), score);
    this.words.style.setProperty('--name', String(nameSize('Paused', plan, plan.paused.w)));
    fitWords(this.words, plan, plan.paused);
    drawSlab(this.resume, plan, 'Resume');
    drawRow(this.row, CHOICES.map(([, words]) => words), plan, plan.wideRow, 120);
  }
}

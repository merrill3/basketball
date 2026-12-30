import { CHALK, YELLOW } from '../render/court/chalk-sheet.ts';
import type { PlayerStats } from '../sim/types.ts';
import { byId, make, setText } from './dom.ts';
import type { TitlePlan } from './hopscotch.ts';
import { drawArrow, drawRow, drawSlab, fitWords, measure, nameSize, pieceOf, SMALL } from './page.ts';

export interface Results {
  won: boolean;
  score: [number, number];
  stats: [PlayerStats, PlayerStats];
  opponent: string;
  /** The level it was played on. */
  level: string;
}

type Read = (s: PlayerStats) => number;

/** Every kind of shot on its own: how many went in, of how many. */
const SHOOTING: [string, Read, Read][] = [
  ['Dunks', (s) => s.dunks, (s) => s.dunksTaken],
  ['Layups', (s) => s.layupsMade, (s) => s.layupsTaken],
  ['Mid-range', (s) => s.insideMade - s.dunks - s.layupsMade, (s) => s.insideTaken - s.dunksTaken - s.layupsTaken],
  ['Outside the arc', (s) => s.outsideMade, (s) => s.outsideTaken],
];

const COUNTS: [string, Read][] = [
  ['Perfect timing', (s) => s.perfectReleases],
  ['Rebounds', (s) => s.rebounds],
  ['Steals', (s) => s.steals],
  ['Blocks', (s) => s.blocks],
];

/** One row: yours, what it is, theirs. */
function row(label: string, mine: string, theirs: string): HTMLElement {
  const tr = document.createElement('tr');
  const head = document.createElement('th');
  head.scope = 'row';
  head.textContent = label;
  tr.append(make('td', 'mine', mine), head, make('td', '', theirs));
  return tr;
}

/** Strokes in a bundle: the fifth goes across the other four. */
const BUNDLE = 5;

/** The end of a game: who won, and the score as everybody in a yard keeps it, a stroke for every point. The numbers have a page of their own. */
export class ResultsPage {
  private readonly tally = pieceOf('tally');
  private readonly rematch = pieceOf('rematch');
  private readonly row = ['change', 'open-numbers'].map(pieceOf);
  private readonly back = pieceOf('numbers-back');
  private readonly words = byId('result');
  private last: Results | null = null;

  fill(r: Results): void {
    this.last = r;
    const [me, foe] = r.stats;
    setText(byId('result-line'), r.won ? 'You win' : `${r.opponent} wins`);
    byId('results').dataset.winner = r.won ? 'you' : 'foe';
    this.tally.say(`You ${r.score[0]}, ${r.opponent} ${r.score[1]}`);
    setText(byId('stat-foe-name'), r.opponent);
    setText(byId('stat-level'), r.level);
    const shooting = (s: PlayerStats, made: Read, taken: Read): string => (taken(s) === 0 ? '–' : `${made(s)} of ${taken(s)}`);
    byId('stat-rows').replaceChildren(
      ...SHOOTING.map(([label, made, taken]) => row(label, shooting(me, made, taken), shooting(foe, made, taken))),
      ...COUNTS.map(([label, read]) => row(label, String(read(me)), String(read(foe)))),
    );
  }

  /** `game` says what a rematch is played for. */
  draw(plan: TitlePlan, game: string): void {
    const { last: r } = this;
    if (!r) return;
    const { words } = plan;
    const line = r.won ? 'You win' : `${r.opponent} wins`;
    const size = nameSize(line, plan, words.w);
    this.words.style.setProperty('--name', String(size));
    fitWords(this.words, plan, { ...words, h: size });
    const top = size + (words.h > 150 ? 14 : 6);
    const at = { x: words.x, y: words.y + top, w: words.w, h: words.h - top };
    this.tally.draw(plan, at, 130, [r.score, r.opponent].join(), (s) => {
      const high = at.h / 2;
      const number = Math.min(40, high * 0.72);
      const wide = Math.max(...r.score.map((score) => measure(String(score), number, { weight: 900 }))) + 16;
      const longest = Math.max(...r.score);
      // Room for the longer of the two, and never so far apart that it is not a bundle any more.
      const step = Math.min(8.5, (at.w - wide - 6) / (longest + Math.floor((longest - 1) / BUNDLE) * 0.6));
      r.score.forEach((score, i) => {
        const color = i === 0 ? YELLOW : CHALK;
        const y = i * high;
        const small = Math.min(16, high * 0.28);
        s.word(i === 0 ? 'You' : r.opponent, wide, y + small, small, { ...SMALL, color });
        s.word(String(score), 0, y + number * 0.88, number, { weight: 900, color });
        const head = y + small + 6;
        const foot = y + Math.min(high - 6, small + 36);
        s.sketch(0, 0, 1, color, (p) => {
          for (let n = 0; n < score; n++) {
            const x = wide + (n + Math.floor(n / BUNDLE) * 0.6 + 0.5) * step;
            const width = Math.min(4, step * 0.55);
            if (n % BUNDLE < BUNDLE - 1) p.stroke([[x, head], [x - 1, foot]], width, { sharp: true });
            else p.stroke([[x - step * 4.4, foot - 3], [x - step * 0.4, head + 3]], width, { sharp: true });
          }
        });
      });
    });
    drawSlab(this.rematch, plan, 'Rematch', game);
    drawRow(this.row, ['Someone else', 'All numbers'], plan, plan.row, 131);
    drawArrow(this.back, plan, plan.back, 60, false, true);
    byId('numbers').style.setProperty('--unit', `${plan.unit}px`);
  }
}

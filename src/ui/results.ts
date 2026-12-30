import { CHALK, YELLOW } from '../render/court/chalk-sheet.ts';
import { COURT } from '../config.ts';
import type { ChalkPen, Point } from '../render/court/chalk-pen.ts';
import type { PlayerStats } from '../sim/types.ts';
import { byId, make, setText } from './dom.ts';
import type { TitlePlan } from './hopscotch.ts';
import { drawArrow, drawRow, drawSlab, fitWords, measure, nameSize, pieceOf, SMALL } from './page.ts';
import { SHOWN, spread } from './shots.ts';
import type { Taken } from './shots.ts';

export interface Results {
  won: boolean;
  score: [number, number];
  stats: [PlayerStats, PlayerStats];
  shots: readonly Taken[];
  opponent: string;
  /** The level it was played on. */
  level: string;
}

type Read = (s: PlayerStats) => number;

/** How many went in, of how many. From where is drawn on the court. */
const SHOOTING: [string, Read, Read][] = [
  ['Shots', (s) => s.insideMade + s.outsideMade, (s) => s.insideTaken + s.outsideTaken],
  ['Dunks', (s) => s.dunks, (s) => s.dunksTaken],
];

const COUNTS: [string, Read][] = [
  ['Perfect', (s) => s.perfectReleases],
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

/** The names above the numbers: their size in units, and the part of the width that each may take. */
const HEAD = 25;
const NAMED = 0.35;
/** The numbers themselves: their size in units, and as a part of the width where that is less. */
const COUNTED = [18, 0.06] as const;
/** Radius of a mark in meters. With many shots they get smaller, so that they stay near where they were taken. */
const MARK = [0.34, 0.24] as const;
const MANY = 60;
/** The arc, from corner to corner. */
const ARC: Point[] = (() => {
  const { arcRadius, cornerX, baselineZ } = COURT;
  const corner = Math.acos(cornerX / arcRadius);
  const round = Array.from({ length: 13 }, (_, i): Point => {
    const turn = corner + ((Math.PI - 2 * corner) * i) / 12;
    return [arcRadius * Math.cos(turn), arcRadius * Math.sin(turn)];
  });
  return [[cornerX, baselineZ], [cornerX, 0.6], ...round, [-cornerX, 0.6], [-cornerX, baselineZ]];
})();

/** The lines of the yard. `per`: units for a meter. The hoop is at the corner this counts from. */
function lines(p: ChalkPen, per: number): void {
  const { side, near, far } = SHOWN;
  const { keyHalfWidth: key, freeThrowZ } = COURT;
  const draw = (points: Point[], width: number, sharp = false): void =>
    p.stroke(points.map(([x, z]): Point => [x * per, z * per]), width, { sharp });
  draw([[-side, near], [-side * 0.3, near + 0.04], [side * 0.4, near - 0.03], [side, near]], 5);
  for (const x of [-side, side]) draw([[x, near], [x * 1.003, 3], [x, far]], 4);
  draw([[-key, near], [-key, freeThrowZ], [key, freeThrowZ], [key, near]], 4, true);
  draw(ARC, 5);
  draw([[-0.9, near + 1.2], [0.9, near + 1.2]], 4.4);
  p.ring(0, 0, 8, 8, 3.6);
}

/** Strokes in a bundle: the fifth goes across the other four. */
const BUNDLE = 5;

/** The end of a game: who won, and the score as everybody in a yard keeps it, a stroke for every point. The numbers have a page of their own. */
export class ResultsPage {
  private readonly tally = pieceOf('tally');
  private readonly rematch = pieceOf('rematch');
  private readonly row = ['change', 'open-numbers'].map(pieceOf);
  private readonly back = pieceOf('numbers-back');
  private readonly court = pieceOf('numbers-court');
  private readonly key = pieceOf('numbers-key');
  private readonly table = byId('numbers-table');
  private readonly words = byId('result');
  private last: Results | null = null;

  fill(r: Results): void {
    this.last = r;
    const [me, foe] = r.stats;
    setText(byId('result-line'), r.won ? 'You win' : `${r.opponent} wins`);
    byId('results').dataset.winner = r.won ? 'you' : 'foe';
    this.tally.say(`You ${r.score[0]}, ${r.opponent} ${r.score[1]}`);
    setText(byId('stat-foe-name'), r.opponent);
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
    drawSlab(this.rematch, plan, 'Rematch', `${r.level}, ${game[0].toLowerCase()}${game.slice(1)}`);
    drawRow(this.row, ['Someone else', 'All numbers'], plan, plan.row, 131);
    this.drawNumbers(plan, r);
  }

  /** Every shot lies where it was taken, and the rest stands beside it. */
  private drawNumbers(plan: TitlePlan, r: Results): void {
    const { floor, words, row: foot } = plan;
    drawArrow(this.back, plan, plan.back, 60, false, true);
    const { side, near, far } = SHOWN;
    // Units for a meter.
    const per = Math.min((floor.w - 8) / (2 * side), (floor.h - 8) / (far - near));
    const middle = floor.w / 2;
    const top = (plan.upright ? floor.h - per * (far - near) : 0) + 4 - near * per;
    const radius = MARK[0] + (MARK[1] - MARK[0]) * Math.min(1, r.shots.length / MANY);
    const at = spread(r.shots, radius);
    this.court.draw(plan, floor, 140, r.shots.map(({ x, z, made }) => [x, z, made]).join(), (s) => {
      s.sketch(middle, top, 1, CHALK, (p) => lines(p, per));
      for (const player of [1, 0]) {
        s.sketch(middle, top, 1, player === 0 ? YELLOW : CHALK, (p) => r.shots.forEach((shot, i) => {
          if (shot.player !== player) return;
          const [x, z, r] = [at[i].x * per, at[i].z * per, radius * per];
          if (shot.made) p.dot(x, z, r);
          else p.ring(x, z, r * 0.84, r * 0.84, r * 0.36);
        }));
      }
    });
    // The longest name decides, so that both are the same size.
    const wide = measure(r.opponent.toUpperCase(), HEAD, { weight: 900 });
    this.table.style.setProperty('--head', String(Math.min(HEAD, (HEAD * words.w * NAMED) / wide)));
    this.table.style.setProperty('--count', String(Math.min(COUNTED[0], words.w * COUNTED[1])));
    fitWords(this.table, plan, { ...words, h: foot.y - words.y - 6 });
    this.key.draw(plan, foot, 141, '', (s) => {
      const y = foot.h / 2;
      s.sketch(0, y, 1, CHALK, (p) => {
        p.dot(11, 0, 9);
        p.ring(101, 0, 7.6, 7.6, 3.2);
      });
      s.word('In', 28, y + 6, 17, SMALL);
      s.word('Missed', 118, y + 6, 17, SMALL);
    });
  }

  /** The ball of the yard, next to the court. */
  ball({ back, upright, width, height }: TitlePlan): { x: number; y: number } {
    return upright ? { x: width - back.x - 30, y: back.y + 30 } : { x: back.x + 26, y: height - 40 };
  }
}

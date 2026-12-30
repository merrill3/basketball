import type { ChalkPen, Figure } from '../render/court/chalk-pen.ts';
import type { ChalkSheet } from '../render/court/chalk-sheet.ts';
import { CHALK, YELLOW } from '../render/court/chalk-sheet.ts';
import type { Part as Drill, Round } from '../sim/types.ts';
import type { Rect, TitlePlan } from './hopscotch.ts';
import { BLOCKS, GUARDS, TOP } from './lessons.ts';
import { drawArrow, drawSlab, HEAVY, measure, pieceOf, PLAIN } from './page.ts';

/** The parts of practice that have rounds of their own. */
export type { Drill };

/** Low, with the ball between the legs. */
const LOW: Figure = {
  head: [13, -75], neck: [7, -63], hip: [-5, -37],
  arms: [[[17, -47], [15, -32]], [[-6, -50], [-17, -41]]], legs: [[[15, -22], [21, 0]], [[-13, -19], [-25, 0]]],
};

/** The size that every drawing is made for, in units. */
const WIDE = 220;
const HIGH = 256;
/** Height of the letters of a name. */
const NAME = 25;
const HOW = { weight: 900, wild: 0.5 } as const;
/** Something that is off, still easy to see. */
const OFF = 0.6;

/** The ring under you, and the circle that closes in on it. */
const ring = (p: ChalkPen, x: number): void => p.ring(x, 230, 46, 14, 6);
const closing = (p: ChalkPen, x: number): void => p.ring(x, 230, 74, 22, 4);

/** A box with a drawing and a name. */
export interface Part {
  name: string;
  /** Everything white, then you on top of it. */
  white(p: ChalkPen): void;
  you(p: ChalkPen): void;
}

const PARTS: readonly Part[] = [
  {
    name: 'Shooting',
    white: (p) => {
      closing(p, 104);
      p.stroke([[136, 62], [166, 38], [198, 36]], 3.2, { dash: 7 });
    },
    you: (p) => {
      ring(p, 104);
      p.figure(104, 206, 130, TOP);
      p.ball(120, 46, 13);
    },
  },
  {
    name: 'Dribbling',
    white: (p) => {
      closing(p, 82);
      p.figure(172, 204, 118, GUARDS);
    },
    you: (p) => {
      ring(p, 82);
      p.figure(82, 228, 134, LOW);
      p.ball(80, 211, 11);
    },
  },
  {
    name: 'Defense',
    white: (p) => {
      closing(p, 132);
      p.figure(58, 196, 130, TOP);
      p.ball(74, 34, 13);
    },
    you: (p) => {
      ring(p, 132);
      p.figure(132, 206, 130, BLOCKS);
    },
  },
];

/** One box: the drawing with its name below, or beside it where the box is wide. `all` are those that lie next to each other. `on`: it is a switch, with a box to tick. */
export function drawPart(s: ChalkSheet, { w, h }: Rect, { name, white, you }: Part, all: readonly Part[], on?: boolean): void {
  const beside = w > h * 1.4;
  const size = beside ? (h - 20) / HIGH : Math.min((w - 8) / WIDE, (h - 62) / HIGH);
  const left = beside ? 8 : (w - WIDE * size) / 2;
  const top = beside ? 6 : (h - 50 - HIGH * size) / 2;
  const alpha = 0.95;
  s.box(2, 2, w - 4, h - 4, 3.4, { alpha });
  s.sketch(left, top, size, CHALK, white, on === false ? OFF : alpha);
  s.sketch(left, top, size, on !== false ? YELLOW : CHALK, you, on === false ? OFF : alpha);
  const from = beside ? left + WIDE * size + 8 : 0;
  const most = w - from - (beside ? 18 : 28);
  // Beside the drawing there is less room, so every word gets a line.
  const lines = (text: string): string[] => (beside ? text.toUpperCase().split(' ') : [text.toUpperCase()]);
  // The longest name decides, so that all are the same size.
  const longest = Math.max(...all.flatMap((each) => lines(each.name)).map((line) => measure(line, NAME, HOW)));
  const letters = NAME * Math.min(1, most / longest);
  if (on !== undefined) s.tick(w - 24, 26, 24, on);
  lines(name).forEach((line, i, { length }) => {
    const y = beside ? h / 2 + 9 + (i - (length - 1) / 2) * letters * 1.15 : h - 22;
    s.word(line, beside ? from + most / 2 : w / 2, y, letters, { ...HOW, align: 'center', alpha });
  });
}

/** Where the ball of the yard lies on a page of boxes: below the hook, or beside it. */
export const ballByHook = ({ back, upright, width, height }: TitlePlan): { x: number; y: number } =>
  upright ? { x: width - back.x - 30, y: back.y + 30 } : { x: back.x + 26, y: height - 40 };

/** Practice: which part of the game. */
export class DrillsPage {
  private readonly back = pieceOf('drills-back');
  private readonly parts = PARTS.map(({ name }) => pieceOf(`drill-${name.toLowerCase()}`));

  draw(plan: TitlePlan): void {
    drawArrow(this.back, plan, plan.back, 60, false, true);
    this.parts.forEach((piece, i) => piece.draw(plan, plan.parts[i], 150 + i, '', (s) => drawPart(s, plan.parts[i], PARTS[i], PARTS)));
  }

  ball = ballByHook;
}

/** What the size of a circle says. */
const MEANS = 'Big is early, small is late.';
/** The same for a bend of the snake, and what to expect of anybody but the bot. */
const BENDS = ['Short is early, long is late.', 'Neighbors fall for it less often.'];

/** The end of a practice: the row lies on the court, and here is what it adds up to and what comes next. */
export class DrilledPage {
  private readonly back = pieceOf('drilled-back');
  private readonly again = pieceOf('again');
  private readonly count = pieceOf('drilled-count');
  private words = '';
  private means: readonly string[] = [];

  fill({ part, tries, total }: Round): void {
    const good = tries.filter((each) => each.good).length;
    const dribbles = part === 'dribbling';
    this.words = dribbles ? `It fell for ${good} of ${total}` : `${good} of ${total} in time`;
    this.means = dribbles ? BENDS : [MEANS];
    this.count.say(`${this.words}. ${this.means.join(' ')}`);
  }

  draw(plan: TitlePlan): void {
    drawArrow(this.back, plan, plan.back, 60, false, true);
    drawSlab(this.again, plan, 'Again');
    // Below it, where the row of the other pages is: nothing of the drawing comes there.
    const { row } = plan;
    // A third line needs a little more room.
    const more = this.means.length > 1 ? 4 : 0;
    const at = { ...row, y: row.y - more, h: row.h + 2 * more };
    const most = at.w - 4;
    this.count.draw(plan, at, 23, this.words, (s) => {
      s.word(this.words, 2, 19 + more / 4, 21 - more / 2, { ...HEAVY, most });
      this.means.forEach((line, i) => s.word(line, 2, 41 - more + i * 16.5, 14.5, { ...PLAIN, most }));
    });
  }
}

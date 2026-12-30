import { CHALK } from '../render/court/chalk-sheet.ts';
import { byId, make, setText } from './dom.ts';
import type { Drill } from './drills.ts';
import type { Rect, TitlePlan } from './hopscotch.ts';
import type { Points } from './lessons.ts';
import { Board, CHAPTERS, LESSONS, wordsOf } from './lessons.ts';
import { drawArrow, drawRow, drawSlab, fitWords, nameSize, Piece, pieceOf } from './page.ts';

/** Room for the hook at either end of the strip, in units. */
const HOOK = 52;

/** How to play: one thing at a time, each with a drawing. The ball lies on the dot of the one that is open. */
export class HowPage {
  private readonly art = pieceOf('lesson-art');
  private readonly dots = pieceOf('lesson-dots');
  private readonly back = pieceOf('how-back');
  private readonly before = pieceOf('how-before');
  private readonly after = pieceOf('how-after');
  private readonly go = pieceOf('how-go');
  private readonly words = byId('lesson');
  private readonly chapters: Piece[];
  private readonly turned: () => void;
  private at = 0;

  /** `turned` is called when another lesson opens. */
  constructor(turned: () => void) {
    this.turned = turned;
    this.chapters = CHAPTERS.map((name, chapter) => {
      const button = make('button', '', name);
      button.addEventListener('click', () => this.open(LESSONS.findIndex((each) => each.chapter === chapter)));
      byId('chapters').append(button);
      return new Piece(button);
    });
    this.before.el.addEventListener('click', () => this.step(-1));
    this.after.el.addEventListener('click', () => this.step(1));
    window.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (document.body.dataset.screen !== 'how' || by === undefined) return;
      e.preventDefault();
      this.step(by);
    });
  }

  /** The part of practice for the lesson that is open. */
  get drill(): Drill | null {
    return LESSONS[this.at].drill ?? null;
  }

  /** Where the ball lies, in units. */
  ball(plan: TitlePlan): { x: number; y: number } {
    const { x, w, y, h } = dotsIn(plan);
    return { x: x + ((this.at + 0.5) * w) / LESSONS.length, y: y + h / 2 };
  }

  /** `running` is on while a game waits behind this page. */
  draw(plan: TitlePlan, points: Points, running: boolean): void {
    const { name, say, also, chapter, drill, draw } = LESSONS[this.at];
    const kind = document.body.dataset.controls === 'keys' ? 'keys' : 'touch';
    setText(byId('lesson-name'), name);
    setText(byId('lesson-say'), wordsOf(say, kind, points));
    setText(byId('lesson-also'), also ? wordsOf(also, kind, points) : '');
    this.words.style.setProperty('--name', String(nameSize(name, plan, plan.words.w)));
    fitWords(this.words, plan, plan.words);

    const { art } = plan;
    this.art.draw(plan, art, this.at * 9 + 3, [this.at, points.inside, points.outside].join(), (s) => draw(new Board(s, art.w, art.h, points)));
    const dots = dotsIn(plan);
    this.dots.draw(plan, dots, 70, String(this.at), (s) => s.sketch(0, 0, 1, CHALK, (p) => {
      for (let i = 0; i < LESSONS.length; i++) if (i !== this.at) p.dot(((i + 0.5) * dots.w) / LESSONS.length, dots.h / 2, 3);
    }));
    const hook = (x: number): Rect => ({ x, y: plan.pager.y, w: HOOK, h: plan.pager.h });
    drawArrow(this.before, plan, hook(plan.pager.x), 71);
    drawArrow(this.after, plan, hook(plan.pager.x + plan.pager.w - HOOK), 72, true);
    drawArrow(this.back, plan, plan.back, 60, false, true);
    if (running) drawSlab(this.go, plan, 'Resume', 'Back into the game');
    else drawSlab(this.go, plan, 'Try it', drill === 'defense' ? 'Eleven shots to block' : drill === 'dribbling' ? 'Eleven tries to fool the bot' : drill ? 'Eleven shots in a row' : 'Alone with the practice bot');
    drawRow(this.chapters, CHAPTERS, plan, plan.row, 80, { chosen: chapter });
    this.chapters.forEach(({ el }, i) => el.setAttribute('aria-pressed', String(i === chapter)));
  }

  private step(by: number): void {
    this.open((this.at + by + LESSONS.length) % LESSONS.length);
  }

  private open(lesson: number): void {
    this.at = lesson;
    this.turned();
  }
}

const dotsIn = ({ pager }: TitlePlan): Rect => ({ x: pager.x + HOOK, y: pager.y, w: pager.w - 2 * HOOK, h: pager.h });

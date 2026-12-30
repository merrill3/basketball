import { CHALK, ChalkSheet, YELLOW } from '../render/court/chalk-sheet.ts';
import { loadLetters } from '../render/court/chalk-letters.ts';
import { byId, make, setText } from './dom.ts';
import type { Rect, TitlePlan } from './hopscotch.ts';
import { planTitle } from './hopscotch.ts';

/** What all pages around the game have in common: pieces of chalk on the page, the yellow slab, and rows of words to press. */

/** Room around a piece for lines that go astray, in units. */
const BLEED = 8;
/** Sharper than this nobody sees, and it takes longer to draw. */
const SHARPEST = 3;
export const PLAIN = { weight: 700, stretch: 'expanded', wild: 0 } as const;
export const HEAVY = { weight: 900, wild: 0.5 } as const;
export const SMALL = { weight: 700, stretch: 'semi-expanded' } as const;

/** Something on the page with chalk on it. The words in it are for those who listen. */
export class Piece {
  readonly el: HTMLElement;
  private readonly canvas = document.createElement('canvas');
  private readonly words: HTMLElement;
  private drawn = '';

  constructor(el: HTMLElement) {
    this.el = el;
    this.words = make('span', 'unseen', el.textContent ?? '');
    this.canvas.setAttribute('aria-hidden', 'true');
    el.textContent = '';
    el.append(this.canvas, this.words);
  }

  say(words: string): void {
    setText(this.words, words);
  }

  /** Draws it at this place, unless it is there already and looks the same. `look` names everything it depends on. */
  draw(plan: TitlePlan, at: Rect, seed: number, look: string, paint: (sheet: ChalkSheet) => void): void {
    const scale = Math.min(SHARPEST, window.devicePixelRatio * plan.unit);
    const now = [at.x, at.y, at.w, at.h, plan.unit, scale, look].join();
    if (now === this.drawn) return;
    this.drawn = now;
    place(this.el, at, plan.unit);
    const { style } = this.canvas;
    style.inset = `${-BLEED * plan.unit}px`;
    style.width = `${(at.w + 2 * BLEED) * plan.unit}px`;
    style.height = `${(at.h + 2 * BLEED) * plan.unit}px`;
    paint(new ChalkSheet(this.canvas, at.w, at.h, scale, seed, BLEED));
  }
}

export function place(el: HTMLElement, { x, y, w, h }: Rect, unit: number): void {
  Object.assign(el.style, { left: `${x * unit}px`, top: `${y * unit}px`, width: `${w * unit}px`, height: `${h * unit}px` });
}

/** The page for the window as it is now. Only styles know what the phone keeps for itself. */
export function measurePlan(): TitlePlan {
  const safe = getComputedStyle(byId('title'));
  return planTitle(window.innerWidth, window.innerHeight, {
    top: parseFloat(safe.paddingTop) || 0,
    right: parseFloat(safe.paddingRight) || 0,
    bottom: parseFloat(safe.paddingBottom) || 0,
    left: parseFloat(safe.paddingLeft) || 0,
  });
}

let letters: Promise<unknown> | null = null;

/** Once the handwriting is there. Asked for only when the page is up: before that it does not know the font. */
export const lettersReady = (): Promise<unknown> => (letters ??= loadLetters().catch(() => {}));

let probe: ChalkSheet | null = null;

/** How wide this would be, in units. */
export function measure(text: string, size: number, how: Parameters<ChalkSheet['measure']>[2]): number {
  probe ??= new ChalkSheet(document.createElement('canvas'), 1, 1, 1, 1);
  return probe.measure(text, size, how);
}

/** The one thing most people want next: yellow line paint, always in the same place. */
export function drawSlab(piece: Piece, plan: TitlePlan, words: string, below = ''): void {
  const at = plan.play;
  const low = at.h < 70;
  const share = Math.max(0.9, Math.min(1, at.w / 342));
  const most = at.w - 44;
  piece.say(below ? `${words}. ${below}` : words);
  piece.draw(plan, at, 21, words + below, (s) => s.slab(at.w, at.h, [
    { text: words.toUpperCase(), x: 20, y: at.h * (below ? 0.47 : 0.63), size: (low ? 25 : 30) * share, most, how: HEAVY },
    ...(below ? [{ text: below, x: 21, y: at.h * (low ? 0.82 : 0.8), size: (low ? 15 : 16.5) * share, most, how: PLAIN }] : []),
  ]));
}

export interface RowLook {
  /** The words have no boxes. This one has a ring around it. */
  chosen?: number;
  /** In front of a word: a box with a tick or without one. Null has no box to tick. */
  ticks?: readonly (boolean | null)[];
  /** Heavy letters of this size, for numbers. */
  size?: number;
  /** All get the same room. */
  even?: boolean;
}

/** Words side by side, each with the room it needs, for as many as there are. */
export function drawRow(pieces: readonly Piece[], words: readonly string[], plan: TitlePlan, at: Rect, seed: number, look: RowLook = {}): void {
  const { chosen, ticks, even } = look;
  const plain = chosen !== undefined;
  const how = look.size ? { weight: 900 } : SMALL;
  // Without boxes nobody sees where one ends: no gap, so that a thumb has more to hit.
  const gap = plain ? 0 : at.w < 300 ? 6 : 8;
  let size = look.size ?? (at.w < 300 ? 12.7 : at.w < 330 ? 14 : 15) * (plain ? 1.2 : 1);
  const tick = (i: number): number => (typeof ticks?.[i] === 'boolean' ? 24 : 0);
  const room = words.reduce((left, _, i) => left - 14 - tick(i), at.w - gap * (words.length - 1));
  const need = words.reduce((sum, word) => sum + measure(word, size, how), 0);
  if (need > room) size *= room / need;
  const wide = words.map((word, i) => measure(word, size, how) + tick(i));
  const free = at.w - gap * (words.length - 1);
  const pad = (free - wide.reduce((a, b) => a + b, 0)) / words.length;
  let x = at.x;
  pieces.forEach((piece, i) => {
    const w = even ? free / words.length : wide[i] + pad;
    const on = i === chosen;
    const color = on ? YELLOW : CHALK;
    piece.draw(plan, { x, y: at.y, w, h: at.h }, seed + i, [words[i], on, ticks?.[i], size].join(), (s) => {
      const middle = at.h / 2;
      if (!plain && !tick(i)) s.box(0, 0, w, at.h, 3);
      s.word(words[i], (w + tick(i)) / 2, middle + size * 0.36, size, { ...how, align: 'center', color });
      if (on) s.ring(w / 2, middle, Math.min(w / 2 - 2, wide[i] / 2 + 15), at.h < 50 ? middle - 4 : middle - 2, 4);
      if (tick(i)) s.tick(w / 2 - wide[i] / 2 + 8, middle, 17, ticks![i]!);
    });
    x += w + gap;
  });
}

/** A hook that points left or right. */
export function drawArrow(piece: Piece, plan: TitlePlan, at: Rect, seed: number, right = false, large = false): void {
  const [w, h] = large ? [8, 17] : [7, 16];
  const tip = right ? w : -w;
  const x = at.w / 2;
  const y = at.h / 2;
  piece.draw(plan, at, seed, '', (s) => s.line([[x - tip, y - h], [x + tip, y], [x - tip, y + h]], large ? 5 : 4.5, { rough: 0.7, rubs: 0.2 }));
}

/** Puts words of the page in their place. Longer ones only make the letters smaller. It can be measured once the page is up. */
export function fitWords(el: HTMLElement, plan: TitlePlan, at: Rect): void {
  place(el, at, plan.unit);
  el.style.setProperty('--unit', `${plan.unit}px`);
  for (let share = 1; share > 0.55; share -= 0.05) {
    el.style.setProperty('--share', String(share));
    if (el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth) return;
  }
}

/** The size at which a name fits on one line, in units. */
export function nameSize(name: string, plan: TitlePlan, most: number): number {
  const size = plan.upright ? (plan.width < 350 || plan.height < 620 ? 30 : 42) : 44;
  return Math.min(size, (size * most) / measure(name.toUpperCase(), size, { weight: 900, track: 0.02 }));
}

/** Takes the text of a button of the page and writes it in chalk instead. */
export const pieceOf = (id: string): Piece => new Piece(byId(id));

/** Two strokes of chalk in the corner, during a game. Drawn once, and sharp on every phone. */
export function drawPause(button: HTMLElement): void {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const sheet = new ChalkSheet(canvas, 52, 46, 3, 3);
  for (const x of [21, 33]) sheet.line([[x, 13], [x + 0.6, 33]], 6.5, { rubs: 0.2, rough: 0.8 });
  button.prepend(canvas);
}

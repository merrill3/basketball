import { GAMES } from '../config.ts';
import type { RowOnScreen } from '../render/title-yard.ts';
import type { GameName, GameRules } from '../sim/rules.ts';
import { rulesOf } from '../sim/rules.ts';
import { byId, make } from './dom.ts';
import { Swipe } from './swipe.ts';

export const howItEnds = ({ target, seconds }: GameRules): string =>
  seconds === null ? `First to ${target}` : `${seconds / 60} ${seconds === 60 ? 'minute' : 'minutes'}`;

const NAMES = GAMES.map(({ name }) => name);

/** The part of a neighbor's page over the row of games on the ground. Thumbs swipe or tap it; for keys and for those who listen it is a list to choose from. */
export class GameChoice {
  private readonly el = byId('games');
  private readonly inputs: HTMLInputElement[];
  private readonly choose: (name: GameName) => void;
  private readonly slide: (at: number, held: boolean) => void;
  private at: number;
  private row: RowOnScreen = { middle: 0, step: 1, top: 0, bottom: 0 };
  private thumb: { id: number; swipe: Swipe } | null = null;

  /** Every kind of game comes from the list in src/config.ts, whatever is in it. */
  constructor(chosen: GameName, choose: (name: GameName) => void, slide: (at: number, held: boolean) => void) {
    this.choose = choose;
    this.slide = slide;
    this.at = NAMES.indexOf(chosen);
    this.inputs = NAMES.map((name, i) => this.option(name, i));
    const { el } = this;
    el.addEventListener('pointerdown', (e) => {
      if (this.thumb || e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      this.thumb = { id: e.pointerId, swipe: new Swipe(NAMES.length, this.at, e.clientX, e.clientY, e.timeStamp / 1000) };
    });
    el.addEventListener('pointermove', (e) => {
      if (this.thumb?.id !== e.pointerId) return;
      slide(this.thumb.swipe.move(e.clientX, e.clientY, e.timeStamp / 1000, this.row.step), true);
    });
    el.addEventListener('pointerup', (e) => {
      if (this.thumb?.id !== e.pointerId) return;
      const { step, middle } = this.row;
      this.rest(this.thumb.swipe.end(e.clientX, e.clientY, e.timeStamp / 1000, step, middle));
    });
    // The phone took the finger away, or the page did: nothing was chosen.
    for (const type of ['pointercancel', 'lostpointercapture'] as const) {
      el.addEventListener(type, (e) => {
        if (this.thumb?.id === e.pointerId) this.rest(this.at);
      });
    }
    slide(this.at, false);
  }

  /** Lies over the row, wherever the yard shows it. In CSS pixels, down to `bottom`. */
  place(row: RowOnScreen, right: number, bottom: number): void {
    this.row = row;
    const top = row.top - 10;
    Object.assign(this.el.style, { left: '0', top: `${top}px`, width: `${right}px`, height: `${bottom - top}px` });
  }

  private rest(at: number): void {
    this.thumb = null;
    this.slide(at, false);
    if (at === this.at) return;
    this.at = at;
    this.inputs[at].checked = true;
    this.choose(NAMES[at]);
  }

  private option(name: GameName, i: number): HTMLInputElement {
    const label = make('label', 'unseen', howItEnds(rulesOf(name)));
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'game';
    input.checked = i === this.at;
    input.addEventListener('change', () => {
      if (input.checked) this.rest(i);
    });
    label.prepend(input);
    this.el.append(label);
    return input;
  }
}

import type { Level, PersonId } from '../config.ts';
import { LEVELS } from '../config.ts';
import { LEVEL_NAMES, NEIGHBORS, PEOPLE, sizeOf } from '../people.ts';
import { loadLetters } from '../render/court/chalk-letters.ts';
import { CHALK, ChalkSheet, grainMask, YELLOW } from '../render/court/chalk-sheet.ts';
import type { TitleFrame } from '../render/stage.ts';
import { FLOORS } from '../sim/rules.ts';
import { byId, make, setText } from './dom.ts';
import type { Insets, Rect, TitlePlan } from './hopscotch.ts';
import { planTitle } from './hopscotch.ts';

export interface TitleActions {
  /** Somebody else is chosen. */
  choose(person: PersonId): void;
  /** Their page opens. */
  open(): void;
  start(person: PersonId): void;
  chooseLevel(level: Level): void;
}

/** Room around a piece for lines that go astray, in units. */
const BLEED = 8;
/** Sharper than this nobody sees, and it takes longer to draw. */
const SHARPEST = 3;
const PLAIN = { weight: 700, stretch: 'expanded', wild: 0 } as const;
const HEAVY = { weight: 900, wild: 0.5 } as const;
const SMALL = { weight: 700, stretch: 'semi-expanded' } as const;

/** Something on the page with chalk on it. The words in it are for those who listen. */
class Piece {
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

function place(el: HTMLElement, { x, y, w, h }: Rect, unit: number): void {
  Object.assign(el.style, { left: `${x * unit}px`, top: `${y * unit}px`, width: `${w * unit}px`, height: `${h * unit}px` });
}

const livesOn = (floor: number): PersonId | undefined => NEIGHBORS.find((each) => PEOPLE[each].floor === floor);

/** The title and the page of one neighbor: what stands where, and everything written in chalk. */
export class TitlePage {
  private readonly actions: TitleActions;
  private readonly name = new Piece(byId('name'));
  private readonly boxes: Piece[] = [];
  private readonly play = [byId('start'), byId('pick-start')].map((el) => new Piece(el));
  private readonly row = ['practice', 'open-how', 'open-settings'].map((id) => new Piece(byId(id)));
  private readonly levels: Piece[];
  private readonly arrows = ['pick-back', 'pick-before', 'pick-after'].map((id) => new Piece(byId(id)));
  private readonly card = byId('card');
  private plan: TitlePlan;
  private ready = false;
  private person: PersonId;
  private level: Level;
  private game = '';
  private lit = 0;
  /** Called when the page has a new shape, or somebody else is chosen. */
  onFrame: (frame: TitleFrame) => void = () => {};

  constructor(actions: TitleActions, person: PersonId, level: Level) {
    this.actions = actions;
    this.person = person;
    this.level = level;
    this.plan = this.measure();
    for (let floor = 1; floor <= FLOORS; floor++) this.addBox(floor);
    this.levels = LEVELS.map((each) => this.addLevel(each));
    setText(byId('my-size'), sizeOf('you'));
    for (const id of ['start', 'pick-start']) byId(id).addEventListener('click', () => actions.start(this.person));
    byId('pick-before').addEventListener('click', () => this.step(-1));
    byId('pick-after').addEventListener('click', () => this.step(1));
    window.addEventListener('keydown', (e) => this.hearKey(e));
    this.fillCard();
    void loadLetters().catch(() => {}).then(() => {
      for (const id of ['title', 'pick']) byId(id).style.setProperty('--grain', grainMask());
      this.ready = true;
      this.draw();
      document.body.dataset.ready = '';
    });
  }

  /** For a window with a new shape. */
  resize(): void {
    this.plan = this.measure();
    this.draw();
  }

  choose(person: PersonId): void {
    this.person = person;
    this.fillCard();
    this.draw();
  }

  /** What a game is played for, in a few words. */
  setGame(game: string): void {
    this.game = game;
    this.draw();
  }

  /** How many neighbors you have beaten: each lights a window in the name of the game. */
  setBeaten(count: number): void {
    this.lit = count;
    this.draw();
  }

  /** Where the yard has to be, in CSS pixels. */
  get frame(): TitleFrame {
    const { unit, upright, line, person, ball, boxes } = this.plan;
    const box = boxes[PEOPLE[this.person].floor - 1];
    return {
      upright,
      unit,
      line: line * unit,
      person: { x: person.x * unit, head: person.head * unit, feet: person.feet * unit },
      ball: { x: (box.x + box.w - ball.right) * unit, y: (box.y + ball.top) * unit },
    };
  }

  private measure(): TitlePlan {
    // Only styles know what the phone keeps for itself.
    const safe = getComputedStyle(byId('title'));
    const insets: Insets = {
      top: parseFloat(safe.paddingTop) || 0,
      right: parseFloat(safe.paddingRight) || 0,
      bottom: parseFloat(safe.paddingBottom) || 0,
      left: parseFloat(safe.paddingLeft) || 0,
    };
    return planTitle(window.innerWidth, window.innerHeight, insets);
  }

  private addBox(floor: number): void {
    const person = livesOn(floor);
    const el = make(person ? 'button' : 'span', 'box');
    const piece = new Piece(el);
    this.boxes.push(piece);
    byId('boxes').append(el);
    if (!person) return;
    const { name, style } = PEOPLE[person];
    piece.say(`${name}, floor ${floor}, ${style}`);
    el.addEventListener('click', () => {
      this.actions.choose(person);
      this.actions.open();
    });
  }

  private addLevel(level: Level): Piece {
    const label = make('label', 'level', LEVEL_NAMES[level]);
    const piece = new Piece(label);
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'level';
    input.id = `level-${level}`;
    input.checked = level === this.level;
    input.addEventListener('change', () => {
      if (!input.checked) return;
      this.level = level;
      this.actions.chooseLevel(level);
      this.draw();
    });
    label.prepend(input);
    byId('levels').append(label);
    return piece;
  }

  /** To the next door. After the last one comes the first. */
  private step(by: number): void {
    const next = NEIGHBORS.length + NEIGHBORS.indexOf(this.person) + by;
    this.actions.choose(NEIGHBORS[next % NEIGHBORS.length]);
  }

  /** The arrow keys go from door to door: up and right for a higher floor. Between the levels they choose a level. */
  private hearKey(e: KeyboardEvent): void {
    const { screen } = document.body.dataset;
    if (screen !== 'title' && screen !== 'pick') return;
    const onLevels = e.target instanceof HTMLInputElement;
    if (onLevels && e.key === 'Enter' && !e.repeat) this.actions.start(this.person);
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (onLevels || by === undefined) return;
    e.preventDefault();
    this.step(by);
  }

  private fillCard(): void {
    const { name, style, strong, weak } = PEOPLE[this.person];
    setText(byId('card-name'), name);
    setText(byId('card-style'), style);
    setText(byId('card-size'), sizeOf(this.person));
    setText(byId('card-strong'), strong);
    setText(byId('card-weak'), weak);
  }

  private draw(): void {
    if (!this.ready) return;
    this.onFrame(this.frame);
    const { plan } = this;
    const { name, play, row } = plan;
    const wide = name.size * 6.5;
    const above = name.size * 1.62;
    const foot = name.size * 0.06;
    this.name.draw(plan, { x: name.x, y: name.y - above, w: wide, h: above + foot }, 5, String(this.lit), (s) => s.name(0, above, name.size, this.lit));
    this.boxes.forEach((_, i) => this.drawBox(i + 1));
    this.drawPlay(play);
    this.drawRow(this.row, ['Practice', 'How to play', 'Settings'], null, row, 40);
    this.drawRow(this.levels, LEVELS.map((each) => LEVEL_NAMES[each]), LEVELS.indexOf(this.level), row, 50);
    this.drawArrows();
    this.placeCard();
  }

  private drawBox(floor: number): void {
    const { plan } = this;
    const at = plan.boxes[floor - 1];
    const { w, h } = at;
    const person = livesOn(floor);
    const on = person === this.person;
    const color = on ? YELLOW : CHALK;
    const piece = this.boxes[floor - 1];
    if (person) piece.el.toggleAttribute('data-chosen', on);
    piece.draw(plan, at, floor * 7, String(on), (s) => {
      const edge = on ? 4 : 1.5;
      s.box(edge, edge, w - 2 * edge, h - 2 * edge, on ? 6 : 4, { color, rubs: on ? 0.25 : 0.4 });
      const number = String(floor);
      if (!person) {
        s.word(number, w / 2, h / 2 + Math.min(13, h * 0.2), Math.min(36, h * 0.55), { align: 'center', alpha: 0.28, weight: 900, most: w * 0.6 });
      } else if (w > h * 1.5) {
        const low = h < 60;
        s.word(number, 11, low ? 22 : 27, low ? 16 : 20, { color, weight: 900 });
        s.picture(person, w / 2 + 8, h / 2 + 1, Math.min(h * 0.84, 62), color);
      } else {
        const two = floor > 9;
        const digits = Math.min(20, w * 0.21);
        const size = Math.min(w, h) * (two ? 0.7 : 0.74);
        s.picture(person, w / 2 + (two ? 9 : 7), h / 2 + 6, size, color);
        s.word(number, 9, 12 + digits * 0.7, digits, { color, weight: 900 });
      }
    });
  }

  private drawPlay(at: Rect): void {
    const words = `Play ${PEOPLE[this.person].name}`;
    const how = `${LEVEL_NAMES[this.level]}, ${this.game}`;
    const low = at.h < 70;
    const share = Math.max(0.9, Math.min(1, at.w / 342));
    for (const piece of this.play) {
      piece.say(`${words}. ${how}`);
      piece.draw(this.plan, at, 21, words + how, (s) => s.slab(at.w, at.h, [
        { text: words.toUpperCase(), x: 20, y: at.h * 0.47, size: (low ? 25 : 30) * share, most: at.w - 44, how: HEAVY },
        { text: how, x: 21, y: at.h * (low ? 0.82 : 0.8), size: (low ? 15 : 16.5) * share, most: at.w - 44, how: PLAIN },
      ]));
    }
  }

  /** Words side by side, each with the room it needs, for as many as there are. Each has a box, or the chosen one has a ring around it. */
  private drawRow(pieces: Piece[], words: readonly string[], chosen: number | null, at: Rect, seed: number): void {
    const { plan } = this;
    const gap = at.w < 300 ? 6 : 8;
    const probe = new ChalkSheet(document.createElement('canvas'), 1, 1, 1, 1);
    let size = (at.w < 300 ? 12.7 : at.w < 330 ? 14 : 15) * (chosen === null ? 1 : 1.2);
    const room = at.w - gap * (words.length - 1) - 14 * words.length;
    const need = words.reduce((sum, word) => sum + probe.measure(word, size, SMALL), 0);
    if (need > room) size *= room / need;
    const wide = words.map((word) => probe.measure(word, size, SMALL));
    const pad = (at.w - gap * (words.length - 1) - wide.reduce((a, b) => a + b, 0)) / words.length;
    let x = at.x;
    pieces.forEach((piece, i) => {
      const w = wide[i] + pad;
      const on = i === chosen;
      const color = on ? YELLOW : CHALK;
      piece.draw(plan, { x, y: at.y, w, h: at.h }, seed + i, words[i] + String(on), (s) => {
        if (chosen === null) s.box(0, 0, w, at.h, 3);
        s.word(words[i], w / 2, at.h / 2 + size * 0.36, size, { ...SMALL, align: 'center', color });
        if (on) s.ring(w / 2, at.h / 2, Math.min(w / 2, wide[i] / 2 + 15), at.h / 2 - 2, 4);
      });
      x += w + gap;
    });
  }

  private drawArrows(): void {
    const { plan } = this;
    [plan.back, plan.before, plan.after].forEach((at, i) => {
      const x = at.w / 2;
      const y = at.h / 2;
      const [w, h] = i === 0 ? [8, 17] : [7, 16];
      const tip = i === 2 ? w : -w;
      this.arrows[i].draw(plan, at, 60 + i, '', (s) => s.line([[x - tip, y - h], [x + tip, y], [x - tip, y + h]], i === 0 ? 5 : 4.5, { rough: 0.7, rubs: 0.2 }));
    });
  }

  private placeCard(): void {
    const { plan, card } = this;
    place(card, plan.words, plan.unit);
    // Names of any length stay on one line.
    const size = plan.upright ? (plan.width < 350 || plan.height < 620 ? 30 : 42) : 44;
    const probe = new ChalkSheet(document.createElement('canvas'), 1, 1, 1, 1);
    const wide = probe.measure(PEOPLE[this.person].name.toUpperCase(), size, { weight: 900, track: 0.02 });
    card.style.setProperty('--unit', `${plan.unit}px`);
    card.style.setProperty('--name', String(Math.min(size, (size * plan.words.w) / wide)));
    this.fitCard();
  }

  /** Longer words about somebody only make the letters smaller. It can be measured once the page is up. */
  fitCard(): void {
    const { card } = this;
    for (let share = 1; share > 0.55; share -= 0.05) {
      card.style.setProperty('--share', String(share));
      if (card.scrollHeight <= card.clientHeight) return;
    }
  }
}

import type { Level, PersonId } from '../config.ts';
import { LEVELS } from '../config.ts';
import { LEVEL_NAMES, NEIGHBORS, PEOPLE, sizeOf } from '../people.ts';
import { CHALK, grainMask, YELLOW } from '../render/court/chalk-sheet.ts';
import type { TitleFrame } from '../render/stage.ts';
import { rowOnScreen } from '../render/title-yard.ts';
import type { GameName } from '../sim/rules.ts';
import { FLOORS, rulesOf } from '../sim/rules.ts';
import { byId, make, setText } from './dom.ts';
import { GameChoice, howItEnds } from './game-choice.ts';
import type { Rect, TitlePlan } from './hopscotch.ts';
import { drawArrow, drawRow, drawSlab, fitWords, lettersReady, measurePlan, nameSize, Piece } from './page.ts';

export interface TitleActions {
  /** Somebody else is chosen. */
  choose(person: PersonId): void;
  /** Their page opens. */
  open(): void;
  start(person: PersonId): void;
  chooseLevel(level: Level): void;
  chooseGame(name: GameName): void;
  /** The row of games on the ground goes there. */
  slideGames(to: number, held: boolean): void;
}

const inPixels = ({ x, y, w, h }: Rect, unit: number): Rect => ({ x: x * unit, y: y * unit, w: w * unit, h: h * unit });

/** Their drawings reach into the corner where the number is, so they are smaller and keep away from it. */
const REACHES: ReadonlySet<PersonId> = new Set(['halyna', 'ihor', 'ostap']);

const livesOn = (floor: number): PersonId | undefined => NEIGHBORS.find((each) => PEOPLE[each].floor === floor);

/** The title and the page of one neighbor: what stands where, and everything written in chalk. */
export class TitlePage {
  private readonly actions: TitleActions;
  private readonly name = new Piece(byId('name'));
  private readonly boxes: Piece[] = [];
  private readonly play = [byId('start'), byId('pick-start')].map((el) => new Piece(el));
  private readonly row = ['open-drills', 'open-how', 'open-settings'].map((id) => new Piece(byId(id)));
  private readonly levels: Piece[];
  private readonly arrows = ['pick-back', 'pick-before', 'pick-after'].map((id) => new Piece(byId(id)));
  private readonly card = byId('card');
  private plan: TitlePlan;
  private ready = false;
  private person: PersonId;
  private level: Level;
  /** What it is played for, in a few words. */
  private goal: string;
  private readonly games: GameChoice;
  private lit = 0;
  /** Called when the page has a new shape, or somebody else is chosen. */
  onFrame: (frame: TitleFrame) => void = () => {};

  constructor(actions: TitleActions, person: PersonId, level: Level, game: GameName) {
    this.actions = actions;
    this.person = person;
    this.level = level;
    this.goal = howItEnds(rulesOf(game));
    this.plan = measurePlan();
    this.games = new GameChoice(game, (name) => {
      this.goal = howItEnds(rulesOf(name));
      actions.chooseGame(name);
      this.draw();
    }, actions.slideGames);
    for (let floor = 1; floor <= FLOORS; floor++) this.addBox(floor);
    this.levels = LEVELS.map((each) => this.addLevel(each));
    setText(byId('my-size'), sizeOf('you'));
    for (const id of ['start', 'pick-start']) byId(id).addEventListener('click', () => actions.start(this.person));
    byId('pick-before').addEventListener('click', () => this.step(-1));
    byId('pick-after').addEventListener('click', () => this.step(1));
    window.addEventListener('keydown', (e) => this.hearKey(e));
    this.fillCard();
    void lettersReady().then(() => {
      document.body.style.setProperty('--grain', grainMask());
      this.ready = true;
      this.draw();
      document.body.dataset.ready = '';
    });
  }

  /** For a window with a new shape. */
  resize(): void {
    this.plan = measurePlan();
    this.draw();
  }

  choose(person: PersonId): void {
    this.person = person;
    this.fillCard();
    this.draw();
  }

  /** How many neighbors you have beaten: each lights a window in the name of the game. */
  setBeaten(count: number): void {
    this.lit = count;
    this.draw();
  }

  /** Where the yard has to be, in CSS pixels. */
  get frame(): TitleFrame {
    const { unit, upright, line, person, ball, boxes, free, play, row, back } = this.plan;
    const box = boxes[PEOPLE[this.person].floor - 1];
    return {
      upright,
      unit,
      line: line * unit,
      person: { x: person.x * unit, head: person.head * unit, feet: person.feet * unit },
      ball: { x: (box.x + box.w - ball.right) * unit, y: (box.y + ball.top) * unit },
      free: inPixels(free, unit),
      covered: [{ ...play, h: row.y + row.h - play.y }, back].map((each) => inPixels(each, unit)),
    };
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

  /** The arrow keys go from door to door: up and right for a higher floor. On the levels and the games they choose one of those. */
  private hearKey(e: KeyboardEvent): void {
    const { screen } = document.body.dataset;
    if (screen !== 'title' && screen !== 'pick') return;
    const onChoice = e.target instanceof HTMLInputElement;
    if (onChoice && e.key === 'Enter' && !e.repeat) this.actions.start(this.person);
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (onChoice || by === undefined) return;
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
    const { name, row } = plan;
    const wide = name.size * 6.5;
    const above = name.size * 1.62;
    const foot = name.size * 0.06;
    this.name.draw(plan, { x: name.x, y: name.y - above, w: wide, h: above + foot }, 5, String(this.lit), (s) => s.name(0, above, name.size, this.lit));
    this.boxes.forEach((_, i) => this.drawBox(i + 1));
    const start = `Play ${PEOPLE[this.person].name}`;
    drawSlab(this.play[0], plan, start, `${LEVEL_NAMES[this.level]}, ${this.goal[0].toLowerCase()}${this.goal.slice(1)}`);
    // Here the levels stand right below, with a ring around the one that is on.
    drawSlab(this.play[1], plan, start, this.goal);
    drawRow(this.row, ['Practice', 'How to play', 'Settings'], plan, row, 40);
    drawRow(this.levels, LEVELS.map((each) => LEVEL_NAMES[each]), plan, row, 50, { chosen: LEVELS.indexOf(this.level) });
    [plan.back, plan.before, plan.after].forEach((at, i) => drawArrow(this.arrows[i], plan, at, 60 + i, i === 2, i === 0));
    this.placeCard();
    this.placeGames();
  }

  /** Down to the edge of the screen, or to the words below it, and as far as Play. */
  private placeGames(): void {
    const { unit, upright, play, words } = this.plan;
    const { innerWidth, innerHeight } = window;
    const row = rowOnScreen(this.frame, innerWidth, innerHeight);
    this.games.place(row, upright ? innerWidth : (play.x - 6) * unit, upright ? words.y * unit : innerHeight);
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
        const near = REACHES.has(person);
        const size = Math.min(w, h) * (near ? (two ? 0.57 : 0.61) : 0.74);
        // Off to the lower right, or in the middle.
        const [x, y] = near ? [Math.max(w / 2 + 7, w - 8 - size / 2), h - 7 - size / 2] : [w / 2 + 7, h / 2 + 6];
        s.picture(person, x, y, size, color);
        s.word(number, 9, 12 + digits * 0.7, digits, { color, weight: 900 });
      }
    });
  }

  /** The ball comes back to the box of whoever is chosen. */
  layBall(): void {
    if (this.ready) this.onFrame(this.frame);
  }

  /** It can be measured once the page is up. */
  placeCard(): void {
    const { plan, card } = this;
    card.style.setProperty('--name', String(nameSize(PEOPLE[this.person].name, plan, plan.words.w)));
    fitWords(card, plan, plan.words);
  }
}

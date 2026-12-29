import type { PersonId, Rival } from '../config.ts';
import { GAME_LENGTHS, SCORING } from '../config.ts';
import type { Touch, TouchButton } from '../input/touch.ts';
import { canReachFor, guardOf } from '../render/guard.ts';
import type { GameView } from '../render/view.ts';
import type { GameLength, GameRules, Scoring } from '../sim/rules.ts';
import { rulesOf } from '../sim/rules.ts';
import type { GameEvent } from '../sim/types.ts';
import { byId, make, setText } from './dom.ts';
import { Hud } from './hud.ts';
import { NEIGHBORS, nameOf, PEOPLE, sizeOf } from '../people.ts';
import { PadView } from './pad.ts';
import type { Results } from './results.ts';
import { fillResults } from './results.ts';

export type Screen = 'title' | 'settings' | 'playing' | 'paused' | 'results';

/** What was chosen last time. */
export interface Choices {
  person: PersonId;
  length: GameLength;
  scoring: Scoring;
}

export interface UiActions {
  start(person: PersonId): void;
  practice(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  quit(): void;
  rematch(): void;
  choose(person: PersonId): void;
  settings(): void;
  chooseLength(length: GameLength): void;
  chooseScoring(scoring: Scoring): void;
  toggleSound(): boolean;
  toggleGuarding(): boolean;
}

/**
 * Milliseconds before the results listen to the keyboard and to thumbs. Space is
 * also the jump key, and on a phone the buttons of the results appear under the
 * thumbs, so a late press after the last basket must not start a rematch.
 */
const RESULTS_DELAY = 900;

/** The same for thumbs alone: the finger that paused the game may lift on top of a button of the menu. */
const DEAF_TO_THUMBS: Partial<Record<Screen, number>> = { paused: 350, results: RESULTS_DELAY };

/** On the title the arrow keys climb the building: up and right for a higher floor. */
const CLIMB: Partial<Record<string, number>> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 };

/** The label of one opponent on the title screen. */
function describe(person: PersonId): HTMLElement {
  const card = PEOPLE[person];
  const box = make('span', 'neighbor');
  const note = make('span', 'note');
  note.append(make('span', 'size', sizeOf(person)), ' ', card.note);
  box.append(
    make('span', 'floor big', String(card.floor)),
    ' ',
    make('span', 'name', card.name),
    ' ',
    make('span', 'level', card.level),
    ' ',
    note,
  );
  return box;
}

/** One choice in the settings: big and short, with a small word that says what it counts. */
function option<T extends string>(group: string, value: T, [big, small]: [string, string], on: boolean, pick: (value: T) => void): HTMLElement {
  const label = make('label', 'option');
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = group;
  input.checked = on;
  input.addEventListener('change', () => {
    if (input.checked) pick(value);
  });
  const text = make('span', '');
  text.append(make('b', 'big', big), ' ', make('small', '', small));
  label.append(input, text);
  return label;
}

const minutesOf = (seconds: number): number => Math.round(seconds / 60);

const howItEnds = ({ target, seconds }: GameRules): string =>
  seconds === null ? `First to ${target} points` : `${minutesOf(seconds)} minutes on the clock`;

const nameLength = (length: GameLength): [string, string] => {
  const { target, seconds } = rulesOf(length, SCORING[0]);
  return seconds === null ? [String(target), 'points'] : [String(minutesOf(seconds)), 'minutes'];
};

const nameScoring = (scoring: Scoring): [string, string] => {
  const { inside, outside } = rulesOf(GAME_LENGTHS[0], scoring);
  return [`${inside} & ${outside}`, 'inside & outside'];
};

/** Inside another page, the keyboard may only be taken after a first click or key press. */
const mayTakeFocus = (): boolean => window.top === window || navigator.userActivation?.hasBeenActive !== false;

/** Whole pixels, so the text stays sharp while the camera drifts. */
function pin(el: HTMLElement, name: string, at: number): void {
  el.style.setProperty(name, `${Math.round(at)}px`);
}

/** Menus and the in-game display. All fixed text lives in index.html. */
export class Ui {
  private readonly screens: Record<Exclude<Screen, 'playing'>, HTMLElement> = {
    title: byId('title'),
    settings: byId('settings'),
    paused: byId('paused'),
    results: byId('results'),
  };
  private readonly hud = new Hud();
  private readonly pad = new PadView();
  /** The Jump button calls for a jump. */
  private goesUp = false;
  private readonly labels = Object.fromEntries(
    NEIGHBORS.map((person) => [person, document.querySelector<HTMLElement>(`label[data-person=${person}]`)!]),
  ) as Record<PersonId, HTMLElement>;
  private readonly people = byId('people');
  private readonly question = this.people.querySelector('legend')!;
  private readonly guardingButtons = document.querySelectorAll<HTMLButtonElement>('[data-guarding]');
  private readonly soundButtons = document.querySelectorAll<HTMLButtonElement>('[data-sound]');

  private focusTimer = 0;
  private deafUntil = 0;
  private person: PersonId = 'lesia';
  private length: GameLength;
  private scoring: Scoring;
  private readonly actions: UiActions;

  constructor(actions: UiActions, chosen: Choices) {
    this.actions = actions;
    this.length = chosen.length;
    this.scoring = chosen.scoring;
    byId('start').addEventListener('click', () => actions.start(this.person));
    // While the other thumb steers, a phone reports the touch but no click.
    byId('pause').addEventListener('pointerdown', () => actions.pause());
    byId('resume').addEventListener('click', () => actions.resume());
    byId('restart').addEventListener('click', () => actions.restart());
    byId('quit').addEventListener('click', () => actions.quit());
    byId('rematch').addEventListener('click', () => actions.rematch());
    byId('change').addEventListener('click', () => actions.quit());
    byId('practice').addEventListener('click', () => actions.practice());
    byId('open-settings').addEventListener('click', () => actions.settings());
    byId('settings-done').addEventListener('click', () => actions.quit());
    byId('settings').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.repeat && e.target instanceof HTMLInputElement) actions.quit();
    });
    const pickLength = (length: GameLength): void => {
      this.length = length;
      actions.chooseLength(length);
      this.describeGame();
    };
    byId('lengths').append(...GAME_LENGTHS.map((each) => option('length', each, nameLength(each), each === chosen.length, pickLength)));
    const pickScoring = (scoring: Scoring): void => {
      this.scoring = scoring;
      actions.chooseScoring(scoring);
      this.describeGame();
    };
    byId('scoring').append(...SCORING.map((each) => option('scoring', each, nameScoring(each), each === chosen.scoring, pickScoring)));
    this.describeGame();

    for (const each of NEIGHBORS) {
      const input = this.input(each);
      input.insertAdjacentElement('afterend', describe(each));
      input.addEventListener('change', () => {
        if (input.checked) this.pick(each);
      });
    }
    this.hearThumbs();
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      // Enter held a little too long must not press a button of the next screen as well.
      if (e.repeat) e.preventDefault();
      else if (document.activeElement === document.body) this.mainButton()?.click();
    });
    this.people.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.repeat) return actions.start(this.person);
      const step = CLIMB[e.key];
      if (step === undefined) return;
      e.preventDefault();
      const next = NEIGHBORS[NEIGHBORS.indexOf(this.person) + step];
      if (!next) return;
      this.input(next).focus();
      this.input(next).click();
    });
    for (const button of this.soundButtons) {
      button.addEventListener('click', () => this.showSound(actions.toggleSound()));
    }
    for (const button of this.guardingButtons) {
      button.addEventListener('click', () => this.showGuarding(actions.toggleGuarding()));
    }
    this.input(chosen.person).checked = true;
    this.pick(chosen.person);
  }

  /** Makes the menus work for two thumbs, one of which may still be on the screen. */
  private hearThumbs(): void {
    let pressed: Element | null = null;
    let pressedAt = 0;
    window.addEventListener('pointerup', (e) => {
      // A browser makes a click only from a finger that is alone.
      if (e.pointerType !== 'touch' || e.isPrimary || !(e.target instanceof Element)) return;
      const button = e.target.closest<HTMLElement>('.screen button, .screen label');
      if (!button?.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
      button.click();
      pressed = button;
      pressedAt = performance.now();
    });
    window.addEventListener('click', (e) => {
      if (document.body.dataset.controls !== 'touch') return;
      const now = performance.now();
      const twice = e.isTrusted && now - pressedAt < 400 && pressed?.contains(e.target as Node);
      if (!twice && now >= this.deafUntil) return;
      e.stopPropagation();
      e.preventDefault();
    }, true);
  }

  private input(person: PersonId): HTMLInputElement {
    return byId<HTMLInputElement>(`person-${person}`);
  }

  private pick(person: PersonId): void {
    this.person = person;
    setText(byId('start'), `Play ${PEOPLE[person].name}`);
    this.actions.choose(person);
  }

  /** Says on the title and in the settings what the game is played for. */
  private describeGame(): void {
    const rules = rulesOf(this.length, this.scoring);
    setText(byId('game-rules'), `${howItEnds(rules)}. Inside the arc counts ${rules.inside}, outside ${rules.outside}.`);
    setText(
      byId('settings-note'),
      rules.seconds === null
        ? `The first to ${rules.target} wins, even by a single point.`
        : 'The clock stops when the ball is out of play. After a tie, the next basket wins.',
    );
  }

  /** Ties each neighbor's label to their window in the block. */
  pinLabels(windowOf: (person: PersonId) => { x: number; y: number }): void {
    for (const each of NEIGHBORS) {
      const { x, y } = windowOf(each);
      pin(this.labels[each], '--x', x);
      pin(this.labels[each], '--y', y);
      // The question stands on top of the highest label.
      if (each === 'ostap') pin(this.question, '--y', y);
    }
    document.body.dataset.ready = '';
  }

  showGuarding(on: boolean): void {
    for (const button of this.guardingButtons) {
      setText(button, on ? 'Guarding help on' : 'Guarding help off');
      button.setAttribute('aria-pressed', String(on));
    }
  }

  showSound(on: boolean): void {
    for (const button of this.soundButtons) {
      setText(button, on ? 'Sound on' : 'Sound off');
      button.setAttribute('aria-pressed', String(on));
    }
  }

  show(screen: Screen): void {
    document.body.dataset.screen = screen;
    window.clearTimeout(this.focusTimer);
    this.deafUntil = performance.now() + (DEAF_TO_THUMBS[screen] ?? 0);
    for (const [name, el] of Object.entries(this.screens)) {
      const active = name === screen;
      el.hidden = !active;
      if (!active) continue;
      const wait = screen === 'results' ? RESULTS_DELAY : 0;
      this.focusTimer = window.setTimeout(() => {
        // Unless they already picked a button with the Tab key.
        if (el.contains(document.activeElement) || !mayTakeFocus()) return;
        this.mainButton()?.focus({ preventScroll: true });
      }, wait);
    }
    this.pad.rest();
    this.hud.setVisible(screen === 'playing' || screen === 'paused');
    if (screen === 'playing' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  /** The one Enter presses when nothing else is picked. */
  private mainButton(): HTMLElement | null {
    return document.querySelector<HTMLElement>('.screen:not([hidden]) [data-focus]');
  }

  /** Clears everything a finished game left on the display. */
  newGame(rival: Rival): void {
    document.body.toggleAttribute('data-practice', rival === 'bot');
    this.hud.newGame(nameOf(rival), rival === 'bot');
  }

  /** The middle of a touch button on the page. */
  centerOf(button: TouchButton): { x: number; y: number } {
    return this.pad.centerOf(button);
  }

  /** For a window with a new shape. */
  restStick(): void {
    this.pad.rest();
  }

  /** Shows help and controls for whatever was used last. */
  showControls(kind: 'keys' | 'touch'): void {
    document.body.dataset.controls = kind;
  }

  update(view: GameView, events: readonly GameEvent[], dt: number, touch: Touch, going: boolean): void {
    this.hud.update(view, events, dt);
    const hasBall = view.ball.owner === 0;
    this.goesUp = guardOf(view, this.goesUp).goesUp;
    this.pad.update(touch, view, going, this.goesUp, hasBall || canReachFor(view));
  }

  /** Pictures per second, and the share of the full resolution they were drawn at. */
  showPace(pictures: number, sharpness: number): void {
    const cut = sharpness < 1 ? ` at ${Math.round(sharpness * 100)}% sharpness` : '';
    setText(byId('pace'), `${Math.round(pictures)} frames per second${cut}`);
  }

  showResults(r: Results): void {
    fillResults(r);
  }
}

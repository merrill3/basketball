import type { Level, PersonId, Rival } from '../config.ts';
import type { Touch, TouchButton } from '../input/touch.ts';
import { canReachFor, guardOf } from '../render/guard.ts';
import type { GameView } from '../render/view.ts';
import type { GameName, GameRules } from '../sim/rules.ts';
import { rulesOf } from '../sim/rules.ts';
import type { GameEvent, Round } from '../sim/types.ts';
import { byId, setText } from './dom.ts';
import type { Drill } from './drills.ts';
import { DrilledPage, DrillsPage } from './drills.ts';
import type { Call } from './hud.ts';
import { Hud } from './hud.ts';
import { nameOf } from '../people.ts';
import { PadView } from './pad.ts';
import type { Results } from './results.ts';
import { ResultsPage } from './results.ts';
import { HowPage } from './how.ts';
import { lettersReady, measurePlan } from './page.ts';
import { PausePage } from './pause.ts';
import { SettingsPage } from './settings.ts';
import { TitlePage } from './title.ts';
import type { TitleFrame } from '../render/stage.ts';

export type Screen = 'title' | 'pick' | 'how' | 'settings' | 'playing' | 'paused' | 'results' | 'numbers' | 'drills' | 'drilled';

/** What was chosen last time. */
export interface Choices {
  person: PersonId;
  level: Level;
  game: GameName;
}

export interface UiActions {
  start(person: PersonId): void;
  /** An open game with the practice bot, for as long as you like. */
  practice(): void;
  /** The page with the parts of practice, and one of them. */
  drills(): void;
  drill(which: Drill): void;
  pause(): void;
  resume(): void;
  restart(): void;
  quit(): void;
  rematch(): void;
  choose(person: PersonId): void;
  /** Opens the page of whoever is chosen. */
  pick(): void;
  chooseLevel(level: Level): void;
  how(): void;
  settings(): void;
  /** Back from How to play or the settings: to the title, or to the game that waits. */
  leave(): void;
  /** Everything that was counted in the last game, and back. */
  numbers(open: boolean): void;
  /** The page of the title has a new shape, or the ball lies somewhere else. */
  frame(frame: TitleFrame): void;
  chooseGame(name: GameName): void;
  toggleSound(): boolean;
  toggleGuarding(): boolean;
  /** How it stands in the game that waits, in words. Null when there is none. */
  score(): string | null;
}

/**
 * Milliseconds before the results listen to the keyboard and to thumbs. Space is
 * also the jump key, and on a phone the buttons of the results appear under the
 * thumbs, so a late press after the last basket must not start a rematch.
 */
const RESULTS_DELAY = 900;
/** Seconds that the Steal button stays lit after the ball was last in reach. */
const LIT = 0.25;

/** The same for thumbs alone: the finger that paused the game may lift on top of a button of the menu, and a second tap on a box would press what comes up there. */
const DEAF_TO_THUMBS: Partial<Record<Screen, number>> = { pick: 250, drills: 250, paused: 350, results: RESULTS_DELAY, drilled: RESULTS_DELAY };

const howItEnds = ({ target, seconds }: GameRules): string =>
  seconds === null ? `First to ${target}` : `${seconds / 60} ${seconds === 60 ? 'minute' : 'minutes'}`;

/** Inside another page, the keyboard may only be taken after a first click or key press. */
const mayTakeFocus = (): boolean => window.top === window || navigator.userActivation?.hasBeenActive !== false;

/** Menus and the in-game display. All fixed text lives in index.html. */
export class Ui {
  private readonly screens: Record<Exclude<Screen, 'playing'>, HTMLElement> = {
    title: byId('title'),
    pick: byId('pick'),
    how: byId('how'),
    settings: byId('settings'),
    paused: byId('paused'),
    results: byId('results'),
    numbers: byId('numbers'),
    drills: byId('drills'),
    drilled: byId('drilled'),
  };
  private readonly hud = new Hud();
  private readonly pad = new PadView();
  /** The Jump button calls for a jump. */
  private goesUp = false;
  private reachFor = 0;
  private focusTimer = 0;
  private deafUntil = 0;
  private readonly titlePage: TitlePage;
  private readonly howPage: HowPage;
  private readonly settingsPage: SettingsPage;
  private readonly pausePage = new PausePage();
  private readonly resultsPage = new ResultsPage();
  private readonly drillsPage = new DrillsPage();
  private readonly drilledPage = new DrilledPage();
  private readonly pace = byId('pace');
  private screen: Screen = 'title';
  private ready = false;
  private sound = true;
  private guarding = true;
  private game: GameName;
  private readonly actions: UiActions;

  constructor(actions: UiActions, chosen: Choices) {
    this.actions = actions;
    this.game = chosen.game;
    this.titlePage = new TitlePage(
      { choose: (person) => this.pick(person), open: () => actions.pick(), start: (person) => actions.start(person), chooseLevel: (level) => actions.chooseLevel(level) },
      chosen.person,
      chosen.level,
    );
    this.titlePage.onFrame = (frame) => actions.frame(frame);
    byId('pick-back').addEventListener('click', () => actions.quit());
    this.howPage = new HowPage(() => this.draw());
    this.settingsPage = new SettingsPage(chosen.game, (name) => {
      this.game = name;
      actions.chooseGame(name);
      this.describeGame();
      this.draw();
    });
    for (const id of ['open-how', 'paused-how']) byId(id).addEventListener('click', () => actions.how());
    for (const id of ['open-settings', 'paused-settings']) byId(id).addEventListener('click', () => actions.settings());
    for (const id of ['how-back', 'settings-back', 'settings-done']) byId(id).addEventListener('click', () => actions.leave());
    byId('how-go').addEventListener('click', () => {
      const { drill } = this.howPage;
      if (actions.score() !== null) actions.resume();
      else if (drill) actions.drill(drill);
      else actions.practice();
    });
    byId('open-numbers').addEventListener('click', () => actions.numbers(true));
    byId('numbers-back').addEventListener('click', () => actions.numbers(false));
    // While the other thumb steers, a phone reports the touch but no click.
    byId('pause').addEventListener('pointerdown', () => actions.pause());
    byId('resume').addEventListener('click', () => actions.resume());
    byId('restart').addEventListener('click', () => actions.restart());
    byId('quit').addEventListener('click', () => actions.quit());
    byId('rematch').addEventListener('click', () => actions.rematch());
    byId('change').addEventListener('click', () => actions.quit());
    for (const id of ['open-drills', 'drilled-back']) byId(id).addEventListener('click', () => actions.drills());
    byId('drills-back').addEventListener('click', () => actions.quit());
    byId('drill-shooting').addEventListener('click', () => actions.drill('shooting'));
    byId('again').addEventListener('click', () => actions.restart());
    byId('settings').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.repeat && e.target instanceof HTMLInputElement) actions.leave();
    });
    this.describeGame();

    this.hearThumbs();
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      // Enter held a little too long must not press a button of the next screen as well.
      if (e.repeat) e.preventDefault();
      else if (document.activeElement === document.body) this.mainButton()?.click();
    });
    byId('sound').addEventListener('click', () => this.showSound(actions.toggleSound()));
    byId('guarding').addEventListener('click', () => this.showGuarding(actions.toggleGuarding()));
    // The offer to install comes and goes by itself.
    new MutationObserver(() => this.draw()).observe(byId('install'), { attributeFilter: ['hidden'] });
    void lettersReady().then(() => {
      this.ready = true;
      this.draw();
    });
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

  private pick(person: PersonId): void {
    this.actions.choose(person);
    this.titlePage.choose(person);
  }

  /** For a window with a new shape. */
  resize(): void {
    this.titlePage.resize();
    this.draw();
  }

  /** The page that is up, unless the title draws it itself. */
  private draw(): void {
    if (!this.ready) return;
    const { screen, game } = this;
    if (screen === 'title' || screen === 'pick' || screen === 'playing') return;
    const plan = measurePlan();
    const rules = rulesOf(game);
    const points = { inside: rules.inside, outside: rules.outside, goal: rules.seconds === null ? `First to ${rules.target} wins` : `Whoever has more after ${howItEnds(rules)} wins` };
    const score = this.actions.score();
    if (screen === 'how') this.howPage.draw(plan, points, score !== null);
    else if (screen === 'settings') this.settingsPage.draw(plan, points, game, this.sound, this.guarding, score !== null);
    else if (screen === 'paused') this.pausePage.draw(plan, score ?? '');
    else if (screen === 'drills') this.drillsPage.draw(plan);
    else if (screen === 'drilled') this.drilledPage.draw(plan);
    else this.resultsPage.draw(plan, howItEnds(rules));
    // The ball of the yard lies somewhere else on every page.
    const ball = screen === 'how' ? this.howPage.ball(plan) : screen === 'settings' ? this.settingsPage.ball(plan) : screen === 'numbers' ? this.resultsPage.ball(plan) : screen === 'drills' ? this.drillsPage.ball(plan) : null;
    if (ball) this.actions.frame({ ...this.titlePage.frame, ball: { x: ball.x * plan.unit, y: ball.y * plan.unit } });
  }

  /** How many neighbors you have ever beaten. */
  showBeaten(count: number): void {
    this.titlePage.setBeaten(count);
  }

  /** Says on the title what the game is played for. */
  private describeGame(): void {
    const how = howItEnds(rulesOf(this.game));
    this.titlePage.setGame(how[0].toLowerCase() + how.slice(1));
  }

  showGuarding(on: boolean): void {
    this.guarding = on;
    this.draw();
  }

  showSound(on: boolean): void {
    this.sound = on;
    this.draw();
  }

  show(screen: Screen): void {
    document.body.dataset.screen = screen;
    const { screen: before } = this;
    this.screen = screen;
    window.clearTimeout(this.focusTimer);
    this.deafUntil = performance.now() + (before === 'numbers' ? 0 : DEAF_TO_THUMBS[screen] ?? 0);
    for (const [name, el] of Object.entries(this.screens)) {
      const active = name === screen;
      el.hidden = !active;
      if (!active) continue;
      const wait = screen === 'results' || screen === 'drilled' ? RESULTS_DELAY : 0;
      this.focusTimer = window.setTimeout(() => {
        // Unless they already picked a button with the Tab key.
        if (el.contains(document.activeElement) || !mayTakeFocus()) return;
        this.mainButton()?.focus({ preventScroll: true });
      }, wait);
    }
    if (screen === 'pick') this.titlePage.placeCard();
    if (screen === 'title') this.titlePage.layBall();
    this.draw();
    this.pad.rest();
    this.hud.setVisible(screen === 'playing');
    if (screen === 'playing' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  /** The one Enter presses when nothing else is picked. */
  private mainButton(): HTMLElement | null {
    return document.querySelector<HTMLElement>('.screen:not([hidden]) [data-focus]');
  }

  /** Clears everything a finished game left on the display. */
  newGame(rival: Rival, circle: boolean, drill: Drill | null): void {
    document.body.toggleAttribute('data-practice', rival === 'bot' && !drill);
    document.body.toggleAttribute('data-drill', drill !== null);
    this.hud.newGame(nameOf(rival), rival === 'bot', circle, drill);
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
    if (document.body.dataset.controls === kind) return;
    document.body.dataset.controls = kind;
    if (this.screen === 'how') this.draw();
  }

  /** A new call for the court to show, once. */
  takeCall(): Call | null {
    return this.hud.takeCall();
  }

  update(view: GameView, events: readonly GameEvent[], dt: number, touch: Touch, going: boolean): void {
    this.hud.update(view, events, dt);
    const hasBall = view.ball.owner === 0;
    this.goesUp = guardOf(view, this.goesUp).goesUp;
    // It goes out at once when they are on guard, but a step back and forth does not make it flicker.
    this.reachFor = canReachFor(view) ? LIT : view.players[1].alert ? 0 : this.reachFor - dt;
    this.pad.update(touch, view, going, this.goesUp, hasBall || this.reachFor > 0);
  }

  /** Pictures per second, and the share of the full resolution they were drawn at. */
  showPace(pictures: number, sharpness: number): void {
    const cut = sharpness < 1 ? ` at ${Math.round(sharpness * 100)}% sharpness` : '';
    setText(this.pace, `${Math.round(pictures)} frames per second${cut}`);
  }

  showResults(r: Results): void {
    this.resultsPage.fill(r);
  }

  showRound(round: Round): void {
    this.drilledPage.fill(round);
  }
}

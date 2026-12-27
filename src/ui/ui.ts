import type { Difficulty } from '../config.ts';
import { FEEL, SHOT } from '../config.ts';
import { perfectWindowOf } from '../sim/shooting.ts';
import type { GameEvent, PlayerStats, ShotFlight } from '../sim/types.ts';
import { clamp } from '../sim/vec.ts';
import type { GameView } from '../render/view.ts';
import { LEVELS, OPPONENTS } from './opponents.ts';

export type Screen = 'title' | 'playing' | 'paused' | 'results';

export interface UiActions {
  start(level: Difficulty): void;
  resume(): void;
  restart(): void;
  quit(): void;
  rematch(): void;
  chooseLevel(level: Difficulty): void;
  toggleSound(): boolean;
}

export interface Results {
  won: boolean;
  score: [number, number];
  stats: [PlayerStats, PlayerStats];
  opponent: string;
  level: string;
  minutes: number;
}

const byId = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing element #${id}`);
  return el as T;
};

/** Writes text only when it changes, so the browser has nothing to redo. */
function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

const share = (made: number, taken: number): string =>
  taken === 0 ? '–' : `${Math.round((100 * made) / taken)}%`;

/** The label of one opponent on the title screen. */
function describe(level: Difficulty): HTMLElement {
  const card = OPPONENTS[level];
  const box = document.createElement('span');
  box.className = 'neighbor';
  const parts: [string, string][] = [
    ['floor', String(card.floor)],
    ['name', card.name],
    ['level', card.level],
    ['note', card.note],
  ];
  for (const [name, text] of parts) {
    const part = document.createElement('span');
    part.className = name;
    part.textContent = text;
    box.append(part);
  }
  return box;
}

/** Menus and the in-game display. All fixed text lives in index.html. */
export class Ui {
  private readonly screens: Record<Exclude<Screen, 'playing'>, HTMLElement> = {
    title: byId('title'),
    paused: byId('paused'),
    results: byId('results'),
  };
  private readonly hud = byId('hud');
  private readonly myScore = byId('my-score');
  private readonly foeScore = byId('foe-score');
  private readonly foeName = byId('foe-name');
  private readonly clock = byId('clock');
  private readonly stamina = byId('stamina');
  private readonly staminaFill = byId('stamina-fill');
  private readonly feedback = byId('feedback');
  private readonly feedbackTiming = byId('feedback-timing');
  private readonly feedbackPressure = byId('feedback-pressure');
  private readonly feedbackMark = byId('feedback-mark');
  private readonly feedbackZone = byId('feedback-zone');
  private readonly call = byId('call');
  private readonly takeBack = byId('take-back');
  private readonly labels = Object.fromEntries(
    LEVELS.map((level) => [level, document.querySelector<HTMLElement>(`label[data-level=${level}]`)!]),
  ) as Record<Difficulty, HTMLElement>;
  private readonly soundButtons = document.querySelectorAll<HTMLButtonElement>('[data-sound]');

  private feedbackLeft = 0;
  private callLeft = 0;
  private focusTimer = 0;
  private level: Difficulty = 'medium';
  private readonly actions: UiActions;

  constructor(actions: UiActions, level: Difficulty) {
    this.actions = actions;
    byId('start').addEventListener('click', () => actions.start(this.level));
    byId('resume').addEventListener('click', () => actions.resume());
    byId('restart').addEventListener('click', () => actions.restart());
    byId('quit').addEventListener('click', () => actions.quit());
    byId('rematch').addEventListener('click', () => actions.rematch());
    byId('change').addEventListener('click', () => actions.quit());

    for (const each of LEVELS) {
      const input = byId<HTMLInputElement>(`level-${each}`);
      input.insertAdjacentElement('afterend', describe(each));
      input.addEventListener('change', () => {
        if (input.checked) this.pick(each);
      });
    }
    for (const button of this.soundButtons) {
      button.addEventListener('click', () => this.showSound(actions.toggleSound()));
    }
    byId<HTMLInputElement>(`level-${level}`).checked = true;
    this.pick(level);
  }

  private pick(level: Difficulty): void {
    this.level = level;
    setText(byId('start'), `Play ${OPPONENTS[level].name}`);
    this.actions.chooseLevel(level);
  }

  /** Keeps each neighbor's label next to their window in the block. */
  pinLabels(windowOf: (level: Difficulty) => { x: number; y: number }): void {
    for (const each of LEVELS) {
      const { x, y } = windowOf(each);
      const label = this.labels[each];
      label.style.setProperty('--x', `${x.toFixed(1)}px`);
      label.style.setProperty('--y', `${y.toFixed(1)}px`);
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
    for (const [name, el] of Object.entries(this.screens)) {
      const active = name === screen;
      el.hidden = !active;
      if (!active) continue;
      const button = el.querySelector<HTMLElement>('[data-focus]');
      // Space is also the jump key. Wait a moment after the last basket, so a
      // late press does not start a rematch.
      const wait = screen === 'results' ? 900 : 0;
      this.focusTimer = window.setTimeout(() => button?.focus({ preventScroll: true }), wait);
    }
    this.hud.hidden = screen === 'title' || screen === 'results';
    if (screen === 'playing' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  /** Clears everything a finished game left on the display. */
  newGame(level: Difficulty): void {
    setText(this.foeName, OPPONENTS[level].name);
    this.feedbackLeft = 0;
    this.callLeft = 0;
    this.feedback.hidden = true;
    this.call.hidden = true;
    this.takeBack.hidden = true;
  }

  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    setText(this.myScore, String(view.score[0]));
    setText(this.foeScore, String(view.score[1]));
    const seconds = Math.ceil(view.shotClock - 0.001);
    setText(this.clock, String(Math.max(0, seconds)));
    this.clock.classList.toggle('low', view.phase === 'live' && seconds <= 4);

    const me = view.players[0];
    this.staminaFill.style.transform = `scaleX(${me.stamina.toFixed(3)})`;
    this.stamina.classList.toggle('winded', me.winded);

    for (const e of events) this.react(e);

    const mustClear = view.phase === 'live' && view.needsClear && view.ball.owner === 0;
    if (this.takeBack.hidden === mustClear) this.takeBack.hidden = !mustClear;

    if (this.feedbackLeft > 0) {
      this.feedbackLeft -= dt;
      if (this.feedbackLeft <= 0) this.feedback.hidden = true;
    }
    if (this.callLeft > 0) {
      this.callLeft -= dt;
      if (this.callLeft <= 0) this.call.hidden = true;
    }
  }

  private react(e: GameEvent): void {
    switch (e.type) {
      case 'shot':
        if (e.player === 0) this.showShot(e.shot);
        break;
      case 'block':
        if (e.player === 1) this.showBlocked();
        else this.announce('Blocked it', 'good');
        break;
      case 'steal':
        this.announce(e.player === 0 ? 'Steal' : 'Stolen', e.player === 0 ? 'good' : 'bad');
        break;
      case 'violation': {
        const mine = e.player === 0;
        const who = mine ? 'Their ball' : 'Your ball';
        const what = {
          outOfBounds: 'Out of bounds',
          shotClock: 'Shot clock',
          notCleared: mine ? 'No basket. Take it past the arc first' : 'No basket. Not taken back',
        }[e.kind];
        this.announce(`${what}. ${who}`, mine ? 'bad' : 'good');
        break;
      }
      case 'score':
        if (e.points === 2) this.announce('Two', e.player === 0 ? 'good' : 'bad');
        break;
      default:
        break;
    }
  }

  private announce(text: string, tone: 'good' | 'bad'): void {
    setText(this.call, text);
    this.call.dataset.tone = tone;
    this.call.hidden = false;
    this.callLeft = 1.5;
  }

  /** Why the shot did what it did: timing, pressure, and range when it was too far. */
  private showShot(shot: ShotFlight): void {
    const scale = 0.25;
    const at = clamp(shot.timingError / scale, -1, 1);
    const zone = perfectWindowOf(shot.kind) / scale;
    this.feedbackMark.style.left = `${50 + at * 50}%`;
    this.feedbackZone.style.left = `${50 - zone * 50}%`;
    this.feedbackZone.style.width = `${zone * 100}%`;

    let timing = 'Perfect';
    if (shot.kind === 'dunk') timing = 'Dunk';
    else if (shot.timing !== 'perfect') {
      const slight = Math.abs(shot.timingError) < perfectWindowOf(shot.kind) + (SHOT.closeWindow - SHOT.perfectWindow);
      const word = shot.timing === 'early' ? 'early' : 'late';
      timing = slight ? `A touch ${word}` : shot.timing === 'early' ? 'Early' : 'Late';
    }
    const pressure = { open: 'Open', contested: 'Contested', smothered: 'Smothered' }[shot.pressure];
    const far = shot.kind === 'jumper' && shot.distance > SHOT.longRange;
    setText(this.feedbackTiming, timing);
    setText(this.feedbackPressure, far ? `${pressure}, long range` : pressure);
    this.feedback.dataset.timing = shot.kind === 'dunk' ? 'perfect' : shot.timing;
    this.feedback.dataset.pressure = shot.pressure;
    this.feedback.classList.toggle('no-scale', shot.kind === 'dunk');
    this.feedback.hidden = false;
    this.feedbackLeft = FEEL.feedbackTime;
  }

  private showBlocked(): void {
    setText(this.feedbackTiming, 'Blocked');
    setText(this.feedbackPressure, 'Smothered');
    this.feedback.dataset.timing = 'late';
    this.feedback.dataset.pressure = 'smothered';
    this.feedback.classList.add('no-scale');
    this.feedback.hidden = false;
    this.feedbackLeft = FEEL.feedbackTime;
  }

  showResults(r: Results): void {
    const [me, foe] = r.stats;
    setText(byId('result-line'), r.won ? 'You win' : `${r.opponent} wins`);
    setText(byId('result-me'), String(r.score[0]));
    setText(byId('result-foe'), String(r.score[1]));
    setText(byId('result-foe-name'), r.opponent);
    setText(byId('stat-foe-name'), r.opponent);
    const rows: [string, string, string][] = [
      [
        'Field goals',
        share(me.insideMade + me.outsideMade, me.insideTaken + me.outsideTaken),
        share(foe.insideMade + foe.outsideMade, foe.insideTaken + foe.outsideTaken),
      ],
      ['Inside the arc', share(me.insideMade, me.insideTaken), share(foe.insideMade, foe.insideTaken)],
      ['Outside the arc', share(me.outsideMade, me.outsideTaken), share(foe.outsideMade, foe.outsideTaken)],
      ['Dunks', String(me.dunks), String(foe.dunks)],
      ['Rebounds', String(me.rebounds), String(foe.rebounds)],
      ['Steals', String(me.steals), String(foe.steals)],
      ['Blocks', String(me.blocks), String(foe.blocks)],
      ['Turnovers', String(me.turnovers), String(foe.turnovers)],
    ];
    const body = byId('stat-rows');
    body.replaceChildren(
      ...rows.map(([label, mine, theirs]) => {
        const row = document.createElement('tr');
        const head = document.createElement('th');
        head.scope = 'row';
        head.textContent = label;
        const a = document.createElement('td');
        a.textContent = mine;
        const b = document.createElement('td');
        b.textContent = theirs;
        row.append(head, a, b);
        return row;
      }),
    );
  }
}

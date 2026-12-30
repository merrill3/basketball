import { FEEL, SHOT, STAMINA } from '../config.ts';
import { isPractice } from '../sim/rules.ts';
import { perfectWindowOf } from '../sim/shooting.ts';
import type { Form, GameEvent, Missed, ShotFlight } from '../sim/types.ts';
import { clamp } from '../sim/vec.ts';
import { BEHIND, LastJump, missingFrom } from '../render/guard.ts';
import type { GameView } from '../render/view.ts';
import { byId, make, setText } from './dom.ts';

/** The shot clock turns urgent with this many seconds left. */
const LOW_CLOCK = 4;
/** The clock of the game does with this many. */
const LAST_SECONDS = 10;

const asClock = (time: number): string => {
  const seconds = Math.max(0, Math.ceil(time - 0.001));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** Layups with a name of their own. */
const NAMES: Partial<Record<Form, string>> = { floater: 'floater', euro: 'euro step', reverse: 'reverse', hook: 'hook' };
const DUNKS: Partial<Record<Form, string>> = { mill: 'Windmill', tomahawk: 'Tomahawk', behind: 'Reverse dunk', around: '360 dunk' };
const NUMBERS = ['Zero', 'One', 'Two', 'Three', 'Four'];
/** What to do about it next time. */
const STOLEN = {
  idle: 'You stood still with it',
  winded: 'You were out of breath',
  move: 'You tried a move too close',
  fast: 'You ran it into their hands',
  behind: 'They caught you from behind',
  fair: 'They timed your dribble',
};
const MISSED: Record<Missed, string> = {
  far: 'Too far away',
  hand: 'It was up in their hand',
  body: 'Behind their body',
  ready: 'They were ready for it',
};
/** Seconds a short message like "Steal" stays up. */
const CALL_TIME = 1.5;
/** The reason why you lost the ball stays longer, and what your defense then did to their shot does not push it out. */
const LOST_TIME = 2.2;
const MISS_TIME = 1;
/** And the one that greets you in practice. */
const HINT_TIME = 5;
/** Seconds from the middle of the timing scale to either end. */
const SCALE_REACH = 0.25;

/** Who a message is good news for. */
type Tone = 'good' | 'bad';

/** A number like the floor counter in an elevator: when it changes, the new one pushes the old one out. */
class Counter {
  private readonly el: HTMLElement;
  private shown = NaN;
  private digits: HTMLElement | null = null;

  constructor(id: string) {
    this.el = byId(id);
  }

  set(value: number): void {
    if (value === this.shown) return;
    this.shown = value;
    const old = this.digits;
    this.digits = make('span', '', String(value));
    this.el.replaceChildren(this.digits);
    if (!old) return;
    old.className = 'old';
    old.ariaHidden = 'true';
    this.el.append(old);
  }
}

/** The in-game display: score, shot clock, stamina, short messages and shot feedback. */
export class Hud {
  private readonly el = byId('hud');
  private readonly myScore = new Counter('my-score');
  private readonly foeScore = new Counter('foe-score');
  private readonly foeName = byId('foe-name');
  private readonly clock = new Counter('clock');
  private readonly clockBox = byId('clock');
  private readonly gameClock = byId('game-clock');
  private readonly takeBack = byId('take-back');
  private readonly stamina = byId('stamina');
  private readonly staminaName = byId('stamina-name');
  private readonly staminaFill = byId('stamina-fill');
  private readonly call = byId('call');
  private readonly callWhat = byId('call-what');
  private readonly callThen = byId('call-then');
  private readonly feedback = byId('feedback');
  private readonly feedbackSlight = byId('feedback-slight');
  private readonly feedbackWord = byId('feedback-word');
  private readonly feedbackPressure = byId('feedback-pressure');
  private readonly lastJump = new LastJump();
  /** What was missing when they went for a dunk. Said once it is in. */
  private dunkedBecause = '';
  private messageLeft = 0;
  private stays = false;

  constructor() {
    this.stamina.style.setProperty('--again', `${(100 * STAMINA.sprintAgainAt) / STAMINA.max}%`);
    // The strip of stamina below your score on a phone is as wide as the score.
    const plate = byId('my-score').parentElement!;
    new ResizeObserver(() => this.el.style.setProperty('--mine', `${plate.offsetWidth}px`)).observe(plate);
  }

  setVisible(on: boolean): void {
    this.el.hidden = !on;
  }

  /** Clears everything a finished game left behind. */
  newGame(opponent: string, practice: boolean): void {
    setText(this.foeName, opponent);
    this.clearMessage();
    this.takeBack.hidden = true;
    if (practice) this.announce('On the beat', 'Press Cross when it lights up', 'good', HINT_TIME);
  }

  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    this.myScore.set(view.score[0]);
    this.foeScore.set(view.score[1]);
    const { clock } = view;
    // There is nothing to run out of in practice.
    const practice = isPractice(view.rules);
    if (this.clockBox.hidden !== practice) this.clockBox.hidden = practice;
    const untimed = clock === null && !practice;
    if (this.gameClock.hidden !== untimed) this.gameClock.hidden = untimed;
    if (practice) {
      setText(this.gameClock, 'Practice');
      this.gameClock.classList.add('word');
      this.gameClock.classList.remove('low');
    } else if (clock !== null) {
      setText(this.gameClock, view.overtime ? 'Overtime' : asClock(clock));
      this.gameClock.classList.toggle('word', view.overtime);
      this.gameClock.classList.toggle('low', clock <= LAST_SECONDS);
    }
    // Nobody can use more of the shot clock than there is left of the game.
    const left = clock === null || view.overtime ? view.shotClock : Math.min(view.shotClock, clock);
    const seconds = Math.max(0, Math.ceil(left - 0.001));
    this.clock.set(seconds);
    this.clockBox.classList.toggle('low', view.phase === 'live' && seconds <= LOW_CLOCK);

    const me = view.players[0];
    this.staminaFill.style.transform = `scaleX(${me.stamina.toFixed(3)})`;
    this.stamina.classList.toggle('winded', me.winded);
    setText(this.staminaName, me.winded ? 'Winded' : 'Stamina');

    const mustClear = view.phase === 'live' && view.needsClear && view.ball.owner === 0;
    if (this.takeBack.hidden === mustClear) this.takeBack.hidden = !mustClear;

    this.lastJump.watch(view, dt);
    for (const e of events) this.react(e, view);
    if (this.messageLeft > 0) {
      this.messageLeft -= dt;
      if (this.messageLeft <= 0) this.clearMessage();
    }
  }

  private react(e: GameEvent, view: GameView): void {
    switch (e.type) {
      case 'shot':
        if (e.player === 0) this.showShot(e.shot);
        // A block has its own message.
        else if (!e.shot.blocked) this.showDefense(e.shot, view);
        break;
      case 'block':
        if (e.player === 1) this.showFeedback('Blocked', 'Smothered', 'blocked');
        else this.announce('Blocked it', '', 'good');
        break;
      case 'steal':
        if (e.player === 0) this.announce('Steal', '', 'good');
        else {
          this.announce('Stolen', STOLEN[e.left ?? 'fair'], 'bad', LOST_TIME);
          this.stays = true;
        }
        break;
      case 'miss':
        // Reaching straight back for a ball that was just taken: why it was lost matters more.
        if (e.player === 0 && !this.stays) this.announce('Missed it', MISSED[e.why], 'bad', MISS_TIME);
        break;
      case 'touch':
        if (e.player === 0 && this.stays) break;
        this.announce(e.player === 0 ? 'Got a hand on it' : 'You held on', e.player === 0 ? 'They kept the ball' : '', e.player === 0 ? 'bad' : 'good');
        break;
      case 'crossover':
        if (e.player !== 0) break;
        if (e.caught > 0.5) this.announce('On the beat', 'Caught them leaning', 'good');
        // Whoever practices wants to know that the press was right, even if it did not do much.
        else if (e.caught > 0 && isPractice(view.rules)) this.announce('On the beat', 'It bites more once they move', 'good');
        break;
      case 'stumble':
        if (e.cause === 'chair') this.announce('Nobody there', e.player === 0 ? '' : 'Go for the ball', e.player === 0 ? 'bad' : 'good');
        break;
      case 'shoulder':
        if (e.held) this.announce(e.player === 0 ? 'They held' : 'You held', e.player === 0 ? 'Their feet were set' : '', e.player === 0 ? 'bad' : 'good');
        else if (e.player === 1) this.announce('Shouldered', 'Stand still to hold', 'bad');
        break;
      case 'violation': {
        const mine = e.player === 0;
        const ball = mine ? 'Their ball' : 'Your ball';
        const why = mine ? 'Take it back first' : 'Not taken back';
        const tone = mine ? 'bad' : 'good';
        if (e.kind === 'outOfBounds') this.announce('Out of bounds', ball, tone);
        else if (e.kind === 'shotClock') this.announce('Shot clock', ball, tone);
        else this.announce('No basket', `${why}. ${ball}`, tone);
        break;
      }
      case 'score':
        if (e.player === 1 && e.shot.kind === 'dunk') this.announce('They dunked', this.dunkedBecause, 'bad');
        else if (e.shot.outside) this.announce(NUMBERS[e.points] ?? `${e.points}`, 'From outside the arc', e.player === 0 ? 'good' : 'bad');
        break;
      case 'timeUp': {
        const won = view.score[0] > view.score[1];
        // The ball may still go in: say why it does not count.
        const late = e.late === null ? '' : 'Too late. ';
        if (e.tied) this.announce('Overtime', `${late}Next basket wins`, 'good');
        else this.announce('Time', `${late}${won ? 'You' : 'They'} had more`, won ? 'good' : 'bad');
        break;
      }
      default:
        break;
    }
  }

  private announce(what: string, then: string, tone: Tone, seconds = CALL_TIME): void {
    setText(this.callWhat, what);
    setText(this.callThen, then);
    this.call.dataset.tone = tone;
    this.showMessage(this.call, seconds);
  }

  /** What your defense did to their shot, and the one thing that was missing most. */
  private showDefense(shot: ShotFlight, view: GameView): void {
    const good = shot.pressure === 'smothered';
    const missing = good ? '' : missingFrom(view, this.lastJump.explains);
    // Near enough to bother them, so it was not far.
    const why = shot.pressure === 'contested' && missing === 'Too far away' ? 'A step too far away' : missing;
    // From behind you hardly bother them.
    const open = shot.pressure === 'open' || why === BEHIND;
    this.dunkedBecause = why;
    if (this.stays) return;
    if (good || shot.kind !== 'dunk') this.announce(good ? 'Smothered' : open ? 'Open shot' : 'Contested', why, good ? 'good' : 'bad');
  }

  /** Why the shot did what it did: timing, pressure, and range when it was too far. */
  private showShot(shot: ShotFlight): void {
    const window = perfectWindowOf(shot.kind, shot.form);
    this.feedback.style.setProperty('--at', String(clamp(shot.timingError / SCALE_REACH, -1, 1)));
    this.feedback.style.setProperty('--zone', String(window / SCALE_REACH));

    const pressure = { open: 'Open', contested: 'Contested', smothered: 'Smothered' }[shot.pressure];
    const far = shot.kind === 'jumper' && shot.distance > SHOT.farOut;
    const against = far ? `${pressure}, long range` : shot.kind === 'layup' ? `${pressure} ${NAMES[shot.form] ?? 'layup'}` : pressure;
    this.feedback.dataset.pressure = shot.pressure;

    if (shot.kind === 'dunk') this.showFeedback(DUNKS[shot.form] ?? 'Dunk', against, 'dunk');
    else if (shot.timing === 'perfect') this.showFeedback('Perfect', against, 'perfect');
    else {
      const slight = Math.abs(shot.timingError) < window + (SHOT.closeWindow - SHOT.perfectWindow);
      this.showFeedback(shot.timing, against, shot.timing, slight);
    }
  }

  private showFeedback(
    word: string,
    pressure: string,
    kind: ShotFlight['timing'] | 'dunk' | 'blocked',
    slight = false,
  ): void {
    setText(this.feedbackWord, word);
    this.feedback.toggleAttribute('data-long', kind === 'dunk' && word.split(' ').some((part) => part.length > 6));
    setText(this.feedbackSlight, slight ? 'A touch' : '');
    setText(this.feedbackPressure, pressure);
    if (kind === 'blocked') this.feedback.dataset.pressure = 'smothered';
    this.feedback.dataset.timing = kind;
    this.showMessage(this.feedback, FEEL.feedbackTime);
  }

  /** One message at a time: a new one takes the place of the last. */
  private showMessage(el: HTMLElement, seconds: number): void {
    this.clearMessage();
    // Reading the size here makes the browser start the entrance again when the same box comes back.
    void el.offsetWidth;
    el.hidden = false;
    this.messageLeft = seconds;
  }

  private clearMessage(): void {
    this.messageLeft = 0;
    this.stays = false;
    this.call.hidden = true;
    this.feedback.hidden = true;
  }
}

import { STAMINA } from '../config.ts';
import { isPractice } from '../sim/rules.ts';
import type { GameEvent, Missed, ShotFlight } from '../sim/types.ts';
import { clockText, secondsLeft } from '../render/clocks.ts';
import { LastJump, missingFrom } from '../render/guard.ts';
import { LooseBall } from '../render/loose.ts';
import type { GameView } from '../render/view.ts';
import { drawCorners } from './corners.ts';
import { byId, setText } from './dom.ts';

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
/** The reason why you lost the ball stays longer. */
const LOST_TIME = 2.2;
const MISS_TIME = 1;
/** And the one that greets you in practice. */
const HINT_TIME = 5;

/** A word for the court, and how long it stays. */
export interface Call {
  word: string;
  seconds: number;
}

/**
 * The in-game display. What can be drawn in the yard is drawn there: the short calls lie on the court, the scores
 * and the clock stand on the backboard. Here they only have words for those who listen instead of looking.
 */
export class Hud {
  private readonly el = byId('hud');
  private readonly myScore = byId('my-score');
  private readonly foeScore = byId('foe-score');
  private readonly foeName = byId('foe-name');
  private readonly clock = byId('clock');
  private readonly takeBack = byId('take-back');
  private readonly stamina = byId('stamina');
  private readonly staminaName = byId('stamina-name');
  private readonly staminaFill = byId('stamina-fill');
  private readonly call = byId('call');
  private readonly callWhat = byId('call-what');
  private readonly callThen = byId('call-then');
  private readonly loose = byId('loose');
  private readonly ball = new LooseBall();
  private readonly lastJump = new LastJump();
  /** What was missing when they went for a dunk. Said once it is in. */
  private dunkedBecause = '';
  private called: Call | null = null;
  private messageLeft = 0;
  private stays = false;

  constructor() {
    drawCorners();
    this.stamina.style.setProperty('--again', `${(100 * STAMINA.sprintAgainAt) / STAMINA.max}%`);
  }

  setVisible(on: boolean): void {
    this.el.hidden = !on;
  }

  /** Clears everything a finished game left behind. */
  newGame(opponent: string, practice: boolean, circle: boolean): void {
    setText(this.foeName, opponent);
    this.clearMessage();
    this.takeBack.hidden = true;
    if (practice && circle) this.announce('The circle', 'Let go of the shot when the circle meets your ring', HINT_TIME);
    else if (practice) this.announce('On the beat', 'Press Cross when it lights up', HINT_TIME);
    // Here the line at the top says it all.
    this.called = null;
  }

  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    setText(this.myScore, String(view.score[0]));
    setText(this.foeScore, String(view.score[1]));
    setText(this.clock, isPractice(view.rules) ? 'Practice' : `${secondsLeft(view)} ${clockText(view)}`.trim());

    const me = view.players[0];
    this.staminaFill.style.setProperty('--left', me.stamina.toFixed(3));
    this.stamina.classList.toggle('winded', me.winded);
    setText(this.staminaName, me.winded ? 'Out of breath' : 'Stamina');

    // The word itself lies on the court. This one is for those who listen instead of looking.
    const loose = this.ball.watch(view, dt);
    if (this.loose.hidden === loose) this.loose.hidden = !loose;

    const mustClear = view.phase === 'live' && view.needsClear && view.ball.owner === 0;
    if (this.takeBack.hidden === mustClear) this.takeBack.hidden = !mustClear;

    this.lastJump.watch(view, dt);
    for (const e of events) this.react(e, view);
    if (this.messageLeft > 0) {
      this.messageLeft -= dt;
      if (this.messageLeft <= 0) this.clearMessage();
    }
  }

  takeCall(): Call | null {
    const call = this.called;
    this.called = null;
    return call;
  }

  private react(e: GameEvent, view: GameView): void {
    switch (e.type) {
      case 'shot':
        // The word for your own shot lies on the court: src/render/court/chalk.ts.
        if (e.player === 0) this.clearMessage();
        else if (!e.shot.blocked) this.dunkedBecause = this.whyOpen(e.shot, view);
        break;
      case 'steal':
        if (e.player === 0) this.announce('Steal', '');
        else {
          this.announce('Stolen', STOLEN[e.left ?? 'fair'], LOST_TIME);
          this.stays = true;
        }
        break;
      case 'miss':
        // Reaching straight back for a ball that was just taken: why it was lost matters more.
        if (e.player === 0 && !this.stays) this.announce('Missed it', MISSED[e.why], MISS_TIME);
        break;
      case 'touch':
        if (e.player === 0 && this.stays) break;
        this.announce(e.player === 0 ? 'Got a hand on it' : 'You held on', e.player === 0 ? 'They kept the ball' : '');
        break;
      case 'crossover':
        if (e.player !== 0) break;
        if (e.caught > 0.5) this.announce('On the beat', 'Caught them leaning');
        // Whoever practices wants to know that the press was right, even if it did not do much.
        else if (e.caught > 0 && isPractice(view.rules)) this.announce('On the beat', 'It bites more once they move');
        break;
      case 'stumble':
        if (e.cause === 'chair') this.announce('Nobody there', e.player === 0 ? '' : 'Go for the ball');
        break;
      case 'shoulder':
        if (e.held) this.announce(e.player === 0 ? 'They held' : 'You held', e.player === 0 ? 'Their feet were set' : '');
        else if (e.player === 1) this.announce('Shouldered', 'Stand still to hold');
        break;
      case 'violation': {
        const mine = e.player === 0;
        const ball = mine ? 'Their ball' : 'Your ball';
        const why = mine ? 'Take it back first' : 'Not taken back';
        if (e.kind === 'outOfBounds') this.announce('Out of bounds', ball);
        else if (e.kind === 'shotClock') this.announce('Shot clock', ball);
        else this.announce('No basket', `${why}. ${ball}`);
        break;
      }
      case 'score':
        if (e.player === 1 && e.shot.kind === 'dunk') this.announce('They dunked', this.dunkedBecause);
        else if (e.shot.outside) this.announce(NUMBERS[e.points] ?? `${e.points}`, 'From outside the arc');
        break;
      case 'timeUp': {
        const won = view.score[0] > view.score[1];
        // The ball may still go in: say why it does not count.
        const late = e.late === null ? '' : 'Too late. ';
        if (e.tied) this.announce('Overtime', `${late}Next basket wins`);
        else this.announce('Time', `${late}${won ? 'You' : 'They'} had more`);
        break;
      }
      default:
        break;
    }
  }

  private announce(what: string, then: string, seconds = CALL_TIME): void {
    setText(this.callWhat, what);
    setText(this.callThen, then);
    this.call.classList.toggle('unseen', then === '');
    this.showMessage(this.call, seconds);
    this.called = { word: what, seconds };
  }

  /** What your defense was missing most when they went up. Only said after a dunk. */
  private whyOpen(shot: ShotFlight, view: GameView): string {
    if (shot.pressure === 'smothered') return '';
    const missing = missingFrom(view, this.lastJump.explains);
    // Near enough to bother them, so it was not far.
    return shot.pressure === 'contested' && missing === 'Too far away' ? 'A step too far away' : missing;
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
  }
}

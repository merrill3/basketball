import { isPractice } from '../sim/rules.ts';
import type { GameEvent, Missed, Part, ShotFlight } from '../sim/types.ts';
import { clockText, secondsLeft } from '../render/clocks.ts';
import { BEHIND, LastJump, missingFrom } from '../render/guard.ts';
import { LooseBall } from '../render/loose.ts';
import type { Call } from '../render/stage.ts';
import type { GameView } from '../render/view.ts';
import { drawPause } from './page.ts';
import { byId, setText } from './dom.ts';

const NUMBERS = ['Zero', 'One', 'Two', 'Three', 'Four'];
/** A word for the court, and the whole sentence for those who listen. */
type Reason = readonly [chalk: string, say: string];
/** What to do about it next time. That the ball is gone can be seen, so the court says why. */
const STOLEN: Record<'idle' | 'winded' | 'move' | 'fast' | 'behind' | 'fair', Reason> = {
  idle: ['Stood still', 'You stood still with it'],
  winded: ['Out of breath', 'You were out of breath'],
  move: ['Too close', 'You tried a move too close'],
  fast: ['Too fast', 'You ran it into their hands'],
  behind: ['From behind', 'They caught you from behind'],
  fair: ['Stolen', 'They timed your dribble'],
};
const MISSED: Record<Missed, Reason> = {
  far: ['Too far', 'Too far away'],
  hand: ['In their hand', 'It was up in their hand'],
  body: ['Behind their body', 'It was behind their body'],
  ready: ['They were ready', 'They were ready for it'],
};
/** What was missing against a dunk, shorter than guard.ts says it. */
const DUNKED: Record<string, string> = {
  'Too far away': 'Too far',
  'A step too far away': 'Too far',
  'Jumped too early': 'Too early',
  'Jumped too late': 'Too late',
  'Fell for the fake': 'Fell for it',
  [BEHIND]: 'Behind them',
};
/** Seconds that a word lies on the court. Half a second of it is fading. */
const CALL_TIME = 1.6;
/** The reason why you lost the ball stays longer. */
const LOST_TIME = 2.6;
/** And the one that greets you in practice. */
const HINT_TIME = 5;

/**
 * The in-game display. It shows no words of its own: the calls lie on the court, the scores and the clock stand on the
 * backboard. Here they are only for those who listen instead of looking.
 */
export class Hud {
  private readonly el = byId('hud');
  private readonly myScore = byId('my-score');
  private readonly foeScore = byId('foe-score');
  private readonly foeName = byId('foe-name');
  private readonly clock = byId('clock');
  private readonly call = byId('call');
  private readonly callWhat = byId('call-what');
  private readonly callThen = byId('call-then');
  private readonly loose = byId('loose');
  private readonly ball = new LooseBall();
  private readonly lastJump = new LastJump();
  /** What was missing when they went for a dunk. Said once it is in. */
  private dunkedBecause = '';
  private called: Call | null = null;
  /** Said as soon as practice begins and the camera is there. */
  private hint: Reason | null = null;
  private messageLeft = 0;
  private stays = false;

  constructor() {
    drawPause(byId('pause'));
  }

  setVisible(on: boolean): void {
    this.el.hidden = !on;
  }

  /** Clears everything a finished game left behind. */
  newGame(opponent: string, practice: boolean, circle: boolean, part: Part | null): void {
    setText(this.foeName, opponent);
    this.clearMessage();
    this.called = null;
    // In Defense and Dribbling the hints lie at the bot's feet, each when it is time for it.
    if (!practice || part === 'defense' || part === 'dribbling') this.hint = null;
    else if (circle) this.hint = ['Let go at the top', 'Let go of the shot when the circle meets your ring'];
    else this.hint = ['Cross when it lights up', 'Press Cross when it lights up'];
  }

  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    setText(this.myScore, String(view.score[0]));
    setText(this.foeScore, String(view.score[1]));
    const { round } = view;
    setText(this.clock, round ? `${round.tries.length} of ${round.total}` : isPractice(view.rules) ? 'Practice' : `${secondsLeft(view)} ${clockText(view)}`.trim());

    // The word itself lies on the court. This one is for those who listen instead of looking.
    const loose = this.ball.watch(view, dt);
    if (this.loose.hidden === loose) this.loose.hidden = !loose;

    if (this.hint && view.phase === 'live') {
      this.announce(...this.hint, HINT_TIME);
      this.hint = null;
    }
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
          this.announce(...STOLEN[e.left ?? 'fair'], LOST_TIME, true);
          this.stays = true;
        }
        break;
      case 'miss':
        // Reaching straight back for a ball that was just taken: why it was lost matters more.
        if (e.player === 0 && !this.stays) this.announce(...MISSED[e.why]);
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
        // The same words as the lesson in How to play.
        if (e.held) this.announce(e.player === 0 ? 'They stood firm' : 'You stood firm', e.player === 0 ? 'Their feet were set' : '');
        else if (e.player === 1) this.announce('Stand firm', 'Stand still to hold them');
        break;
      case 'violation': {
        const mine = e.player === 0;
        const ball = mine ? 'Their ball' : 'Your ball';
        const why = mine ? 'Take it back first' : 'They did not take it back';
        if (e.kind === 'outOfBounds') this.announce('Out of bounds', ball);
        else if (e.kind === 'shotClock') this.announce('Shot clock', ball);
        else this.announce('Not taken back', `No basket. ${why}. ${ball}`);
        break;
      }
      case 'score':
        if (e.player === 1 && e.shot.kind === 'dunk') this.announce(DUNKED[this.dunkedBecause] ?? (this.dunkedBecause || 'They dunked'), `They dunked. ${this.dunkedBecause}`);
        else if (e.shot.outside) this.announce(NUMBERS[e.points] ?? `${e.points}`, 'From outside the arc');
        break;
      case 'timeUp': {
        const won = view.score[0] > view.score[1];
        // The ball may still go in: say why it does not count.
        const late = e.late === null ? '' : 'Too late. ';
        if (e.tied) this.announce('Next basket wins', `${late}Overtime`);
        else this.announce(late ? 'Too late' : 'Time', `Time. ${won ? 'You' : 'They'} had more`);
        break;
      }
      default:
        break;
    }
  }

  /** `chalk` lies on the court. `say` is what somebody hears after it, who does not see the court. */
  private announce(chalk: string, say: string, seconds = CALL_TIME, why = false): void {
    setText(this.callWhat, chalk);
    setText(this.callThen, say);
    this.clearMessage();
    this.call.hidden = false;
    this.messageLeft = seconds;
    this.called = { word: chalk, seconds, why };
  }

  /** What your defense was missing most when they went up. Only said after a dunk. */
  private whyOpen(shot: ShotFlight, view: GameView): string {
    if (shot.pressure === 'smothered') return '';
    const missing = missingFrom(view, this.lastJump.explains);
    // Near enough to bother them, so it was not far.
    return shot.pressure === 'contested' && missing === 'Too far away' ? 'A step too far away' : missing;
  }

  private clearMessage(): void {
    this.messageLeft = 0;
    this.stays = false;
    this.call.hidden = true;
  }
}

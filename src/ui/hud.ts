import { STAMINA } from '../config.ts';
import { FLOORS, floorsFor, isPractice } from '../sim/rules.ts';
import type { GameEvent, Missed, PlayerId, ShotFlight } from '../sim/types.ts';
import { clamp01 } from '../sim/vec.ts';
import { LastJump, missingFrom } from '../render/guard.ts';
import type { Stage } from '../render/stage.ts';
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

/** How fast a number climbs to a new floor, and moves out of the way of a sign, per second. */
const CLIMB = 7;
const YIELD = 12;
/** So near to a sign, in pixels, a number begins to go below it. */
const NEAR = 28;
/** A ball that nobody has counts as loose below this height: above it, it is still on its way to the hoop. */
const LOOSE_BELOW = 2.6;
/** The sign stays at least this long, so that it never only flashes. */
const LOOSE_TIME = 0.4;

/** A score that stands at its block, as high as the block is lit. */
class ScorePlate {
  private readonly el: HTMLElement;
  private readonly player: PlayerId;
  private floors = 0;
  private lowered = 0;

  constructor(id: string, player: PlayerId) {
    this.el = byId(id).parentElement!;
    this.player = player;
  }

  /** `signs` are the boxes it must not cover. Off the picture it waits at the edge, still as high as the block is lit. */
  pin(view: GameView, stage: Pick<Stage, 'scoreOnScreen'>, signs: readonly DOMRect[], room: DOMRect, dt: number): void {
    const width = this.el.offsetWidth;
    const height = this.el.offsetHeight;
    const goal = Math.min(FLOORS, floorsFor(view.score[this.player], view.rules));
    this.floors += (goal - this.floors) * (1 - Math.exp(-CLIMB * dt));
    const at = stage.scoreOnScreen(this.player, this.floors);
    const mine = this.player === 0;
    // Yours always stays left of theirs, also when both blocks are out of the picture on the same side.
    const left = room.left + (mine ? 0 : width + NEAR);
    const right = room.right - width - (mine ? width + NEAR : 0);
    const x = Math.max(left, Math.min(right, mine ? at.x - width : at.x));
    const y = Math.max(room.top, at.y - height);
    let below = y;
    for (const sign of signs) {
      if (sign.width === 0 || y > sign.bottom) continue;
      const gap = Math.max(sign.left - x - width, x - sign.right);
      below = Math.max(below, y + (sign.bottom + 4 - y) * clamp01(1 - gap / NEAR));
    }
    this.lowered += (below - y - this.lowered) * (1 - Math.exp(-YIELD * dt));
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${(y + this.lowered).toFixed(1)}px)`;
  }
}

/** The in-game display: score, shot clock, stamina and short messages. */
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
  private readonly loose = byId('loose');
  private readonly plates = [new ScorePlate('my-score', 0), new ScorePlate('foe-score', 1)];
  /** What the scores must not cover. */
  private readonly signs = ['stamina', 'pause', 'call', 'take-back', 'loose'].map(byId).concat(document.querySelector<HTMLElement>('.shot-clock')!);
  private readonly room = byId('room');
  private looseLeft = 0;
  private readonly lastJump = new LastJump();
  /** What was missing when they went for a dunk. Said once it is in. */
  private dunkedBecause = '';
  private messageLeft = 0;
  private stays = false;

  constructor() {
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
    if (practice && circle) this.announce('The circle', 'Let go of the shot when it meets your ring', 'good', HINT_TIME);
    else if (practice) this.announce('On the beat', 'Press Cross when it lights up', 'good', HINT_TIME);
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
    setText(this.staminaName, me.winded ? 'Out of breath' : 'Stamina');

    // The names are only needed until somebody has scored.
    this.el.classList.toggle('fresh', view.score[0] + view.score[1] === 0);
    if (view.phase !== 'live' || view.ball.owner !== null) this.looseLeft = view.phase === 'live' ? this.looseLeft - dt : 0;
    else if (view.upForGrabs && view.ball.y < LOOSE_BELOW) this.looseLeft = LOOSE_TIME;
    const loose = this.looseLeft > 0;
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

  /** After the picture is drawn, so that the numbers stay with their blocks. */
  pinScores(view: GameView, stage: Pick<Stage, 'scoreOnScreen'>, dt: number): void {
    const signs = this.signs.map((sign) => sign.getBoundingClientRect());
    const room = this.room.getBoundingClientRect();
    for (const plate of this.plates) plate.pin(view, stage, signs, room, dt);
  }

  private react(e: GameEvent, view: GameView): void {
    switch (e.type) {
      case 'shot':
        // The word for your own shot lies on the court: src/render/court/chalk.ts.
        if (e.player === 0) this.clearMessage();
        else if (!e.shot.blocked) this.dunkedBecause = this.whyOpen(e.shot, view);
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

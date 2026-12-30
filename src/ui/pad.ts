import type { Stick, Touch, TouchButton } from '../input/touch.ts';
import type { Finish, Form } from '../sim/types.ts';
import type { GameView } from '../render/view.ts';
import { isPractice } from '../sim/rules.ts';
import { byId, setText } from './dom.ts';

/** What a button does right now. */
const WORDS = {
  shoot: 'Shoot',
  layup: 'Lay up',
  floater: 'Floater',
  euro: 'Euro step',
  reverse: 'Reverse',
  hook: 'Hook',
  dunk: 'Dunk',
  guard: 'Guard',
  jump: 'Jump',
  rebound: 'Rebound',
  cross: 'Cross',
  spin: 'Spin',
  stepBack: 'Step back',
  hesitation: 'Fake stop',
  shoulder: 'Shoulder',
  steal: 'Steal',
};

type Move = keyof typeof WORDS;

const isFinish = (form: Form): form is Form & Finish => form === 'floater' || form === 'euro' || form === 'reverse' || form === 'hook';

/** Draws the stick and the two buttons, and says what each button does right now. */
export class PadView {
  private readonly buttons: Record<TouchButton, HTMLElement> = {
    shoot: byId('pad-shoot'),
    hand: byId('pad-hand'),
  };
  private readonly stick = byId('pad-stick');
  private readonly beatKey = byId('beat-key');

  /** The middle of a button on the page. */
  readonly centerOf = (button: TouchButton): { x: number; y: number } => {
    const r = this.buttons[button].getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  /** `going`: you are on your way to a loose ball. `handHelps`: the small button could do something right now. `runsForYou`: a press sends you after a loose ball. */
  update(touch: Touch, view: GameView, going: boolean, handHelps: boolean, runsForYou: boolean): void {
    const [you, them] = view.players;
    const shot = you.shotKind ?? view.shotAhead;
    const near = you.shotKind === null ? view.finishAhead : isFinish(you.shotForm) ? you.shotForm : 'layup';
    // The same word for a fake as for a shot, or the button would give the fake away.
    const goingUp = them.shotKind !== null || them.action === 'fake';
    const defense = view.upForGrabs ? (runsForYou ? 'rebound' : 'jump') : goingUp ? 'jump' : 'guard';
    // In a round of practice there is only one thing to do, and the rest of the controls sleeps.
    const part = view.round?.part;
    const big = part === 'shooting' || part === 'dribbling' ? 'shoot' : part === 'defense' ? (goingUp ? 'jump' : 'guard') : you.hasBall ? (shot === 'jumper' ? 'shoot' : shot === 'layup' ? near : shot) : defense;
    this.show('shoot', big);
    this.show('hand', part === 'shooting' || part === 'dribbling' ? 'cross' : !you.hasBall ? 'steal' : view.handMove);
    // Nothing counts before the ball has been back past the arc, so the button waits as well.
    const early = part === 'shooting' ? !you.hasBall : part === 'dribbling' || (part === 'defense' ? !them.hasBall : you.hasBall && view.needsClear && view.phase === 'live');
    this.buttons.shoot.classList.toggle('idle', early);
    // Brick red, so that you see it on the run: one tap now, and it goes down.
    this.buttons.shoot.classList.toggle('hot', big === 'dunk' && !early);
    this.buttons.shoot.classList.toggle('held', touch.held.shoot || going);
    this.buttons.shoot.classList.toggle('loose', big === 'rebound');
    this.buttons.hand.classList.toggle('held', touch.held.hand);
    this.buttons.hand.classList.toggle('idle', part === 'dribbling' ? !you.hasBall : !handHelps || view.round !== null);
    // Only while you practice: a ring closes in as the ball is about to come out, and the button lights up on the beat.
    const beat = isPractice(view.rules) && !view.round ? view.beat : 0;
    for (const el of [this.buttons.hand, this.beatKey]) {
      el.classList.toggle('beat', beat >= 1);
      el.classList.toggle('soon', beat > 0 && beat < 1);
      el.style.setProperty('--beat', beat.toFixed(2));
    }
    this.draw(touch.stick, you.winded);
  }

  private show(button: TouchButton, move: Move): void {
    const el = this.buttons[button];
    if (el.dataset.move === move) return;
    el.dataset.move = move;
    setText(el, WORDS[move]);
  }

  private draw(stick: Stick | null, winded: boolean): void {
    const { classList, style } = this.stick;
    classList.toggle('held', stick !== null);
    classList.toggle('sprint', !winded && (stick?.sprint ?? false));
    if (!stick) return;
    for (const key of ['x', 'y', 'dx', 'dy'] as const) style.setProperty(`--${key}`, `${stick[key].toFixed(1)}px`);
  }

  /** Back to the resting place in the corner. */
  rest(): void {
    this.stick.removeAttribute('style');
  }
}

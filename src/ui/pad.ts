import type { Stick, Touch, TouchButton } from '../input/touch.ts';
import type { GameView } from '../render/view.ts';
import { byId, setText } from './dom.ts';
import type { Move } from './knob.ts';
import { knob, pictureOf, stick, WORDS } from './knob.ts';

/** Draws the stick and the two buttons, and says what each button does right now. */
export class PadView {
  private readonly buttons: Record<TouchButton, HTMLElement> = {
    shoot: byId('pad-shoot'),
    hand: byId('pad-hand'),
  };
  private readonly stick = byId('pad-stick');
  private readonly shown: Partial<Record<TouchButton, Move>> = {};

  constructor() {
    this.buttons.shoot.innerHTML = knob(11);
    this.buttons.hand.innerHTML = knob(6);
    this.stick.innerHTML = stick(2);
  }

  /** The middle of a button on the page. */
  readonly centerOf = (button: TouchButton): { x: number; y: number } => {
    const r = this.buttons[button].getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  /** `going`: you are on your way to a loose ball. `handHelps`: the small button could do something right now. */
  update(touch: Touch, view: GameView, going: boolean, jumpNow: boolean, handHelps: boolean): void {
    const you = view.players[0];
    const shot = you.shotKind ?? view.shotAhead;
    const big = you.hasBall ? (shot === 'jumper' ? 'shoot' : shot) : view.upForGrabs ? 'rebound' : 'jump';
    this.show('shoot', big);
    this.show('hand', you.hasBall ? 'cross' : 'steal');
    // Brick red, so that you see it on the run: hold on now, and it goes down.
    this.buttons.shoot.classList.toggle('hot', big === 'dunk');
    this.buttons.shoot.classList.toggle('held', touch.held.shoot || going);
    this.buttons.shoot.classList.toggle('now', jumpNow || big === 'rebound');
    this.buttons.hand.classList.toggle('held', touch.held.hand);
    this.buttons.hand.classList.toggle('idle', !handHelps);
    this.draw(touch.stick, you.winded);
  }

  private show(button: TouchButton, move: Move): void {
    if (this.shown[button] === move) return;
    this.shown[button] = move;
    const el = this.buttons[button];
    el.querySelector('.picture')!.innerHTML = pictureOf(move);
    setText(el.querySelector('span')!, WORDS[move]);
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

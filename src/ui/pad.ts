import type { Stick, Touch, TouchButton } from '../input/touch.ts';
import { byId, setText } from './dom.ts';

/** Draws the stick and the two buttons, and says what each button does right now. */
export class PadView {
  private readonly buttons: Record<TouchButton, HTMLElement> = {
    shoot: byId('pad-shoot'),
    hand: byId('pad-hand'),
  };
  private readonly stick = byId('pad-stick');

  /** The middle of a button on the page. */
  readonly centerOf = (button: TouchButton): { x: number; y: number } => {
    const r = this.buttons[button].getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  /** `handHelps`: the small button could do something right now. */
  update(touch: Touch, hasBall: boolean, winded: boolean, jumpNow: boolean, handHelps: boolean): void {
    setText(this.buttons.shoot, hasBall ? 'Shoot' : 'Jump');
    setText(this.buttons.hand, hasBall ? 'Cross' : 'Steal');
    this.buttons.shoot.classList.toggle('held', touch.held.shoot);
    this.buttons.shoot.classList.toggle('now', jumpNow);
    this.buttons.hand.classList.toggle('held', touch.held.hand);
    this.buttons.hand.classList.toggle('idle', !handHelps);
    this.draw(touch.stick, winded);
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

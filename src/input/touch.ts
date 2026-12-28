import { TOUCH } from '../config.ts';
import type { PlayerInput } from '../sim/types.ts';
import { pointOnCourt } from './direction.ts';
import { whenItHappened } from './event-time.ts';

export type TouchButton = 'shoot' | 'hand';

/** Where the stick stands and where the thumb pulls it, in pixels of the pad. */
export interface Stick {
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** The thumb is past the ring. */
  sprint: boolean;
}

/** The part of the page the thumbs play on. */
export interface Pad {
  addEventListener(type: string, listener: (e: PointerEvent) => void): void;
  getBoundingClientRect(): { left: number; top: number; width: number; height: number };
  /** From now on the pad hears what this finger does, wherever it goes and whatever changes under it. */
  setPointerCapture?(finger: number): void;
}

type Change =
  | { time: number; right: number; up: number; sprint: boolean }
  | { time: number; button: TouchButton; down: boolean };

/** How much more a pull toward an edge of the screen counts, so that the edge itself is past the ring. */
const stretch = (room: number): number => Math.max(1, (TOUCH.ring + 6) / Math.max(room, 16));

/**
 * Two thumbs. The left one gets a stick wherever it lands, the right one the
 * nearest button, so nobody has to look down. As with the keyboard, each change
 * keeps the time it happened, because that decides how well a shot is timed.
 */
export class Touch {
  /** What to draw. Null while no thumb steers. */
  stick: Stick | null = null;
  /** Which buttons have a finger on them. */
  readonly held: Record<TouchButton, boolean> = { shoot: false, hand: false };

  private readonly pad: Pad;
  private readonly centerOf: (button: TouchButton) => { x: number; y: number };
  private readonly queue: Change[] = [];
  private readonly fingers = new Map<number, TouchButton | 'stick'>();
  private readonly down = { shoot: false, hand: false };
  private readonly pressed = { shoot: false, hand: false };
  /** What the game heard in the last step. */
  private readonly told = { shoot: false, hand: false };
  /** The small button changes hands with the ball, or reaches for it. Decided when the finger lands. */
  private handDoes: 'crossover' | 'steal' | null = null;
  private hadBall = false;
  /** When the ball last came or went. */
  private ballSince = -Infinity;
  private right = 0;
  private up = 0;
  private sprint = false;
  private enabled = false;

  /** `centerOf` gives the middle of a button on the page. */
  constructor(pad: Pad, centerOf: (button: TouchButton) => { x: number; y: number }) {
    this.pad = pad;
    this.centerOf = centerOf;
    pad.addEventListener('pointerdown', (e) => this.onDown(e));
    pad.addEventListener('pointermove', (e) => this.onMove(e));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      pad.addEventListener(type, (e) => this.onUp(e));
    }
  }

  /** The pad is only there during play, so a new start always begins with free hands. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    this.fingers.clear();
    this.queue.length = 0;
    this.stick = null;
    this.right = this.up = 0;
    this.sprint = false;
    for (const b of ['shoot', 'hand'] as const) this.held[b] = this.down[b] = this.pressed[b] = this.told[b] = false;
  }

  private onDown(e: PointerEvent): void {
    if (!this.enabled || e.pointerType === 'mouse') return;
    this.capture(e.pointerId);
    const box = this.pad.getBoundingClientRect();
    if (e.clientX - box.left < box.width / 2) {
      this.takeStick(e.pointerId, e.clientX - box.left, e.clientY - box.top);
      return;
    }
    const button = this.nearest(e);
    // The browser can lose a finger that went up. A new press always counts, or the button would stay stuck.
    if (this.held[button]) this.letGo(button, whenItHappened(e));
    this.fingers.set(e.pointerId, button);
    this.held[button] = true;
    this.queue.push({ time: whenItHappened(e), button, down: true });
  }

  private capture(finger: number): void {
    try {
      this.pad.setPointerCapture?.(finger);
    } catch {
      // Already up again.
    }
  }

  private letGo(button: TouchButton, time: number): void {
    for (const [id, what] of this.fingers) if (what === button) this.fingers.delete(id);
    this.held[button] = false;
    this.queue.push({ time, button, down: false });
  }

  /** A thumb that steers keeps the stick. From a palm that only rests there, the next finger takes it. */
  private takeStick(finger: number, x: number, y: number): void {
    if (this.stick) {
      if (Math.hypot(this.stick.dx, this.stick.dy) >= TOUCH.rest) return;
      for (const [id, what] of this.fingers) if (what === 'stick') this.fingers.delete(id);
    }
    this.fingers.set(finger, 'stick');
    this.stick = { x, y, dx: 0, dy: 0, sprint: false };
  }

  private nearest(e: PointerEvent): TouchButton {
    const far = (b: TouchButton): number => {
      const { x, y } = this.centerOf(b);
      return Math.hypot(e.clientX - x, e.clientY - y);
    };
    // The big button is bigger, so its edge is farther from its middle.
    return far('hand') < far('shoot') - TOUCH.shootExtra ? 'hand' : 'shoot';
  }

  private onMove(e: PointerEvent): void {
    const { stick } = this;
    // A thumb that came second, or was down before a pause, gets the stick once it is free.
    if (!stick && this.enabled && !this.fingers.has(e.pointerId) && e.buttons !== 0) {
      const box = this.pad.getBoundingClientRect();
      if (e.clientX - box.left < box.width / 2) this.onDown(e);
      return;
    }
    if (!stick || this.fingers.get(e.pointerId) !== 'stick') return;
    const box = this.pad.getBoundingClientRect();
    let dx = e.clientX - box.left - stick.x;
    let dy = e.clientY - box.top - stick.y;
    const wide = dx < 0 ? stretch(stick.x) : 1;
    const high = dy > 0 ? stretch(box.height - stick.y) : 1;
    const pull = Math.hypot(dx * wide, dy * high);
    if (pull > TOUCH.longest) {
      // The stick comes along, so turning back never takes a long way. It keeps its distance to a near edge.
      const extra = 1 - TOUCH.longest / pull;
      if (wide === 1) stick.x += dx * extra;
      if (high === 1) stick.y += dy * extra;
      dx -= dx * extra;
      dy -= dy * extra;
    }
    dx *= wide;
    dy *= high;
    stick.dx = dx;
    stick.dy = dy;
    const reach = Math.min(pull, TOUCH.longest);
    // A little inside the ring still counts once you sprint, so a shaky thumb does not stutter.
    stick.sprint = reach > (stick.sprint ? TOUCH.ring - TOUCH.keepSprint : TOUCH.ring);
    const wanted = Math.min(1, Math.max(0, (reach - TOUCH.rest) / (TOUCH.fullRun - TOUCH.rest)));
    this.steer(whenItHappened(e), wanted > 0 ? (dx / reach) * wanted : 0, wanted > 0 ? (-dy / reach) * wanted : 0, stick.sprint);
  }

  private onUp(e: PointerEvent): void {
    const what = this.fingers.get(e.pointerId);
    if (!what) return;
    if (what === 'stick') {
      this.fingers.delete(e.pointerId);
      this.stick = null;
      this.steer(whenItHappened(e), 0, 0, false);
    } else {
      this.letGo(what, whenItHappened(e));
    }
  }

  private steer(time: number, right: number, up: number, sprint: boolean): void {
    this.queue.push({ time, right, up, sprint });
  }

  /** Applies everything the thumbs did up to `time` (same clock as performance.now). */
  advanceTo(time: number, hasBall: boolean): void {
    if (hasBall !== this.hadBall) {
      this.hadBall = hasBall;
      this.ballSince = time;
    }
    while (this.queue.length > 0 && this.queue[0].time <= time) {
      const change = this.queue.shift()!;
      if ('button' in change) {
        const { button, down } = change;
        this.down[button] = down;
        if (!down) continue;
        this.pressed[button] = true;
        if (button === 'hand') {
          const early = time - this.ballSince < TOUCH.handPause * 1000;
          this.handDoes = early ? null : hasBall ? 'crossover' : 'steal';
        }
      } else {
        this.right = change.right;
        this.up = change.up;
        this.sprint = change.sprint;
      }
    }
  }

  /** Adds the thumbs to the input for one game step. A tap shorter than one step still counts once. */
  addTo(cameraYaw: number, out: PlayerInput): void {
    if (this.right !== 0 || this.up !== 0) {
      pointOnCourt(this.right, this.up, cameraYaw, out);
      out.sprint = this.sprint;
    }
    if (this.tell('shoot')) out.shoot = true;
    if (this.tell('hand') && this.handDoes) out[this.handDoes] = true;
  }

  /** What the game hears of a button in this step. */
  private tell(button: TouchButton): boolean {
    // Let go and pressed again since the last step: the game has to see the gap, or it takes both for one long press.
    const gap = this.pressed[button] && this.told[button];
    this.told[button] = !gap && (this.down[button] || this.pressed[button]);
    if (!gap) this.pressed[button] = false;
    return this.told[button];
  }
}

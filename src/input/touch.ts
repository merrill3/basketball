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

interface Finger {
  does: TouchButton | 'stick';
  /** Where it was heard of last, on the page. */
  x: number;
  y: number;
  /** When it came down and when it last moved. */
  since: number;
  moved: number;
}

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
  private readonly fingers = new Map<number, Finger>();
  /** A second finger on a button or a stick that is taken already. It waits until it is clear whether the first is still there. */
  private second: PointerEvent | null = null;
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
    this.second = null;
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
      this.takeStick(e, e.clientX - box.left, e.clientY - box.top);
      return;
    }
    const button = this.nearest(e);
    const first = this.on(button);
    // A palm that comes down during a shot must not end it. No shot is held for longer than this.
    if (first && whenItHappened(e) - first.since < TOUCH.longestShot * 1000) this.second = e;
    else this.press(e, button);
  }

  /** The browser can lose a finger that went up. A new press takes its button over, or that would stay stuck. */
  private press(e: PointerEvent, button: TouchButton): void {
    if (this.held[button]) this.letGo(button, whenItHappened(e));
    this.know(e, button);
    this.held[button] = true;
    this.queue.push({ time: whenItHappened(e), button, down: true });
  }

  private know(e: PointerEvent, does: Finger['does']): void {
    const time = whenItHappened(e);
    this.fingers.set(e.pointerId, { does, x: e.clientX, y: e.clientY, since: time, moved: time });
  }

  private on(does: Finger['does']): Finger | null {
    for (const finger of this.fingers.values()) if (finger.does === does) return finger;
    return null;
  }

  /**
   * Which fingers are on the pad right now, as the browser lists them with every touch. Whoever is
   * missing there went up unheard.
   */
  onGlass(touches: readonly { clientX: number; clientY: number }[], time: number): void {
    const { second } = this;
    this.second = null;
    const known = [...this.fingers.entries()].map(([id, finger]) => ({ id, finger, x: finger.x, y: finger.y }));
    // Each touch belongs to the finger that was heard of nearest to it, the newest one included.
    const all = [...known, ...(second ? [{ id: second.pointerId, finger: null, x: second.clientX, y: second.clientY }] : [])];
    const pairs = all
      .flatMap((one) => touches.map((touch) => ({ one, touch, far: Math.hypot(one.x - touch.clientX, one.y - touch.clientY) })))
      .filter(({ far }) => far < TOUCH.lost)
      .sort((a, b) => a.far - b.far);
    const there = new Set<number>();
    const taken = new Set<object>();
    for (const { one, touch } of pairs) {
      if (there.has(one.id) || taken.has(touch)) continue;
      there.add(one.id);
      taken.add(touch);
    }
    for (const { id, finger } of known) if (!there.has(id)) this.lift(id, finger.does, time);
    if (second && there.has(second.pointerId)) {
      const button = this.nearest(second);
      if (this.onStickSide(second)) {
        if (!this.stick) this.onDown(second);
      } else if (!this.held[button]) this.press(second, button);
    }
  }

  private lift(id: number, does: Finger['does'], time: number): void {
    if (does === 'stick') {
      this.fingers.delete(id);
      this.stick = null;
      this.steer(time, 0, 0, false);
    } else {
      this.letGo(does, time);
    }
  }

  private onStickSide(e: PointerEvent): boolean {
    const box = this.pad.getBoundingClientRect();
    return e.clientX - box.left < box.width / 2;
  }

  private capture(finger: number): void {
    try {
      this.pad.setPointerCapture?.(finger);
    } catch {
      // Already up again.
    }
  }

  private letGo(button: TouchButton, time: number): void {
    for (const [id, { does }] of this.fingers) if (does === button) this.fingers.delete(id);
    this.held[button] = false;
    this.queue.push({ time, button, down: false });
  }

  /** A thumb that steers keeps the stick. From one that only rests there, or went silent, the next finger takes it. */
  private takeStick(e: PointerEvent, x: number, y: number): void {
    if (this.stick) {
      if (Math.hypot(this.stick.dx, this.stick.dy) >= TOUCH.rest && !this.stickIsSilent(e)) {
        this.second = e;
        return;
      }
      for (const [id, { does }] of this.fingers) if (does === 'stick') this.fingers.delete(id);
      this.steer(whenItHappened(e), 0, 0, false);
    }
    this.know(e, 'stick');
    this.stick = { x, y, dx: 0, dy: 0, sprint: false };
  }

  /** Another finger moves on the left half, and the one that has the stick has not stirred for a while. */
  private stickIsSilent(e: PointerEvent): boolean {
    const thumb = this.on('stick');
    return !thumb || (e.type === 'pointermove' && whenItHappened(e) - thumb.moved > TOUCH.silent * 1000);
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
    const finger = this.fingers.get(e.pointerId);
    if (finger) {
      finger.x = e.clientX;
      finger.y = e.clientY;
      finger.moved = whenItHappened(e);
    }
    if (!finger && (!stick || this.stickIsSilent(e)) && this.enabled && e.buttons !== 0) {
      const box = this.pad.getBoundingClientRect();
      if (e.clientX - box.left < box.width / 2) this.onDown(e);
      return;
    }
    if (!stick || finger?.does !== 'stick') return;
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
    const finger = this.fingers.get(e.pointerId);
    if (finger) this.lift(e.pointerId, finger.does, whenItHappened(e));
  }

  private steer(time: number, right: number, up: number, sprint: boolean): void {
    this.queue.push({ time, right, up, sprint });
  }

  /** Applies everything the thumbs did up to `time` (same clock as performance.now). */
  advanceTo(time: number, hasBall: boolean): void {
    // The browser never said who is there, so the new finger counts.
    if (this.second && !this.onStickSide(this.second)) this.press(this.second, this.nearest(this.second));
    this.second = null;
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

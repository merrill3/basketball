import type { PlayerInput } from '../sim/types.ts';
import { pointOnCourt } from './direction.ts';
import { whenItHappened } from './event-time.ts';

interface KeyChange {
  time: number;
  code: string;
  down: boolean;
}

/** Physical key positions, so the layout also works on non-QWERTY keyboards. */
const GAME_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ShiftLeft',
  'ShiftRight',
  'Space',
  'KeyE',
  'KeyQ',
]);

/** Keys that count even if they were pressed before the game started to listen. */
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight']);

/**
 * Turns key presses into player input. Each change keeps the time it happened,
 * and the game applies it on the matching step. Shot timing therefore depends
 * on when the key moved, not on the frame rate.
 */
export class Keyboard {
  private readonly queue: KeyChange[] = [];
  private readonly down = new Set<string>();
  private readonly pressed = new Set<string>();
  /** What the fingers are holding for the game, also while it does not listen. */
  private readonly fingers = new Set<string>();
  private enabled = false;

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => this.onKey(e, true));
    target.addEventListener('keyup', (e) => this.onKey(e, false));
    target.addEventListener('blur', () => this.letGo());
  }

  /** Only a running game listens. Menus keep normal keyboard behavior. Whatever is still held after a pause carries on. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    this.releaseAll();
    if (on) for (const code of this.fingers) this.down.add(code);
  }

  private letGo(): void {
    this.fingers.clear();
    this.releaseAll();
  }

  private releaseAll(): void {
    this.queue.length = 0;
    this.down.clear();
    this.pressed.clear();
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    // While Command is down, a Mac does not say when another key is let go.
    if (e.code === 'MetaLeft' || e.code === 'MetaRight') this.letGo();
    if (!GAME_KEYS.has(e.code)) return;
    const shortcut = e.ctrlKey || e.metaKey || e.altKey;
    if (down && shortcut) return;
    if (!down) this.fingers.delete(e.code);
    // Space in a menu presses a button, which is no reason to jump.
    else if (MOVE_KEYS.has(e.code) || (this.enabled && !e.repeat)) this.fingers.add(e.code);
    if (!this.enabled) return;
    // Space would scroll the page or press a focused button.
    if (!shortcut) e.preventDefault();
    if (e.repeat) return;
    this.queue.push({ time: whenItHappened(e), code: e.code, down });
  }

  /** Applies every key change up to `time` (same clock as performance.now). */
  advanceTo(time: number): void {
    while (this.queue.length > 0 && this.queue[0].time <= time) {
      const change = this.queue.shift()!;
      if (change.down) {
        this.down.add(change.code);
        this.pressed.add(change.code);
      } else {
        this.down.delete(change.code);
      }
    }
  }

  /**
   * Input for one game step. `cameraYaw` turns the keys so that W is always up
   * the screen. A press shorter than one step still counts once.
   */
  read(cameraYaw: number, out: PlayerInput): PlayerInput {
    const held = (code: string): boolean => this.down.has(code) || this.pressed.has(code);
    let right = 0;
    let up = 0;
    if (held('KeyD')) right += 1;
    if (held('KeyA')) right -= 1;
    if (held('KeyW')) up += 1;
    if (held('KeyS')) up -= 1;
    const length = Math.hypot(right, up);
    if (length > 1) {
      right /= length;
      up /= length;
    }
    pointOnCourt(right, up, cameraYaw, out);
    out.sprint = held('ShiftLeft') || held('ShiftRight');
    out.shoot = held('Space');
    out.steal = held('KeyE');
    out.crossover = held('KeyQ');
    this.pressed.clear();
    return out;
  }
}

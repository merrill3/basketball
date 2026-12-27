import { describe, expect, it } from 'vitest';
import { Keyboard } from '../src/input/keyboard.ts';
import type { PlayerInput } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';

/** A stand-in for the browser window that only passes on key events. */
function setup() {
  const listeners: Record<string, ((e: unknown) => void)[]> = {};
  const target = {
    addEventListener: (type: string, f: (e: unknown) => void) => {
      (listeners[type] ??= []).push(f);
    },
  };
  const keyboard = new Keyboard(target as unknown as Window);
  keyboard.setEnabled(true);
  let prevented = 0;
  const send = (type: 'keydown' | 'keyup', code: string, timeStamp: number, extra = {}): void => {
    const event = { code, timeStamp, repeat: false, preventDefault: () => prevented++, ...extra };
    for (const f of listeners[type] ?? []) f(event);
  };
  const read = (time: number, yaw = 0): PlayerInput => {
    keyboard.advanceTo(time);
    return { ...keyboard.read(yaw, idleInput()) };
  };
  return { keyboard, send, read, prevented: () => prevented, blur: () => listeners.blur.forEach((f) => f({})) };
}

describe('keyboard', () => {
  it('moves up the screen on W, whichever way the camera looks', () => {
    for (const yaw of [0, 0.5, -0.6]) {
      const { send, read } = setup();
      send('keydown', 'KeyW', 1);
      const input = read(2, yaw);
      // The camera looks along (-sin yaw, -cos yaw).
      expect(input.moveX).toBeCloseTo(-Math.sin(yaw));
      expect(input.moveZ).toBeCloseTo(-Math.cos(yaw));
    }
  });

  it('is no faster on a diagonal', () => {
    const { send, read } = setup();
    send('keydown', 'KeyW', 1);
    send('keydown', 'KeyD', 1);
    const input = read(2);
    expect(Math.hypot(input.moveX, input.moveZ)).toBeCloseTo(1);
    expect(input.moveX).toBeGreaterThan(0);
  });

  it('applies each change at the moment it happened, not when the frame is drawn', () => {
    const { send, read } = setup();
    send('keydown', 'Space', 100);
    send('keyup', 'Space', 480);
    // One slow frame later, the game catches up step by step.
    expect(read(99).shoot).toBe(false);
    expect(read(100).shoot).toBe(true);
    expect(read(479).shoot).toBe(true);
    expect(read(480).shoot).toBe(false);
  });

  it('never loses a press that is shorter than one step', () => {
    const { send, read } = setup();
    send('keydown', 'KeyQ', 10);
    send('keyup', 'KeyQ', 12);
    expect(read(20).crossover).toBe(true);
    expect(read(28).crossover).toBe(false);
  });

  it('lets go of everything when the window loses focus or the game stops listening', () => {
    const { keyboard, send, read, blur } = setup();
    send('keydown', 'KeyD', 1);
    expect(read(2).moveX).toBe(1);
    blur();
    expect(read(3).moveX).toBe(0);
    keyboard.setEnabled(false);
    send('keydown', 'Space', 4);
    expect(read(5).shoot).toBe(false);
  });

  it('carries on moving after a pause while the key is still held, but does not shoot', () => {
    const { keyboard, send, read } = setup();
    send('keydown', 'KeyD', 1);
    send('keydown', 'Space', 2);
    keyboard.setEnabled(false);
    expect(read(3).moveX).toBe(0);
    keyboard.setEnabled(true);
    expect(read(4).moveX).toBe(1);
    expect(read(4).shoot).toBe(false);
    keyboard.setEnabled(false);
    send('keyup', 'KeyD', 5);
    keyboard.setEnabled(true);
    expect(read(6).moveX).toBe(0);
  });

  it('keeps the page still while playing but leaves browser shortcuts alone', () => {
    const { send, read, prevented } = setup();
    send('keydown', 'Space', 1);
    expect(prevented()).toBe(1);
    send('keydown', 'KeyW', 2, { ctrlKey: true });
    expect(prevented()).toBe(1);
    expect(read(3).moveZ).toBeCloseTo(0);
  });
});

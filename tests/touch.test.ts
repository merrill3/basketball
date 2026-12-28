import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOUCH } from '../src/config.ts';
import type { Pad } from '../src/input/touch.ts';
import { Touch } from '../src/input/touch.ts';
import type { PlayerInput } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';

const SHOOT = { x: 330, y: 580 };
const HAND = { x: 250, y: 510 };

/** An upright phone, 390 x 664, that only passes on what fingers do. */
function setup() {
  const listeners: Record<string, ((e: PointerEvent) => void)[]> = {};
  const pad: Pad = {
    addEventListener: (type, f) => {
      (listeners[type] ??= []).push(f);
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 664 }),
  };
  const touch = new Touch(pad, (button) => (button === 'shoot' ? SHOOT : HAND));
  touch.setEnabled(true);
  const send = (type: string, pointerId: number, x: number, y: number, timeStamp: number, pointerType = 'touch'): void => {
    const event = { pointerId, clientX: x, clientY: y, timeStamp, type, pointerType, buttons: type === 'pointerup' ? 0 : 1 } as PointerEvent;
    for (const f of listeners[type] ?? []) f(event);
  };
  const down = (id: number, at: { x: number; y: number }, time: number): void => send('pointerdown', id, at.x, at.y, time);
  const move = (id: number, at: { x: number; y: number }, time: number): void => send('pointermove', id, at.x, at.y, time);
  const up = (id: number, time: number, type = 'pointerup'): void => send(type, id, 0, 0, time);
  const read = (time: number, { hasBall = false, yaw = 0 } = {}): PlayerInput => {
    const input = idleInput();
    touch.advanceTo(time, hasBall);
    touch.addTo(yaw, input);
    return input;
  };
  return { touch, send, down, move, up, read };
}

const on = ({ x, y }: { x: number; y: number }) => ({ clientX: x, clientY: y });
const anything = (input: PlayerInput): boolean => Object.values(input).some(Boolean);
const length = (input: PlayerInput): number => Math.hypot(input.moveX, input.moveZ);

describe('touch', () => {
  // The events below carry made-up times. The clock of the page has to go with them.
  beforeEach(() => void vi.spyOn(performance, 'now').mockReturnValue(500));
  afterEach(() => vi.restoreAllMocks());

  it('puts the stick where the left thumb lands, and moves up the screen when it is pushed up', () => {
    for (const yaw of [0, 0.5, -0.6]) {
      const { down, move, read, touch } = setup();
      down(1, { x: 60, y: 400 }, 1);
      expect(touch.stick).toMatchObject({ x: 60, y: 400 });
      expect(anything(read(2))).toBe(false);
      move(1, { x: 60, y: 400 - TOUCH.fullRun }, 3);
      const input = read(4, { yaw });
      expect(input.moveX).toBeCloseTo(-Math.sin(yaw));
      expect(input.moveZ).toBeCloseTo(-Math.cos(yaw));
      expect(input.sprint).toBe(false);
    }
  });

  it('walks with a short pull, ignores a resting thumb, and is never faster than full', () => {
    const { down, move, read } = setup();
    down(1, { x: 80, y: 500 }, 1);
    move(1, { x: 80 + TOUCH.rest - 1, y: 500 }, 2);
    expect(anything(read(2))).toBe(false);
    move(1, { x: 80 + (TOUCH.rest + TOUCH.fullRun) / 2, y: 500 }, 3);
    expect(length(read(3))).toBeCloseTo(0.5);
    move(1, { x: 170, y: 560 }, 4);
    expect(length(read(4))).toBeCloseTo(1);
  });

  it('sprints past the ring, and does not stutter when the thumb shakes there', () => {
    const { down, move, read } = setup();
    down(1, { x: 80, y: 500 }, 1);
    move(1, { x: 80 + TOUCH.ring - 1, y: 500 }, 2);
    expect(read(2).sprint).toBe(false);
    move(1, { x: 80 + TOUCH.ring + 1, y: 500 }, 3);
    expect(read(3).sprint).toBe(true);
    move(1, { x: 80 + TOUCH.ring - 3, y: 500 }, 4);
    expect(read(4).sprint).toBe(true);
    move(1, { x: 80 + TOUCH.ring - TOUCH.keepSprint - 1, y: 500 }, 5);
    expect(read(5).sprint).toBe(false);
  });

  it('brings the stick along, so that turning back is a short way', () => {
    const { down, move, read } = setup();
    down(1, { x: 40, y: 500 }, 1);
    move(1, { x: 180, y: 500 }, 2);
    expect(read(2).moveX).toBeCloseTo(1);
    move(1, { x: 180 - TOUCH.longest - TOUCH.fullRun, y: 500 }, 3);
    expect(read(3).moveX).toBeCloseTo(-1);
  });

  it('runs and shoots at the same time, each at the moment it happened', () => {
    const { down, move, up, read } = setup();
    down(1, { x: 80, y: 500 }, 10);
    move(1, { x: 80, y: 450 }, 20);
    down(2, SHOOT, 100);
    up(2, 480);
    // One slow frame later, the game catches up step by step.
    expect(read(99, { hasBall: true }).shoot).toBe(false);
    const jump = read(100, { hasBall: true });
    expect(jump.shoot).toBe(true);
    expect(jump.moveZ).toBeCloseTo(-1);
    expect(read(479, { hasBall: true }).shoot).toBe(true);
    expect(read(480, { hasBall: true }).shoot).toBe(false);
    expect(read(481).moveZ).toBeCloseTo(-1);
  });

  it('never loses a tap that is shorter than one step', () => {
    const { down, up, read } = setup();
    down(2, HAND, 10);
    up(2, 12);
    expect(read(20).steal).toBe(true);
    expect(read(28).steal).toBe(false);
  });

  it('gives the small button one job per touch: crossover with the ball, steal without', () => {
    const { down, up, read } = setup();
    read(10, { hasBall: true });
    const later = 10 + TOUCH.handPause * 1000;
    down(2, HAND, later);
    expect(read(later, { hasBall: true })).toMatchObject({ crossover: true, steal: false });
    // The ball is gone while the thumb is still down. That is no reach for it yet.
    expect(read(later + 1, { hasBall: false })).toMatchObject({ crossover: true, steal: false });
    up(2, later + 2);
    expect(anything(read(later + 3, { hasBall: false }))).toBe(false);
    const last = later + 1 + TOUCH.handPause * 1000;
    vi.spyOn(performance, 'now').mockReturnValue(last);
    down(3, HAND, last);
    expect(read(last, { hasBall: false })).toMatchObject({ crossover: false, steal: true });
  });

  it('takes a second tap on Steal for what it is, once the first has won the ball', () => {
    const { down, up, read } = setup();
    down(2, HAND, 10);
    expect(read(10).steal).toBe(true);
    up(2, 60);
    read(60);
    read(100, { hasBall: true });
    down(2, HAND, 260);
    expect(read(260, { hasBall: true })).toMatchObject({ crossover: false, steal: false });
    // Even if the thumb stays there.
    expect(read(450, { hasBall: true })).toMatchObject({ crossover: false, steal: false });
  });

  it('finds the button nearest to the right thumb, wherever it lands', () => {
    const { down, up, read, touch } = setup();
    down(2, { x: 380, y: 655 }, 1);
    expect(touch.held).toEqual({ shoot: true, hand: false });
    up(2, 2);
    read(2);
    down(2, { x: 215, y: 470 }, 3);
    expect(touch.held).toEqual({ shoot: false, hand: true });
    up(2, 4);
    // Right between the two: a missed shot hurts more than a missed steal.
    down(2, { x: (SHOOT.x + HAND.x) / 2, y: (SHOOT.y + HAND.y) / 2 }, 5);
    expect(touch.held.shoot).toBe(true);
  });

  it('keeps the stick for the thumb that steers, whoever touches the screen as well', () => {
    const { down, move, up, read, touch } = setup();
    down(1, { x: 80, y: 500 }, 1);
    move(1, { x: 80, y: 460 }, 2);
    down(2, { x: 20, y: 300 }, 3);
    move(2, { x: 20, y: 200 }, 4);
    expect(read(4).moveZ).toBeCloseTo(-1);
    up(2, 5);
    expect(touch.stick).toMatchObject({ x: 80, y: 500 });
    expect(read(5).moveZ).toBeCloseTo(-1);
  });

  it('gives the stick to the thumb when only a palm rests on the edge', () => {
    const { down, move, up, read, touch } = setup();
    down(1, { x: 4, y: 250 }, 1);
    down(2, { x: 80, y: 500 }, 2);
    move(1, { x: 5, y: 251 }, 3);
    move(2, { x: 80 + TOUCH.fullRun, y: 500 }, 3);
    expect(read(3).moveX).toBeCloseTo(1);
    up(1, 4);
    expect(read(4).moveX).toBeCloseTo(1);
    expect(touch.stick).toMatchObject({ x: 80, y: 500 });
  });

  it('lets a waiting thumb steer as soon as the first one is gone', () => {
    const { down, move, up, read } = setup();
    down(1, { x: 80, y: 500 }, 1);
    move(1, { x: 120, y: 500 }, 2);
    down(2, { x: 60, y: 400 }, 3);
    up(1, 4);
    move(2, { x: 60, y: 401 }, 5);
    move(2, { x: 60, y: 401 - TOUCH.fullRun }, 6);
    expect(read(6).moveZ).toBeCloseTo(-1);
  });

  it('sprints toward an edge from wherever the thumb lands', () => {
    for (const from of [8, 20, 35, 50, 86]) {
      const left = setup();
      left.down(1, { x: from, y: 400 }, 1);
      left.move(1, { x: from / 2, y: 400 }, 2);
      left.move(1, { x: 0, y: 402 }, 3);
      if (from >= 16) expect(left.read(3)).toMatchObject({ sprint: true });
      expect(left.read(3).moveX).toBeLessThan(-0.7);
      const bottom = setup();
      bottom.down(1, { x: 86, y: 664 - from }, 1);
      bottom.move(1, { x: 86, y: 664 }, 2);
      if (from >= 16) expect(bottom.read(2)).toMatchObject({ sprint: true });
      expect(bottom.read(2).moveZ).toBeGreaterThan(0.7);
    }
  });

  it('gives a button to the newest finger, so that one the browser lost never blocks it', () => {
    const { down, up, read, touch } = setup();
    // This finger goes up, but nobody hears of it.
    down(3, SHOOT, 5);
    expect(read(6).shoot).toBe(true);
    // The next press is a new one: up for a moment, then down again.
    down(4, { x: 340, y: 600 }, 20);
    expect(touch.held.shoot).toBe(true);
    expect(read(21).shoot).toBe(false);
    expect(read(22).shoot).toBe(true);
    expect(read(23).shoot).toBe(true);
    up(4, 30);
    expect(anything(read(31))).toBe(false);
    expect(touch.held.shoot).toBe(false);
    // Whatever the first one still does means nothing any more.
    up(3, 32);
    down(5, SHOOT, 33);
    expect(read(34).shoot).toBe(true);
  });

  it('keeps a shot when a palm comes down on the same button, as long as the thumb is still there', () => {
    const { down, up, read, touch } = setup();
    const palm = { x: 370, y: 640 };
    down(1, SHOOT, 1);
    down(2, palm, 20);
    touch.onGlass([on(SHOOT), on(palm)], 20);
    expect([read(21).shoot, read(22).shoot]).toEqual([true, true]);
    up(2, 30);
    touch.onGlass([on(SHOOT)], 30);
    expect(read(31).shoot).toBe(true);
    up(1, 40);
    expect(read(41).shoot).toBe(false);
  });

  it('hears at once from the browser that a finger is gone', () => {
    const { down, read, touch } = setup();
    down(1, SHOOT, 1);
    expect(read(2).shoot).toBe(true);
    const again = { x: 340, y: 600 };
    down(2, again, 20);
    touch.onGlass([on(again)], 20);
    expect([read(21).shoot, read(22).shoot]).toEqual([false, true]);
    touch.onGlass([], 30);
    expect(anything(read(31))).toBe(false);
    expect(touch.held.shoot).toBe(false);
  });

  it('gives the stick to a new thumb when the browser lost the one that steered', () => {
    const far = { x: 100, y: 420 };
    for (const said of [true, false]) {
      const { down, move, read, touch } = setup();
      down(1, { x: 60, y: 400 }, 1);
      move(1, { x: 60, y: 330 }, 2);
      expect(read(3).moveZ).toBeLessThan(-0.9);
      const later = 10 + TOUCH.silent * 1000;
      vi.spyOn(performance, 'now').mockReturnValue(later + 50);
      down(2, far, later);
      // With or without a word from the browser about who is there.
      if (said) touch.onGlass([on(far)], later);
      move(2, { x: 101, y: 420 }, later + 1);
      move(2, { x: 180, y: 420 }, later + 2);
      const input = read(later + 3);
      expect(input.moveX).toBeGreaterThan(0.9);
      expect(Math.abs(input.moveZ)).toBeLessThan(0.1);
    }
  });

  it('leaves the stick with a thumb that steers while another finger rests on the left', () => {
    const { down, move, read, touch } = setup();
    const thumb = { x: 60, y: 330 };
    down(1, { x: 60, y: 400 }, 1);
    move(1, thumb, 2);
    down(2, { x: 150, y: 600 }, 3);
    touch.onGlass([on(thumb), on({ x: 150, y: 600 })], 3);
    expect(read(4).moveZ).toBeLessThan(-0.9);
    touch.onGlass([on(thumb)], 5);
    expect(read(6).moveZ).toBeLessThan(-0.9);
  });

  it('lets the game see two taps as two, even within one step', () => {
    const { down, up, read } = setup();
    down(1, SHOOT, 1);
    expect(read(2).shoot).toBe(true);
    up(1, 3);
    down(2, SHOOT, 4);
    up(2, 5);
    expect([read(6).shoot, read(7).shoot, read(8).shoot]).toEqual([false, true, false]);
  });

  it('lets go when the phone takes the touch away', () => {
    for (const type of ['pointercancel', 'lostpointercapture']) {
      const { down, move, up, read, touch } = setup();
      down(1, { x: 80, y: 500 }, 1);
      move(1, { x: 160, y: 500 }, 2);
      down(2, SHOOT, 3);
      expect(read(3)).toMatchObject({ shoot: true, sprint: true });
      up(1, 4, type);
      up(2, 4, type);
      expect(anything(read(5))).toBe(false);
      expect(touch.stick).toBeNull();
    }
  });

  it('starts with free hands after a pause, and hears nothing during it', () => {
    const { touch, down, move, up, read } = setup();
    down(1, { x: 80, y: 500 }, 1);
    move(1, { x: 160, y: 500 }, 2);
    down(2, SHOOT, 3);
    touch.setEnabled(false);
    down(3, HAND, 4);
    expect(anything(read(5))).toBe(false);
    touch.setEnabled(true);
    // The old fingers are still there. They count again once they are put down anew.
    move(1, { x: 160, y: 400 }, 6);
    up(1, 7);
    up(2, 7);
    expect(anything(read(8))).toBe(false);
    down(2, SHOOT, 9);
    expect(read(9).shoot).toBe(true);
  });

  it('leaves the mouse alone, and the keyboard as it is while no thumb steers', () => {
    const { send, touch } = setup();
    send('pointerdown', 1, 80, 500, 1, 'mouse');
    expect(touch.stick).toBeNull();
    const keys: PlayerInput = { ...idleInput(), moveX: 1, sprint: true, shoot: true };
    touch.advanceTo(2, false);
    touch.addTo(0, keys);
    expect(keys).toMatchObject({ moveX: 1, sprint: true, shoot: true });
  });

  it('still works on a phone that stamps touches with another clock', () => {
    for (const stamp of [9e9, -9e9]) {
      const { down, up, read } = setup();
      down(2, SHOOT, stamp);
      expect(read(499).shoot).toBe(false);
      expect(read(500).shoot).toBe(true);
      vi.spyOn(performance, 'now').mockReturnValue(700);
      up(2, stamp + 1);
      expect(read(699).shoot).toBe(true);
      expect(read(700).shoot).toBe(false);
      vi.spyOn(performance, 'now').mockReturnValue(500);
    }
  });
});

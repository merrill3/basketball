import type { GameView } from './view.ts';

/** The shot clock turns urgent with this many seconds left. */
export const LOW_CLOCK = 4;

/** Whole seconds to shoot. Nobody can use more of the shot clock than there is left of the game. */
export function secondsLeft({ clock, overtime, shotClock }: GameView): number {
  const left = clock === null || overtime ? shotClock : Math.min(shotClock, clock);
  return Math.max(0, Math.ceil(left - 0.001));
}

/** The time of the game, or nothing when it is played without one. */
export function clockText({ clock, overtime }: GameView): string {
  if (clock === null) return '';
  if (overtime) return 'Overtime';
  const seconds = Math.max(0, Math.ceil(clock - 0.001));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

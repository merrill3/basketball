/** Longest time an event may have waited for a slow frame, in milliseconds. */
const LONGEST_WAIT = 500;

/**
 * When an event happened, on the clock of performance.now. Some phones stamp touches
 * with a clock of their own. A stamp that cannot be true would hold the controls
 * back or time a shot wrong, so such an event counts from now.
 */
export function whenItHappened(e: { timeStamp: number }, now = performance.now()): number {
  const wait = now - e.timeStamp;
  return wait >= 0 && wait <= LONGEST_WAIT ? e.timeStamp : now;
}

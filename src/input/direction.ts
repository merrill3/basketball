import type { PlayerInput } from '../sim/types.ts';

/** Turns a direction on the screen into one on the court, so that up is always away from the camera. */
export function pointOnCourt(right: number, up: number, cameraYaw: number, out: PlayerInput): void {
  const c = Math.cos(cameraYaw);
  const s = Math.sin(cameraYaw);
  out.moveX = right * c - up * s;
  out.moveZ = -right * s - up * c;
}

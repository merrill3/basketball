import { COURT } from '../config.ts';
import type { GameEvent, PlayerId, ShotFlight } from '../sim/types.ts';

/** A shot, where it was let go. In meters, from the hoop. */
export interface Taken {
  player: PlayerId;
  x: number;
  z: number;
  outside: boolean;
  made: boolean;
}

/** Remembers every shot of a game, for the page with all numbers. */
export class ShotBook {
  readonly all: Taken[] = [];
  private readonly flying = new Map<ShotFlight, Taken>();

  see(e: GameEvent, players: readonly { pos: { x: number; z: number } }[]): void {
    if (e.type === 'shot') {
      const { x, z } = players[e.player].pos;
      const taken = { player: e.player, x, z, outside: e.shot.outside, made: false };
      this.all.push(taken);
      this.flying.set(e.shot, taken);
    } else if (e.type === 'score') {
      const taken = this.flying.get(e.shot);
      if (taken) taken.made = true;
    }
  }
}

/** The part of the court that is drawn: nearly every shot comes from in here. */
export const SHOWN = { side: COURT.halfWidth, near: COURT.baselineZ, far: 9.6 };
const ROUNDS = 60;

/**
 * Places for marks of this radius, all in meters: as near as possible to where each shot was taken, but none on top
 * of another, and none on the wrong side of the arc, because there it counted something else.
 */
export function spread(shots: readonly Taken[], radius: number): { x: number; z: number }[] {
  const at = shots.map(({ x, z }) => ({ x, z }));
  const apart = radius * 2.25;
  const stay = (i: number): void => {
    const p = at[i];
    const { outside } = shots[i];
    const away = Math.hypot(p.x, p.z);
    const wanted = COURT.arcRadius + (outside ? radius : -radius) * 1.3;
    // Near the corners the arc is a straight line.
    const beside = COURT.cornerX + (outside ? radius : -radius) * 1.3;
    if (outside ? away < wanted && Math.abs(p.x) < beside : away > wanted) {
      p.x *= wanted / away;
      p.z *= wanted / away;
    }
    if (!outside) p.x = Math.min(beside, Math.max(-beside, p.x));
    p.x = Math.min(SHOWN.side - radius * 1.4, Math.max(radius * 1.4 - SHOWN.side, p.x));
    p.z = Math.min(SHOWN.far - radius, Math.max(SHOWN.near + radius * 1.4, p.z));
  };
  for (let round = 0; round < ROUNDS; round++) {
    let moved = false;
    for (let i = 0; i < at.length; i++) {
      for (let k = 0; k < i; k++) {
        const away = Math.hypot(at[i].x - at[k].x, at[i].z - at[k].z);
        if (away >= apart - 0.001) continue;
        // In exactly the same place: every pair leaves in a direction of its own.
        const turn = i * 2.4 + k;
        const [x, z] = away < 0.001 ? [Math.cos(turn), Math.sin(turn)] : [(at[i].x - at[k].x) / away, (at[i].z - at[k].z) / away];
        const push = (apart - away) / 2;
        at[i].x += x * push;
        at[i].z += z * push;
        at[k].x -= x * push;
        at[k].z -= z * push;
        moved = true;
      }
    }
    at.forEach((_, i) => stay(i));
    if (!moved) break;
  }
  return at;
}

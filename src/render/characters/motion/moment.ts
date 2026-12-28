import { Vector3 } from 'three';
import { HOOP, SIM } from '../../../config.ts';
import { rightX, rightZ } from '../../../sim/vec.ts';
import type { GameView, PlayerView } from '../../view.ts';

const v = new Vector3();

/**
 * The game as one player sees it: everything is measured from their feet,
 * x to their right, y up, z to their back.
 */
export class Moment {
  me!: PlayerView;
  foe!: PlayerView;
  view!: GameView;
  dt = 0;
  /** Direction the figure faces in the world. */
  yaw = 0;

  readonly ball = new Vector3();
  readonly foeAt = new Vector3();
  readonly ring = new Vector3();
  /** Speed over the ground, and how hard the body pushes to change it. */
  readonly velocity = new Vector3();
  readonly push = new Vector3();
  /** Seconds until the feet are back on the ground. 0 when they are. */
  toLanding = 0;
  /** Seconds since leaving the ground. */
  inAir = 0;

  private readonly worldPush = new Vector3();
  private lastVx = 0;
  private lastVz = 0;

  read(me: PlayerView, foe: PlayerView, view: GameView, turn: number, dt: number): void {
    this.me = me;
    this.foe = foe;
    this.view = view;
    this.dt = dt;
    this.yaw = me.yaw + turn;
    this.toMe(view.ball.x, view.ball.y, view.ball.z, this.ball);
    this.toMe(foe.x, foe.y, foe.z, this.foeAt);
    this.toMe(0, HOOP.rimHeight, 0, this.ring);
    this.turnToMe(me.vx, me.vz, this.velocity);

    if (dt > 0) {
      const k = 1 - Math.exp(-dt / 0.05);
      this.worldPush.x += ((me.vx - this.lastVx) / dt - this.worldPush.x) * k;
      this.worldPush.z += ((me.vz - this.lastVz) / dt - this.worldPush.z) * k;
      this.lastVx = me.vx;
      this.lastVz = me.vz;
      this.inAir = me.airborne ? this.inAir + dt : 0;
    }
    this.turnToMe(this.worldPush.x, this.worldPush.z, this.push);
    const g = SIM.gravity;
    this.toLanding = me.airborne ? (me.vy + Math.sqrt(Math.max(0, me.vy * me.vy + 2 * g * me.y))) / g : 0;
  }

  /** Forgets how the player moved before a cut to another place. */
  cut(): void {
    this.lastVx = this.me.vx;
    this.lastVz = this.me.vz;
    this.worldPush.set(0, 0, 0);
  }

  /** A point in the world, seen from the feet. */
  toMe(x: number, y: number, z: number, out: Vector3): Vector3 {
    this.turnToMe(x - this.me.x, z - this.me.z, out);
    out.y = y - this.me.y;
    return out;
  }

  /** A direction along the ground, turned into the player's own right and back. */
  private turnToMe(x: number, z: number, out: Vector3): Vector3 {
    const c = rightX(this.yaw);
    const s = rightZ(this.yaw);
    return out.set(x * c + z * s, 0, z * c - x * s);
  }

  /** Distance along the ground to something given by `toMe`. */
  static flat(p: Vector3): number {
    return v.copy(p).setY(0).length();
  }
}

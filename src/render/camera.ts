import { PerspectiveCamera, Vector3 } from 'three';
import { CAMERA } from '../config.ts';
import { clamp, lerp } from '../sim/vec.ts';
import type { GameView } from './view.ts';

const point = new Vector3();

/** Moves `from` toward `to`, covering most of the way in `time` seconds at any frame rate. */
export const ease = (from: number, to: number, time: number, dt: number): number =>
  to + (from - to) * Math.exp((-3 * dt) / Math.max(0.001, time));

/**
 * Sits behind the player with the ball, looking at the hoop. It backs up when
 * needed so the ball, both players and the hoop stay in the picture.
 */
export class CameraRig {
  readonly camera: PerspectiveCamera;
  /** Direction the camera looks along the ground. Turns the movement keys. */
  yaw = 0;

  private angle = 0;
  private back = CAMERA.minHoopDistance;
  private sideways = 0;
  private extra = 0;
  private lookX = 0;
  private lookY = 2;
  private lookZ = 3;
  private kick = 0;
  private started = false;

  constructor() {
    this.camera = new PerspectiveCamera(CAMERA.fov, 16 / 9, 0.1, 400);
  }

  resize(width: number, height: number): void {
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;
    // Narrow windows get a wider lens, so the court still fits side to side.
    const wide = 2 * Math.atan(Math.tan((CAMERA.minWideFov * Math.PI) / 360) / aspect);
    this.camera.fov = clamp(Math.max(CAMERA.fov, (wide * 180) / Math.PI), CAMERA.fov, 80);
    this.camera.updateProjectionMatrix();
  }

  /** A small push on dunks and blocks. */
  bump(strength: number): void {
    this.kick = Math.min(1.5, this.kick + strength);
  }

  update(view: GameView, dt: number): void {
    const lead = view.players[view.offense];
    const reach = Math.hypot(lead.x, lead.z);
    const wantAngle = clamp(
      Math.atan2(lead.x, Math.max(lead.z, 1.5) + 3.5) * CAMERA.followTurn,
      -CAMERA.maxTurn,
      CAMERA.maxTurn,
    );
    const wantBack = Math.max(CAMERA.minHoopDistance, reach + CAMERA.behind);
    const time = this.started ? CAMERA.smoothTime : 0;
    this.angle = ease(this.angle, wantAngle, time * 1.5, dt);
    this.back = ease(this.back, wantBack, time * 1.2, dt);
    this.sideways = ease(this.sideways, lead.x * CAMERA.followSide, time, dt);

    const nearHoop = clamp(1 - reach / 7, 0, 1);
    const lookShare = lerp(CAMERA.lookAhead, CAMERA.lookAheadNear, nearHoop);
    this.lookX = ease(this.lookX, lead.x * (1 - lookShare), time, dt);
    this.lookZ = ease(this.lookZ, lead.z * (1 - lookShare), time, dt);
    this.lookY = ease(this.lookY, CAMERA.lookHeight, time, dt);
    this.started = true;

    this.place();
    // Back up while anything that matters is outside the safe part of the picture.
    const need = this.overflow(view);
    const target = clamp(this.extra + need * 7, 0, CAMERA.maxExtra);
    this.extra = ease(this.extra, need > 0 ? target : this.extra - 0.6 * dt, need > 0 ? 0.35 : 0.01, dt);
    this.extra = clamp(this.extra, 0, CAMERA.maxExtra);
    this.kick = Math.max(0, this.kick - this.kick * 9 * dt - 0.02 * dt);
    this.place();
  }

  private place(): void {
    const { camera } = this;
    const d = this.back + this.extra;
    const x = Math.sin(this.angle) * d + this.sideways;
    const z = Math.cos(this.angle) * d;
    camera.position.set(x, CAMERA.height + this.extra * 0.22 - this.kick * CAMERA.dunkKick, z);
    camera.lookAt(this.lookX, this.lookY - this.kick * CAMERA.dunkKick * 0.6, this.lookZ);
    camera.updateMatrixWorld();
    this.yaw = Math.atan2(x - this.lookX, z - this.lookZ);
  }

  /** How far the worst point is outside the safe frame, in half-screens. */
  private overflow(view: GameView): number {
    let worst = 0;
    const test = (x: number, y: number, z: number): void => {
      point.set(x, y, z).project(this.camera);
      if (point.z > 1) return;
      worst = Math.max(
        worst,
        Math.abs(point.x) - CAMERA.safeX,
        point.y - CAMERA.safeTop,
        -point.y - CAMERA.safeBottom,
      );
    };
    for (const p of view.players) {
      test(p.x, p.y, p.z);
      test(p.x, p.y + 2, p.z);
    }
    test(view.ball.x, Math.min(view.ball.y, 5), view.ball.z);
    test(0, 4, 0);
    return worst;
  }
}

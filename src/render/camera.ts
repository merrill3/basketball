import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { CAMERA } from '../config.ts';
import type { GameEvent } from '../sim/types.ts';
import { clamp, clamp01, lerp, smooth } from '../sim/vec.ts';
import { Spring } from './characters/motion/spring.ts';
import type { Shot } from './stage.ts';
import type { GameView } from './view.ts';
import { TOWER } from './world/world.ts';

const DEG = Math.PI / 180;
/** Meters from the nearest to the farthest thing it can see. */
const NEAR = 0.1;
const FAR = 600;
const point = new Vector3();
const look = new Vector3();

/** Moves `from` toward `to`, covering most of the way in `time` seconds at any frame rate. */
export const ease = (from: number, to: number, time: number, dt: number): number =>
  to + (from - to) * Math.exp((-3 * dt) / Math.max(0.001, time));

interface Pose {
  position: Vector3;
  turn: Quaternion;
  fov: number;
}

/** A picture that does not depend on the game: where the camera stands and looks, its lens, and how far it drifts. */
export interface Framing {
  from: readonly [number, number, number];
  at: readonly [number, number, number];
  fov: number;
  drift: number;
}

const pose = (): Pose => ({ position: new Vector3(), turn: new Quaternion(), fov: CAMERA.fov });

/**
 * Sits behind the player with the ball, looking at the hoop. It backs up when
 * needed so the ball, both players and the hoop stay in the picture. The title
 * and results screens have their own framing, and it glides between them.
 */
export class CameraRig {
  readonly camera: PerspectiveCamera;
  /** Direction the camera looks along the ground. Turns the movement keys. */
  yaw = 0;
  /** For people who asked their system for less motion: no kicks, no drift, and cuts instead of glides. */
  calm = false;

  private aspect = 16 / 9;
  /** 0 in wide windows, 1 on an upright phone. */
  private tall = 0;
  // Springs, because the ball can change hands across the whole court: the picture must not set off at full speed.
  private readonly angle = new Spring();
  private readonly back = new Spring(CAMERA.minHoopDistance);
  private readonly sideways = new Spring();
  private readonly lookX = new Spring();
  private readonly lookZ = new Spring(3);
  private readonly extra = new Spring();
  private readonly closer = new Spring();
  /** 0 while you have the ball, 1 while you guard. */
  private readonly guarding = new Spring();
  /** 0..1: the higher view of Dribbling practice. */
  private readonly crossing = new Spring();
  /** Whom it follows, and for how many seconds. */
  private leader = 0;
  private sinceSwap = 1;
  private kick = 0;
  private started = false;

  private shot: Shot = 'play';
  private blend = 1;
  /** Seconds of the glide that is on. */
  private glide = CAMERA.glideTime;
  private clock = 0;
  private readonly from = pose();
  /** The title, the page of a neighbor, the pause and the end of a practice. Whoever lays out the page sets them: see title-yard.ts. */
  readonly framings: Record<'title' | 'pick' | 'pause' | 'row', Framing> = {
    title: { from: [0, 7, 9], at: [0, 0, 8.9999], fov: 30, drift: 0 },
    pick: { from: [0, 3, 14.5], at: [0, 0.8, 9], fov: 27, drift: 0 },
    pause: { from: [0, 9, 6.0001], at: [0, 0, 6], fov: 30, drift: 0 },
    row: { from: [0, 14, 4.0001], at: [0, 0, 4], fov: 30, drift: 0 },
  };

  constructor() {
    this.camera = new PerspectiveCamera(CAMERA.fov, this.aspect, NEAR, FAR);
  }

  resize(width: number, height: number): void {
    this.aspect = width / Math.max(1, height);
    this.camera.aspect = this.aspect;
    const { from, to } = CAMERA.tall;
    this.tall = clamp01((from - this.aspect) / (from - to));
    this.camera.updateProjectionMatrix();
  }

  /** Changes the framing. The first one is a cut, later ones glide, unless the camera is calm or asked for a `cut`. Returns the seconds it takes. */
  setShot(shot: Shot, cut = false): number {
    if (shot === this.shot) return 0;
    const short = (each: Shot): boolean => each === 'title' || each === 'pick' || each === 'pause';
    // In and out of a pause it hurries as well: somebody waits to go on.
    this.glide = (short(shot) && short(this.shot)) || shot === 'pause' || this.shot === 'pause' ? CAMERA.pickTime : CAMERA.glideTime;
    this.shot = shot;
    this.clock = 0;
    this.blend = this.started && !this.calm && !cut ? 0 : 1;
    this.from.position.copy(this.camera.position);
    this.from.turn.copy(this.camera.quaternion);
    this.from.fov = this.camera.fov;
    return this.blend < 1 ? this.glide : 0;
  }

  /** Small pushes that sell a dunk or a block. */
  react(events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'shot' && e.shot.kind === 'dunk' && !e.shot.blocked) this.bump(1);
      if (e.type === 'block') this.bump(0.45);
    }
  }

  bump(strength: number): void {
    if (this.calm) return;
    this.kick = Math.min(1.5, this.kick + strength);
  }

  /** Seconds until it stands where it wants to be. */
  get left(): number {
    return (1 - this.blend) * this.glide;
  }

  update(view: GameView, dt: number): void {
    // High above the town it looks farther: see arrival.ts.
    this.camera.near = NEAR;
    this.camera.far = FAR;
    this.clock += dt;
    this.follow(view, dt);
    if (this.shot === 'results') this.results(view);
    else if (this.shot !== 'play') this.fixed(this.framings[this.shot]);
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / this.glide);
      const k = smooth(this.blend);
      this.camera.position.lerpVectors(this.from.position, this.camera.position, k);
      // Not slerpQuaternions: it overwrites the turn it should end at when that is also its result.
      this.camera.quaternion.slerp(this.from.turn, 1 - k);
      this.camera.fov = lerp(this.from.fov, this.camera.fov, k);
    }
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** Narrow windows get a wider lens, so the court still fits side to side. */
  private lens(fov: number, sideFov: number): number {
    const wide = 2 * Math.atan(Math.tan((sideFov * Math.PI) / 360) / this.aspect);
    return clamp(Math.max(fov, (wide * 180) / Math.PI), fov, 84);
  }

  private fixed({ from, at, fov, drift }: Framing): void {
    this.stand(from[0], from[1], from[2], drift);
    look.set(at[0], at[1], at[2]);
    this.camera.lookAt(look);
    this.camera.fov = fov;
  }

  private results(view: GameView): void {
    const s = CAMERA.results;
    const winner = view.players[view.winner ?? 0];
    // Not through the fence after somebody who fetches the ball, and not around in circles with somebody on a lap.
    const { prize } = view;
    const distance = prize ? s.withBall.distance : s.distance;
    const tilt = prize ? lerp(s.withBall.tilt, s.withBall.tallTilt, this.tall) : s.tilt;
    const at = prize?.stage === 'show' ? prize.spot : winner;
    const x = prize ? clamp(at.x, -s.within[0], s.within[0]) : at.x;
    const z = prize ? clamp(at.z, s.within[1], s.within[2]) : at.z;
    // Angles along the ground: 0 looks toward the hoop, positive turns right.
    const block = Math.atan2(winner.id === 0 ? -TOWER.x : TOWER.x, z - TOWER.z);
    const ahead = block - s.blockSide * DEG;
    const toWinner = ahead + s.winnerSide * DEG;
    this.stand(
      x - Math.sin(toWinner) * distance,
      s.height,
      z + Math.cos(toWinner) * distance,
      s.drift,
    );
    // From the same spot, turned a little further to the winner on an upright phone.
    const facing = ahead + (s.winnerSide - s.tallWinnerSide) * DEG * this.tall;
    look.copy(this.camera.position);
    look.x += Math.sin(facing);
    look.y += Math.tan(tilt * DEG);
    look.z -= Math.cos(facing);
    this.camera.lookAt(look);
    this.camera.fov = this.lens(s.fov, s.sideFov);
  }

  /** Puts the camera somewhere, with the slow drift of someone holding it. */
  private stand(x: number, y: number, z: number, drift: number): void {
    const sway = this.calm ? 0 : drift;
    this.camera.position.set(
      x + Math.sin(this.clock * 0.23) * sway,
      y + Math.sin(this.clock * 0.31) * sway * 0.3,
      z,
    );
  }

  private follow(view: GameView, dt: number): void {
    const lead = view.players[view.offense];
    const reach = Math.hypot(lead.x, lead.z);
    const g = CAMERA.guarding;
    const guards = view.offense === 1 && view.phase !== 'over' ? 1 : 0;
    const wide = guards * (1 - this.tall);
    const crosses = view.round?.part === 'dribbling';
    const wantAngle = clamp(
      Math.atan2(lead.x, Math.max(lead.z, 1.5) + 3.5) * (crosses ? CAMERA.dribbling.turn : lerp(CAMERA.followTurn, g.turn, wide)),
      -CAMERA.maxTurn,
      CAMERA.maxTurn,
    );
    const wantBack = Math.max(CAMERA.minHoopDistance, reach + CAMERA.behind) + (crosses ? lerp(CAMERA.dribbling.back, CAMERA.round, this.tall) : view.round ? CAMERA.round : 0);
    const nearHoop = clamp01(1 - reach / 7);
    const share = lerp(CAMERA.lookAhead, CAMERA.lookAheadNear, nearHoop);
    if (view.offense !== this.leader) this.sinceSwap = 0;
    this.leader = view.offense;
    this.sinceSwap += dt;
    const { start, time } = CAMERA.swap;
    const rate = (7 / CAMERA.smoothTime) * lerp(start, 1, smooth(this.sinceSwap / time));
    const go = (spring: Spring, to: number, slower = 1): void => {
      if (this.started) spring.update(to, rate / slower, dt);
      else spring.reset(to);
    };
    go(this.angle, wantAngle, 1.5);
    go(this.back, wantBack, 1.2);
    go(this.sideways, lead.x * lerp(CAMERA.followSide, g.slide, wide) + guards * g.side);
    go(this.lookX, lead.x * (1 - share) + wide * g.side * g.pan * clamp01(1 + lead.x / g.fade));
    go(this.lookZ, lead.z * (1 - share));
    go(this.guarding, guards, g.slower);
    go(this.crossing, crosses ? 1 - this.tall : 0, g.slower);
    const dunks = view.phase !== 'over' && !this.calm && view.players.some((p) => p.shotKind === 'dunk' && p.airborne);
    this.closer.update(dunks ? CAMERA.dunkPush : 0, dunks ? CAMERA.dunkPace : CAMERA.dunkPace / 2, dt);
    this.started = true;

    this.camera.fov = this.lens(CAMERA.fov, lerp(CAMERA.sideFov, CAMERA.tall.sideFov, this.tall));
    this.camera.updateProjectionMatrix();
    this.place();
    // Back up while anything that matters is outside the safe part of the picture.
    const need = this.overflow(view);
    if (need > 0) this.extra.update(Math.min(CAMERA.maxExtra + this.closer.value, this.extra.value + need * 10), 22, dt);
    else this.extra.update(Math.max(0, this.extra.value - 0.12), 10, dt);
    this.kick *= Math.exp(-9 * dt);
    this.place();
  }

  private place(): void {
    const { camera } = this;
    const d = this.back.value - this.closer.value + this.extra.value;
    const g = CAMERA.guarding;
    const up = this.guarding.value;
    const x = Math.sin(this.angle.value) * d + this.sideways.value;
    const z = Math.cos(this.angle.value) * d;
    camera.position.set(x, lerp(lerp(CAMERA.height, CAMERA.dribbling.height, this.crossing.value), g.height, up) + this.extra.value * 0.3 - this.kick * CAMERA.dunkKick, z);
    const height = lerp(lerp(CAMERA.lookHeight, g.lookHeight, up), CAMERA.tall.lookHeight, this.tall);
    camera.lookAt(this.lookX.value, height - this.kick * CAMERA.dunkKick * 0.6, this.lookZ.value);
    camera.updateMatrixWorld();
    this.yaw = Math.atan2(x - this.lookX.value, z - this.lookZ.value);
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
      test(p.x, p.y + p.body.height + 0.08, p.z);
    }
    test(view.ball.x, Math.min(view.ball.y, 5), view.ball.z);
    test(0, 4, 0);
    return worst;
  }
}

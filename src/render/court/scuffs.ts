import { DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { Rng } from '../../sim/rng.ts';
import type { GameEvent } from '../../sim/types.ts';
import { clamp } from '../../sim/vec.ts';
import type { GameView } from '../view.ts';
import { floorPaint } from './floor-paint.ts';

const LONG = 512;
const WIDE = 192;
/** Most streaks on the court at once. Only a long practice gets there, and then the oldest one makes room. */
const POOL = 40;
const LIFT = 0.009;
const COVERS = 0.58;
/** Shortest and longest streak and its width over both feet, in meters. */
const LENGTH = [1.1, 2.6] as const;
const WIDTH = 1.2;
/** The feet scrape for so many seconds, or until the body hardly slides any more. */
const SCRAPES = 0.45;
const STILL = 0.35;

const UP = new Vector3(0, 1, 0);

/**
 * Where your crossover sent them the wrong way, their shoes scrape the paint off the court,
 * for as far as they slide. The streaks stay until the game is over.
 */
export class Scuffs {
  readonly mesh: InstancedMesh;
  private next = 0;
  private time = 0;
  private readonly now = { on: false, slot: 0, x: 0, z: 0, angle: 0, age: 0, side: 1 };
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly at = new Vector3();
  private readonly size = new Vector3();

  constructor() {
    const { material } = floorPaint(streaks());
    // As pale as the lines: that is the primer below the paint. Bare asphalt would look like one more shadow.
    material.opacity = COVERS;
    material.side = DoubleSide;
    const flat = new PlaneGeometry(1, 1);
    flat.rotateX(-Math.PI / 2);
    // It grows from the spot where it began.
    flat.translate(0.5, 0, 0);
    this.mesh = new InstancedMesh(flat, material, POOL);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    // Another game has begun, on fresh paint.
    if (view.time < this.time) {
      this.mesh.count = this.next = 0;
      this.now.on = false;
    }
    this.time = view.time;
    const { now } = this;
    const them = view.players[1];
    for (const e of events) {
      if (e.type !== 'stumble' || e.player !== 1 || e.cause !== 'crossover') continue;
      Object.assign(now, { on: true, slot: this.next % POOL, x: them.x, z: them.z, angle: Math.atan2(-them.vz, them.vx), age: 0, side: -now.side });
      this.next++;
      this.mesh.count = Math.min(POOL, this.next);
      this.lay(LENGTH[0] * 0.4);
    }
    if (!now.on) return;
    now.age += dt;
    const x = them.x - now.x;
    const z = them.z - now.z;
    const slid = Math.hypot(x, z);
    if (slid > 0.15) now.angle = Math.atan2(-z, x);
    const done = now.age > SCRAPES || (now.age > 0.15 && Math.hypot(them.vx, them.vz) < STILL);
    // The heels leave a little more than the body moves.
    this.lay(clamp(slid * 1.3 + 0.35, done ? LENGTH[0] : LENGTH[0] * 0.4, LENGTH[1]));
    now.on = !done;
  }

  private lay(length: number): void {
    const { slot, x, z, angle, side } = this.now;
    this.turn.setFromAxisAngle(UP, angle);
    this.matrix.compose(this.at.set(x, LIFT, z), this.turn, this.size.set(length, 1, WIDTH * side));
    this.mesh.setMatrixAt(slot, this.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Two shoes sliding to the right: a wide start where the sole grips, then thin scratches that run out one by one. */
function streaks(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = LONG;
  canvas.height = WIDE;
  const ink = canvas.getContext('2d')!;
  const rng = new Rng(9);
  ink.fillStyle = '#fff';
  for (const { from, to, y, bend } of [{ from: 14, to: 500, y: 50, bend: 16 }, { from: 90, to: 440, y: 142, bend: 9 }]) {
    for (let i = 0; i < 7; i++) {
      const off = ((i + 0.5) / 7 - 0.5) * 58;
      const start = from + rng.range(0, 34) + Math.abs(off) * 0.8;
      // The edge of the sole digs in longest.
      const end = start + (to - start) * (Math.abs(off) > 15 ? rng.range(0.75, 1) : rng.range(0.3, 0.8));
      const half = rng.range(3.2, 6.2);
      ink.globalAlpha = rng.range(0.6, 1);
      ink.beginPath();
      const up: [number, number][] = [];
      const down: [number, number][] = [];
      for (let k = 0; k <= 14; k++) {
        const t = k / 14;
        const x = start + (end - start) * t;
        const middle = y + off * (1 - t * 0.25) + bend * ((x - from) / (to - from)) ** 2;
        const thick = half * Math.min(1, t * 8 + 0.3) * (1 - t ** 3) * rng.range(0.6, 1.3);
        up.push([x, middle - thick]);
        down.unshift([x, middle + thick]);
      }
      for (const [x, z] of [...up, ...down]) ink.lineTo(x, z);
      ink.fill();
    }
  }
  return canvas;
}

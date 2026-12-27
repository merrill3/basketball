import type { BufferGeometry } from 'three';
import { Group, Mesh } from 'three';
import { Rng } from '../../sim/rng.ts';
import { clamp } from '../../sim/vec.ts';
import { cone, merge, place, solid } from '../lowpoly.ts';
import { bar, facets, hull } from './shapes.ts';
import type { GarageRow } from './small-buildings.ts';
import { roofAt } from './small-buildings.ts';

/** Bigger than any real cat, or nobody would see it from the court. */
const SIZE = 1.55;
/** Meters per second, and how far one step carries. */
const PACE = 0.55;
const STRIDE = 0.5;
/** Seconds it walks before it sits down, and how long it sits. */
const WALK: [number, number] = [5, 13];
const SIT: [number, number] = [5, 11];
const FUR = 0x2c2523;
const BIB = 0xb3a68f;
/** Where the hips and shoulders are, along the body, and their height. */
const HIP = -0.17;
const SHOULDER = 0.15;
const LEG = 0.2;

const approach = (value: number, goal: number, step: number): number => value + clamp(goal - value, -step, step);

/** The body points along +x. */
function body(): BufferGeometry {
  return merge([
    hull(
      [
        { at: 0.25, low: 0.02, high: 0.09, wideLow: 0.025, wideHigh: 0.03 },
        { at: 0.17, low: -0.05, high: 0.12, wideLow: 0.05, wideHigh: 0.045 },
        { at: -0.05, low: -0.045, high: 0.1, wideLow: 0.055, wideHigh: 0.05 },
        { at: -0.19, low: -0.07, high: 0.125, wideLow: 0.06, wideHigh: 0.05 },
        { at: -0.26, low: 0, high: 0.08, wideLow: 0.03, wideHigh: 0.03 },
      ],
      FUR,
      0.1,
    ),
    facets([[[0.215, -0.02, 0.05], [0.262, 0.02, 0.012], [0.262, 0.08, 0.012], [0.2, 0.08, 0.055]]], BIB),
  ]);
}

function head(): BufferGeometry {
  const ear = (z: number): BufferGeometry => cone(0.032, 0.085, 3, FUR, { x: -0.025, y: 0.09, z, rx: z * 6 });
  return merge([
    hull(
      [
        { at: 0.085, low: -0.03, high: 0.01, wideLow: 0.018, wideHigh: 0.02 },
        { at: 0.045, low: -0.045, high: 0.055, wideLow: 0.045, wideHigh: 0.04 },
        { at: -0.045, low: -0.04, high: 0.065, wideLow: 0.05, wideHigh: 0.05 },
        { at: -0.075, low: -0.02, high: 0.03, wideLow: 0.03, wideHigh: 0.03 },
      ],
      FUR,
      0.08,
    ),
    ear(-0.032),
    ear(0.032),
  ]);
}

/** Three bent pieces that end in a light tip. Grows from the origin, up and back. */
const tail = (): BufferGeometry =>
  merge([
    bar([0, 0, 0], [-0.1, 0.05, 0], 0.017, 4, FUR),
    bar([-0.1, 0.05, 0], [-0.14, 0.19, 0], 0.016, 4, FUR),
    bar([-0.14, 0.19, 0], [-0.1, 0.3, 0], 0.014, 4, FUR),
    bar([-0.1, 0.3, 0], [-0.075, 0.34, 0], 0.013, 4, BIB),
  ]);

const legShape = (): BufferGeometry =>
  merge([
    place(hull([{ at: 0, low: -0.026, high: 0.026, wideLow: 0.02, wideHigh: 0.02 }, { at: -LEG, low: -0.015, high: 0.015, wideLow: 0.014, wideHigh: 0.014 }], FUR), { rz: Math.PI / 2 }),
    hull([{ at: 0.045, low: -LEG, high: -LEG + 0.02, wideLow: 0.016, wideHigh: 0.014 }, { at: -0.015, low: -LEG, high: -LEG + 0.03, wideLow: 0.016, wideHigh: 0.014 }], BIB),
  ]);

/** The yard's cat on its evening round over the garage roofs. */
export class Cat {
  readonly group = new Group();
  private readonly trunk = new Group();
  private readonly head = new Mesh(head(), solid);
  private readonly tail = new Mesh(tail(), solid);
  private readonly legs: Mesh[] = [];
  private readonly row: GarageRow;
  private readonly rng = new Rng(61);
  private x: number;
  private heading = 1;
  /** From -1 to 1. It turns around in place, so this passes through 0. */
  private facing = 1;
  private sitting = 0;
  private sits = false;
  private wait = WALK[0];
  private stride = 0;
  private time = 0;

  constructor(row: GarageRow) {
    this.row = row;
    this.x = row.x + row.width * 0.7;
    this.head.position.set(0.27, 0.13, 0);
    this.tail.position.set(-0.24, 0.07, 0);
    this.trunk.add(new Mesh(body(), solid), this.head, this.tail);
    this.group.add(this.trunk);
    const shape = legShape();
    for (const [at, z] of [[SHOULDER, 0.035], [SHOULDER, -0.035], [HIP, 0.04], [HIP, -0.04]]) {
      const mesh = new Mesh(shape, solid);
      mesh.position.set(at, LEG, z);
      this.legs.push(mesh);
      this.group.add(mesh);
    }
    this.group.scale.setScalar(SIZE);
  }

  update(dt: number): void {
    this.time += dt;
    this.wait -= dt;
    if (this.wait <= 0) {
      this.sits = !this.sits;
      this.wait = this.rng.range(...(this.sits ? SIT : WALK));
    }
    const { row } = this;
    const west = row.x + 0.5;
    const east = row.x + row.count * row.width - 0.5;
    if (this.x > east) this.heading = -1;
    else if (this.x < west) this.heading = 1;
    this.facing = approach(this.facing, this.heading, dt * 2.4);
    this.sitting = approach(this.sitting, this.sits ? 1 : 0, dt * 1.8);
    // It goes where its nose points, so it slows down while it turns around.
    const walking = (1 - this.sitting) * Math.abs(this.facing);
    const step = PACE * walking * dt;
    this.x += step * Math.sign(this.facing);
    this.stride += (step / STRIDE) * Math.PI * 2;

    const y = roofAt(row, this.x);
    const slope = (roofAt(row, this.x + 0.25) - roofAt(row, this.x - 0.25)) / 0.5;
    this.group.position.set(this.x, y, row.z - 1.1);
    // It turns by way of the camera, so you see its face.
    this.group.rotation.set(0, -Math.acos(this.facing), Math.atan(slope) * this.facing * (1 - this.sitting));

    // Sitting: the rump goes down, the chest comes up and the front legs stay straight.
    const s = this.sitting;
    this.trunk.position.set(-0.06 * s, LEG + 0.03 - 0.085 * s + Math.abs(Math.sin(this.stride)) * 0.008 * walking, 0);
    this.trunk.rotation.z = 0.82 * s;
    this.head.rotation.z = -0.82 * s - 0.06 * walking;
    // It looks around while it sits: a long look, then another way.
    this.head.rotation.y = s * 0.9 * Math.tanh(4 * Math.sin(this.time * 0.55));
    this.tail.rotation.z = 1.15 * s + Math.sin(this.time * 1.3) * 0.12;
    this.tail.rotation.x = Math.sin(this.time * (1.1 + s)) * (0.2 + 0.25 * s);
    for (let i = 0; i < 4; i++) {
      // Opposite corners move together.
      const phase = this.stride + (i === 0 || i === 3 ? 0 : Math.PI);
      const hind = i > 1;
      const leg = this.legs[i];
      leg.rotation.z = Math.sin(phase) * 0.55 * walking + (hind ? 1.35 * s : 0);
      leg.position.y = LEG - (hind ? 0.15 * s : 0) + Math.max(0, Math.cos(phase)) * 0.025 * walking;
      leg.position.x = hind ? HIP - 0.02 * s : SHOULDER - 0.07 * s;
    }
  }
}

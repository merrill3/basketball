import type { BufferGeometry } from 'three';
import { DoubleSide, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import { Rng } from '../../sim/rng.ts';
import { facets } from './shapes.ts';

const COUNT = 6;
/** Bigger than life: a real swift would be three pixels wide. */
const SPAN = 1.05;
/** Meters per second, how far they fly past the picture on both sides, and seconds until they come back. */
const SPEED = 15;
const REACH = 95;
const AWAY: [number, number] = [9, 22];
/** Where they cross: height and depth, chosen anew for every pass. */
const HEIGHT: [number, number] = [15, 23];
const DEPTH: [number, number] = [-92, -70];
/** They beat their wings for this long, then glide for the rest of the round. Seconds. */
const BEAT = { round: 2.1, flap: 1.25, speed: 34 };

/** A thin sickle with a forked tail, wings raised. Flies along +x. */
const swift = (): BufferGeometry =>
  facets(
    [
      [[0.16, 0, 0], [-0.02, 0.05, 0.2], [-0.24, 0.16, 0.5], [-0.09, 0.03, 0.12], [-0.08, 0, 0]],
      [[0.16, 0, 0], [-0.08, 0, 0], [-0.09, 0.03, -0.12], [-0.24, 0.16, -0.5], [-0.02, 0.05, -0.2]],
      [[-0.06, 0, 0.025], [-0.06, 0, -0.025], [-0.34, 0, -0.05], [-0.22, 0, 0], [-0.34, 0, 0.05]],
    ],
    0x2b2322,
  );

/** A few swifts that chase each other across the evening, then stay away for a while. */
export class Swifts {
  readonly mesh = new InstancedMesh(swift(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), COUNT);
  private readonly rng = new Rng(47);
  private readonly bird = new Object3D();
  private readonly offset = Array.from({ length: COUNT }, (_, i) => ({
    along: -i * 4.2 + this.rng.range(-1.5, 1.5),
    up: this.rng.range(-2, 2),
    deep: this.rng.range(-5, 5),
    phase: this.rng.range(0, 6),
  }));
  /** How far the first one has flown. Below -REACH they are still away. */
  private along = -REACH - SPEED * 6;
  private way = 1;
  private height = HEIGHT[0];
  private depth = DEPTH[0];
  private time = 0;

  constructor() {
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  update(dt: number): void {
    this.time += dt;
    this.along += SPEED * dt;
    if (this.along > REACH + COUNT * 5) {
      this.along = -REACH - SPEED * this.rng.range(...AWAY);
      this.way = -this.way;
      this.height = this.rng.range(...HEIGHT);
      this.depth = this.rng.range(...DEPTH);
    }
    this.mesh.visible = this.along > -REACH;
    if (!this.mesh.visible) return;
    const { bird, time } = this;
    for (let i = 0; i < COUNT; i++) {
      const o = this.offset[i];
      // Each one swoops on its own around the common line.
      const a = time * 0.9 + o.phase;
      const along = this.along + o.along + Math.sin(a * 0.7) * 3;
      const swoop = Math.sin(a) * 2.2;
      bird.position.set(along * this.way, this.height + o.up + swoop, this.depth + o.deep + Math.cos(a * 0.8) * 4);
      const beat = (time + o.phase) % BEAT.round;
      const wing = beat < BEAT.flap ? Math.sin(beat * BEAT.speed) : 0.35;
      bird.rotation.set(Math.sin(a * 0.8) * 0.5, this.way > 0 ? 0 : Math.PI, Math.cos(a) * 0.13);
      bird.scale.set(SPAN, SPAN * wing, SPAN);
      bird.updateMatrix();
      this.mesh.setMatrixAt(i, bird.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

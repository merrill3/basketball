import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, MeshLambertMaterial, Sphere, Vector3 } from 'three';
import type { Matrix4 } from 'three';
import { HOOP } from '../../config.ts';
import type { GameEvent } from '../../sim/types.ts';
import { PALETTE } from '../palette.ts';
import type { BallView } from '../view.ts';
import { AROUND, KNOTS, NetCloth } from './net-cloth.ts';

/** Thickness of the cord and of its knots. */
const CORD = 0.0062;
const KNOT = 0.0125;
/** The net snaps once the middle of the ball is this far below its last row. */
const LET_GO = 0.05;

const BOTTOM = HOOP.rimHeight - HOOP.netLength;

/** Corners of an eight-sided knot, and its faces. */
const KNOT_CORNERS = [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1];
const KNOT_FACES = [0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 4, 3, 0, 1, 3, 4, 5, 3, 1, 0, 3, 5];

/** Draws the net: a three-sided cord between every two joined knots. */
export class Net {
  readonly mesh: Mesh;
  private readonly cloth: NetCloth;
  private readonly corners: BufferAttribute;
  /** How fast the ball came in, while it is on its way through. */
  private entry = 0;

  constructor(ring: Matrix4) {
    this.cloth = new NetCloth(ring);
    const cords = this.cloth.cords.length / 2;
    const loose = KNOTS - AROUND;
    this.corners = new BufferAttribute(new Float32Array((cords * 6 + loose * 6) * 3), 3);
    this.corners.setUsage(DynamicDrawUsage);
    const faces: number[] = [];
    for (let i = 0; i < cords; i++) {
      for (let s = 0; s < 3; s++) {
        const a = i * 6 + s;
        const b = i * 6 + ((s + 1) % 3);
        faces.push(a, b, b + 3, a, b + 3, a + 3);
      }
    }
    for (let i = 0; i < loose; i++) faces.push(...KNOT_FACES.map((k) => cords * 6 + i * 6 + k));
    const g = new BufferGeometry();
    g.setAttribute('position', this.corners);
    g.setIndex(faces);
    // It never leaves this ball of space, so the culling test needs no updates.
    g.boundingSphere = new Sphere(new Vector3(0, HOOP.rimHeight - 0.2, 0), 0.7);
    this.mesh = new Mesh(g, new MeshLambertMaterial({ color: PALETTE.net, flatShading: true }));
    this.draw();
  }

  /** `ringMoves` wakes the net up when only the ring shakes. `dt` is game time. */
  update(ball: BallView, events: readonly GameEvent[], ring: Matrix4, ringMoves: boolean, dt: number): void {
    for (const e of events) if (e.type === 'net') this.entry = e.speed;
    if (this.entry > 0 && !ball.inNet) {
      if (ball.y < BOTTOM - LET_GO) {
        this.cloth.snap(this.entry);
        this.entry = 0;
      } else if (ball.y > HOOP.rimHeight) {
        this.entry = 0;
      }
    }
    if (this.cloth.update(dt, ring, ringMoves, ball)) this.draw();
  }

  private draw(): void {
    const { at, cords } = this.cloth;
    const out = this.corners.array;
    let o = 0;
    for (let k = 0; k < cords.length; k += 2) {
      const a = cords[k] * 3;
      const b = cords[k + 1] * 3;
      const dx = at[b] - at[a];
      const dy = at[b + 1] - at[a + 1];
      const dz = at[b + 2] - at[a + 2];
      // One edge of the cord faces away from the middle of the net.
      const mx = at[a] + at[b];
      const mz = at[a + 2] + at[b + 2];
      let ux = dy * mz;
      let uy = dz * mx - dx * mz;
      let uz = -dy * mx;
      const u = CORD / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1);
      ux *= u;
      uy *= u;
      uz *= u;
      const d = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
      const wx = (uy * dz - uz * dy) * d;
      const wy = (uz * dx - ux * dz) * d;
      const wz = (ux * dy - uy * dx) * d;
      // Three corners around the upper knot, then three around the lower one.
      for (let c = 0; c < 6; c++) {
        const end = c < 3 ? a : b;
        const outward = c % 3 === 0 ? 1 : -0.5;
        const across = c % 3 === 0 ? 0 : c % 3 === 1 ? 0.866 : -0.866;
        out[o++] = at[end] + wx * outward + ux * across;
        out[o++] = at[end + 1] + wy * outward + uy * across;
        out[o++] = at[end + 2] + wz * outward + uz * across;
      }
    }
    for (let i = AROUND * 3; i < at.length; i += 3) {
      for (let c = 0; c < KNOT_CORNERS.length; c++) out[o++] = at[i + (c % 3)] + KNOT_CORNERS[c] * KNOT;
    }
    this.corners.needsUpdate = true;
  }
}

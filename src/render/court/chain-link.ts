import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, Vector3, Vector4 } from 'three';
import { FENCE } from '../../sim/court.ts';
import type { GameEvent } from '../../sim/types.ts';
import { clamp01, lerp } from '../../sim/vec.ts';
import { PALETTE } from '../palette.ts';
import type { Panel } from './fence.ts';
import { GATE, gateTurn, panels } from './fence.ts';

/** Distance between two wires, their thickness, and how much of what lies behind they hide. */
const WEAVE = 0.112;
const WIRE = 0.0095;
const STRENGTH = 0.62;
/** Each wire is spread over this many pixels at least, so the mesh melts into an even veil far away. */
const SOFTNESS = 1.7;
/** Wires going down to the right catch less light than the ones going up. */
const SECOND_WIRE = 0.72;

/** The mesh ends this far above the ground. */
const LOWEST = 0.06;
/** Size of its flat pieces, and of the small ones where it is rolled up. */
const PIECE = 0.45;
const SMALL_PIECE = 0.13;

/** Where children crawl under, the lower edge is rolled up: spot along the back fence, half width, height. */
const CRAWL = { x: -7.75, width: 0.6, height: 0.7 };
/** How tightly it is rolled, in radians per meter. */
const ROLL = 4.6;
/** Where many balls and backs have pushed the back fence out: x, height, half width, depth. */
const BULGES: readonly [number, number, number, number][] = [
  [-1.9, 1.5, 0.75, 0.2],
  [2.3, 0.95, 0.6, 0.17],
  [-5.2, 2.9, 0.6, 0.13],
];

/** How far the mesh swings when a ball hits it, per meter per second, and at most. */
const SWING = 0.028;
const SWING_MOST = 0.3;
/** Swings per second, how fast they die out, and when the mesh is quiet again. */
const SWING_BEATS = 3.8;
const SWING_LOSS = 4.4;
const SWING_TIME = 1.4;

/** The wire between the posts: thin, half see-through, and never a flicker, however far away. */
export class ChainLink {
  readonly mesh: Mesh;
  /** Where the last ball hit, and how far the mesh stands out there right now. */
  private readonly hit = { value: new Vector4(0, 0, 0, 0) };
  private force = 0;
  private clock = SWING_TIME;

  constructor() {
    this.mesh = new Mesh(new Sheets().build(), wireMaterial(this.hit));
  }

  /** `dt` is game time. */
  update(events: readonly GameEvent[], dt: number): void {
    for (const e of events) {
      if (e.type !== 'bounce' || e.surface !== 'fence') continue;
      this.hit.value.set(e.x, e.y, e.z, 0);
      this.force = Math.min(SWING_MOST, e.speed * SWING);
      this.clock = 0;
    }
    if (this.clock >= SWING_TIME) return;
    this.clock += dt;
    const t = this.clock;
    this.hit.value.w = t < SWING_TIME ? this.force * Math.exp(-SWING_LOSS * t) * Math.cos(t * SWING_BEATS * Math.PI * 2) : 0;
  }
}

/** All the wire in one shape. Its pattern is measured in meters along the fence and up. */
class Sheets {
  private readonly position: number[] = [];
  private readonly weave: number[] = [];
  private readonly color: number[] = [];
  private readonly wire = new Color(PALETTE.metal).lerp(new Color(PALETTE.lineWear), 0.42);

  build(): BufferGeometry {
    for (const p of panels()) {
      const width = p.from.distanceTo(p.to);
      const gate = p.hasGate ? GATE.width / width : 0;
      if (p.hasGate) this.hang(p, 0, gate, GATE.height + 0.05, Infinity, PIECE);
      const rolled = p.outward.z !== 0 && Math.abs((p.from.x + p.to.x) / 2 - CRAWL.x) < width / 2;
      const seam = rolled ? CRAWL.height * 1.3 : LOWEST;
      if (rolled) this.hang(p, 0, 1, LOWEST, seam, SMALL_PIECE);
      this.hang(p, gate, 1, seam, Infinity, PIECE);
    }
    const turn = gateTurn();
    const w = GATE.width - 0.1;
    const h = GATE.height - 0.14;
    this.sheet(3, 5, (u, v, out) => out.set(0.05 + u * w, 0.12 + v * h, 0).applyMatrix4(turn), (u, v) => [u * w, v * h]);

    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('weave', new BufferAttribute(new Float32Array(this.weave), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.color), 3));
    return g;
  }

  /** Covers part of a panel, from one share of its width to another, up to a height or to the rail. */
  private hang(p: Panel, left: number, right: number, low: number, high: number, piece: number): void {
    const width = p.from.distanceTo(p.to);
    const share = (u: number): number => lerp(left, right, u);
    const height = (u: number, v: number): number => lerp(low, Math.min(high, p.top(share(u))), v);
    const along = p.outward.z ? p.from.x : p.from.z;
    this.sheet(
      Math.ceil((width * (right - left)) / piece),
      Math.ceil(height(0, 1) / piece),
      (u, v, out) => bend(out.lerpVectors(p.from, p.to, share(u)).setY(height(u, v)), p.outward),
      (u, v) => [along + width * share(u), height(u, v)],
    );
  }

  private sheet(
    cols: number,
    rows: number,
    place: (u: number, v: number, out: Vector3) => Vector3,
    fabric: (u: number, v: number) => [number, number],
  ): void {
    const p = new Vector3();
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
          const u = (i + a) / cols;
          const v = (j + b) / rows;
          place(u, v, p);
          this.position.push(p.x, p.y, p.z);
          this.weave.push(...fabric(u, v));
          // The lamp stands on the left, so the wire there catches more light.
          const light = 0.62 + 0.5 * clamp01((6 - p.x) / 15);
          this.color.push(this.wire.r * light, this.wire.g * light, this.wire.b * light);
        }
      }
    }
  }
}

/** Pushes a spot of the flat back fence to where the years have bent it. */
function bend(p: Vector3, outward: Vector3): Vector3 {
  if (outward.z === 0) return p;
  let out = 0;
  for (const [x, y, size, depth] of BULGES) out += depth * Math.exp(-(((p.x - x) ** 2 + (p.y - y) ** 2) / size ** 2));
  const fold = LOWEST + CRAWL.height * Math.exp(-(((p.x - CRAWL.x) / CRAWL.width) ** 2));
  const below = fold - p.y;
  if (below > 0) {
    // From the fold on down, the wire follows a circle out and up.
    p.y = fold - Math.sin(below * ROLL) / ROLL;
    out += (1 - Math.cos(below * ROLL)) / ROLL;
  }
  return p.addScaledVector(outward, out);
}

const n = (v: number): string => v.toFixed(5);

function wireMaterial(hit: { value: Vector4 }): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.hit = hit;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 weave;\nvarying vec2 vWeave;\nuniform vec4 hit;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vWeave = weave;
        // Away from the court, most at the spot that was hit.
        vec3 off = position - hit.xyz;
        vec2 outward = abs(hit.x) > ${n(FENCE.x - 0.3)} ? vec2(sign(hit.x), 0.0) : vec2(0.0, sign(hit.z));
        transformed.xz += outward * hit.w * exp(-dot(off, off) / 0.7);
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec2 vWeave;

        // How much wire lies between the start of the fence and this spot.
        vec2 wireUntil(vec2 s) {
          return floor(s / ${n(WEAVE)}) * ${n(WIRE)} + min(mod(s, ${n(WEAVE)}), ${n(WIRE)});
        }
        `,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        // Both directions of wire at once: x goes up to the left, y up to the right.
        vec2 slant = vec2(vWeave.x + vWeave.y, vWeave.x - vWeave.y) * 0.70711 + 40.0;
        vec2 px = max((abs(dFdx(slant)) + abs(dFdy(slant))) * ${n(SOFTNESS)}, 0.0005);
        // Share of this pixel covered by wire. Far away it settles at the average.
        vec2 covered = (wireUntil(slant + 0.5 * px) - wireUntil(slant - 0.5 * px)) / px;
        float open = (1.0 - covered.x) * (1.0 - covered.y);
        diffuseColor.rgb *= mix(1.0, ${n(SECOND_WIRE)}, covered.y / max(covered.x + covered.y, 0.0001));
        diffuseColor.a = (1.0 - open) * ${n(STRENGTH)};
        `,
      );
  };
  return material;
}

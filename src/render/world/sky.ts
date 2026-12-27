import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial } from 'three';
import { Rng } from '../../sim/rng.ts';
import { PALETTE } from '../palette.ts';

/** Distance to the painted sky. The camera sees 600 m far. */
const RADIUS = 560;
/** The middle of the glow, in degrees: right of straight ahead, and above the horizon. */
const GLOW_AT = { turn: 1.5, up: -2.5 };
/** The glow lies flat: this many times wider than high. */
const STRETCH = 3.3;
/** Where one band of sky ends and the next begins, in degrees from the glow. The steps grow like a rhythm. */
const RINGS = [0, 3.4, 5.6, 8.2, 11.4, 15.2, 20, 26, 34, 45, 60, 92];
/** Corners per half turn. Few, so the edges of the bands stay long and straight. */
const CORNERS = 11;
/** Colors by distance from the glow, in degrees. */
const RAMP: [number, number][] = [
  [0, PALETTE.skyGlow],
  [4.5, PALETTE.skyGlow],
  [9.5, PALETTE.skyLow],
  [16, PALETTE.skyMid],
  [27, PALETTE.skyHigh],
  [48, PALETTE.skyTop],
];
/** Clouds drift this far to each side, in radians, and take this many seconds for a full round. */
const DRIFT = { reach: 0.05, round: 900 };

const low = new Color();
const high = new Color();

/** Color of the sky at a spot, both angles in degrees. */
function skyAt(turn: number, up: number, out: Color): Color {
  const at = Math.hypot((turn - GLOW_AT.turn) / STRETCH, up - GLOW_AT.up);
  let i = 1;
  while (i < RAMP.length - 1 && at > RAMP[i][0]) i++;
  const [from, a] = RAMP[i - 1];
  const [to, b] = RAMP[i];
  low.set(a);
  high.set(b);
  return out.lerpColors(low, high, Math.min(1, Math.max(0, (at - from) / (to - from))));
}

type Spot = readonly [turn: number, up: number];

/** Paints flat faces on the inside of a huge ball around the yard. */
class Canvas {
  private readonly position: number[] = [];
  private readonly colors: number[] = [];

  face(radius: number, color: Color, ...loop: Spot[]): void {
    for (let i = 1; i + 1 < loop.length; i++) {
      for (const [turn, up] of [loop[0], loop[i], loop[i + 1]]) {
        const a = (turn * Math.PI) / 180;
        const e = (up * Math.PI) / 180;
        this.position.push(Math.sin(a) * Math.cos(e) * radius, Math.sin(e) * radius, -Math.cos(a) * Math.cos(e) * radius);
        this.colors.push(color.r, color.g, color.b);
      }
    }
  }

  mesh(): Mesh {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    const mesh = new Mesh(g, paint);
    // Last of all solid things, so only the pixels that stay visible are painted.
    mesh.renderOrder = 1;
    mesh.frustumCulled = false;
    return mesh;
  }
}

const paint = new MeshBasicMaterial({ vertexColors: true, fog: false, side: DoubleSide });

/** Broad facets in bands around the glow. */
function dome(canvas: Canvas): void {
  const rng = new Rng(11);
  const rings = RINGS.map((r, k) =>
    Array.from({ length: CORNERS + 1 }, (_, i): Spot => {
      const end = i === 0 || i === CORNERS;
      const shift = end ? 0 : rng.range(-0.28, 0.28) + (k % 2) * 0.5;
      const u = (Math.PI * (i + shift)) / (CORNERS + (k % 2) * 0.5);
      const wide = r * (1 + rng.range(-0.05, 0.05));
      return [GLOW_AT.turn + Math.cos(u) * wide * STRETCH, GLOW_AT.up + Math.sin(u) * wide];
    }),
  );
  const c = new Color();
  const face = (...p: [Spot, Spot, Spot]): void => {
    skyAt((p[0][0] + p[1][0] + p[2][0]) / 3, (p[0][1] + p[1][1] + p[2][1]) / 3, c);
    canvas.face(RADIUS, c.multiplyScalar(rng.range(0.965, 1.035)), ...p);
  };
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < CORNERS; i++) {
      if (k > 0) face(rings[k][i], rings[k + 1][i], rings[k][i + 1]);
      face(rings[k + 1][i], rings[k + 1][i + 1], rings[k][i + 1]);
    }
  }
}

/** Long thin clouds: from, to, height, thickness, and how much of the glow their undersides catch. */
const CLOUDS: [number, number, number, number, number][] = [
  [-27, 7, 9.3, 0.95, 0.5],
  [-9, 13, 6.6, 0.42, 0.75],
  [9, 33, 7.9, 0.75, 0.55],
  [-52, -16, 13.6, 1.5, 0.3],
  [14, 58, 14.6, 1.7, 0.28],
  [-14, 17, 17.6, 1.1, 0.22],
  [-66, -38, 7.4, 0.9, 0.35],
  [40, 70, 8.4, 0.8, 0.35],
];

function clouds(canvas: Canvas): void {
  const rng = new Rng(29);
  const body = new Color();
  const belly = new Color();
  const dark = new Color(PALETTE.skyHigh);
  const lit = new Color(PALETTE.skyGlow);
  for (const [from, to, up, thick, glow] of CLOUDS) {
    const n = 7;
    const top: Spot[] = [];
    const waist: Spot[] = [];
    const bottom: Spot[] = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const turn = from + (to - from) * k + (i > 0 && i < n ? rng.range(-0.04, 0.04) * (to - from) : 0);
      // Thickest a third of the way in, drawn out to a point on both ends.
      const full = Math.sin(Math.PI * k ** 0.75) ** 0.8;
      const line = up + (k - 0.5) * thick * 0.7;
      top.push([turn, line + thick * full * rng.range(0.55, 1)]);
      waist.push([turn, line + thick * full * 0.1]);
      bottom.push([turn, line - thick * full * rng.range(0.16, 0.3)]);
    }
    for (let i = 0; i < n; i++) {
      skyAt(waist[i][0], waist[i][1], body).lerp(dark, 0.34).multiplyScalar(rng.range(0.96, 1.04));
      canvas.face(RADIUS - 20, body, waist[i], waist[i + 1], top[i + 1], top[i]);
      skyAt(waist[i][0], waist[i][1], belly).lerp(lit, glow).multiplyScalar(rng.range(0.98, 1.03));
      canvas.face(RADIUS - 20, belly, bottom[i], bottom[i + 1], waist[i + 1], waist[i]);
    }
  }
}

/**
 * The rest of the city, far off in the haze. Each entry is where it stands, how
 * wide and how high it is, in degrees.
 */
const FAR: [number, number, number][] = [
  [-64, 9, 3.4], [-52, 5, 4.6], [-45, 7, 2.9], [-36, 4, 4.4], [-30.5, 6, 3], [-23, 5, 3.7], [-10.5, 3.4, 3.1], [-6.6, 4.4, 2.3], [-1, 6.5, 2.7],
  [6.4, 3, 3.3], [9.6, 4, 2.4], [22, 5, 3.5], [28, 6, 2.8], [35, 3.6, 4.7], [40, 7, 3.1], [49, 5, 4.2], [57, 9, 3],
];
const NEARER: [number, number, number][] = [
  [-58, 10, 2.5], [-41, 7, 2.2], [-27, 6, 2.3], [-14, 3.6, 2.2], [-3.4, 3.2, 1.6], [2.6, 5, 1.9], [12.4, 3.4, 2.3], [24.5, 6, 2.1], [37, 8, 2.4], [52, 9, 2.2],
];

function skyline(canvas: Canvas): void {
  const rng = new Rng(41);
  const c = new Color();
  const base = new Color();
  const dusk = new Color(PALETTE.skyHigh);
  const haze = new Color(PALETTE.haze);
  const layer = (list: typeof FAR, radius: number, depth: number): void => {
    for (const [turn, wide, tall] of list) {
      const l = turn - wide / 2;
      const r = turn + wide / 2;
      skyAt(turn, 1.5, c).lerp(dusk, depth);
      base.copy(c).lerp(haze, 0.55);
      canvas.face(radius, base, [l, -2], [r, -2], [r, tall * 0.4], [l, tall * 0.5]);
      canvas.face(radius, c, [l, tall * 0.5], [r, tall * 0.4], [r, tall], [l, tall]);
      if (rng.chance(0.6)) {
        const s = l + wide * rng.range(0.15, 0.7);
        canvas.face(radius, c, [s, tall], [s + wide * 0.16, tall], [s + wide * 0.16, tall + 0.3], [s, tall + 0.3]);
      }
    }
  };
  layer(FAR, RADIUS - 40, 0.2);
  // Two chimneys of the heating plant and the television mast.
  skyAt(9, 3, c).lerp(dusk, 0.26);
  canvas.face(RADIUS - 50, c, [8.3, 0], [8.9, 0], [8.75, 5.1], [8.42, 5.1]);
  canvas.face(RADIUS - 50, c, [9.6, 0], [10.15, 0], [10.02, 4.5], [9.72, 4.5]);
  canvas.face(RADIUS - 50, c, [-9.1, 0], [-8, 0], [-8.45, 4.2], [-8.65, 4.2]);
  canvas.face(RADIUS - 50, c, [-8.65, 4.2], [-8.45, 4.2], [-8.52, 6.6], [-8.58, 6.6]);
  layer(NEARER, RADIUS - 60, 0.38);
}

/** The evening sky with its clouds and the far city. */
export class Sky {
  readonly backdrop: Mesh;
  readonly clouds: Mesh;
  private time = 0;

  constructor() {
    const back = new Canvas();
    dome(back);
    skyline(back);
    this.backdrop = back.mesh();
    const front = new Canvas();
    clouds(front);
    this.clouds = front.mesh();
  }

  update(dt: number): void {
    this.time += dt;
    this.clouds.rotation.y = Math.sin((this.time / DRIFT.round) * Math.PI * 2) * DRIFT.reach;
  }
}

import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, ShaderMaterial, UniformsLib, Vector3 } from 'three';
import { Rng } from '../../sim/rng.ts';
import type { Mood } from '../daylight/moods.ts';
import { HEIGHTS } from '../daylight/moods.ts';
import { sun } from '../daylight/sunlit.ts';

const RADIUS = 560;
/** Edges between the bands of sky, in degrees. */
const BANDS = [-5, 0.9, 2.3, 4, 6.1, 8.7, 11.9, 16, 21.5, 29, 39, 52, 68, 90];
const AROUND = 30;

const lo = new Color();
const hi = new Color();
function rampAt(sky: readonly number[], up: number, out: Color): Color {
  let i = 1;
  while (i < HEIGHTS.length - 1 && up > HEIGHTS[i]) i++;
  const k = Math.min(1, Math.max(0, (up - HEIGHTS[i - 1]) / (HEIGHTS[i] - HEIGHTS[i - 1])));
  return out.lerpColors(lo.set(sky[i - 1]), hi.set(sky[i]), k);
}

type Spot = readonly [turn: number, up: number];
/** What a face shows: the sky at this height, mixed with the color of the city or of a star. */
interface Tint { up: number; k: number; city?: number; star?: number }

const at = (turn: number, up: number, radius: number): [number, number, number] => {
  const a = (turn * Math.PI) / 180;
  const e = (up * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e) * radius, Math.sin(e) * radius, -Math.cos(a) * Math.cos(e) * radius];
};

/** The far city: where, how wide and how high, in degrees. */
const FAR: [number, number, number][] = [
  [-64, 9, 3.4], [-52, 5, 4.6], [-45, 7, 2.9], [-36, 4, 4.4], [-30.5, 6, 3], [-23, 5, 3.7], [-10.5, 3.4, 3.1], [-6.6, 4.4, 2.3], [-1, 6.5, 2.7],
  [6.4, 3, 3.3], [9.6, 4, 2.4], [22, 5, 3.5], [28, 6, 2.8], [35, 3.6, 4.7], [40, 7, 3.1], [49, 5, 4.2], [57, 9, 3],
];
/** Clouds: turn, height and distance of the middle, half the width, how many heaps, how high they pile. */
const CLOUDS: [number, number, number, number, number, number][] = [[-24, 11.5, 460, 70, 9, 15], [15.5, 9.4, 470, 52, 7, 12], [38, 8.2, 460, 70, 8, 27], [-46, 9, 460, 66, 8, 28], [-4, 13.5, 420, 40, 6, 13], [27, 17, 420, 46, 6, 15], [-72, 12, 420, 60, 7, 24], [70, 12, 420, 60, 7, 24], [5, 33, 350, 40, 6, 11]];

/** Sky, clouds, far city, stars and moon. The shapes stay, the light colors them. */
export class Sky {
  readonly group = new Group();
  readonly backdrop: Mesh;
  readonly clouds: Mesh;
  private readonly moon: Mesh;
  private readonly tints: Tint[] = [];
  private readonly shades: number[] = [];
  private time = 0;

  constructor() {
    const rng = new Rng(11);
    const position: number[] = [];
    const face = (radius: number, tint: Tint, shade: number, ...loop: Spot[]): void => {
      for (let i = 1; i + 1 < loop.length; i++) {
        for (const [turn, up] of [loop[0], loop[i], loop[i + 1]]) position.push(...at(turn, up, radius));
        this.tints.push(tint);
        this.shades.push(shade);
      }
    };
    const rows = BANDS.map((up, k) => {
      const room = k === 0 || k === BANDS.length - 1 ? 0 : Math.min(up - BANDS[k - 1], BANDS[k + 1] - up) * 0.3;
      return Array.from({ length: AROUND }, (_, i): Spot => [((i + (k % 2) * 0.5 + rng.range(-0.24, 0.24)) / AROUND) * 360, up + rng.range(-room, room)]);
    });
    for (let k = 0; k + 1 < rows.length; k++) {
      for (let i = 0; i < AROUND; i++) {
        const next = (row: Spot[], j: number): Spot => (j < AROUND ? row[j] : [row[0][0] + 360, row[0][1]]);
        const quad = [next(rows[k], i), next(rows[k], i + 1), next(rows[k + 1], i + 1), next(rows[k + 1], i)];
        face(RADIUS, { up: (BANDS[k] + BANDS[k + 1]) / 2 + rng.range(-0.12, 0.12) * (BANDS[k + 1] - BANDS[k]), k: 0 }, rng.range(0.985, 1.015), ...quad);
      }
    }
    const layer = (list: typeof FAR, radius: number, depth: number): void => {
      for (const [turn, wide, tall] of list) {
        const l = turn - wide / 2;
        const r = turn + wide / 2;
        const tone = rng.range(0.94, 1.05);
        face(radius, { up: 1.5, k: depth * 0.55, city: 1 }, tone, [l, -2], [r, -2], [r, tall * 0.35], [l, tall * 0.35]);
        face(radius, { up: 1.5, k: depth, city: 1 }, tone, [l, tall * 0.35], [r, tall * 0.35], [r, tall], [l, tall]);
        // The side away from the sun.
        face(radius - 1, { up: 1.5, k: depth, city: 1 }, tone * 0.86, [r - wide * 0.24, -2], [r, -2], [r, tall], [r - wide * 0.24, tall]);
      }
    };
    // Well in front of the sky, whose flat pieces sag inward.
    layer(FAR, RADIUS - 20, 0.42);
    for (let i = 0; i < 90; i++) {
      const turn = rng.range(-180, 180);
      const up = 6 + 80 * rng.next() ** 1.4;
      const s = rng.range(0.07, 0.16);
      const w = s / Math.cos((up * Math.PI) / 180);
      face(RADIUS - 20, { up, k: rng.range(0.4, 1), star: 1 }, 1, [turn - w, up], [turn, up - s], [turn + w, up], [turn, up + s]);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(position.length), 3));
    this.backdrop = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, fog: false, side: DoubleSide }));
    this.backdrop.renderOrder = 1;
    this.backdrop.frustumCulled = false;

    // A round moon with two flat seas.
    const disc: number[] = [];
    const tone: number[] = [];
    const round = (x: number, y: number, r: number, n: number, k: number, lift: number): void => {
      for (let i = 0; i < n; i++) {
        const [p, q] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
        disc.push(x, y, lift, x + Math.cos(p) * r, y + Math.sin(p) * r, lift, x + Math.cos(q) * r, y + Math.sin(q) * r, lift);
        const v = k * rng.range(0.985, 1.01);
        for (let j = 0; j < 9; j++) tone.push(v);
      }
    };
    round(0, 0, 16, 18, 1, 0);
    round(-4, 5, 4.6, 7, 0.88, 0.5);
    round(4.6, -1.5, 5.4, 8, 0.9, 0.5);
    round(-3, -6.4, 2.6, 6, 0.92, 0.5);
    const mg = new BufferGeometry();
    mg.setAttribute('position', new BufferAttribute(new Float32Array(disc), 3));
    mg.setAttribute('color', new BufferAttribute(new Float32Array(tone), 3));
    this.moon = new Mesh(mg, new MeshBasicMaterial({ vertexColors: true, fog: false }));
    this.moon.renderOrder = 0;
    this.clouds = new Mesh(heaps(), cloudMaterial());
    this.clouds.frustumCulled = false;
    this.clouds.renderOrder = 0;
    this.group.add(this.backdrop, this.clouds, this.moon);
  }

  show(m: Mood): void {
    const color = this.backdrop.geometry.getAttribute('color') as BufferAttribute;
    const c = new Color();
    const other = new Color();
    this.tints.forEach((t, i) => {
      rampAt(m.sky, Math.max(0, t.up), c);
      if (t.city) c.lerp(other.set(m.city), t.k);
      if (t.star) c.lerp(other.set(0xfff6e4), t.k * m.stars);
      c.multiplyScalar(this.shades[i]);
      for (let j = 0; j < 3; j++) color.setXYZ(i * 3 + j, c.r, c.g, c.b);
    });
    color.needsUpdate = true;
    // It rises in the gap between the towers, a little to the right of the board.
    this.moon.position.set(...at(8.4 + m.moonUp * 0.16, m.moonUp, 500));
    this.moon.lookAt(0, 2, 8);
    this.moon.visible = m.moonUp > -2.5;
    (this.moon.material as MeshBasicMaterial).color.set(m.moon);
    (this.clouds.material as ShaderMaterial).uniforms.haze.value.set(m.sky[1]);
  }

  update(dt: number): void {
    this.time += dt;
    this.clouds.rotation.y = Math.sin(this.time / 143) * 0.05;
  }
}

function join(list: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(list), 3));
  return g;
}

const v = new Vector3();
/** One heap of a cloud: a rough ball, cut flat below. */
function heap(out: number[], x: number, y: number, z: number, wide: number, tall: number, floor: number, rng: Rng): void {
  const ball = new IcosahedronGeometry(1, 1);
  const p = ball.getAttribute('position');
  const seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    let k = seen.get(key);
    if (k === undefined) seen.set(key, (k = rng.range(0.93, 1.07)));
    out.push(x + v.x * wide * k, Math.max(floor, y + v.y * tall * k), z + v.z * wide * 0.8 * k);
  }
}

function heaps(): BufferGeometry {
  const rng = new Rng(29);
  const out: number[] = [];
  for (const [turn, up, away, wide, count, tall] of CLOUDS) {
    const [mx, my, mz] = at(turn, up, away);
    const [sx, sz] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    for (let i = 0; i < count; i++) {
      const k = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const size = wide * (0.42 - 0.2 * Math.abs(k)) * rng.range(0.82, 1.2);
      const off = k * wide + rng.range(-0.06, 0.06) * wide;
      const depth = rng.range(-0.25, 0.25) * wide;
      heap(out, mx + sx * off + sz * depth, my + tall * rng.range(0.1, 0.5) * (1 - Math.abs(k)), mz + sz * off - sx * depth, size, tall * (1.05 - 0.55 * Math.abs(k)) * rng.range(0.7, 1.15), my - 2, rng);
    }
  }
  return join(out);
}

/** Two tones and a soft step between them: the side toward the sun, and the rest. */
function cloudMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...UniformsLib.fog, sunAt: sun.at, lit: sun.lit, shade: sun.shade, haze: { value: new Color() } },
    side: DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vPlace;
      varying float vUp;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vPlace = world.xyz;
        vUp = normalize(abs(world.xyz)).y;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 sunAt; uniform vec3 lit; uniform vec3 shade; uniform vec3 haze;
      varying vec3 vPlace;
      varying float vUp;
      void main() {
        vec3 n = normalize(cross(dFdx(vPlace), dFdy(vPlace)));
        vec3 view = normalize(cameraPosition - vPlace);
        if (dot(n, view) < 0.0) n = -n;
        float k = smoothstep(-0.45, 0.8, dot(n, sunAt));
        // Bellies are darker than flanks.
        vec3 c = mix(shade * (0.9 + 0.2 * smoothstep(-1.0, 0.6, n.y)), lit, k);
        c = mix(haze, c, smoothstep(0.015, 0.16, vUp) * 0.75 + 0.25);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

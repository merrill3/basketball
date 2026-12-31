import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, MathUtils, Mesh, MeshLambertMaterial, Vector2, Vector3 } from 'three';
import { Rng } from '../../sim/rng.ts';
import type { Mood } from '../daylight/moods.ts';
import { underTheSun } from '../daylight/sunlit.ts';

/** The rest of the town. It climbs the hill behind the yard row by row, like the seats around a court. */

const RAD = Math.PI / 180;
/** Meters from the court to the first row of the town and to the last. */
const FIRST = 190;
const LAST = 470;
/** Even in clear air this much of the haze lies on the first row, and on the last, so the town stays behind the towers. */
const VEIL = [0.16, 0.6];

/** Height of the hill, by direction (degrees, 0 is behind our hoop) and distance. Low in the middle, where the ball flies. */
function hill(turn: number, away: number): number {
  const rise = 13 + 25 * MathUtils.smoothstep(Math.abs(turn + 1), 7, 30) + 6 * Math.sin(turn * 0.11 + 1.3) + 3 * Math.sin(turn * 0.27);
  return rise * MathUtils.smoothstep(away, 196, 500) - 0.35;
}

const WALLS = [0xe4dac6, 0xb98b70, 0xa7b8c0, 0xdcb984, 0xc9cbbd, 0xd6a08a, 0x9db09c, 0xe9dcbf];
/** The bare ends of the houses, where somebody painted them. */
const ENDS = [0xa8705a, 0x6f8b8c, 0xb99a62, 0x8a8f94];
const GREENS = [0x86984f, 0x7c9150, 0x95a05a, 0x72894c];
const LEAVES = [0x55793f, 0x618548, 0x4b6d3a];

/** What a wall shows: nothing, rows of windows, or the bare end of a house. */
const PLAIN = 0;
const FRONT = 1;
const END = 2;

class Shapes {
  readonly position: number[] = [];
  readonly color: number[] = [];
  /** Meters along the wall, meters up from its foot, a number of its own, and what it shows. */
  readonly wall: number[] = [];
  private readonly mixer = new Color();

  tri(a: number[], b: number[], c: number[], color: number, k: number, wall: number[][] = [[0, 0], [0, 0], [0, 0]], own = 0, kind = PLAIN): void {
    this.mixer.set(color).multiplyScalar(k);
    [a, b, c].forEach((p, i) => {
      this.position.push(p[0], p[1], p[2]);
      this.color.push(this.mixer.r, this.mixer.g, this.mixer.b);
      this.wall.push(wall[i][0], wall[i][1], own, kind);
    });
  }

  quad(a: number[], b: number[], c: number[], d: number[], color: number, k: number, wide = 0, tall = 0, own = 0, kind = PLAIN): void {
    this.tri(a, b, c, color, k, [[0, 0], [wide, 0], [wide, tall]], own, kind);
    this.tri(a, c, d, color, k, [[0, 0], [wide, tall], [0, tall]], own, kind);
  }

  /** A box on the ground: middle, turned by `yaw`, its front toward us. Its foot goes down into the slope. */
  box(x: number, z: number, foot: number, yaw: number, wide: number, deep: number, tall: number, front: number, side: number, roof: number, own: number, kind = FRONT, low = -9): void {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const at = (r: number, o: number, y: number): number[] => [x + r * c + o * s, foot + y, z - r * s + o * c];
    const [w, d] = [wide / 2, deep / 2];
    this.quad(at(-w, d, low), at(w, d, low), at(w, d, 0), at(-w, d, 0), front, 0.8);
    this.quad(at(-w, d, 0), at(w, d, 0), at(w, d, tall), at(-w, d, tall), front, 1, wide, tall, own, kind);
    this.quad(at(w, d, low), at(w, -d, low), at(w, -d, tall), at(w, d, tall), side, 1, deep, tall, own, kind === PLAIN ? PLAIN : END);
    this.quad(at(-w, -d, low), at(-w, d, low), at(-w, d, tall), at(-w, -d, tall), side, 1, deep, tall, own, kind === PLAIN ? PLAIN : END);
    this.quad(at(-w, d, tall), at(w, d, tall), at(w, -d, tall), at(-w, -d, tall), roof, 1);
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.color), 3));
    g.setAttribute('wall', new BufferAttribute(new Float32Array(this.wall), 4));
    return g;
  }
}

const place = (turn: number, away: number): [number, number] => [Math.sin(turn * RAD) * away, -Math.cos(turn * RAD) * away];

function ground(s: Shapes, rng: Rng): void {
  const RINGS = [FIRST - 2, 216, 248, 284, 324, 368, 416, 470, 540];
  const STEP = 5;
  const rows = RINGS.map((away, k) => {
    const row: number[][] = [];
    for (let turn = -125; turn <= 125; turn += STEP) {
      const t = turn + (k % 2) * 1.8 + rng.range(-1, 1);
      const r = away + rng.range(-8, 8);
      const [x, z] = place(t, r);
      row.push([x, hill(t, r) + (k === 0 ? -0.6 : rng.range(-0.6, 0.6)), z]);
    }
    return row;
  });
  const pick = (): number => GREENS[Math.floor(rng.next() * GREENS.length)];
  for (let k = 0; k + 1 < rows.length; k++) {
    for (let i = 0; i + 1 < rows[k].length; i++) {
      s.tri(rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], pick(), rng.range(0.94, 1.05));
      s.tri(rows[k][i], rows[k + 1][i + 1], rows[k + 1][i], pick(), rng.range(0.94, 1.05));
    }
  }
}

const leaf = new Vector3();
function tree(s: Shapes, rng: Rng, x: number, z: number, foot: number, size: number, tall: number): void {
  const p = new IcosahedronGeometry(1, 0).getAttribute('position');
  const color = LEAVES[Math.floor(rng.next() * LEAVES.length)];
  const turn = rng.range(0, 3);
  const corner = (i: number): number[] => {
    leaf.fromBufferAttribute(p, i);
    const [c, q] = [Math.cos(turn), Math.sin(turn)];
    return [x + (leaf.x * c + leaf.z * q) * size, foot + tall * 0.45 + leaf.y * tall * 0.62, z + (leaf.z * c - leaf.x * q) * size];
  };
  for (let i = 0; i < p.count; i += 3) s.tri(corner(i), corner(i + 1), corner(i + 2), color, rng.range(0.9, 1.08));
}

/** Rows of houses, each a little higher up. How far away, how many floors, how long, and the gaps between them. */
const ROWS: { away: number; floors: number[]; long: [number, number]; gap: [number, number] }[] = [
  { away: 222, floors: [5, 5, 4], long: [38, 58], gap: [12, 30] },
  { away: 270, floors: [5, 9, 5], long: [40, 66], gap: [10, 34] },
  { away: 326, floors: [9, 5, 9], long: [44, 72], gap: [10, 26] },
  { away: 388, floors: [9, 9, 5, 12], long: [40, 76], gap: [8, 26] },
  { away: 456, floors: [9, 12, 9, 5], long: [30, 80], gap: [10, 34] },
];

function houses(s: Shapes, rng: Rng): void {
  ROWS.forEach((row, k) => {
    let turn = -118 + rng.range(0, 4);
    while (turn < 118) {
      const wide = rng.range(...row.long);
      const step = (wide + rng.range(...row.gap) * 1.7) / row.away / RAD;
      const t = turn + step / 2;
      turn += step;
      const side = Math.abs(t);
      // The two towers that keep score stand alone, and so does the hoop.
      if (k === 0 && side < 24) continue;
      if (k === 1 && (side < 5 || (side > 9 && side < 22))) continue;
      if (k === 2 && side > 11.5 && side < 19) continue;
      const away = row.away + rng.range(-12, 12);
      const [x, z] = place(t, away);
      let floors = row.floors[Math.floor(rng.next() * row.floors.length)];
      // Nothing near the towers is as high as they are.
      if (side < 24) floors = Math.min(floors, k < 4 ? 5 : 9);
      const tall = floors * 2.85 + 1.2;
      const deep = floors > 9 ? 17 : 12.5;
      const long = floors > 9 ? rng.range(20, 28) : wide;
      // They look at the yard, more or less. Some show us their narrow end.
      const yaw = -t * RAD + rng.range(-0.22, 0.22) + (rng.chance(0.16) ? 1.2 : 0);
      const wall = WALLS[Math.floor(rng.next() * WALLS.length)];
      const end = rng.chance(0.4) ? ENDS[Math.floor(rng.next() * ENDS.length)] : wall;
      const foot = hill(t, away) + 0.4;
      const own = Math.floor(rng.range(1, 90));
      s.box(x, z, foot, yaw, long, deep, tall, wall, end, 0x9b958c, own);
      // Stairwells stick out above the roof.
      const n = Math.max(1, Math.round(long / 24));
      for (let i = 0; i < n; i++) {
        const r = ((i + 0.5) / n - 0.5) * long;
        s.box(x + r * Math.cos(yaw), z - r * Math.sin(yaw), foot + tall, yaw, 4.2, 4.6, 2.3, wall, wall, 0x8d877e, own, PLAIN, 0);
      }
      for (let i = 0; i < 4; i++) {
        const [tx, tz] = place(t + rng.range(-0.55, 0.55) * step, away - rng.range(13, 26));
        const size = rng.range(3.2, 5.6);
        tree(s, rng, tx, tz, hill(t, away - 18), size, size * rng.range(1.5, 2.2));
      }
    }
  });
}

/** A boiler house with a striped chimney, and a house that is still being built. */
function landmarks(s: Shapes): void {
  const stack = (turn: number, away: number, tall: number, wide: number): void => {
    const [x, z] = place(turn, away);
    const foot = hill(turn, away);
    const N = 7;
    const PARTS = 7;
    for (let j = 0; j < PARTS; j++) {
      const [y0, y1] = [(j / PARTS) * tall, ((j + 1) / PARTS) * tall];
      const [r0, r1] = [wide * (1 - 0.42 * (j / PARTS)), wide * (1 - 0.42 * ((j + 1) / PARTS))];
      const color = j >= PARTS - 4 && j % 2 === 0 ? 0xb4543c : j >= PARTS - 4 ? 0xe9e0d0 : 0xb3a796;
      for (let i = 0; i < N; i++) {
        const [p, q] = [(i / N) * Math.PI * 2, ((i + 1) / N) * Math.PI * 2];
        s.quad([x + Math.cos(q) * r0, foot + y0, z + Math.sin(q) * r0], [x + Math.cos(p) * r0, foot + y0, z + Math.sin(p) * r0], [x + Math.cos(p) * r1, foot + y1, z + Math.sin(p) * r1], [x + Math.cos(q) * r1, foot + y1, z + Math.sin(q) * r1], color, 1);
      }
    }
  };
  stack(-3.6, 300, 37, 1.9);
  stack(-2.7, 306, 30, 1.6);
  const [bx, bz] = place(-2.2, 296);
  s.box(bx, bz, hill(-2.2, 296), 0.1, 26, 12, 8, 0xb39a84, 0xa58c78, 0x8d857a, 3, PLAIN);

  // Bare floors, held up by columns, and the crane that brings the next one.
  for (const [turn, away, floors] of [[61, 292, 7], [-64, 300, 8]] as const) {
    const [x, z] = place(turn, away);
    const foot = hill(turn, away);
    const yaw = -turn * RAD + 0.12;
    const [c, q] = [Math.cos(yaw), Math.sin(yaw)];
    const spot = (r: number, o: number): [number, number] => [x + r * c + o * q, z - r * q + o * c];
    for (let k = 0; k <= floors; k++) {
      s.box(...spot(0, 0), foot + k * 3, yaw, 34, 13, 0.45, 0xb8b0a4, 0xb0a89c, 0xc2bbb0, 1, PLAIN, 0);
      if (k < floors) for (let i = 0; i < 8; i++) s.box(...spot(-15.5 + i * 4.4, 5.6), foot + k * 3 + 0.4, yaw, 0.7, 0.7, 2.7, 0x9d958a, 0x9d958a, 0x9d958a, 1, PLAIN, 0);
    }
    s.box(...spot(-15, -2), foot, yaw, 4, 8, floors * 3 + 3.5, 0xaaa195, 0xa39a8e, 0xb5ada2, 1, PLAIN, 0);
    const mast = floors * 3 + 19;
    s.box(...spot(22, 0), foot, yaw, 1.3, 1.3, mast, 0xd6a53a, 0xc99a34, 0xd6a53a, 1, PLAIN, 0);
    s.box(...spot(7, 0), foot + mast - 2.2, yaw, 46, 1, 1.1, 0xd6a53a, 0xc99a34, 0xd6a53a, 1, PLAIN, 0);
    s.box(...spot(27.5, 0), foot + mast - 4.4, yaw, 4, 1.6, 2.4, 0x8d877e, 0x8d877e, 0x8d877e, 1, PLAIN, 0);
    s.box(...spot(-9, 0), foot + mast - 12, yaw, 0.3, 0.3, 10, 0x5d5750, 0x5d5750, 0x5d5750, 1, PLAIN, 0);
  }
}

const WINDOWS = /* glsl */ `
#include <color_fragment>
float lights = 0.0;
{
  vec2 cell = vec2(vWall.x / 3.2, vWall.y / 2.85);
  vec2 wide = max(fwidth(cell), vec2(0.001));
  if (vWall.w > 0.5) {
    vec2 in1 = fract(cell);
    vec2 id = floor(cell);
    // Whole again after the way over the wall, or the dice below would differ from pixel to pixel.
    float own = floor(vWall.z + 0.5);
    // Every third window is a balcony that somebody closed in.
    float bay = mod(id.x + own, 3.0);
    vec2 lo = bay < 0.5 ? vec2(0.08, 0.46) : vec2(0.24, 0.34);
    vec2 hi = bay < 0.5 ? vec2(0.92, 0.86) : vec2(0.76, 0.82);
    if (vWall.w > 1.5) { lo.x = 0.5; hi.x = 0.5; }
    vec2 part = clamp((min(in1 + 0.5 * wide, hi) - max(in1 - 0.5 * wide, lo)) / wide, 0.0, 1.0);
    part = mix(part, hi - lo, smoothstep(vec2(0.55), vec2(1.3), wide));
    float glass = part.x * part.y;
    float dice = fract(sin(dot(id + own, vec2(12.9898, 78.233))) * 43758.5453);
    float near = 1.0 - smoothstep(0.5, 1.3, max(wide.x, wide.y));
    float on = mix(homes, step(1.0 - homes, dice), near);
    // A balcony has a rail in its own color.
    float rail = bay < 0.5 && vWall.w < 1.5 ? near * step(in1.y, 0.44) * step(0.1, in1.y) : 0.0;
    diffuseColor.rgb *= 1.0 + rail * (0.34 * fract(dice * 7.0) - 0.2);
    diffuseColor.rgb = mix(diffuseColor.rgb, windowTint, 0.72 * glass);
    // The joint between two floors.
    diffuseColor.rgb *= 1.0 - 0.13 * near * (1.0 - smoothstep(0.03, 0.09, in1.y));
    lights = glass * on;
  }
}
`;

/** One mesh, one draw call. Its windows are drawn on the walls, not built. */
export class Town {
  readonly mesh: Mesh;
  private readonly haze = { value: new Color() };
  private readonly homes = { value: 0 };
  private readonly tint = { value: new Color() };
  private readonly veil = { value: new Vector2(...VEIL) };

  constructor() {
    const rng = new Rng(404);
    const s = new Shapes();
    ground(s, rng);
    houses(s, rng);
    landmarks(s);
    const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true, name: 'town', fog: false });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { townHaze: this.haze, homes: this.homes, windowTint: this.tint, veil: this.veil });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 wall;\nvarying vec4 vWall;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = wall;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vWall;\nuniform vec3 townHaze;\nuniform float homes;\nuniform vec3 windowTint;\nuniform vec2 veil;')
        .replace('#include <color_fragment>', WINDOWS)
        .replace('#include <opaque_fragment>', /* glsl */ `
          #include <opaque_fragment>
          float away = smoothstep(${FIRST.toFixed(1)}, ${LAST.toFixed(1)}, length(vPlace.xz));
          float thick = mix(veil.x, veil.y, away);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, townHaze, thick);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.75, 0.54, 0.315), lights * (1.0 - 0.55 * thick));`);
    };
    underTheSun(material, 'town');
    this.mesh = new Mesh(s.build(), material);
    this.mesh.frustumCulled = false;
  }

  /** The town takes the color of the air, and in mist it goes the way the towers do: no farther thing stays clearer than a nearer one. */
  show(m: Mood): void {
    const misty = (away: number): number => MathUtils.clamp((away - m.near) / (m.far - m.near), 0, 1);
    this.veil.value.set(Math.max(VEIL[0], misty(FIRST)), Math.max(VEIL[1], misty(LAST)));
    this.haze.value.set(m.sky[0]).lerp(new Color(m.city), 0.45);
    this.homes.value = m.homes * 1.15;
    this.tint.value.set(m.sky[5]).multiplyScalar(0.42);
  }
}

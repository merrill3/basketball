import { BufferGeometry, Color, DataTexture, MathUtils, Mesh, MeshLambertMaterial, SRGBColorSpace, Vector2 } from 'three';
import type { Fog } from 'three';
import { EYES } from '../way-down.ts';
import type { Mood } from '../daylight/moods.ts';
import { underTheSun } from '../daylight/sunlit.ts';
import { GREENS } from './lawn.ts';
import { wholeTown } from './town/around.ts';
import { KIND, ON_COURT, raiseTown, Shapes } from './town/build.ts';
import { AROUND, FROM_COURT, ON_SHEET, paintMap } from './town/map.ts';
import type { Sheet } from './town/map.ts';
import { SIDE_HOUSES, SIDE_PATCHES, SIDE_STREETS, SIDE_THINGS, SIDE_TREES } from './town/sides.ts';
import { twoWays } from './town/uphill.ts';
import type { TownPlan } from './town/plan.ts';

/** Everything of the town that some camera can see in play. */
export const IN_SIGHT: TownPlan = {
  ...twoWays,
  streets: [...twoWays.streets, ...SIDE_STREETS],
  houses: [...twoWays.houses, ...SIDE_HOUSES],
  patches: [...SIDE_PATCHES, ...twoWays.patches],
  things: [...twoWays.things, ...SIDE_THINGS],
  trees: [...twoWays.trees, ...SIDE_TREES],
};

/** Meters from the court to where the air begins to show, and to the last houses. */
const NEAR = 90;
const LAST = 470;
/** Even in clear air this much of the haze lies on the first houses, and on the last, so the town stays behind the towers. */
const VEIL = [0.02, 0.5];

const SURFACE = /* glsl */ `
#include <color_fragment>
float lights = 0.0;
float shine = 0.0;
float lit = 0.0;
// How much of a surface stands dark against the night sky.
float solid = 1.0;
vec2 vMap;
${ON_SHEET}
vec4 mapped = texture2D(townMap, vMap);
{
  float kind = floor(vWall.w + 0.5);
  if (kind == ${KIND.land}.0) {
    diffuseColor.rgb *= mapped.rgb;
    shine = mapped.a;
    solid = 0.55;
  } else if (kind == ${KIND.glow}.0) {
    lights = lampsOn * 1.25;
  } else if (kind == ${KIND.lit}.0) {
    shine = 0.5 * front;
    lit = lampsOn * front;
  } else if (kind > 0.5) {
    shine = mapped.a * 0.8 * exp(-max(vWall.y, 0.0) / 5.0);
    vec2 cell = vec2(vWall.x / 3.2, vWall.y / 2.85);
    vec2 wide = max(fwidth(cell), vec2(0.001));
    vec2 in1 = fract(cell);
    vec2 id = floor(cell);
    // Whole again after the way over the wall, or the dice below would differ from pixel to pixel.
    float own = floor(vWall.z + 0.5);
    float near = 1.0 - smoothstep(0.5, 1.3, max(wide.x, wide.y));
    // Every third window is a balcony that somebody closed in.
    float bay = mod(id.x + own, 3.0);
    bool shop = kind == ${KIND.shops}.0 && id.y < 0.5;
    vec2 lo = shop ? vec2(0.06, 0.16) : bay < 0.5 ? vec2(0.08, 0.46) : vec2(0.24, 0.34);
    vec2 hi = shop ? vec2(0.94, 0.8) : bay < 0.5 ? vec2(0.92, 0.86) : vec2(0.76, 0.82);
    if (kind == ${KIND.end}.0) { lo.x = 0.5; hi.x = 0.5; }
    vec2 part = clamp((min(in1 + 0.5 * wide, hi) - max(in1 - 0.5 * wide, lo)) / wide, 0.0, 1.0);
    part = mix(part, hi - lo, smoothstep(vec2(0.55), vec2(1.3), wide));
    float glass = part.x * part.y;
    // A pale frame around the glass, as long as it is near enough to see.
    vec2 rim = clamp((min(in1 + 0.5 * wide, hi + 0.05) - max(in1 - 0.5 * wide, lo - 0.05)) / wide, 0.0, 1.0);
    float frames = (rim.x * rim.y - glass) * (1.0 - smoothstep(0.08, 0.3, max(wide.x, wide.y))) * step(kind, 1.5);
    float dice = fract(sin(dot(id + own, vec2(12.9898, 78.233))) * 43758.5453);
    float on = mix(homes, step(1.0 - homes, dice), near);
    if (shop) on = mix(homes, lampsOn, 0.75) * step(0.25, dice);
    // A balcony has a rail in its own color.
    float rail = bay < 0.5 && kind != ${KIND.end}.0 && !shop ? near * step(in1.y, 0.44) * step(0.1, in1.y) : 0.0;
    diffuseColor.rgb *= 1.0 + rail * (0.34 * fract(dice * 7.0) - 0.2);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + 0.03, 0.6 * frames);
    diffuseColor.rgb = mix(diffuseColor.rgb, windowTint, 0.72 * glass);
    // The joint between two floors, and the darker foot of the house.
    diffuseColor.rgb *= 1.0 - 0.13 * near * (1.0 - smoothstep(0.03, 0.09, in1.y));
    diffuseColor.rgb *= 1.0 - 0.2 * (1.0 - smoothstep(0.7, 1.0, vWall.y));
    if (shop) diffuseColor.rgb *= 1.0 - 0.35 * step(0.84, in1.y) * near;
    lights = glass * on;
  } else {
    shine = mapped.a * 0.7 * exp(-vWall.y / 5.0);
  }
}
`;

function plainGrass(): DataTexture {
  const map = new DataTexture(new Uint8Array([...new Color(GREENS[0]).toArray().map((v) => Math.round(v * 255)), 0]), 1, 1);
  map.needsUpdate = true;
  return map;
}

/**
 * One mesh, one draw call. Streets are drawn on the land and windows on the walls; only the houses, trees and lamps are built.
 * All of that takes a phone half a second. The game opens on a page that looks straight down, so the town is not there yet: it grows a
 * little in every frame, and whoever needs it earlier has it finished at once.
 */
export class Town {
  /** What play can see. */
  readonly mesh: Mesh;
  /** All the rest: behind us, far out, and roofs. Only the camera that comes down from the sky sees it. */
  readonly rest: Mesh;
  private readonly haze = { value: new Color() };
  private readonly homes = { value: 0 };
  private readonly lamps = { value: 0 };
  private readonly tint = { value: new Color() };
  private readonly veil = { value: new Vector2(...VEIL) };
  /** 1 in play: the farther from the court, the more air. 0 up in the sky: there it counts from the camera, from `above.x` to `above.y`. */
  private readonly air = { value: 1 };
  private readonly above = { value: new Vector2(1, 2) };
  private readonly tone = { value: new Color() };
  /** How bright the front of the cinema is lit, 0..1. */
  private readonly front = { value: 1 };

  /** Plain grass until the maps are painted. If that should ever fail, the town still stands on something green. */
  private readonly maps = [{ value: plainGrass() }, { value: plainGrass() }];
  private work: Generator<undefined, void> | null;

  constructor(sheets: readonly [Sheet, Sheet] = [FROM_COURT, AROUND], eyes = EYES) {
    this.work = this.build(sheets, eyes);
    [this.mesh, this.rest] = sheets.map((sheet, i) => {
      const mesh = new Mesh(new BufferGeometry(), this.paint(sheet, this.maps[i]));
      mesh.frustumCulled = false;
      return mesh;
    });
    this.rest.visible = false;
  }

  /** Both parts share one program, and differ in their sheet of the map. */
  private paint(sheet: Sheet, map: { value: DataTexture }): MeshLambertMaterial {
    const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true, name: 'town', fog: false });
    const own = { sheet: { value: sheet.uniform }, even: { value: sheet.cut.even }, townMap: map };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, own, { townHaze: this.haze, homes: this.homes, lampsOn: this.lamps, windowTint: this.tint, veil: this.veil, air: this.air, above: this.above, aboveTone: this.tone, front: this.front });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 wall;\nvarying vec4 vWall;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = wall;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vWall;\nuniform vec4 sheet;\nuniform float even;\nuniform vec3 townHaze;\nuniform float homes;\nuniform float lampsOn;\nuniform vec3 windowTint;\nuniform vec2 veil;\nuniform sampler2D townMap;\nuniform float air;\nuniform vec2 above;\nuniform vec3 aboveTone;\nuniform float front;')
        .replace('#include <color_fragment>', SURFACE)
        .replace('#include <opaque_fragment>', /* glsl */ `
          // A picture on a wall is lit in white, or the warm street light would turn every color in it into the ball's.
          outgoingLight += shine * lampsOn * diffuseColor.rgb * mix(vec3(2.0, 1.36, 0.76), vec3(1.55, 1.4, 1.12), step(0.001, lit));
          #include <opaque_fragment>
          float away = smoothstep(${NEAR.toFixed(1)}, ${LAST.toFixed(1)}, length(vPlace.xz));
          // Right behind the ring the air is a little thicker, so the ball stays the clearest thing there.
          float calm = 1.0 - smoothstep(0.09, 0.19, abs(vPlace.x) / max(1.0, 14.0 - vPlace.z));
          float thick = mix(veil.x, veil.y, away);
          // Play sees nothing of the town nearer than 70 m. What lies there is ground like that of the yard, without a veil of its own.
          thick = mix(thick, 1.0, calm * 0.26 * smoothstep(0.1, 0.6, away)) * air * smoothstep(24.0, 69.0, length(vPlace.xz));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, townHaze * (1.0 - 0.34 * lampsOn * solid), thick * (1.0 - 0.7 * lit));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.75, 0.54, 0.315), min(lights, 1.0) * (1.0 - 0.55 * thick) * (1.0 - 0.5 * calm * air));`)
        // The same haze at the same place as on everything else, or our yard would show as a patch in the mist.
        .replace('#include <fog_fragment>', 'if (air < 1.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, aboveTone, smoothstep(above.x, above.y, vViewPosition.z) * (1.0 - air));');
    };
    underTheSun(material, 'town');
    return material;
  }

  private *build(sheets: readonly Sheet[], eyes: typeof EYES): Generator<undefined, void> {
    const plan = wholeTown(IN_SIGHT);
    yield;
    const around = new Shapes(eyes);
    const shapes = new Shapes(ON_COURT, around);
    for (const step of raiseTown(IN_SIGHT, plan, shapes, around)) {
      yield step;
      if (!shapes.solid || this.solid) continue;
      // What play can see stands first.
      this.solid = shapes.solid;
      this.mesh.geometry = shapes.build();
    }
    this.rest.geometry = around.build();
    yield;
    const painted = yield* paintMap(plan, sheets);
    painted.forEach((map, i) => { this.maps[i].value.dispose(); this.maps[i].value = map; });
  }

  /** So many corners of the part that play sees are there for the way down as well. */
  private solid = 0;

  /** True as long as there is something left to build. */
  get growing(): boolean { return this.work !== null; }

  /** Builds on for about so many milliseconds. Left out: until it is done. */
  grow(ms = Infinity): void {
    const until = performance.now() + ms;
    while (this.work && performance.now() < until) if (this.work.next().done) this.work = null;
  }

  /** Builds until everything stands that play can see, be it on plain grass. */
  stand(): void { while (this.work && !this.solid) if (this.work.next().done) this.work = null; }

  /** From the sky all of the town shows. `near` is 1 down at the court, where the air is as in play, and 0 high above it. */
  fromTheSky(on: boolean, near: number, fog: Fog): void {
    this.rest.visible = on;
    this.mesh.geometry.setDrawRange(0, on ? this.solid : Infinity);
    this.air.value = on ? near : 1;
    this.above.value.set(fog.near, fog.far);
    fog.color.getRGB(this.tone.value, SRGBColorSpace);
  }

  /** The town takes the color of the air, and in mist it goes the way the towers do: no farther thing stays clearer than a nearer one. */
  show(m: Mood, film: number): void {
    const misty = (away: number): number => MathUtils.smoothstep(away, m.near, m.far);
    this.veil.value.set(Math.max(VEIL[0], misty(NEAR)), Math.max(VEIL[1], misty(LAST)));
    this.haze.value.set(m.sky[0]).lerp(new Color(m.city), 0.45);
    this.homes.value = m.homes * 1.15;
    this.lamps.value = MathUtils.clamp(m.lamp / 1.6, 0, 1);
    this.front.value = film;
    this.tint.value.set(m.sky[5]).multiplyScalar(0.42);
  }
}

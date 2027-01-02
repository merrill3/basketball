import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  LinearFilter,
  Mesh,
  MeshLambertMaterial,
  RedFormat,
  Vector4,
} from 'three';
import { BALL, COURT, SIM } from '../../config.ts';
import { FENCE } from '../../sim/court.ts';
import { sun } from '../daylight/sunlit.ts';
import { hasHit } from '../../sim/loose.ts';
import { Rng } from '../../sim/rng.ts';
import type { GameEvent } from '../../sim/types.ts';
import { clamp01, lerp } from '../../sim/vec.ts';
import { ease } from '../camera.ts';
import { PALETTE } from '../palette.ts';
import { callsYou, guardOf } from '../guard.ts';
import type { GameView } from '../view.ts';
import type { CourtLook } from './courts.ts';
import { COURTS } from './courts.ts';
import type { Tile } from './facets.ts';
import { cutShape, scatter, triangulate } from './facets.ts';
import {
  FRAGMENT_COLOR,
  FRAGMENT_HEAD,
  FRAGMENT_LIGHT,
  FRAGMENT_SHADE,
  RING_HALF,
  STRAIGHT_UNTIL,
  VERTEX_BODY,
  VERTEX_HEAD,
  closingAt,
} from './ground-shader.ts';
import { PATCHES, wear } from './wear.ts';

const LOOK: CourtLook = COURTS.olive;

/** The asphalt runs a little past the fence, and toward the camera to here. */
const AREA = { x0: -FENCE.x - 0.15, x1: FENCE.x + 0.15, y0: FENCE.minZ - 0.15, y1: 20 };
/** Size of the flat facets, and how much they differ in brightness. */
const FACET = 1.05;
const FACET_SHADE = 0.075;

/** Soft shadow under a player and under the ball: radius and strength on the ground, then high up. */
const FEET = { radius: [0.44, 0.26], strength: [0.62, 0.3], high: 1.2 };
const UNDER_BALL = { radius: [0.21, 0.15], strength: [0.9, 0.72], high: 4.5 };

/** The ring under you turns from ochre to brick below this much stamina. */
const TIRED = 0.35;
/** When you are out of breath the whole ring beats: beats per second, and how brightly its empty part glows between them and with them. Nothing else says it, so it is never dark. */
const PULSE = 2.4;
const GASP = [0.5, 0.95] as const;

/** How strongly the arc lights up when you, or the neighbor, must take the ball back. */
const TAKE_BACK = [0.95, 0.24];
/** The flash when it is done: meters per second along the line, and how long it takes to fade. */
const FLASH_SPEED = 38;
const FLASH_TIME = 0.55;
const FLASH_STRENGTH = [1.9, 0.9];

/** How strongly the ring under you fills when you have the neighbor covered. */
const COVERED = 0.42;
/** Height of the hands that wait for a loose ball, and the size of the circle under it: at the last moment, and early on. */
const HANDS = 1.6;
const LANDING = [0.24, 0.85];
/** On defense the ring gets this thick, in meters, the moment your feet are set and a shoulder cannot move you. */
const SET_HALF = 0.052;
const ACT_NOW = new Color(PALETTE.lines);

const TEAM = [new Color(PALETTE.you), new Color(PALETTE.foe)];

const spotless = (): Vector4 => new Vector4(0, 0, 1, 0);

export class Ground {
  readonly mesh: Mesh;
  private readonly material = new MeshLambertMaterial({ vertexColors: true });
  /** A jump at their shot would still get there. */
  private goesUp = false;
  private readonly uniforms = {
    wearMap: { value: wearMap() },
    wearArea: { value: new Vector4(AREA.x0, AREA.y0, 1 / (AREA.x1 - AREA.x0), 1 / (AREA.y1 - AREA.y0)) },
    courtPaint: { value: new Color(LOOK.court) },
    keyPaint: { value: new Color(LOOK.key) },
    asphalt: { value: new Color(LOOK.bare) },
    chalk: { value: new Color(LOOK.lines) },
    chalkWorn: { value: new Color(LOOK.lineWear) },
    even: sun.even,
    glare: sun.glare,
    contacts: { value: [spotless(), spotless(), spotless()] },
    stamina: { value: spotless() },
    ringHalf: { value: RING_HALF },
    staminaColor: { value: new Color() },
    circles: { value: [spotless(), spotless()] },
    gasping: { value: 0 },
    covering: { value: 0 },
    takeBackColor: { value: new Color() },
    takeBack: { value: new Vector4(0, 0, 0, 0) },
  };
  /** How clearly the circle for the timing of your shot shows: 0 not at all. */
  timingHelp = 0;
  private clock = 0;
  private flashFrom = 0;

  constructor() {
    const { material } = this;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', VERTEX_HEAD)
        .replace('#include <begin_vertex>', VERTEX_BODY);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', FRAGMENT_HEAD)
        .replace('#include <color_fragment>', FRAGMENT_COLOR)
        .replace('#include <emissivemap_fragment>', FRAGMENT_LIGHT)
        .replace('#include <aomap_fragment>', FRAGMENT_SHADE);
    };
    this.mesh = new Mesh(facets(), material);
    this.mesh.receiveShadow = true;
  }

  /** 1 is as in the game. */
  dim(ground: number, lines: number): void {
    this.material.color.setScalar(ground);
    this.uniforms.chalk.value.set(LOOK.lines).multiplyScalar(lines);
    this.uniforms.chalkWorn.value.set(LOOK.lineWear).multiplyScalar(lines);
  }

  /** `dt` is game time, so the marks hold still while the game is paused. */
  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    this.clock += dt;
    this.shade(view);
    this.showStamina(view, dt);
    this.showTakeBack(view, events, dt);
    this.showLanding(view, dt);
    this.showTiming(view, dt);
  }

  /** Off the ring, a chalk circle closes in on the spot where the ball comes down to your hands. */
  private showLanding(view: GameView, dt: number): void {
    const mark = this.uniforms.circles.value[0];
    const { ball } = view;
    const falls = view.upForGrabs && hasHit(ball.shot) ? fallTime(ball.y - HANDS, ball.vy) : 0;
    const shows = falls > 0.06;
    if (shows) {
      mark.x = ball.x + ball.vx * falls;
      mark.y = ball.z + ball.vz * falls;
      mark.z = lerp(LANDING[0], LANDING[1], clamp01(falls / 0.8));
    }
    mark.w = ease(mark.w, shows ? 1 : 0, shows ? 0.03 : 0.12, dt);
    if (mark.w < 0.01) mark.w = 0;
  }

  /** It meets the ring under you at the top of the jump. Once the ball is gone it holds still: outside the ring was early, inside was late. */
  private showTiming(view: GameView, dt: number): void {
    const circle = this.uniforms.circles.value[1];
    const [you, them] = view.players;
    const closing = view.round?.closing ?? null;
    const goesUp = this.timingHelp > 0 && you.hasBall && you.shotKind !== null && you.shotKind !== 'dunk' && !you.released && you.shotProgress > 0;
    if (goesUp) {
      circle.x = you.x;
      circle.y = you.z;
      circle.z = closingAt(you.shotProgress);
    }
    // In Defense practice it closes in on their feet: they stand between you and the camera, and their feet say when to go up.
    if (closing !== null) {
      circle.x = them.x;
      circle.y = them.z;
      circle.z = closingAt(closing);
    }
    const shows = goesUp || closing !== null;
    circle.w = ease(circle.w, shows ? this.timingHelp : 0, shows ? 0.03 : 0.25, dt);
    if (circle.w < 0.01) circle.w = 0;
  }

  private shade(view: GameView): void {
    const { value } = this.uniforms.contacts;
    for (const p of view.players) softShadow(value[p.id], p.x, p.z, p.y, FEET);
    const { ball } = view;
    softShadow(value[2], ball.x, ball.z, ball.y - BALL.radius, UNDER_BALL);
  }

  private showStamina(view: GameView, dt: number): void {
    const you = view.players[0];
    const ring = this.uniforms.stamina.value;
    ring.x = you.x;
    ring.y = you.z;
    ring.z = ease(ring.z, you.stamina, 0.12, dt);
    ring.w = ease(ring.w, view.phase === 'over' ? 0 : 0.9, 0.3, dt);
    const beat = 0.5 + 0.5 * Math.sin(this.clock * PULSE * Math.PI * 2);
    const tired = you.winded ? 1 : clamp01(1 - ring.z / TIRED);
    this.uniforms.staminaColor.value.lerpColors(TEAM[0], TEAM[1], tired).multiplyScalar(you.winded ? 1.5 + 0.7 * beat : 1);
    const guard = guardOf(view, this.goesUp);
    this.goesUp = guard.goesUp;
    const { covering, staminaColor } = this.uniforms;
    covering.value = ease(covering.value, guard.covered ? COVERED : 0, 0.07, dt);
    const holds = you.feetSet && view.phase === 'live' && view.ball.owner === 1;
    this.uniforms.ringHalf.value = ease(this.uniforms.ringHalf.value, holds ? SET_HALF : RING_HALF, holds ? 0.03 : 0.06, dt);
    if (callsYou(view, guard.goesUp)) staminaColor.value.copy(ACT_NOW).multiplyScalar(1.5);
    this.uniforms.gasping.value = ease(this.uniforms.gasping.value, you.winded ? GASP[0] + (GASP[1] - GASP[0]) * beat : 0, 0.05, dt);
  }

  private showTakeBack(view: GameView, events: readonly GameEvent[], dt: number): void {
    const { owner } = view.ball;
    const light = this.uniforms.takeBack.value;
    const color = this.uniforms.takeBackColor.value;
    const wanted = view.phase === 'live' && view.needsClear ? owner : null;
    if (wanted !== null) color.copy(TEAM[wanted]);
    // Yours breathes a little, to say "over here".
    const breath = wanted === 0 ? 0.85 + 0.15 * Math.sin(this.clock * 6) : 1;
    light.x = ease(light.x, wanted === null ? 0 : TAKE_BACK[wanted] * breath, 0.22, dt);
    if (light.x < 0.004) light.x = 0;

    light.z += FLASH_SPEED * dt;
    light.w = Math.max(0, light.w - (this.flashFrom / FLASH_TIME) * dt);
    for (const e of events) {
      if (e.type !== 'cleared') continue;
      const p = view.players[e.player];
      light.y = alongArc(p.x, p.z);
      light.z = 0;
      light.w = this.flashFrom = FLASH_STRENGTH[e.player];
      color.copy(TEAM[e.player]);
    }
  }
}

/** Seconds until a ball this high above the hands gets down to them. */
function fallTime(height: number, vy: number): number {
  const inside = vy * vy + 2 * SIM.gravity * height;
  return inside > 0 ? (vy + Math.sqrt(inside)) / SIM.gravity : 0;
}

function softShadow(out: Vector4, x: number, z: number, height: number, look: typeof FEET): void {
  const up = Math.sqrt(clamp01(height / look.high));
  out.set(x, z, lerp(look.radius[0], look.radius[1], up), lerp(look.strength[0], look.strength[1], up));
}

/** Meters along the arc line from its top to the point next to this spot. The shader measures the same way. */
function alongArc(x: number, z: number): number {
  if (z > STRAIGHT_UNTIL) return COURT.arcRadius * Math.atan2(x, z);
  return Math.sign(x) * (COURT.arcRadius * Math.atan2(COURT.cornerX, STRAIGHT_UNTIL) + STRAIGHT_UNTIL - z);
}

/** The wear of every spot, as a small picture the shader can look up. */
function wearMap(): DataTexture {
  const size = 160;
  const data = new Uint8Array(size * size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = AREA.x0 + ((i + 0.5) / size) * (AREA.x1 - AREA.x0);
      const z = AREA.y0 + ((j + 0.5) / size) * (AREA.y1 - AREA.y0);
      data[j * size + i] = Math.round(clamp01(wear(x, z)) * 255);
    }
  }
  const map = new DataTexture(data, size, size, RedFormat);
  map.magFilter = LinearFilter;
  map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** The flat pieces the ground is made of, with the repair patches cut into them. */
function facets(): BufferGeometry {
  const rng = new Rng(11);
  let tiles: Tile<{ patch: number; shade: number }>[] = triangulate(
    scatter(rng, AREA, FACET),
    () => ({ patch: 0, shade: 1 + rng.range(-FACET_SHADE, FACET_SHADE) }),
  );
  for (const { corners, shade } of PATCHES) tiles = cutShape(tiles, corners, (t) => (t.patch = shade));

  const position = new Float32Array(tiles.length * 9);
  const normal = new Float32Array(tiles.length * 9);
  const color = new Float32Array(tiles.length * 9);
  const patchShade = new Float32Array(tiles.length * 3);
  tiles.forEach((t, i) => {
    // Corners go around so that the piece faces up.
    position.set([t.ax, 0, t.ay, t.cx, 0, t.cy, t.bx, 0, t.by], i * 9);
    normal.set([0, 1, 0, 0, 1, 0, 0, 1, 0], i * 9);
    color.fill(t.tag.shade, i * 9, i * 9 + 9);
    patchShade.fill(t.tag.patch, i * 3, i * 3 + 3);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('normal', new BufferAttribute(normal, 3));
  g.setAttribute('color', new BufferAttribute(color, 3));
  g.setAttribute('patchShade', new BufferAttribute(patchShade, 1));
  return g;
}

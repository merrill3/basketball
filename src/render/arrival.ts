import type { Color, WebGLRenderer } from 'three';
import { PerspectiveCamera, Vector3 } from 'three';
import { CAMERA } from '../config.ts';
import { clamp01, lerp, smooth } from '../sim/vec.ts';
import { Clouds } from './clouds.ts';
import { LANDS, lookDown, SEES, wayDown } from './way-down.ts';

/** A tap right after the one that began the game is the same thumb. */
const DEAF = 0.3;
/** The clouds are painted in so many lines, in fewer on a phone that cannot keep up, and slower than this counts as that, in seconds. */
const LINES = { most: 200, least: 110, slow: 0.024 };

/** Calm at first, so that there is a moment to look, then evenly, and softly at the end. Share of the time in, share of the way out. */
export function pacing(k: number): number {
  const { look, land } = CAMERA.sky;
  const most = 1 / (1 - (look * 2) / 3 - land / 2);
  if (k < look) return (most * k ** 3) / (3 * look * look);
  return k < 1 - land ? most * (k - (look * 2) / 3) : 1 - (most * (1 - k) ** 2) / (2 * land);
}

/** From high up the camera has to see much farther, and nothing is close to it. */
function seeFar(camera: PerspectiveCamera): void {
  const { y } = camera.position;
  camera.near = Math.max(0.1, y * 0.04);
  camera.far = 600 + y * 4;
  camera.updateProjectionMatrix();
}

const place = new Vector3();
const ahead = new Vector3();
const aim = new Vector3();

/**
 * How a game begins: the page goes under in a cloud. The camera falls out of it high above the town, through another one that hangs in the
 * way, and comes down to the court. Inside the first cloud the picture changes, and whatever the town still lacks gets built.
 */
export class Arrival {
  readonly clouds = new Clouds();
  /** Into the cloud, inside it, or out of it and on the way down. */
  private phase: 'none' | 'into' | 'inside' | 'down' = 'none';
  /** Seconds in that phase, and seconds since all of it began. */
  private time = 0;
  private age = 0;
  /** A touch: the rest goes quickly, or there is no way down at all. */
  private hurried = false;
  /** How much of the way over the town is behind, 0..1, and how many meters farther up the camera still is. */
  private gone = 0;
  private above = 0;
  /** The whole way, or the short one. */
  private way: { from: number; fall: number; through: number; lead: number; down: number; first: number; drift: readonly number[] } = { ...CAMERA.sky, from: 0 };
  /** Where a touch found the camera, and when. */
  private held = { gone: 0, above: 0, time: 0 };
  /** Looks as the camera will up there, as long as a page is still in the picture. */
  private readonly lookout = new PerspectiveCamera();
  private readonly top = new Vector3();
  /** The middle of the cloud there. */
  private readonly around = new Vector3();
  private readonly eye = new Vector3();
  private lines = LINES.most;
  private slow = 0;
  private behind: () => void = () => {};

  /** The page begins to go under. `behind` is called once nothing of it shows any more. `again` takes the shorter way. */
  begin(camera: PerspectiveCamera, again: boolean, behind: () => void): void {
    const { sky } = CAMERA;
    this.phase = 'into';
    this.time = this.age = 0;
    this.way = again ? sky.again : { ...sky, from: 0 };
    this.gone = this.way.from;
    this.above = this.way.fall;
    this.hurried = false;
    this.behind = behind;
    this.lookout.fov = camera.fov;
    this.lookout.aspect = camera.aspect;
    wayDown(this.gone, this.above, LANDS, this.top);
    this.lookout.position.copy(this.top);
    this.lookout.lookAt(lookDown(this.gone, SEES, ahead));
    this.lookout.updateMatrixWorld();
    this.hang();
  }

  stop(): void {
    this.phase = 'none';
    this.clouds.mesh.visible = false;
  }

  hurry(): void {
    if (this.phase === 'none' || this.hurried || this.age < DEAF) return;
    this.hurried = true;
    this.held = { gone: this.gone, above: this.above, time: this.time };
  }

  get on(): boolean { return this.phase !== 'none'; }
  /** Nothing but cloud shows: the time to build. */
  get inside(): boolean { return this.phase === 'inside'; }
  /** Inside a cloud every picture is the same. The second one can be left out, and the phone has the town to build. */
  get still(): boolean { return this.phase === 'inside' && this.time > 0; }
  get flies(): boolean { return this.phase === 'down'; }

  /** Seconds until the camera stands where the game begins. */
  get left(): number {
    const { into, hurry } = CAMERA.sky;
    const whole = this.way.lead + this.way.down;
    if (this.phase === 'none') return 0;
    if (this.phase === 'down') return Math.max(0, this.hurried ? hurry - (this.time - this.held.time) : whole - this.time);
    return (this.phase === 'into' ? into - this.time : 0) + (this.hurried ? hurry : whole);
  }

  /** Call it once the camera stands where the game wants it. `ready`: the whole town is there. */
  update(camera: PerspectiveCamera, dt: number, ready: boolean): void {
    if (this.phase === 'none') return;
    const { into, patience, hurry } = CAMERA.sky;
    const { from, fall, through, lead, down } = this.way;
    this.time += dt;
    this.age += dt;
    if (this.phase === 'into' && this.time >= into) {
      this.phase = 'inside';
      this.time = 0;
      this.behind();
    } else if (this.phase === 'inside' && this.time > 0 && (ready || this.hurried || this.time > patience)) {
      // Without the whole town there is nothing to come down over: then the cloud lets go of the camera right above the court.
      if (!ready) this.hurried = true;
      this.phase = 'down';
      this.time = 0;
      if (this.hurried) { this.gone = 1; this.above = 0; }
      this.held = { gone: this.gone, above: this.above, time: 0 };
    }
    if (this.phase === 'down') {
      if (this.hurried) {
        const k = smooth((this.time - this.held.time) / hurry);
        this.gone = lerp(this.held.gone, 1, k);
        this.above = this.held.above * (1 - k);
      } else {
        this.gone = lerp(from, 1, pacing(clamp01((this.time - lead) / down)));
        this.above = fall * (1 - smooth(this.time / through));
      }
      if (this.left === 0) { this.stop(); return; }
      if (this.gone < 1) this.fly(camera);
    }
    this.drift(camera, dt);
  }

  private fly(camera: PerspectiveCamera): void {
    const end = place.copy(camera.position);
    // Twelve meters ahead is about the hoop.
    ahead.set(0, 0, -12).applyQuaternion(camera.quaternion).add(end);
    wayDown(this.gone, this.above, end, camera.position);
    camera.lookAt(lookDown(this.gone, ahead, aim));
    seeFar(camera);
    camera.updateMatrixWorld();
  }

  /** A layer of clouds just above where the town first shows, and one cloud around the start. */
  private hang(): void {
    const { layer, drift } = this.clouds.march.uniforms;
    const { from, fall, first } = this.way;
    const { base, deep } = CAMERA.sky.clouds;
    const under = wayDown(from, 0, LANDS, place).y + base;
    layer.value.set(under, under + deep);
    drift.value.fromArray(this.way.drift);
    // The camera leaves the first one at once: its middle lies behind it.
    wayDown(from, fall + first * 0.3, LANDS, this.around);
  }

  private drift(camera: PerspectiveCamera, dt: number): void {
    const { into, hurry } = CAMERA.sky;
    const { clouds, eye, lookout, top } = this;
    const { layer, cover, heap } = clouds.march.uniforms;
    const { base, cover: usual } = CAMERA.sky.clouds;
    const { first } = this.way;
    // Over a page and above the court there is only the one cloud. The eye goes up into it from below, or sinks out of it.
    const alone = this.phase !== 'down' || this.held.gone === 1;
    const below = this.phase === 'into' ? 1 - clamp01(this.time / into) : this.phase === 'down' ? smooth(this.time / hurry) : 0;
    eye.copy(alone ? top : camera.position);
    if (alone) eye.y -= first * 1.6 * below;
    cover.value = alone ? -1 : usual;
    const { x, y, z } = alone ? top : this.around;
    heap.value.set(x, y, z, alone ? first * 1.5 : first);
    clouds.mesh.visible = alone || eye.y > layer.value.x - base * 4;
    if (!alone) {
      lookout.fov = camera.fov;
      lookout.aspect = camera.aspect;
      lookout.quaternion.copy(camera.quaternion);
      lookout.updateMatrixWorld();
    }
    this.slow = clouds.mesh.visible && !this.inside && dt > LINES.slow ? this.slow + 1 : 0;
    if (this.slow < 3) return;
    this.slow = 0;
    this.lines = Math.max(LINES.least, Math.round(this.lines * 0.8));
  }

  /** Paints the clouds before the picture they lie on. On a page it gets them ready, a little in every frame. */
  paint(renderer: WebGLRenderer, haze: Color): void {
    if (this.on) this.clouds.finish(renderer);
    else this.clouds.make(renderer);
    if (this.clouds.mesh.visible && this.on) this.clouds.render(renderer, this.lookout, this.eye, haze, this.lines);
  }
}

import type { Camera, Object3D } from 'three';
import { Color, Fog, PCFShadowMap, Scene as ThreeScene, Vector3, WebGLRenderer } from 'three';
import type { PersonId, Rival } from '../config.ts';
import type { GameEvent, PlayerId } from '../sim/types.ts';
import { CameraRig } from './camera.ts';
import { Character } from './characters/character.ts';
import { Chalk } from './court/chalk.ts';
import { Gallery } from './court/gallery.ts';
import { Scuffs } from './court/scuffs.ts';
import { Court } from './court/court.ts';
import { Crowd } from './crowd/crowd.ts';
import { addLights } from './light.ts';
import { PALETTE } from './palette.ts';
import { Sharpness } from './sharpness.ts';
import type { Shot, Stage } from './stage.ts';
import type { Footfall, GameView } from './view.ts';
import { scoreSpot } from './world/tower.ts';
import { World } from './world/world.ts';

/** Puts the yard, the players, the ball, the light and the camera together. */
export class Scene implements Stage {
  readonly three = new ThreeScene();
  readonly rig = new CameraRig();
  readonly renderer: WebGLRenderer;
  readonly steps: Footfall[] = [];

  private readonly world = new World();
  private readonly court = new Court();
  private readonly chalk = new Chalk();
  private readonly gallery = new Gallery();
  private readonly scuffs = new Scuffs();
  private readonly crowd = new Crowd(this.world.viewpoints);
  private readonly you = new Character('you');
  private readonly neighbors = new Map<Rival, Character>();
  private foe: Character;
  private readonly pixels = new Sharpness();
  private readonly point = new Vector3();
  private width = 1;
  private height = 1;
  /** Screen pixels per CSS pixel. */
  private density = 1;

  constructor(canvas: HTMLCanvasElement) {
    // The stencil lets a hidden player show through the one in front.
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;

    const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.rig.calm = lessMotion.matches;
    lessMotion.addEventListener('change', () => (this.rig.calm = lessMotion.matches));

    this.three.background = new Color(PALETTE.skyLow);
    this.three.fog = new Fog(PALETTE.haze, 45, 330);
    addLights(this.three);
    this.foe = this.neighbor('lesia');
    this.three.add(
      this.world.group,
      this.crowd.group,
      this.court.group,
      this.gallery.group,
      this.scuffs.mesh,
      this.chalk.mesh,
      this.you.group,
      this.foe.group,
    );
    this.warmUp();
  }

  /** Draws everything once, also what is still hidden, so the first dust or dunk does not stop the game to prepare it. */
  private warmUp(): void {
    // Handing over all shaders at once lets the graphics card work on them side by side.
    this.renderer.compile(this.three, this.rig.camera);
    const before: [Object3D, boolean, boolean][] = [];
    this.three.traverse((o) => {
      before.push([o, o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
    });
    this.draw();
    for (const [o, visible, frustumCulled] of before) Object.assign(o, { visible, frustumCulled });
  }

  private neighbor(person: Rival): Character {
    let c = this.neighbors.get(person);
    if (!c) {
      c = new Character(person);
      this.neighbors.set(person, c);
    }
    return c;
  }

  get cameraYaw(): number {
    return this.rig.yaw;
  }

  get sharpness(): number {
    return this.pixels.scale;
  }

  setOpponent(rival: Rival): void {
    this.three.remove(this.foe.group);
    this.foe = this.neighbor(rival);
    this.three.add(this.foe.group);
    this.gallery.setOpponent(rival);
    // The bot has no window.
    if (rival !== 'bot') this.world.setOpponent(rival);
  }

  setShot(shot: Shot): number {
    this.world.setShot(shot);
    return this.rig.setShot(shot);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.rig.resize(width, height);
    this.pixels.reset();
    this.applySize();
  }

  private applySize(): void {
    this.density = window.devicePixelRatio;
    this.renderer.setPixelRatio(Math.min(2, this.density) * this.pixels.scale);
    this.renderer.setSize(this.width, this.height, false);
  }

  showTimingHelp(strength: number): void {
    this.court.timingHelp = strength;
  }

  showBeaten(people: readonly string[]): void {
    this.gallery.setBeaten(people);
  }

  scoreOnScreen(player: PlayerId, floors: number): { x: number; y: number } {
    const { camera } = this.rig;
    const side = player === 0 ? -1 : 1;
    scoreSpot(side, floors, this.point).applyMatrix4(camera.matrixWorldInverse);
    // Behind the camera everything would come out mirrored.
    if (this.point.z > -1) return { x: side * 1e4, y: this.height / 4 };
    this.point.applyMatrix4(camera.projectionMatrix);
    return { x: ((this.point.x + 1) / 2) * this.width, y: ((1 - this.point.y) / 2) * this.height };
  }

  /** Where that neighbor's window is on screen, in CSS pixels. */
  windowOnScreen(person: PersonId): { x: number; y: number } {
    this.world.windowOf(person, this.point).project(this.rig.camera);
    return {
      x: ((this.point.x + 1) / 2) * this.width,
      y: ((1 - this.point.y) / 2) * this.height,
    };
  }

  render(view: GameView, events: readonly GameEvent[], dt: number, gameDt: number): void {
    if (this.density !== window.devicePixelRatio) {
      // Moved to another screen. Not every browser calls that a resize.
      this.pixels.reset();
      this.applySize();
    } else if (this.pixels.watch(dt)) {
      this.applySize();
    }
    this.update(view, events, dt, gameDt);
    this.draw();
  }

  update(view: GameView, events: readonly GameEvent[], dt: number, gameDt: number): void {
    const [me, foe] = view.players;
    this.steps.length = 0;
    this.you.update(me, foe, view, events, gameDt, this.steps);
    this.foe.update(foe, me, view, events, gameDt, this.steps);
    this.court.update(view, events, this.steps, dt, gameDt);
    this.crowd.update(view, events, dt);
    this.world.update(view, events, dt);
    this.rig.react(events);
    this.rig.update(view, dt);
    this.gallery.update(view, events, gameDt);
    this.scuffs.update(view, events, gameDt);
    this.chalk.update(view, events, this.rig.camera, this.rig.yaw, this.width, this.height, gameDt);
  }

  draw(camera: Camera = this.rig.camera): void {
    this.renderer.render(this.three, camera);
  }
}

import type { Camera } from 'three';
import { Color, Fog, PCFShadowMap, Scene as ThreeScene, Vector3, WebGLRenderer } from 'three';
import type { Difficulty } from '../config.ts';
import type { GameEvent } from '../sim/types.ts';
import { CameraRig } from './camera.ts';
import { Character } from './characters/character.ts';
import { Court } from './court/court.ts';
import { Crowd } from './crowd/crowd.ts';
import { addLights } from './light.ts';
import { PALETTE } from './palette.ts';
import type { Shot, Stage } from './stage.ts';
import type { GameView } from './view.ts';
import { World } from './world/world.ts';

/** Puts the yard, the players, the ball, the light and the camera together. */
export class Scene implements Stage {
  readonly three = new ThreeScene();
  readonly rig = new CameraRig();
  readonly renderer: WebGLRenderer;

  private readonly world = new World();
  private readonly court = new Court();
  private readonly crowd = new Crowd();
  private readonly you = new Character('you');
  private readonly neighbors = new Map<Difficulty, Character>();
  private foe: Character;
  private readonly sharpness = new Sharpness();
  private readonly point = new Vector3();
  private width = 1;
  private height = 1;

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

    this.three.background = new Color(PALETTE.skyLow);
    this.three.fog = new Fog(PALETTE.haze, 45, 330);
    addLights(this.three);
    this.foe = this.neighbor('medium');
    this.three.add(
      this.world.group,
      this.crowd.group,
      this.court.group,
      this.you.group,
      this.foe.group,
    );
  }

  private neighbor(level: Difficulty): Character {
    let c = this.neighbors.get(level);
    if (!c) {
      c = new Character(level);
      this.neighbors.set(level, c);
    }
    return c;
  }

  get cameraYaw(): number {
    return this.rig.yaw;
  }

  setOpponent(level: Difficulty): void {
    this.three.remove(this.foe.group);
    this.foe = this.neighbor(level);
    this.three.add(this.foe.group);
    this.world.setOpponent(level);
  }

  setShot(shot: Shot): void {
    this.rig.setShot(shot);
    this.world.setShot(shot);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.rig.resize(width, height);
    this.sharpness.reset();
    this.applySize();
  }

  private applySize(): void {
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio) * this.sharpness.scale);
    this.renderer.setSize(this.width, this.height, false);
  }

  /** Where that neighbor's window is on screen, in CSS pixels. */
  windowOnScreen(level: Difficulty): { x: number; y: number } {
    this.world.windowOf(level, this.point).project(this.rig.camera);
    return {
      x: ((this.point.x + 1) / 2) * this.width,
      y: ((1 - this.point.y) / 2) * this.height,
    };
  }

  render(view: GameView, events: readonly GameEvent[], dt: number, gameDt: number): void {
    if (this.sharpness.watch(dt)) this.applySize();
    this.update(view, events, dt, gameDt);
    this.draw();
  }

  update(view: GameView, events: readonly GameEvent[], dt: number, gameDt: number): void {
    const [me, foe] = view.players;
    this.you.update(me, foe, view, events, gameDt);
    this.foe.update(foe, me, view, events, gameDt);
    this.court.update(view, events, dt, gameDt);
    this.crowd.update(view, events, dt);
    this.world.update(view, events, dt);
    this.rig.react(events);
    this.rig.update(view, dt);
  }

  draw(camera: Camera = this.rig.camera): void {
    this.renderer.render(this.three, camera);
  }
}

/**
 * Keeps the game smooth on slow graphics cards by drawing fewer pixels. It only
 * keeps a cut that really made frames faster.
 */
class Sharpness {
  scale = 1;
  private time = 0;
  private frames = 0;
  private before = 0;
  private settled = false;

  reset(): void {
    this.scale = 1;
    this.time = 0;
    this.frames = 0;
    this.before = 0;
    this.settled = false;
  }

  /** Call once a frame. Returns true when the picture size should change. */
  watch(dt: number): boolean {
    if (this.settled || dt <= 0) return false;
    this.time += dt;
    this.frames++;
    if (this.time < 1.2) return false;
    const average = this.time / this.frames;
    this.time = 0;
    this.frames = 0;
    if (this.before > 0 && average > this.before * 0.93) {
      // Fewer pixels did not help, so the slowness comes from somewhere else.
      this.scale = Math.min(1, this.scale / 0.8);
      this.settled = true;
      return true;
    }
    if (average < 1 / 52 || this.scale < 0.55) {
      this.before = 0;
      return false;
    }
    this.before = average;
    this.scale *= 0.8;
    return true;
  }
}

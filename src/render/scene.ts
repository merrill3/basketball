import type { Camera, Object3D } from 'three';
import { PCFShadowMap, Scene as ThreeScene, Vector3, WebGLRenderer } from 'three';
import type { Rival } from '../config.ts';
import { CAMERA } from '../config.ts';
import type { GameEvent } from '../sim/types.ts';
import { lerp } from '../sim/vec.ts';
import { Arrival } from './arrival.ts';
import { CameraRig, ease } from './camera.ts';
import { Character } from './characters/character.ts';
import { Caterpillar } from './court/caterpillar.ts';
import { Chalk } from './court/chalk.ts';
import { Gallery } from './court/gallery.ts';
import { Scuffs } from './court/scuffs.ts';
import { Court } from './court/court.ts';
import { rowOf } from './court/row.ts';
import { Snake } from './court/snake.ts';
import { groundOf } from './court/bends.ts';
import { Crowd } from './crowd/crowd.ts';
import { Daylight } from './daylight/daylight.ts';
import { sun } from './daylight/sunlit.ts';
import { Sharpness } from './sharpness.ts';
import type { Call, Shot, Stage, TitleFrame } from './stage.ts';
import { framedAbove, framedAlong, framedNear, framedPause, framedRow, TitleYard } from './title-yard.ts';
import type { Footfall, GameView } from './view.ts';
import { World } from './world/world.ts';

/** How bright the ground and its lines are behind each page, 1 as in the game, and how fast that changes, in seconds. */
export const DIM: Partial<Record<Shot, readonly [ground: number, lines: number]>> = { title: [0.66, 0.8], pick: [0.64, 0.3], pause: [0.66, 0.8], row: [0.7, 0.2] };
const DIM_TIME = 0.5;
/** Milliseconds of a frame for building the town: behind a page, inside a cloud, and while somebody plays already. */
const HASTE = { page: 5, cloud: 28, play: 8 };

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
  private readonly caterpillar = new Caterpillar();
  private readonly snake = new Snake();
  private readonly crowd = new Crowd(this.world.viewpoints);
  private readonly daylight: Daylight;
  private readonly you = new Character('you');
  private readonly neighbors = new Map<Rival, Character>();
  private foe: Character;
  private readonly pixels = new Sharpness();
  private readonly arrival = new Arrival();
  /** The camera is, or just was, high above the town. */
  private aloft = false;
  private readonly down = new Vector3();
  private readonly titleYard = new TitleYard();
  private shot: Shot = 'play';
  private frame: TitleFrame | null = null;
  /** The pause or the end of a practice has just begun: the next picture decides where the camera goes. */
  private settles = false;
  private boardOn = true;
  private readonly dim = [1, 1, 0];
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

    this.daylight = new Daylight(this.three);
    this.world.takeLight(this.daylight);
    this.daylight.onChange((mood) => this.court.takeMood(mood));
    this.foe = this.neighbor('lesia');
    this.three.add(
      this.world.group,
      this.crowd.group,
      this.court.group,
      this.gallery.group,
      this.scuffs.mesh,
      this.caterpillar.group,
      this.snake.group,
      this.chalk.group,
      this.you.group,
      this.foe.group,
      this.titleYard.group,
      this.arrival.clouds.mesh,
    );
    canvas.addEventListener('webglcontextrestored', () => this.arrival.clouds.lost());
    this.warmUp();
  }

  /** Draws everything once, also what is still hidden, so the first dust or dunk does not stop the game to prepare it. */
  private warmUp(): void {
    // Handing over all shaders at once lets the graphics card work on them side by side.
    this.renderer.compile(this.three, this.rig.camera);
    this.renderer.initTexture(this.daylight.pool);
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
    // The bot lives nowhere.
    if (rival === 'bot') return;
    this.world.setOpponent(rival);
    this.titleYard.setPerson(rival);
  }

  say(call: Call): void {
    this.chalk.say(call);
  }

  prepare(rival: Rival): boolean {
    if (this.neighbors.has(rival)) return false;
    this.neighbor(rival);
    return true;
  }

  comeDown(again: boolean): void {
    if (this.rig.calm) this.setShot('play');
    else this.arrival.begin(this.rig.camera, again, () => this.show('play', true));
  }

  get flies(): boolean {
    return this.arrival.on;
  }

  hurry(): void {
    this.arrival.hurry();
  }

  get arrivesIn(): number {
    return Math.max(this.arrival.left, this.rig.left);
  }

  setShot(shot: Shot): number {
    // Out of the sky there is nothing to glide through: the clouds are gone, and a page shows nothing of the yard.
    const cut = this.arrival.flies;
    this.arrival.stop();
    return this.show(shot, cut);
  }

  private show(shot: Shot, cut = false): number {
    this.shot = shot;
    // From above nobody sees the windows, so the blocks keep them dark.
    this.world.setShot(shot === 'results' ? shot : 'play');
    this.world.live = shot === 'play';
    this.world.page = shot === 'title' || shot === 'pick' || shot === 'row';
    this.titleYard.setNear(shot === 'pick');
    // On its way to the page above the court and back, the camera still sees it.
    if (shot !== 'title') this.boardOn = shot !== 'results';
    this.settles = true;
    return this.rig.setShot(shot, cut);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.rig.resize(width, height);
    this.pixels.reset();
    this.applySize();
    this.fitTitle();
  }

  frameTitle(frame: TitleFrame): void {
    this.frame = frame;
    this.fitTitle();
  }

  slideGames(to: number, held: boolean): void {
    this.titleYard.slideGames(to, held);
  }

  private fitTitle(): void {
    const { frame, width, height } = this;
    if (!frame) return;
    this.rig.framings.title = framedAbove(frame, width, height);
    this.rig.framings.pick = framedNear(frame, width, height);
    this.settles = true;
    this.titleYard.layBall(frame.ball.x, frame.ball.y, frame, width, height);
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

  render(view: GameView, events: readonly GameEvent[], dt: number, gameDt: number): void {
    if (this.density !== window.devicePixelRatio) {
      // Moved to another screen. Not every browser calls that a resize.
      this.pixels.reset();
      this.applySize();
    } else if (!this.world.growing && !this.arrival.on && this.pixels.watch(dt)) {
      // Frames that also build the town, or show all of it, say nothing about how fast the phone draws in play.
      this.applySize();
    }
    this.update(view, events, dt, gameDt);
    this.draw();
  }

  update(game: GameView, gameEvents: readonly GameEvent[], dt: number, gameDt: number): void {
    // On the title there is no game to see, only the ball, and maybe one neighbor.
    const rests = this.shot === 'title' || this.shot === 'pick';
    const view = rests ? this.titleYard.still(game, dt) : game;
    const events = rests ? [] : gameEvents;
    const [me, foe] = view.players;
    this.steps.length = 0;
    this.you.group.visible = !rests;
    this.foe.group.visible = this.shot !== 'title';
    this.titleYard.group.visible = this.shot === 'pick';
    this.gallery.group.visible = this.scuffs.mesh.visible = this.chalk.group.visible = !rests;
    // Nothing is counted in a round of practice.
    this.court.scoreboardOn = this.boardOn && game.round === null;
    if (this.shot === 'pick') {
      const show = this.titleYard.show(view, dt);
      this.foe.update(show.view.players[1], show.view.players[0], show.view, show.events, dt);
    } else if (!rests) {
      this.you.update(me, foe, view, events, gameDt, this.steps);
      this.foe.update(foe, me, view, events, gameDt, this.steps);
    }
    this.light(dt);
    this.court.update(view, events, this.steps, dt, rests ? dt : gameDt);
    this.crowd.update(view, events, dt);
    this.world.haste = this.arrival.inside ? HASTE.cloud : rests ? HASTE.page : HASTE.play;
    this.world.update(view, events, dt);
    this.rig.react(events);
    if (this.settles && this.frame) {
      if (this.shot === 'pause') this.rig.framings.pause = framedPause(game, this.rig.yaw, this.frame, this.width, this.height);
      if (this.shot === 'row' && game.round) {
        const { tries, part } = game.round;
        if (part === 'dribbling') this.rig.framings.row = framedAlong(groundOf(tries), this.frame, this.width, this.height);
        else {
          const { links, head } = rowOf(tries, part);
          this.rig.framings.row = framedRow([...links, head], this.frame, this.width, this.height);
        }
      }
      this.settles = false;
    }
    // The camera and the marks on the court stay with the game, ready for its first picture.
    this.rig.update(game, dt);
    this.gallery.update(game, gameEvents, gameDt);
    this.scuffs.update(game, gameEvents, gameDt);
    this.caterpillar.update(game, gameDt);
    this.snake.update(game, gameDt);
    if (rests) this.caterpillar.group.visible = this.snake.group.visible = false;
    this.chalk.update(game, gameEvents, this.rig.camera, this.rig.yaw, this.width, this.height, gameDt);
    this.fly(dt);
  }

  /** Last of all, because everything else wants the camera where the game has it. */
  private fly(dt: number): void {
    const { arrival, rig: { camera } } = this;
    this.down.copy(camera.position);
    arrival.update(camera, dt, !this.world.growing);
    const up = camera.position.y - this.down.y;
    const aloft = arrival.flies;
    if (aloft || this.aloft) {
      this.world.fromTheSky(aloft, camera.position.x - this.down.x, up, camera.position.z - this.down.z);
      const near = camera.position.y < CAMERA.sky.people;
      this.crowd.group.visible = near;
      if (!near) this.you.group.visible = this.foe.group.visible = false;
    }
    this.aloft = aloft;
  }

  private light(dt: number): void {
    const page = DIM[this.shot];
    const { dim } = this;
    if (!page && dim[0] === 1 && dim[1] === 1 && dim[2] === 0) return;
    [...(page ?? [1, 1]), page ? 1 : 0].forEach((to, i) => (dim[i] = Math.abs(dim[i] - to) < 0.002 ? to : ease(dim[i], to, DIM_TIME, dt)));
    const [ground, lines, share] = dim;
    this.court.dim(ground, lines);
    this.daylight.page(share);
    // The sand beyond the fence keeps the light of the hour. It is far paler than the court, so it has to give way more.
    this.world.ground = (ground * lerp(1, Math.min(1, 1 / sun.glare.value), share)) ** 2.5;
  }

  draw(camera: Camera = this.rig.camera): void {
    if (this.arrival.still) return;
    this.arrival.paint(this.renderer, this.daylight.fog.color);
    this.renderer.render(this.three, camera);
  }
}

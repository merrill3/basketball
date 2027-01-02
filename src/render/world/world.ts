import type { Vector3 } from 'three';
import { Group, MathUtils, Mesh, MeshLambertMaterial } from 'three';
import type { PersonId } from '../../config.ts';
import { Rng } from '../../sim/rng.ts';
import type { GameEvent } from '../../sim/types.ts';
import type { ExtraSpot } from '../crowd/extras.ts';
import type { Daylight } from '../daylight/daylight.ts';
import { GameClock } from '../daylight/game-clock.ts';
import { filmOn, shadeOf } from '../daylight/moods.ts';
import { underTheSun } from '../daylight/sunlit.ts';
import { PALETTE } from '../palette.ts';
import type { Shot } from '../stage.ts';
import type { GameView } from '../view.ts';
import { Breeze } from './breeze.ts';
import { Cat } from './cat.ts';
import { Faces } from './faces.ts';
import { buildGround } from './ground.ts';
import { HomeLights } from './homes.ts';
import { Lamps } from './lamps.ts';
import { LOOKOUTS } from './lookouts.ts';
import { Neighbors } from './neighbors.ts';
import { Scoreboard } from './scoreboard.ts';
import { Sky } from './sky.ts';
import { Swifts } from './swifts.ts';
import { buildTower, TOWER, windowSpot } from './tower.ts';
import { Town } from './town.ts';
import { buildYard } from './yard.ts';

export { TOWER };

/** Glass that faces the sun throws it back, each pane a little differently. */
const FLASHES = /* glsl */ `
  float pane = floor(vPlace.y / 1.4) * 7.0 + floor((vPlace.x - vPlace.z) / 1.7) * 3.0;
  float flash = smoothstep(0.66, 1.0, fract(sin(pane * 91.7) * 4375.5));
  reflectedLight.directDiffuse += vGlass * sunny * faces * sunLight * (0.03 + 0.2 * flash);
`;

/** How far the game has come, 0..1. Practice has no end, so there it is always the same hour. */
function partOf({ rules: { target, seconds }, score, clock, winner }: GameView): number {
  if (winner !== null) return 1;
  if (target !== null) return Math.min(1, Math.max(...score) / target);
  return seconds === null || clock === null ? 0 : MathUtils.clamp(1 - clock / seconds, 0, 1);
}

const paint = (name: string): MeshLambertMaterial => new MeshLambertMaterial({ vertexColors: true, flatShading: true, name });

/** The yard outside the fence: sky, ground, the two blocks that keep score, and all around them. */
export class World {
  readonly group = new Group();
  /** Places on the balconies for people who watch from home. */
  readonly viewpoints: readonly ExtraSpot[];
  private readonly lamps = new Lamps();
  private readonly breeze = new Breeze();
  private readonly sky = new Sky();
  private readonly town = new Town();
  private readonly swifts = new Swifts();
  private readonly neighbors = new Neighbors();
  private readonly scoreboard: Scoreboard;
  private readonly homes: HomeLights;
  private readonly cat: Cat;
  private readonly earth = paint('earth');
  private light: Daylight | null = null;
  readonly clock = new GameClock();
  /** The ground is a page to read: trees and houses cast no shadow on it. */
  page = false;
  /** The screen shows play. */
  live = false;
  /** Milliseconds of every frame for building the town, as long as it is not done. */
  haste = 3;
  private person: PersonId = 'lesia';
  private shot: Shot = 'play';

  constructor() {
    const { lamps } = this;
    const walls = new Faces();
    this.scoreboard = new Scoreboard(
      lamps,
      buildTower(walls, lamps, new Rng(21), -1, { light: PALETTE.youLight, paint: PALETTE.you, numeral: 0x3a2a1e }),
      buildTower(walls, lamps, new Rng(34), 1, { light: PALETTE.foeLight, paint: 0xb4462c, numeral: PALETTE.lines }, Object.values(LOOKOUTS)),
    );
    const yard = buildYard(walls, lamps);
    this.viewpoints = yard.viewpoints;
    this.homes = new HomeLights(lamps, yard.homes, new Rng(55));
    this.cat = new Cat(yard.garages);
    const { earth } = this;
    const props = paint('props');
    lamps.material.name = 'walls';
    this.breeze.material.name = 'breeze';
    underTheSun(earth, 'ground');
    underTheSun(props, 'far');
    underTheSun(lamps.material, 'far', FLASHES);
    underTheSun(this.breeze.material, 'far');
    const ground = new Mesh(buildGround(), earth);
    ground.receiveShadow = true;
    this.group.add(
      new Mesh(walls.build(), lamps.material),
      new Mesh(yard.props, props),
      new Mesh(yard.loose, this.breeze.material),
      ground,
      this.cat.group,
      this.neighbors.group,
      this.swifts.mesh,
      this.town.mesh,
      this.town.rest,
      this.sky.group,
    );
  }

  /** The sky, the homes and the lamps at the doors follow the light. */
  takeLight(light: Daylight): void {
    this.light = light;
    light.onChange((mood, hour) => {
      this.sky.show(mood);
      this.town.show(mood, filmOn(hour));
      this.homes.settle(mood.homes);
      this.lamps.dim(Math.min(1, 0.06 + mood.homes * 5));
      this.lamps.color(this.lamps.puddles, mood.sky[4]);
    });
    this.moveOn(0, 0, 0);
  }

  /** How far the game has come moves the hour on, and the shadow climbs the towers. */
  private moveOn(part: number, played: number, dt: number): void {
    this.clock.follow(part, played, this.live, dt);
    const { hour } = this.clock;
    const shaded = shadeOf(hour);
    const { base, floors, floorHeight } = TOWER;
    // Clear of the foot and of the roof, or a stripe of light would stay.
    const line = shaded <= 0 ? base - 9 : base + shaded * floors * floorHeight + (shaded >= 1 ? 9 : 0);
    this.light?.set(hour, line, this.page);
  }

  /** How bright the ground outside the fence is, 1 as in the game. Words of a page can reach that far. */
  set ground(share: number) {
    this.earth.color.setScalar(share);
  }

  /** The middle of that neighbor's window, which the title screen labels. */
  windowOf(person: PersonId, out: Vector3): Vector3 {
    return windowSpot(LOOKOUTS[person], out);
  }

  /** Lights that neighbor's window on the title screen. */
  setOpponent(person: PersonId): void {
    this.person = person;
    this.scoreboard.setOpponent(person);
  }

  setShot(shot: Shot): void {
    this.shot = shot;
    this.scoreboard.setShot(shot);
  }

  /** The town is still being built, and every frame does some of it on the side. */
  get growing(): boolean { return this.town.growing; }

  /** The camera is `height` meters above where it is in play, and `x`, `z` beside it: all of the town shows, and the sky goes along. 0 is play. */
  fromTheSky(on: boolean, x = 0, height = 0, z = 0): void {
    this.sky.group.position.set(x, height, z);
    const fog = this.light?.rise(height);
    if (fog) this.town.fromTheSky(on, 1 - MathUtils.smoothstep(height, 6, 90), fog);
  }

  /** `dt` is real time, so the yard stays alive while the game is paused. */
  update(view: GameView, _events: readonly GameEvent[], dt: number): void {
    this.breeze.update(dt);
    this.sky.update(dt);
    // No page looks up to the town, play does.
    if (!this.page) this.town.stand();
    this.town.grow(this.haste);
    this.moveOn(partOf(view), view.time, dt);
    this.swifts.update(dt);
    this.homes.update(dt);
    this.cat.update(dt);
    this.scoreboard.update(view, dt);
    this.neighbors.update(this.shot === 'title' ? this.person : null, dt);
  }
}

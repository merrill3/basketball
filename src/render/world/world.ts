import type { Vector3 } from 'three';
import { Group, Mesh } from 'three';
import type { Difficulty } from '../../config.ts';
import { Rng } from '../../sim/rng.ts';
import type { GameEvent } from '../../sim/types.ts';
import type { ExtraSpot } from '../crowd/extras.ts';
import { solid } from '../lowpoly.ts';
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
import { buildYard } from './yard.ts';

export { TOWER };

/** The yard outside the fence: sky, ground, the two blocks that keep score, and all around them. */
export class World {
  readonly group = new Group();
  /** Places on the balconies for people who watch from home. */
  readonly viewpoints: readonly ExtraSpot[];
  private readonly lamps = new Lamps();
  private readonly breeze = new Breeze();
  private readonly sky = new Sky();
  private readonly swifts = new Swifts();
  private readonly neighbors = new Neighbors();
  private readonly scoreboard: Scoreboard;
  private readonly homes: HomeLights;
  private readonly cat: Cat;
  private level: Difficulty = 'medium';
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
    const ground = new Mesh(buildGround(), solid);
    ground.receiveShadow = true;
    this.group.add(
      new Mesh(walls.build(), lamps.material),
      new Mesh(yard.props, solid),
      new Mesh(yard.loose, this.breeze.material),
      ground,
      this.cat.group,
      this.neighbors.group,
      this.swifts.mesh,
      this.sky.backdrop,
      this.sky.clouds,
    );
  }

  /** The middle of that neighbor's window, which the title screen labels. */
  windowOf(level: Difficulty, out: Vector3): Vector3 {
    return windowSpot(LOOKOUTS[level], out);
  }

  /** Lights that neighbor's window on the title screen. */
  setOpponent(level: Difficulty): void {
    this.level = level;
    this.scoreboard.setOpponent(level);
  }

  setShot(shot: Shot): void {
    this.shot = shot;
    this.scoreboard.setShot(shot);
  }

  /** `dt` is real time, so the yard stays alive while the game is paused. */
  update(view: GameView, _events: readonly GameEvent[], dt: number): void {
    this.breeze.update(dt);
    this.sky.update(dt);
    this.swifts.update(dt);
    this.homes.update(dt);
    this.cat.update(dt);
    this.scoreboard.update(view, dt);
    this.neighbors.update(this.shot === 'title' ? this.level : null, dt);
  }
}

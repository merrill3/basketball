import type { MeshBasicMaterial } from 'three';
import { Color, Group, Mesh, MeshLambertMaterial } from 'three';
import type { Mood } from '../daylight/moods.ts';
import { sun } from '../daylight/sunlit.ts';
import type { GameEvent } from '../../sim/types.ts';
import { merge, solid } from '../lowpoly.ts';
import type { Footfall, GameView } from '../view.ts';
import { Ball } from './ball.ts';
import { ChainLink } from './chain-link.ts';
import { Dust } from './dust.ts';
import { curb, manhole, weeds } from './edge.ts';
import { fenceMetal } from './fence.ts';
import { groundMarks } from './ground-marks.ts';
import { Ground } from './ground.ts';
import { Hoop, pole } from './hoop.ts';
import { Scoreboard } from './scoreboard.ts';
import { LampLight, lampPost } from './lamp.ts';
import { Net } from './net.ts';
import { Trail } from './trail.ts';

/**
 * Pole and posts. Pipes have long faces that the camera often sees edge-on, and
 * such a sliver can show through the board in front of it. Steep faces are
 * therefore drawn a little farther away than they are.
 */
const steel = new MeshLambertMaterial({ vertexColors: true, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1 });

const WHITE = new Color(0xffffff);

/** The court inside the fence: ground, lines, hoop, net, ball, lamp pole, dust and marks. */
export class Court {
  readonly group = new Group();
  private readonly ground = new Ground();
  private readonly marks = groundMarks();
  private readonly chainLink = new ChainLink();
  private readonly hoop = new Hoop();
  /** Hung on the board, so it shakes with it. */
  private readonly scoreboard = new Scoreboard();
  private readonly net = new Net(this.hoop.ring.matrixWorld);
  private readonly ball = new Ball();
  private readonly trail = new Trail();
  private readonly dust = new Dust();
  private readonly lamp = new LampLight();

  constructor() {
    const metal = new Mesh(merge([pole(), ...fenceMetal()]), steel);
    metal.castShadow = true;
    metal.receiveShadow = true;
    // Low things and the lamp's own pole throw no shadow anyone would miss.
    const low = new Mesh(merge([...curb(), ...weeds(), ...manhole(), ...lampPost()]), solid);
    low.receiveShadow = true;
    this.hoop.group.add(this.scoreboard.group);
    this.group.add(this.ground.mesh, metal, low, this.hoop.group, this.net.mesh, this.ball.mesh, this.lamp.group);
    // Half see-through things are drawn after everything else in the yard, the farther ones first.
    [this.marks, this.chainLink.mesh, this.trail.mesh, this.dust.mesh].forEach((mesh, i) => {
      mesh.renderOrder = i + 1;
      this.group.add(mesh);
    });
  }

  /** The wire takes the color of the sky, and the lamp comes on when the sun leaves the court. */
  takeMood(mood: Mood): void {
    (this.chainLink.mesh.material as MeshBasicMaterial).color.set(mood.above).lerp(WHITE, 0.5).multiplyScalar(mood.wire);
    this.lamp.group.visible = sun.lampShare.value > 0;
  }

  /** How clearly the circle for the timing of your shot shows, 0..1. */
  set timingHelp(strength: number) {
    this.ground.timingHelp = strength;
  }

  /** Whether the lamps of the scoreboard are lit. */
  set scoreboardOn(on: boolean) {
    this.scoreboard.on = on;
  }

  /** Darker ground and fainter lines, for a page with something to read on it. 1 is as in the game. */
  dim(ground: number, lines: number): void {
    this.ground.dim(ground, lines);
  }

  /** `dt` is real time. `gameDt` is game time: 0 while paused, slower in slow motion. */
  update(view: GameView, events: readonly GameEvent[], steps: readonly Footfall[], dt: number, gameDt: number): void {
    this.ground.update(view, events, gameDt);
    this.hoop.update(events, gameDt);
    this.scoreboard.update(view, gameDt);
    this.net.update(view.ball, events, this.hoop.ring.matrixWorld, this.hoop.moving, gameDt);
    this.ball.update(view, gameDt);
    this.trail.update(view, gameDt);
    this.dust.update(view, events, steps, gameDt);
    this.chainLink.update(events, gameDt);
    this.lamp.update(dt);
  }
}

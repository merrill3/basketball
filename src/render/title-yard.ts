import { Group, Mesh, PerspectiveCamera, PlaneGeometry, Vector3 } from 'three';
import type { MeshLambertMaterial } from 'three';
import { BALL } from '../config.ts';
import type { PersonId } from '../config.ts';
import { BODIES } from '../sim/body.ts';
import type { GameEvent } from '../sim/types.ts';
import { clamp } from '../sim/vec.ts';
import { ChalkSheet, YELLOW } from './court/chalk-sheet.ts';
import { PEOPLE } from '../people.ts';
import type { Framing } from './camera.ts';
import { ease } from './camera.ts';
import { floorPaint } from './court/floor-paint.ts';
import { GAME_BOX, GameRow } from './court/game-row.ts';
import type { TitleFrame } from './stage.ts';
import type { GameView, PlayerView } from './view.ts';

/** Meters of ground per unit of the title, on a phone on its side, and the whole width of an upright one. */
const PER_UNIT = 0.0094;
const UPRIGHT_WIDTH = 3.02;
/** The far line of the court. It runs through the free strip of the title. */
const FAR_LINE = 11.02;
const ABOVE_FOV = 30;
/** Upright you stand beside the same patch of ground, a quarter turn further: this far right of the middle. */
const BESIDE = 1.2;

/** The box a neighbor stands in on their own page: its middle, its side, and how far behind the middle they stand. */
const BOX = { x: 0, z: 9.1, side: 1.9, behind: 0.42 };
/** The row of games lies in front of it: its far and its near edge. */
const ROW_Z = { far: BOX.z + BOX.side / 2 + 0.1, near: BOX.z + BOX.side / 2 + 0.1 + GAME_BOX.deep };
/** Where the camera stands for both, how high it looks, and its lens. */
const NEAR = { height: 3.15, z: 14.5, look: 0.64, fov: 35.4 };
const NEAR_UPRIGHT = { height: 3, z: 15 };
/** Top of the tallest neighbor with a hand up, in meters. */
const REACH = 2.3;
/** How far the hand that films moves. */
const DRIFT = 0.03;

/** Seconds in which the ball rolls over to another box. */
const ROLL = 0.45;
/** Pixels per meter of the chalk on the ground. */
const DENSE = 220;

const flat = new PlaneGeometry(1, 1);
flat.rotateX(-Math.PI / 2);

/** How far away the camera has to be to see this many meters from top to bottom. */
const heightFor = (meters: number): number => meters / 2 / Math.tan((ABOVE_FOV * Math.PI) / 360);

/** Straight down on the ground, at the same scale on every phone. */
export function framedAbove(frame: TitleFrame, width: number, height: number): Framing {
  const per = frame.upright ? UPRIGHT_WIDTH / width : PER_UNIT / frame.unit;
  const up = heightFor(height * per);
  // A hair off, so that it is clear which way is up.
  if (frame.upright) {
    const z = FAR_LINE - (width / 2) * per;
    return { from: [BESIDE - 0.0001, up, z], at: [BESIDE, 0, z], fov: ABOVE_FOV, drift: 0 };
  }
  const z = FAR_LINE - (frame.line - height / 2) * per;
  return { from: [0, up, z + 0.0001], at: [0, 0, z], fov: ABOVE_FOV, drift: 0 };
}

/** Somebody in their box: left of the words, or above them on an upright phone. */
export function framedNear({ upright, person }: TitleFrame, width: number, height: number): Framing {
  if (upright) return framedBetween(person.head, person.feet, height);
  const away = NEAR.z - BOX.z;
  const wanted = Math.tan((NEAR.fov * Math.PI) / 360);
  // The box must fit beside the words as well.
  const tan = Math.max(wanted, (BOX.side * 1.15 * height) / (person.x * 2 * 2 * away));
  const off = (width / 2 - person.x) * ((2 * Math.hypot(away, NEAR.height - NEAR.look) * tan) / height);
  return { from: [BOX.x + off, NEAR.height, NEAR.z], at: [BOX.x + off, NEAR.look, BOX.z], fov: (Math.atan(tan) * 360) / Math.PI, drift: DRIFT };
}

/** Where the row of games is on the page of a neighbor, in CSS pixels. */
export interface RowOnScreen {
  /** The middle of the game that is chosen, and from one game to the next. */
  middle: number;
  step: number;
  top: number;
  bottom: number;
}

export function rowOnScreen(frame: TitleFrame, width: number, height: number): RowOnScreen {
  const { from, at, fov } = framedNear(frame, width, height);
  const camera = new PerspectiveCamera(fov, width / height);
  camera.position.set(...from);
  camera.lookAt(...at);
  camera.updateMatrixWorld();
  const seen = (x: number, z: number): [number, number] => {
    const p = new Vector3(x, 0, z).project(camera);
    return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
  };
  const z = (ROW_Z.far + ROW_Z.near) / 2;
  const [middle] = seen(BOX.x, z);
  return { middle, step: seen(BOX.x + GAME_BOX.wide, z)[0] - middle, top: seen(BOX.x, ROW_Z.far)[1], bottom: seen(BOX.x, ROW_Z.near)[1] };
}

/** The view that has the top of a neighbor on one line of the screen, and the near side of the row of games on another. */
function framedBetween(head: number, feet: number, height: number): Framing {
  const { height: up, z } = NEAR_UPRIGHT;
  const toHead = Math.atan2(REACH - up, z - BOX.z + BOX.behind);
  const toFeet = Math.atan2(-up, z - ROW_Z.near);
  const middle = height / 2;
  // How long the lens has to be, in pixels, when the camera is tipped this far. The more it looks down, the higher both of them are.
  const lens = (tip: number): number => (feet - head) / (Math.tan(tip - toFeet) - Math.tan(tip - toHead));
  let from = -1.1;
  let to = 0.6;
  for (let i = 0; i < 40; i++) {
    const tip = (from + to) / 2;
    if (middle + lens(tip) * Math.tan(tip - toHead) > head) to = tip;
    else from = tip;
  }
  const tip = (from + to) / 2;
  const away = z - BOX.z;
  return {
    from: [BOX.x, up, z],
    at: [BOX.x, up + Math.tan(tip) * away, BOX.z],
    fov: (Math.atan(middle / lens(tip)) * 360) / Math.PI,
    drift: DRIFT,
  };
}

/** The pause: at least this many meters of ground from top to bottom, and at most. Around everybody stays a little room. */
const PAUSED = { least: 6, most: 13, room: 1.3 };

/** Straight down on both players and the ball as they are, turned as the game was, in the part of the page that is left to them. */
export function framedPause({ players: [me, foe], ball }: GameView, yaw: number, { free }: TitleFrame, width: number, height: number): Framing {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  // To the right and down on the screen.
  const seen = [me, foe, ball].map(({ x, z }): [number, number] => [x * cos - z * sin, x * sin + z * cos]);
  const span = (i: 0 | 1): [middle: number, size: number] => {
    const all = seen.map((each) => each[i]);
    const [least, most] = [Math.min(...all), Math.max(...all)];
    return [(least + most) / 2, most - least + 2 * PAUSED.room];
  };
  let [right, wide] = span(0);
  let [down, high] = span(1);
  const { least, most } = PAUSED;
  const wanted = Math.max((high * height) / free.h, (wide * height) / free.w);
  const meters = clamp(wanted, least, most);
  // Too far apart to see everybody: then you are the one in the middle.
  if (wanted > most) [right, down] = seen[0];
  const per = meters / height;
  right += (width / 2 - free.x - free.w / 2) * per;
  down += (height / 2 - free.y - free.h / 2) * per;
  const x = right * cos + down * sin;
  const z = -right * sin + down * cos;
  // A hair off, so that it is clear which way is up.
  return { from: [x + sin * 0.0001, heightFor(meters), z + cos * 0.0001], at: [x, 0, z], fov: ABOVE_FOV, drift: 0 };
}

/** The row of a finished practice: the most pixels for a meter, for a layout of one pixel per unit, and the ground that its feet and feelers need, in meters. */
const ROW = { largest: 50, around: 0.42, edge: 8 };

interface Circle {
  x: number;
  z: number;
  r: number;
}

/** Straight down on the whole row, as large as it can be with nothing of the page on top of it. */
export function framedRow(row: readonly Circle[], { covered, unit }: TitleFrame, width: number, height: number): Framing {
  const most = (side: 1 | -1, of: 'x' | 'z'): number => side * Math.max(...row.map((each) => side * each[of] + each.r + ROW.around));
  const box = { left: most(-1, 'x'), right: most(1, 'x'), top: most(-1, 'z'), bottom: most(1, 'z') };
  const edge = ROW.edge * unit;
  const hides = (per: number, x: number, y: number): boolean =>
    row.some((each) => {
      const at = [x + each.x * per, y + each.z * per];
      return covered.some((c) => Math.hypot(at[0] - clamp(at[0], c.x, c.x + c.w), at[1] - clamp(at[1], c.y, c.y + c.h)) < (each.r + ROW.around) * per);
    });
  // Where the hoop is on the screen. Nothing fits: then all of it, in the middle.
  let per = Math.min(width / (box.right - box.left), height / (box.bottom - box.top));
  let best = [width / 2 - ((box.left + box.right) / 2) * per, height / 2 - ((box.top + box.bottom) / 2) * per];
  for (let size = ROW.largest * unit; size > 8; size *= 0.96) {
    const free = [width - 2 * edge - (box.right - box.left) * size, height - 2 * edge - (box.bottom - box.top) * size];
    if (Math.min(...free) < 0) continue;
    const steps = 24;
    let least = Infinity;
    for (let i = 0; i <= steps; i++) {
      for (let k = 0; k <= steps; k++) {
        const x = edge - box.left * size + (free[0] * i) / steps;
        const y = edge - box.top * size + (free[1] * k) / steps;
        const off = Math.hypot(free[0] * (i / steps - 0.5), free[1] * (k / steps - 0.5));
        if (off >= least || hides(size, x, y)) continue;
        least = off;
        best = [x, y];
      }
    }
    if (least === Infinity) continue;
    per = size;
    break;
  }
  const x = (width / 2 - best[0]) / per;
  const z = (height / 2 - best[1]) / per;
  return { from: [x, heightFor(height / per), z + 0.0001], at: [x, 0, z], fov: ABOVE_FOV, drift: 0 };
}

/** The same for a row that runs from the hoop straight ahead. On a wide screen it lies along it, with the hoop to the right. */
export function framedAlong(row: readonly Circle[], frame: TitleFrame, width: number, height: number): Framing {
  if (height > width) return framedRow(row, frame, width, height);
  const { from, at, ...how } = framedRow(row.map(({ x, z, r }) => ({ x: -z, z: x, r })), frame, width, height);
  // Turned back. A hair off to the right, so that it is clear which way is up.
  return { ...how, from: [at[2] + 0.0001, from[1], -at[0]], at: [at[2], 0, -at[0]] };
}

/** What the title shows instead of the game: the ball in a box, seen from above, or a neighbor who shows off in theirs. */
export class TitleYard {
  /** The box on the ground, with the painting and the floor of whoever stands in it. */
  readonly group = new Group();
  private readonly boxes = new Map<PersonId, Mesh>();
  private person: PersonId = 'lesia';
  private near = false;
  private clock = 0;
  private fresh = true;
  private placed = false;
  private readonly ball = new Vector3();
  private readonly goal = new Vector3();
  /** On the corner of the game that is chosen. */
  private readonly corner = new Vector3(BOX.x + 0.34, BALL.radius, ROW_Z.far + 0.2);
  private readonly games = new GameRow(flat, (ROW_Z.far + ROW_Z.near) / 2);
  private upright = false;
  private readonly began: GameEvent[] = [{ type: 'over', winner: 1 }];
  private readonly nothing: GameEvent[] = [];

  constructor() {
    this.group.add(this.games.group);
  }

  /** The row of games goes there: under a thumb, or to rest. */
  slideGames(to: number, held: boolean): void {
    this.games.slide(to, held);
    if (!this.near) this.games.settle();
  }

  setPerson(person: PersonId): void {
    if (person === this.person && this.boxes.has(person)) return;
    this.person = person;
    this.fresh = true;
    if (!this.boxes.has(person)) this.boxes.set(person, this.draw(person));
    for (const [who, box] of this.boxes) box.visible = who === person;
  }

  /** Close to them, or from above. */
  setNear(near: boolean): void {
    if (near && !this.near) this.fresh = true;
    this.near = near;
  }

  /** The ball lies at this point of the screen, seen from above. */
  layBall(x: number, y: number, frame: TitleFrame, width: number, height: number): void {
    this.upright = frame.upright;
    const per = frame.upright ? UPRIGHT_WIDTH / width : PER_UNIT / frame.unit;
    const { at } = framedAbove(frame, width, height);
    // It is a little nearer to the camera than the ground.
    const nearer = 1 - BALL.radius / heightFor(height * per);
    const right = (x - width / 2) * per * nearer;
    const down = (y - height / 2) * per * nearer;
    if (frame.upright) this.goal.set(at[0] - down, BALL.radius, at[2] + right);
    else this.goal.set(at[0] + right, BALL.radius, at[2] + down);
  }

  /** The yard without a game: nobody stands anywhere, and the ball rolls to its box. */
  still(view: GameView, dt: number): GameView {
    const to = this.near ? this.corner : this.goal;
    // Upright there is nothing beside the row.
    const slid = this.near ? this.games.update(dt, !this.upright) : 0;
    const before = this.ball.clone();
    if (this.placed) this.ball.set(ease(before.x, to.x, ROLL, dt), to.y, ease(before.z, to.z, ROLL, dt));
    else this.ball.copy(to);
    this.placed = true;
    // It stays where it is and turns while the ground slides away under it.
    const vx = dt > 0 ? (this.ball.x - before.x - slid) / dt : 0;
    const vz = dt > 0 ? (this.ball.z - before.z) / dt : 0;
    const rolls = (speed: number): number => clamp(speed / BALL.radius, -40, 40);
    const [me, foe] = view.players;
    return {
      ...view,
      phase: 'check',
      needsClear: false,
      upForGrabs: false,
      players: [gone(me), this.near ? this.standing(foe) : gone(foe)],
      ball: { ...view.ball, x: this.ball.x, y: this.ball.y, z: this.ball.z, vx: 0, vy: 0, vz: 0, spinX: rolls(vz), spinY: 0, spinZ: rolls(-vx), owner: null, inNet: false, shot: null },
    };
  }

  /** The same for the neighbor alone: they have just won, and have all the time in the world. */
  show(still: GameView, dt: number): { view: GameView; events: readonly GameEvent[] } {
    const { fresh } = this;
    if (fresh) this.clock = 0;
    this.fresh = false;
    this.clock += dt;
    const [me, foe] = still.players;
    return {
      view: { ...still, time: this.clock, phase: 'over', winner: 1, players: [{ ...me, x: BOX.x, z: NEAR_UPRIGHT.z + 2 }, foe] },
      events: fresh ? this.began : this.nothing,
    };
  }

  private standing(foe: PlayerView): PlayerView {
    return { ...still(foe), body: BODIES[this.person], x: BOX.x, z: BOX.z - BOX.behind, yaw: Math.PI + 0.06 };
  }

  /** Lies on the ground, so the light, the shadows and the feet are those of the yard. */
  private draw(person: PersonId): Mesh {
    const { side } = BOX;
    const canvas = document.createElement('canvas');
    const sheet = new ChalkSheet(canvas, side * 100, side * 100, DENSE / 100, 9);
    sheet.box(8, 8, side * 100 - 16, side * 100 - 16, 5.6, { color: YELLOW, rubs: 0.2, rough: 1.4 });
    sheet.picture(person, side * 50, side * 69, side * 52, YELLOW);
    // Two digits are smaller, or the shoes stand on the second one.
    const { floor } = PEOPLE[person];
    sheet.word(String(floor), 18, 50, floor > 9 ? 28 : 38, { color: YELLOW, weight: 900 });
    const { material } = floorPaint(canvas);
    (material as MeshLambertMaterial).color.set('#ffffff');
    // The ground is darker around it. Without this the yellow would turn brown.
    material.emissive.set('#5a5040');
    const mesh = new Mesh(flat, material);
    mesh.position.set(BOX.x, 0.014, BOX.z);
    mesh.scale.set(side, 1, side);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    this.group.add(mesh);
    return mesh;
  }
}

/** Somebody without a ball who does nothing. */
const still = (p: PlayerView): PlayerView => ({
  ...p, y: 0, vx: 0, vy: 0, vz: 0, speed: 0, wantX: 0, wantZ: 0, action: 'free', actionTime: 0, airborne: false,
  hasBall: false, dribbling: false, guarded: 0, shotKind: null, released: false, hands: 0, high: 0, post: 0, sits: 0,
});

/** So far away that not even their shadow is in the picture. */
const gone = (p: PlayerView): PlayerView => ({ ...still(p), x: 90, z: 90 });

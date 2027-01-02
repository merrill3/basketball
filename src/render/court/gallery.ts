import type { MeshLambertMaterial } from 'three';
import { Group, Mesh, PlaneGeometry } from 'three';
import type { GameEvent } from '../../sim/types.ts';
import { clamp01 } from '../../sim/vec.ts';
import type { GameView } from '../view.ts';
import { asOnTheGround, floorPaint } from './floor-paint.ts';
import { paint, paints } from './paintings.ts';

const LIFT = 0.011;
/**
 * The big one, between the paint and the arc: in the middle both players would stand in front of it.
 * Where it lies, how wide it is, and how much longer than wide, so that it looks right from the low camera.
 */
const BIG = { x: 4.3, z: 2.1, size: 3.5, long: 1.45, covers: 0.68 };
/** It stays this long after play has begun, and then takes this long to go. */
const STAYS = 1.4;
const GOES = 1.6;
const COMES = 0.35;
/** The small ones, in the dirt around the hopscotch and along the other side. */
const SMALL = { size: 1.25, long: 1.25, covers: 0.6 };
const SPOTS: Readonly<Record<string, readonly [x: number, z: number]>> = {
  tymko: [-8.45, 6.0],
  vasyl: [8.45, 1.0],
  marko: [-8.4, 0.9],
  lesia: [8.45, 2.8],
  halyna: [8.45, 6.4],
  zlata: [-8.45, 7.9],
  ihor: [-8.4, -0.8],
  ostap: [8.45, 4.6],
};

const flat = new PlaneGeometry(1, 1);
flat.rotateX(-Math.PI / 2);

/**
 * What the neighbors painted. The one you play lies on the court as a game
 * begins, and play wears it away. Once you have beaten somebody, a small one stays beside the court.
 */
export class Gallery {
  readonly group = new Group();
  private readonly paintings = new Map<string, { big: Mesh; small: Mesh; paint: MeshLambertMaterial }>();
  private person = '';
  private left = 0;
  private time = 0;
  private shown = 0;

  /** Whose painting lies on the court. */
  setOpponent(person: string): void {
    this.person = person;
    if (paints(person)) this.painting(person);
    for (const [who, { big }] of this.paintings) big.visible = who === person;
    this.time = Infinity;
  }

  /** Everybody you have ever beaten. */
  setBeaten(people: readonly string[]): void {
    for (const person of people) if (paints(person) && SPOTS[person]) this.painting(person).small.visible = true;
  }

  private painting(person: string): { big: Mesh; small: Mesh; paint: MeshLambertMaterial } {
    const before = this.paintings.get(person);
    if (before) return before;
    const { material } = floorPaint(paint(person));
    material.opacity = 0;
    const kept = asOnTheGround(material.clone());
    kept.opacity = SMALL.covers;
    const big = this.lay(material, BIG.x, BIG.z, BIG.size, BIG.long);
    const [x, z] = SPOTS[person] ?? [0, 0];
    const small = this.lay(kept, x, z, SMALL.size, SMALL.long);
    // Nobody hung them up with a ruler.
    small.rotation.y = ((person.charCodeAt(1) % 7) - 3) * 0.05;
    const made = { big, small, paint: material };
    this.paintings.set(person, made);
    return made;
  }

  private lay(material: MeshLambertMaterial, x: number, z: number, size: number, long: number): Mesh {
    const mesh = new Mesh(flat, material);
    mesh.position.set(x, LIFT, z);
    mesh.scale.set(size, 1, size * long);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    mesh.visible = false;
    this.group.add(mesh);
    return mesh;
  }

  /** `dt` is game time. */
  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    // Another game has begun.
    if (view.time < this.time) {
      this.left = STAYS + GOES;
      this.shown = 0;
    }
    this.time = view.time;
    // It waits until play begins, and nobody plays on the title.
    if (view.phase === 'live' || events.some((e) => e.type === 'live')) this.left = Math.max(0, this.left - dt);
    this.shown = Math.min(1, this.shown + dt / COMES);
    const painting = this.paintings.get(this.person);
    if (!painting) return;
    painting.paint.opacity = BIG.covers * this.shown * clamp01(this.left / GOES);
    painting.big.visible = painting.paint.opacity > 0;
  }
}

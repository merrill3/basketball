import type { CanvasTexture, MeshLambertMaterial } from 'three';
import { Group, Mesh, PlaneGeometry } from 'three';
import { Rng } from '../../sim/rng.ts';
import type { GameView } from '../view.ts';
import { loadLetters, writeInChalk } from './chalk-letters.ts';
import { floorPaint } from './floor-paint.ts';

const LIFT = 0.0115;
/**
 * Inside the arc, close to its line: yours on the left, theirs on the right, each turned along with it. Outside the
 * line the thumbs would cover them. They are longer than wide, so that they look right from the low camera.
 */
const PLACE = { x: 3.45, z: 4.6, turn: 0.17, width: 2.3, long: 1.9 };
/** The ground that a number needs, half of it in each direction. No other word is written there. */
export const SCORES = [-1, 1].map((side) => ({ x: side * PLACE.x, z: PLACE.z, reach: 0.95 }));
const COVERS = 0.9;
const WIDE = 512;
const TALL = 320;
const COLORS = ['#ffd477', '#ffb092'] as const;

/** A score in chalk. Until somebody has scored it is the name instead. */
class Mark {
  readonly mesh: Mesh;
  private readonly ink: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  private readonly material: MeshLambertMaterial;
  private readonly rng = new Rng(3);
  private readonly color: string;
  private shown = '';

  constructor(player: 0 | 1) {
    this.color = COLORS[player];
    const canvas = document.createElement('canvas');
    canvas.width = WIDE;
    canvas.height = TALL;
    this.ink = canvas.getContext('2d')!;
    ({ texture: this.texture, material: this.material } = floorPaint(canvas));
    this.material.opacity = COVERS;
    const flat = new PlaneGeometry(1, 1);
    flat.rotateX(-Math.PI / 2);
    this.mesh = new Mesh(flat, this.material);
    const side = player === 0 ? -1 : 1;
    this.mesh.position.set(side * PLACE.x, LIFT, PLACE.z);
    this.mesh.rotation.y = side * PLACE.turn;
    this.mesh.scale.set(PLACE.width, 1, ((PLACE.width * TALL) / WIDE) * PLACE.long);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
  }

  set(text: string): void {
    if (text === this.shown) return;
    this.shown = text;
    writeInChalk(this.ink, text, 330, TALL * 0.5 + 330 * 0.36 * (text.length > 2 ? 0.45 : 1), this.color, this.rng);
    this.texture.needsUpdate = true;
  }

  again(): void {
    this.shown = '';
  }
}

export class FloorScore {
  readonly group = new Group();
  private readonly marks = [new Mark(0), new Mark(1)] as const;
  private opponent = '';

  constructor() {
    this.group.add(...this.marks.map((mark) => mark.mesh));
    void loadLetters().then(() => {
      for (const mark of this.marks) mark.again();
    });
  }

  setOpponent(name: string): void {
    this.opponent = name;
  }

  update({ score }: GameView): void {
    const fresh = score[0] + score[1] === 0;
    this.marks[0].set(fresh ? 'You' : String(score[0]));
    this.marks[1].set(fresh ? this.opponent : String(score[1]));
  }
}

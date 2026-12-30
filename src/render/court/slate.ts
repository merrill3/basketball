import { BoxGeometry, CanvasTexture, Group, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { HOOP } from '../../config.ts';
import { isPractice } from '../../sim/rules.ts';
import { Rng } from '../../sim/rng.ts';
import { clockText, LOW_CLOCK, secondsLeft } from '../clocks.ts';
import { PALETTE } from '../palette.ts';
import type { GameView } from '../view.ts';
import { loadLetters, writeInChalk } from './chalk-letters.ts';

/** Meters. It stands on the upper edge of the backboard, where the clock of every court is. */
const SIZE = { width: 1.62, height: 1.1, depth: 0.05 };
/** Pixels in its picture. */
const WIDE = 384;
const TALL = 260;
const DARK = '#2b211c';
const WHITE = '#f4ead4';

/** A piece of old plywood with the seconds chalked on it. In the last ones it is chalk all over, and the number is dark. */
export class Slate {
  readonly group = new Group();
  private readonly ink: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  /** Every sign is written once: the clock changes in the middle of play. */
  private readonly signs = new Map<string, HTMLCanvasElement>();
  private readonly rng = new Rng(8);
  private shown = '';

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = WIDE;
    canvas.height = TALL;
    this.ink = canvas.getContext('2d')!;
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
    const wood = new Mesh(new BoxGeometry(SIZE.width + 0.07, SIZE.height + 0.07, SIZE.depth), new MeshLambertMaterial({ color: PALETTE.wood }));
    wood.castShadow = true;
    // A little light of its own: it has to be read at dusk, against the sky.
    const face = new Mesh(
      new PlaneGeometry(SIZE.width, SIZE.height),
      new MeshLambertMaterial({ map: this.texture, emissiveMap: this.texture, emissive: 0x6a6a6a }),
    );
    face.position.z = SIZE.depth / 2 + 0.004;
    this.group.add(wood, face);
    this.group.position.set(0, HOOP.boardTop - HOOP.armHeight + SIZE.height / 2 + 0.05, HOOP.boardThickness / 2);
    // Nobody nailed it up with a level.
    this.group.rotation.z = 0.018;
    void loadLetters().then(() => {
      this.signs.clear();
      this.shown = '';
    });
  }

  update(view: GameView): void {
    const practice = isPractice(view.rules);
    const seconds = secondsLeft(view);
    const low = !practice && view.phase === 'live' && seconds <= LOW_CLOCK;
    const above = practice ? '' : clockText(view);
    const text = practice ? '' : String(seconds);
    const key = `${above}|${text}|${low}`;
    if (key === this.shown) return;
    this.shown = key;
    const { ink } = this;
    ink.fillStyle = low ? WHITE : DARK;
    ink.fillRect(0, 0, WIDE, TALL);
    const color = low ? DARK : WHITE;
    // Dust that the sleeve did not get.
    ink.globalAlpha = 0.1;
    ink.fillStyle = color;
    for (let i = 0; i < 4; i++) ink.fillRect(20 + i * 70, 30 + ((i * 53) % 90), 150, 60);
    ink.globalAlpha = 1;
    if (practice) this.put('Practice', 74, color, WIDE / 2, TALL / 2);
    else if (above === '') this.put(text, low ? 290 : 262, color, WIDE / 2, TALL / 2);
    else {
      this.put(above, 96, color, WIDE / 2, 48);
      this.put(text, 196, color, WIDE / 2, 174);
    }
    this.texture.needsUpdate = true;
  }

  /** Letter by letter, around that middle. Numbers of a clock are all as wide as each other. */
  private put(text: string, size: number, color: string, x: number, y: number): void {
    const { ink } = this;
    const parts = /\d/.test(text) ? [...text] : [text];
    const wide = parts.map((part) => (part === ':' ? size * 0.42 : part.length > 1 ? WIDE - 24 : size * 0.8));
    let left = x - wide.reduce((a, b) => a + b, 0) / 2;
    parts.forEach((part, i) => {
      const sign = this.sign(part, size, color);
      ink.drawImage(sign, left + wide[i] / 2 - sign.width / 2, y - sign.height / 2);
      left += wide[i];
    });
  }

  private sign(text: string, size: number, color: string): HTMLCanvasElement {
    const key = `${text}|${size}|${color}`;
    const before = this.signs.get(key);
    if (before) return before;
    const canvas = document.createElement('canvas');
    canvas.width = text.length > 1 ? WIDE - 24 : Math.ceil(size * 1.3);
    canvas.height = Math.ceil(size * 1.1);
    writeInChalk(canvas.getContext('2d')!, text, size, canvas.height / 2 + size * 0.36, color, this.rng, true);
    this.signs.set(key, canvas);
    return canvas;
  }
}

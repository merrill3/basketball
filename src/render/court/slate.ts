import { BoxGeometry, CanvasTexture, Group, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { HOOP } from '../../config.ts';
import { Rng } from '../../sim/rng.ts';
import { isPractice } from '../../sim/rules.ts';
import { clockText, LOW_CLOCK, secondsLeft } from '../clocks.ts';
import { PALETTE } from '../palette.ts';
import type { GameView } from '../view.ts';
import { loadLetters, writeInChalk } from './chalk-letters.ts';

/** Meters. The boards stand on the upper edge of the backboard, where the clock of every court is. */
const CLOCK = { width: 1.5, height: 1.1 };
const SCORE = { width: 1.12, height: 0.96 };
const GAP = 0.09;
const DEPTH = 0.05;
/** Pixels in a meter of their pictures. */
const PIXELS = 230;
const DARK = '#2b211c';
const WHITE = '#f4ead4';
/** Yours and theirs, like the shirts and the blocks. */
const YOURS = { ground: '#e3a02f', ink: DARK };
const THEIRS = { ground: '#a83c25', ink: WHITE };
/** A new score turns its board over for so many seconds. */
const TURNED = 1.6;

interface Line {
  text: string;
  /** Height of the letters, and their middle, as shares of the board. */
  size: number;
  at: number;
}

/** One piece of old plywood, painted and written on with chalk. */
class Plank {
  readonly group = new Group();
  private readonly ink: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  /** Every sign is written once: the clock changes in the middle of play. */
  private readonly signs = new Map<string, HTMLCanvasElement>();
  private readonly rng = new Rng(8);
  private shown = '';

  constructor(width: number, height: number) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * PIXELS);
    canvas.height = Math.round(height * PIXELS);
    this.ink = canvas.getContext('2d')!;
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
    const wood = new Mesh(new BoxGeometry(width + 0.07, height + 0.07, DEPTH), new MeshLambertMaterial({ color: PALETTE.wood }));
    wood.castShadow = true;
    // A little light of its own: it has to be read at dusk, against the sky.
    const face = new Mesh(
      new PlaneGeometry(width, height),
      new MeshLambertMaterial({ map: this.texture, emissiveMap: this.texture, emissive: 0x6a6a6a }),
    );
    face.position.z = DEPTH / 2 + 0.004;
    this.group.add(wood, face);
    void loadLetters().then(() => {
      this.signs.clear();
      this.shown = '';
    });
  }

  show(lines: readonly Line[], ground: string, color: string): void {
    const key = [ground, color, ...lines.map((line) => `${line.text}/${line.size}`)].join('|');
    if (key === this.shown) return;
    this.shown = key;
    const { ink } = this;
    const { width, height } = ink.canvas;
    ink.fillStyle = ground;
    ink.fillRect(0, 0, width, height);
    // Dust that the sleeve did not get.
    ink.fillStyle = color;
    ink.globalAlpha = 0.08;
    for (let i = 0; i < 4; i++) ink.fillRect((i * width) / 6, 0.12 * height + ((i * 53) % 90), width * 0.45, height * 0.24);
    ink.globalAlpha = 1;
    for (const line of lines) this.put(line, color);
    this.texture.needsUpdate = true;
  }

  /** Letter by letter, around the middle. Numbers of a clock are all as wide as each other. */
  private put({ text, size, at }: Line, color: string): void {
    const { width, height } = this.ink.canvas;
    const px = size * height;
    const parts = /\d/.test(text) ? [...text] : [text];
    const wide = parts.map((part) => (part === ':' ? px * 0.34 : part.length > 1 ? width : px * 0.64));
    let left = (width - wide.reduce((a, b) => a + b, 0)) / 2;
    parts.forEach((part, i) => {
      const sign = this.sign(part, px, color);
      this.ink.drawImage(sign, left + wide[i] / 2 - sign.width / 2, at * height - sign.height / 2);
      left += wide[i];
    });
  }

  private sign(text: string, px: number, color: string): HTMLCanvasElement {
    const key = `${text}|${px}|${color}`;
    const before = this.signs.get(key);
    if (before) return before;
    const canvas = document.createElement('canvas');
    canvas.width = text.length > 1 ? this.ink.canvas.width : Math.ceil(px * 1.2);
    canvas.height = Math.ceil(px * 1.1);
    writeInChalk(canvas.getContext('2d')!, text, px, canvas.height / 2 + px * 0.36, color, this.rng, true);
    this.signs.set(key, canvas);
    return canvas;
  }
}

/**
 * Your score, the clock and their score, on three boards. In its last seconds the clock is chalk all over and the
 * number is dark. A score that has just changed trades its colors for a moment as well.
 */
export class Slate {
  readonly group = new Group();
  private readonly clock = new Plank(CLOCK.width, CLOCK.height);
  private readonly planks = [new Plank(SCORE.width, SCORE.height), new Plank(SCORE.width, SCORE.height)] as const;
  private readonly score = [0, 0];
  private readonly turned = [0, 0];

  constructor() {
    const beside = (CLOCK.width + SCORE.width) / 2 + GAP;
    this.planks[0].group.position.set(-beside, (SCORE.height - CLOCK.height) / 2, 0);
    this.planks[1].group.position.set(beside, (SCORE.height - CLOCK.height) / 2, 0);
    // Nobody nailed them up with a level.
    this.clock.group.rotation.z = 0.012;
    this.planks[0].group.rotation.z = -0.02;
    this.planks[1].group.rotation.z = 0.028;
    this.group.add(this.clock.group, ...this.planks.map((plank) => plank.group));
    this.group.position.set(0, HOOP.boardTop - HOOP.armHeight + CLOCK.height / 2 + 0.05, HOOP.boardThickness / 2);
  }

  /** `dt` is game time. */
  update(view: GameView, dt: number): void {
    view.score.forEach((score, i) => {
      this.turned[i] = score > this.score[i] ? TURNED : score < this.score[i] ? 0 : Math.max(0, this.turned[i] - dt);
      this.score[i] = score;
      const { ground, ink } = i === 0 ? YOURS : THEIRS;
      const number: Line = { text: String(score), size: score > 9 ? 0.86 : 1, at: 0.5 };
      if (this.turned[i] > 0) this.planks[i].show([number], ink, ground);
      else this.planks[i].show([number], ground, ink);
    });
    if (isPractice(view.rules)) {
      // There is nothing to run out of.
      this.clock.show([{ text: 'Practice', size: 0.3, at: 0.5 }], DARK, WHITE);
      return;
    }
    const seconds = secondsLeft(view);
    const low = view.phase === 'live' && seconds <= LOW_CLOCK;
    const above = clockText(view);
    const lines: Line[] =
      above === ''
        ? [{ text: String(seconds), size: low ? 1.12 : 1, at: 0.5 }]
        : [
            { text: above, size: 0.4, at: 0.2 },
            { text: String(seconds), size: 0.74, at: 0.68 },
          ];
    this.clock.show(lines, low ? WHITE : DARK, low ? DARK : WHITE);
  }
}

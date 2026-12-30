import type { Point } from './chalk-pen.ts';
import { ChalkPen } from './chalk-pen.ts';
import { paint } from './paintings.ts';
import { Rng } from '../../sim/rng.ts';

/** Chalk seen from straight above lies flat on the screen: so the title is written on the page itself, with the font and the paintings of the yard. */
export const CHALK = '#f1e7d2';
/** Line paint. Whatever is chosen, and Play. */
export const YELLOW = '#f4b63f';

type Ink = CanvasRenderingContext2D;

interface Letters {
  weight?: number;
  stretch?: CanvasFontStretch;
  /** Extra room between letters, as a share of their size. */
  track?: number;
  /** How far the letters stand out of line: 1 is written by hand, 0 is straight. */
  wild?: number;
}

interface Written extends Letters {
  color?: string;
  alpha?: number;
  align?: 'left' | 'center';
  /** It gets smaller where it would be wider than this. */
  most?: number;
  /** How much longer than usual the letters are, from their foot up. */
  tall?: number;
}

/** Side of the square of grain, in pixels, and in units on the page. */
const GRAIN = 256;
const GRAIN_SIZE = 128;
let grain: HTMLCanvasElement | null = null;

/** Where the ground is too low for the chalk to reach. */
function grainOf(): HTMLCanvasElement {
  if (grain) return grain;
  grain = document.createElement('canvas');
  grain.width = grain.height = GRAIN;
  const ink = grain.getContext('2d')!;
  const dots = ink.createImageData(GRAIN, GRAIN);
  const rng = new Rng(3);
  for (let i = 3; i < dots.data.length; i += 4) dots.data[i] = Math.max(0, 255 * (rng.next() - 0.5) * 2);
  ink.putImageData(dots, 0, 0);
  return grain;
}

/** The same grain as a mask for text of the page: small holes, never so many that it is hard to read. */
export function grainMask(): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = GRAIN;
  const ink = canvas.getContext('2d')!;
  ink.fillRect(0, 0, GRAIN, GRAIN);
  ink.globalCompositeOperation = 'destination-out';
  ink.globalAlpha = 0.24;
  ink.drawImage(grainOf(), 0, 0);
  return `url(${canvas.toDataURL()})`;
}

const paintings = new Map<string, HTMLCanvasElement>();

/** What that neighbor painted, in one color. Kept, because every box is drawn again when somebody else is chosen. */
function painting(person: string, color: string): HTMLCanvasElement {
  const name = `${person} ${color}`;
  const before = paintings.get(name);
  if (before) return before;
  const canvas = paint(person);
  const ink = canvas.getContext('2d')!;
  ink.globalCompositeOperation = 'source-in';
  ink.fillStyle = color;
  ink.fillRect(0, 0, canvas.width, canvas.height);
  paintings.set(name, canvas);
  return canvas;
}

/** A piece of ground to write on. It always looks the same for the same `seed`. All sizes in units. */
export class ChalkSheet {
  private readonly canvas: HTMLCanvasElement;
  private readonly ink: Ink;
  /** Pixels per unit. */
  private readonly scale: number;
  private readonly left: number;
  private readonly top: number;
  private readonly rng: Rng;

  /** `bleed` is the room around the piece for lines that go astray. */
  constructor(canvas: HTMLCanvasElement, width: number, height: number, scale: number, seed: number, bleed = 0) {
    this.canvas = canvas;
    this.scale = scale;
    this.left = this.top = bleed;
    this.rng = new Rng(seed);
    canvas.width = Math.ceil((width + 2 * bleed) * scale);
    canvas.height = Math.ceil((height + 2 * bleed) * scale);
    this.ink = canvas.getContext('2d')!;
  }

  /** How wide this is, in units. */
  measure(text: string, size: number, letters: Letters = {}): number {
    this.font(this.ink, size, letters);
    return this.ink.measureText(text).width / this.scale + (text.length - 1) * (letters.track ?? 0) * size;
  }

  word(text: string, x: number, y: number, size: number, how: Written = {}): void {
    const color = how.color ?? CHALK;
    const wide = this.measure(text, size, how);
    const px = how.most !== undefined && wide > how.most ? (size * how.most) / wide : size;
    const layer = this.layer();
    layer.fillStyle = color;
    const from = how.align === 'center' ? x - this.measure(text, px, how) / 2 : x;
    const tall = how.tall ?? 1;
    layer.setTransform(1, 0, 0, tall, 0, this.y(y) * (1 - tall));
    this.letters(layer, text, from, y, px, how);
    // A second go over it, a hair beside the first.
    layer.globalAlpha = 0.5;
    this.letters(layer, text, from + 0.4, y - 0.3, px, { ...how, wild: 0 });
    layer.resetTransform();
    this.rub(layer, px < 20 ? 0.16 : px < 30 ? 0.24 : 0.4);
    this.lay(layer, how.alpha ?? 1);
  }

  /** A line drawn four times over, never quite straight. */
  line(points: readonly Point[], width: number, { color = CHALK, closed = false, rough = 1, rubs = 0.45, alpha = 0.95 } = {}): void {
    const { rng, scale } = this;
    const layer = this.layer();
    layer.strokeStyle = color;
    layer.lineCap = layer.lineJoin = 'round';
    const all = closed ? [...points, points[0]] : points;
    const off = (most: number): number => rng.range(-most, most) * rough;
    for (let pass = 0; pass < 4; pass++) {
      layer.globalAlpha = 0.5 + 0.16 * pass;
      layer.lineWidth = width * scale * rng.range(0.4, 0.8);
      layer.beginPath();
      all.forEach(([x, y], i) => {
        layer.lineTo(this.x(x + off(0.7)), this.y(y + off(0.7)));
        const next = all[i + 1];
        if (!next) return;
        const parts = Math.max(1, Math.round(Math.hypot(next[0] - x, next[1] - y) / 20));
        for (let k = 1; k < parts; k++) {
          layer.lineTo(this.x(x + ((next[0] - x) * k) / parts + off(0.56)), this.y(y + ((next[1] - y) * k) / parts + off(0.56)));
        }
      });
      layer.stroke();
    }
    this.rub(layer, rubs);
    this.lay(layer, alpha);
  }

  box(x: number, y: number, w: number, h: number, width: number, how: { color?: string; rubs?: number; rough?: number; alpha?: number } = {}): void {
    this.line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], width, { closed: true, ...how });
  }

  /** A ring around a word, drawn in one go: the end runs past the start, a little farther out. */
  ring(x: number, y: number, across: number, down: number, width: number, color = YELLOW): void {
    const from = -2 + this.rng.range(-0.3, 0.3);
    const points = Array.from({ length: 30 }, (_, i): Point => {
      const turn = from + (i / 27) * Math.PI * 2;
      return [x + Math.cos(turn) * (across + i * 0.13), y + Math.sin(turn) * (down + i * 0.1)];
    });
    this.line(points, width, { color });
  }

  /** A drawing in one color. It counts from this corner, in units times `size`. */
  sketch(x: number, y: number, size: number, color: string, draw: (pen: ChalkPen) => void, alpha = 0.95): void {
    const layer = this.layer();
    layer.fillStyle = layer.strokeStyle = color;
    layer.save();
    layer.translate(this.x(x), this.y(y));
    layer.scale(size * this.scale, size * this.scale);
    draw(new ChalkPen(layer, this.rng));
    layer.restore();
    this.rub(layer, 0.42);
    this.lay(layer, alpha);
  }

  /** A small box to tick, around this middle. */
  tick(x: number, y: number, side: number, on: boolean): void {
    const half = side / 2;
    this.box(x - half, y - half, side, side, 3);
    if (on) this.line([[x - half * 0.6, y - half * 0.2], [x - half * 0.05, y + half * 0.6], [x + half * 1.3, y - half * 1.3]], 5, { color: YELLOW, rubs: 0.2 });
  }

  /** What somebody painted, around this middle. */
  picture(person: string, x: number, y: number, size: number, color = CHALK): void {
    this.ink.drawImage(painting(person, color), this.x(x - size / 2), this.y(y - size / 2), size * this.scale, size * this.scale);
  }

  /**
   * Yellow line paint, rolled on by hand and walked on since. `words` are left bare, with dark ground under them,
   * so that they stay readable on any patch.
   */
  slab(w: number, h: number, words: readonly { text: string; x: number; y: number; size: number; most: number; how: Letters }[]): void {
    const { rng, scale } = this;
    const { ink } = this;
    ink.fillStyle = 'rgb(29 27 18 / 60%)';
    ink.fillRect(this.x(5), this.y(5), (w - 10) * scale, (h - 10) * scale);

    const layer = this.layer();
    layer.fillStyle = YELLOW;
    layer.beginPath();
    const across = Math.round(w / 16);
    const down = Math.round(h / 14);
    const edge = (x: number, y: number): void => layer.lineTo(this.x(x + rng.range(-1.8, 1.8)), this.y(y + rng.range(-1.3, 1.3)));
    for (let i = 0; i < across; i++) edge((w * i) / across, 0);
    for (let i = 0; i < down; i++) edge(w, (h * i) / down);
    for (let i = across; i > 0; i--) edge((w * i) / across, h);
    for (let i = down; i > 0; i--) edge(0, (h * i) / down);
    layer.fill();

    layer.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < (w * h) / 380; i++) this.chip(layer, w, h);
    layer.globalAlpha = 1;
    for (const { text, x, y, size, most, how } of words) {
      const wide = this.measure(text, size, how);
      this.letters(layer, text, x, y, wide > most ? (size * most) / wide : size, how);
    }
    this.rub(layer, 0.13);
    this.lay(layer, 1);
  }

  /** A flake of paint is gone, mostly at the edges. */
  private chip(layer: Ink, w: number, h: number): void {
    const { rng } = this;
    const atEdge = rng.chance(0.62);
    let x = rng.range(0, w);
    let y = rng.range(0, h);
    if (atEdge) {
      const side = rng.next();
      if (side < 0.35) y = rng.range(0, 3);
      else if (side < 0.7) y = h - rng.range(0, 3);
      else if (side < 0.85) x = rng.range(0, 4);
      else x = w - rng.range(0, 4);
    }
    const r = atEdge ? rng.range(1.5, 6) : rng.range(0.6, 2.2);
    const off = (share: number): number => rng.range(-r * share, r * share);
    layer.globalAlpha = rng.range(0.75, 1);
    layer.beginPath();
    layer.moveTo(this.x(x - r), this.y(y + off(0.4)));
    layer.lineTo(this.x(x + off(0.5)), this.y(y - r * 0.55));
    layer.lineTo(this.x(x + r), this.y(y + off(0.4)));
    layer.lineTo(this.x(x + off(0.6)), this.y(y + r * 0.5));
    layer.fill();
  }

  /**
   * The name of the game. Every letter is a block of flats with windows: five floors in ELEVEN, six in FLOORS.
   * `lit` of them have the light on. `x` and `y` are the left end and the foot of the lower word.
   */
  name(x: number, y: number, size: number, lit: number): void {
    const windows: Rect[] = [];
    this.block('ELEVEN', x, y - size * 0.86, size, 5, windows);
    this.block('FLOORS', x, y, size, 6, windows);
    const chosen: Rect[] = [];
    // Never two close together.
    for (let tries = 0; tries < 400 && chosen.length < lit; tries++) {
      const next = windows[Math.floor(this.rng.range(0, windows.length))];
      if (next && chosen.every((c) => Math.hypot(c.x - next.x, c.y - next.y) > size * 0.9)) chosen.push(next);
    }
    this.ink.fillStyle = '#ffc552';
    for (const { x: cx, y: cy, w, h } of chosen) {
      this.ink.fillRect(this.x(cx - w / 2 - 0.4), this.y(cy - h / 2 - 0.4), (w + 0.8) * this.scale, (h + 0.8) * this.scale);
    }
  }

  private block(text: string, x: number, y: number, size: number, floors: number, windows: Rect[]): void {
    const { scale, rng } = this;
    const heavy = { weight: 900 };
    const pad = 10;
    for (const letter of text) {
      const wide = this.measure(letter, size, heavy);
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil((wide + 2 * pad) * scale);
      canvas.height = Math.ceil(size * 1.2 * scale);
      const ink = canvas.getContext('2d', { willReadFrequently: true })!;
      this.font(ink, size, heavy);
      ink.fillStyle = CHALK;
      ink.fillText(letter, pad * scale, size * scale);
      const holes = windowsIn(ink, letter, size, scale, floors);
      ink.globalCompositeOperation = 'destination-out';
      for (const { x: cx, y: cy, w, h } of holes) ink.fillRect((cx - w / 2) * scale, (cy - h / 2) * scale, w * scale, h * scale);
      this.rub(ink, 0.26);
      const up = y - size + rng.range(-0.6, 0.6);
      this.ink.save();
      this.ink.translate(this.x(x), this.y(up));
      this.ink.rotate(rng.range(-0.012, 0.012));
      this.ink.drawImage(canvas, -pad * scale, 0);
      this.ink.restore();
      for (const hole of holes) windows.push({ ...hole, x: x + hole.x - pad, y: up + hole.y });
      x += wide + size * 0.045;
    }
  }

  private x(units: number): number {
    return (this.left + units) * this.scale;
  }

  private y(units: number): number {
    return (this.top + units) * this.scale;
  }

  private font(ink: Ink, size: number, { weight = 800, stretch = 'ultra-expanded' }: Letters): void {
    ink.font = `${weight} ${size * this.scale}px 'Anybody Variable', Arial, sans-serif`;
    if ('fontStretch' in ink) ink.fontStretch = stretch;
  }

  /** Every letter sits a little higher or lower, and is turned a little. */
  private letters(ink: Ink, text: string, x: number, y: number, size: number, how: Letters): void {
    const { rng } = this;
    this.font(ink, size, how);
    const wild = how.wild ?? 1;
    let at = this.x(x);
    for (const letter of text) {
      const wide = ink.measureText(letter).width;
      ink.save();
      ink.translate(at + wide / 2, this.y(y) + rng.range(-0.02, 0.02) * size * this.scale * wild);
      ink.rotate(rng.range(-0.022, 0.022) * wild);
      ink.fillText(letter, -wide / 2, 0);
      ink.restore();
      at += wide + (how.track ?? 0) * size * this.scale;
    }
  }

  private layer(): Ink {
    const canvas = document.createElement('canvas');
    canvas.width = this.canvas.width;
    canvas.height = this.canvas.height;
    return canvas.getContext('2d')!;
  }

  private lay(layer: Ink, alpha: number): void {
    this.ink.globalAlpha = alpha;
    this.ink.drawImage(layer.canvas, 0, 0);
    this.ink.globalAlpha = 1;
  }

  /** Takes chalk away where the ground is low. */
  private rub(ink: Ink, strength: number): void {
    const step = GRAIN_SIZE * this.scale;
    ink.save();
    ink.globalCompositeOperation = 'destination-out';
    ink.globalAlpha = strength;
    for (let y = -this.rng.range(0, step); y < ink.canvas.height; y += step) {
      for (let x = -this.rng.range(0, step); x < ink.canvas.width; x += step) ink.drawImage(grainOf(), x, y, step, step);
    }
    ink.restore();
  }
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The windows that fit into a letter: the same rows for every letter of a word, and only where a whole window has wall around it. */
function windowsIn(ink: Ink, letter: string, size: number, scale: number, floors: number): Rect[] {
  const { width, height } = ink.canvas;
  const { data } = ink.getImageData(0, 0, width, height);
  const wall = (x: number, y: number): boolean => data[(Math.round(y * scale) * width + Math.round(x * scale)) * 4 + 3] > 150;
  let left = Infinity;
  let right = 0;
  let top = Infinity;
  let foot = 0;
  for (let y = 0; y < height / scale - 1; y += 0.5) {
    for (let x = 0; x < width / scale - 1; x += 0.5) {
      if (!wall(x, y)) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      foot = Math.max(foot, y);
    }
  }
  const w = size * 0.062;
  const h = size * 0.072;
  const step = size * 0.112;
  // Round letters stand a little over the line at both ends.
  const round = 'OS'.includes(letter) ? 1.1 : 0;
  const bar = size * 0.076;
  const first = top + round + bar;
  const last = foot - round - bar;
  const columns = Math.floor((right - left - 3) / step);
  const from = 'VNOS'.includes(letter) ? (left + right - (columns - 1) * step) / 2 : left + size * 0.068;
  const found: Rect[] = [];
  for (let floor = 0; floor < floors; floor++) {
    const y = first + ((last - first) * floor) / (floors - 1);
    for (let column = 0; column <= columns; column++) {
      const x = from + column * step;
      let whole = true;
      for (let i = 0; i <= 4 && whole; i++) {
        for (let k = 0; k <= 4 && whole; k++) {
          whole = wall(x - w / 2 - 1.1 + ((w + 2.2) * i) / 4, y - h / 2 - 1.1 + ((h + 2.2) * k) / 4);
        }
      }
      if (whole) found.push({ x, y, w, h });
    }
  }
  return found;
}

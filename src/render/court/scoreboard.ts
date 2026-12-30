import { BoxGeometry, CanvasTexture, Group, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { HOOP } from '../../config.ts';
import { Rng } from '../../sim/rng.ts';
import { isPractice } from '../../sim/rules.ts';
import { clockText, LOW_CLOCK, secondsLeft } from '../clocks.ts';
import type { GameView } from '../view.ts';

/** Meters. It stands on the upper edge of the backboard, where the clock of every court is. */
const SIZE = { width: 3.3, height: 0.99, depth: 0.14 };
/** Pixels in a meter of its picture. */
const PIXELS = 279;
const WIDE = Math.round(SIZE.width * PIXELS);
const TALL = Math.round(SIZE.height * PIXELS);

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The dark windows, in pixels: your score, the clock, their score. */
const RIM = 14;
const SIDE = 275;
const WINDOWS: readonly [Box, Box, Box] = [
  { x: RIM, y: RIM, width: SIDE, height: TALL - RIM - 46 },
  { x: RIM * 2 + SIDE, y: RIM, width: WIDE - 4 * RIM - 2 * SIDE, height: TALL - 2 * RIM },
  { x: WIDE - RIM - SIDE, y: RIM, width: SIDE, height: TALL - RIM - 46 },
];

const CASE = 0x67655a;
const METAL = '#67655a';
const GLASS = '#171512';
const RUST = '#5d4030';
/** What is left of the paint that said whose number it is: like the shirts, but faded. */
const FADED = ['#bd9140', '#8f4633'] as const;
/** The lamps have gone dull: a white that has darkened, the same for all. */
const LAMP = '#c9c3b4';

/** How bright a lamp is: tired by day, and at its best when it matters. */
const DULL = 0.95;
const BRIGHT = 1.25;
const DIP = 0.5;
/** Of a lamp that is off, enough can be seen to know that it is there. */
const OFF = 0.07;
/** A new score blinks for so many seconds. Blinks per second, there and on the clock in its last seconds. */
const NEWS = 1.6;
const BLINKS = 3;
/** Now and then a tired segment dips for a moment: every so many seconds, for so long. */
const FLICKER = { every: 7.3, for: 0.12 };

/** Which of the seven segments are lit, from the top around, the middle one last. */
const SEGMENTS: Readonly<Record<string, string>> = {
  '0': '1111110',
  '1': '0110000',
  '2': '1101101',
  '3': '1111001',
  '4': '0110011',
  '5': '1011011',
  '6': '1011111',
  '7': '1110000',
  '8': '1111111',
  '9': '1111011',
  '-': '0000001',
  t: '0001111',
  ' ': '0000000',
};

/** A sign lights the same everywhere, so the whole face only has to be drawn when one of these changes. */
interface Reading {
  mine: string;
  theirs: string;
  clock: string;
  above: string;
  /** How bright each window is. */
  light: readonly [number, number, number];
  tired: boolean;
}

/**
 * A scoreboard from some gym, hung up here long ago: your score, the clock, their score. Drab metal, rust, and
 * lamps that have gone dull. They only ever get dim: with a dead one, an eight would read as a six.
 */
export class Scoreboard {
  readonly group = new Group();
  /** After a game somebody switches it off: the page has the score, and the edge of the picture would cut the numbers in half. */
  on = true;
  private readonly ink: CanvasRenderingContext2D;
  private readonly lamps: CanvasTexture;
  private shown = '';
  private time = 0;
  private readonly score = [0, 0];
  private readonly news = [0, 0];

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = WIDE;
    canvas.height = TALL;
    this.ink = canvas.getContext('2d')!;
    this.lamps = new CanvasTexture(canvas);
    this.lamps.colorSpace = SRGBColorSpace;
    this.lamps.anisotropy = 8;
    const metal = new CanvasTexture(oldCase());
    metal.colorSpace = SRGBColorSpace;
    metal.anisotropy = 8;

    const box = new Mesh(new BoxGeometry(SIZE.width, SIZE.height, SIZE.depth), new MeshLambertMaterial({ color: CASE }));
    box.castShadow = true;
    const face = new Mesh(
      new PlaneGeometry(SIZE.width, SIZE.height),
      new MeshLambertMaterial({ map: metal, emissiveMap: this.lamps, emissive: 0xffffff }),
    );
    face.position.z = SIZE.depth / 2 + 0.004;
    this.group.add(box, face);
    // One of its brackets has given way a little.
    this.group.rotation.z = -0.014;
    this.group.position.set(0, HOOP.boardTop - HOOP.armHeight + SIZE.height / 2 + 0.05, HOOP.boardThickness - SIZE.depth / 2);
  }

  /** `dt` is game time. */
  update(view: GameView, dt: number): void {
    this.time += dt;
    const beat = (this.time * BLINKS) % 1 < 0.5;
    const [mine, theirs] = view.score.map((score, i) => {
      this.news[i] = score > this.score[i] ? NEWS : score < this.score[i] ? 0 : Math.max(0, this.news[i] - dt);
      this.score[i] = score;
      return this.news[i] === 0 ? DULL : beat ? BRIGHT : DIP;
    });
    const practice = isPractice(view.rules);
    const seconds = secondsLeft(view);
    const low = !practice && view.phase === 'live' && seconds <= LOW_CLOCK;
    this.draw({
      mine: String(view.score[0]),
      theirs: String(view.score[1]),
      // There is nothing to run out of in practice.
      clock: practice ? '--' : String(seconds),
      above: practice ? '' : view.overtime ? '0t' : clockText(view),
      light: this.on ? [mine, low ? (beat ? BRIGHT : DULL) : DULL, theirs] : [OFF, OFF, OFF],
      tired: this.time % FLICKER.every < FLICKER.for,
    });
  }

  private draw({ mine, theirs, clock, above, light, tired }: Reading): void {
    const key = [mine, theirs, clock, above, ...light, tired].join('|');
    if (key === this.shown) return;
    this.shown = key;
    const { ink } = this;
    ink.globalAlpha = 1;
    ink.fillStyle = '#000';
    ink.fillRect(0, 0, WIDE, TALL);
    const [left, middle, right] = WINDOWS;
    this.number(mine, 2, middleOf(left), 200, light[0], false);
    this.number(theirs, 2, middleOf(right), 200, light[2], false);
    const { x, y } = middleOf(middle);
    if (above === '') this.number(clock, 2, { x, y }, 236, light[1], tired);
    else {
      this.number(above, 0, { x, y: y - 82 }, 74, light[1], false);
      this.number(clock, 2, { x, y: y + 43 }, 152, light[1], tired);
    }
    this.lamps.needsUpdate = true;
  }

  /** On at least so many places: those in front stay dark. */
  private number(text: string, places: number, { x, y }: { x: number; y: number }, tall: number, light: number, tired: boolean): void {
    const signs = [...text.padStart(places)];
    const wide = signs.map((sign) => (sign === ':' ? 0.3 : 0.7) * tall);
    let left = x - wide.reduce((a, b) => a + b, 0) / 2;
    signs.forEach((sign, i) => {
      if (sign === ':') this.colon(left + wide[i] / 2, y, tall, light);
      else this.digit(sign, left + wide[i] / 2, y, tall, light, i, tired && i === signs.length - 1);
      left += wide[i];
    });
  }

  private colon(x: number, y: number, tall: number, light: number): void {
    const size = tall * 0.16;
    this.lit(light);
    for (const up of [-1, 1]) this.ink.fillRect(x - size / 2 - up * tall * 0.02, y + up * tall * 0.2 - size / 2, size, size);
  }

  private digit(sign: string, x: number, y: number, tall: number, light: number, place: number, tired: boolean): void {
    const { ink } = this;
    const on = SEGMENTS[sign] ?? SEGMENTS[' '];
    const w = tall * 0.295;
    const h = tall / 2;
    const thick = tall * 0.185;
    ink.save();
    // They lean, as such numbers do.
    ink.transform(1, 0, -0.08, 1, x, y);
    const bar = (cx: number, cy: number, long: number, upright: boolean): void => {
      const a = long / 2 - tall * 0.012;
      const b = thick / 2;
      ink.beginPath();
      for (const [along, over] of [[-a, 0], [-a + b, -b], [a - b, -b], [a, 0], [a - b, b], [-a + b, b]]) {
        ink.lineTo(cx + (upright ? over : along), cy + (upright ? along : over));
      }
      ink.fill();
    };
    const top = -h + thick / 2;
    const side = w - thick / 2;
    const half = h - thick / 2;
    const bars: [number, number, number, boolean][] = [
      [0, top, 2 * side, false],
      [side, top / 2, half, true],
      [side, -top / 2, half, true],
      [0, -top, 2 * side, false],
      [-side, -top / 2, half, true],
      [-side, top / 2, half, true],
      [0, 0, 2 * side, false],
    ];
    bars.forEach((each, i) => {
      // No two lamps have aged alike.
      const aged = 1 - 0.2 * (((i * 5 + place * 3 + Math.round(x)) % 7) / 6);
      this.lit(on[i] === '1' ? light * aged * (tired && i === 3 ? DIP : 1) : OFF);
      bar(...each);
    });
    ink.restore();
  }

  private lit(light: number): void {
    const { ink } = this;
    ink.globalAlpha = Math.min(1, light);
    ink.fillStyle = light > 1 ? '#fffaf0' : LAMP;
    ink.shadowColor = LAMP;
    ink.shadowBlur = light > 0.3 ? 9 * light : 0;
  }
}

const middleOf = ({ x, y, width, height }: Box): { x: number; y: number } => ({ x: x + width / 2, y: y + height / 2 });

/** The face without its lamps: metal, dull glass, dust, rust, and what is left of the paint. */
function oldCase(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = TALL;
  const ink = canvas.getContext('2d')!;
  const rng = new Rng(21);
  ink.fillStyle = METAL;
  ink.fillRect(0, 0, WIDE, TALL);
  const blots = (count: number, color: string, alpha: number, size: readonly [number, number]): void => {
    ink.fillStyle = color;
    for (let i = 0; i < count; i++) {
      ink.globalAlpha = alpha * rng.range(0.4, 1);
      ink.beginPath();
      ink.ellipse(rng.range(0, WIDE), rng.range(0, TALL), rng.range(...size), rng.range(...size) * 0.6, rng.range(0, 3), 0, Math.PI * 2);
      ink.fill();
    }
  };
  blots(26, '#4b4a42', 0.35, [20, 90]);
  blots(20, '#85826f', 0.25, [10, 50]);

  // Whose number it is, under each score.
  [WINDOWS[0], WINDOWS[2]].forEach((box, i) => {
    ink.globalAlpha = 0.95;
    ink.fillStyle = FADED[i];
    ink.fillRect(box.x, box.y + box.height + 9, box.width, 25);
    ink.fillStyle = METAL;
    ink.globalAlpha = 1;
    for (let n = 0; n < 16; n++) {
      ink.fillRect(box.x + rng.range(0, box.width), box.y + box.height + 9 + rng.range(-3, 22), rng.range(3, 16), rng.range(2, 8));
    }
  });
  for (const { x, y, width, height } of WINDOWS) {
    ink.globalAlpha = 1;
    ink.fillStyle = '#3f3d36';
    ink.fillRect(x - 5, y - 5, width + 10, height + 10);
    ink.fillStyle = GLASS;
    ink.fillRect(x, y, width, height);
    // Dust gathers low on the glass.
    const dust = ink.createLinearGradient(0, y, 0, y + height);
    dust.addColorStop(0, 'rgb(133 126 104 / 4%)');
    dust.addColorStop(1, 'rgb(133 126 104 / 26%)');
    ink.fillStyle = dust;
    ink.fillRect(x, y, width, height);
  }
  // Rust runs down from the screws and the seams.
  for (let i = 0; i < 15; i++) {
    const x = i < 4 ? [9, WIDE - 9, RIM * 1.5 + SIDE, WIDE - RIM * 1.5 - SIDE][i] : rng.range(0, WIDE);
    const y = i < 4 ? 10 : rng.chance(0.6) ? 0 : TALL - 30;
    const long = rng.range(24, i < 4 ? 150 : 60);
    const run = ink.createLinearGradient(0, y, 0, y + long);
    run.addColorStop(0, RUST);
    run.addColorStop(1, 'rgb(93 64 48 / 0%)');
    ink.globalAlpha = 0.8;
    ink.fillStyle = run;
    ink.fillRect(x - rng.range(2, 5), y, rng.range(5, 11), long);
  }
  // Somebody's ball has cracked the corner of one glass.
  ink.globalAlpha = 0.4;
  ink.strokeStyle = '#a39c84';
  ink.lineWidth = 2;
  const { x, y, width } = WINDOWS[2];
  for (const [dx, dy] of [[-46, 16], [-30, 44], [-9, 58]]) {
    ink.beginPath();
    ink.moveTo(x + width, y);
    ink.lineTo(x + width + dx * 0.5 - 5, y + dy * 0.5);
    ink.lineTo(x + width + dx, y + dy);
    ink.stroke();
  }
  ink.globalAlpha = 1;
  return canvas;
}

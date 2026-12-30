import { Rng } from '../../sim/rng.ts';
import { wear } from './floor-paint.ts';

/** Pixels along each side. The painters below work in hundredths of it. */
const SIZE = 640;

type Points = readonly (readonly [x: number, y: number])[];

/** A wide brush and leftover line paint: no edge is quite straight, and no stroke has the same width all along. */
class Brush {
  private readonly ink: CanvasRenderingContext2D;
  private readonly rng: Rng;

  constructor(ink: CanvasRenderingContext2D, rng: Rng) {
    this.ink = ink;
    this.rng = rng;
  }

  /** What follows leaves the ground bare. */
  bare(on: boolean): void {
    this.ink.globalCompositeOperation = on ? 'destination-out' : 'source-over';
  }

  /** A filled shape. Round ones bend through their points, others have corners. */
  shape(points: Points, round = false): void {
    this.trace(points, round, true);
    this.ink.fill();
  }

  dot(x: number, y: number, r: number, ry = r): void {
    const around: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      around.push([x + Math.cos(a) * r, y + Math.sin(a) * ry]);
    }
    this.shape(around, true);
  }

  /** One stroke, a little uneven, with blunt ends. */
  stroke(points: Points, width: number, round = true): void {
    const { ink } = this;
    ink.lineCap = 'round';
    ink.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      ink.lineWidth = ((width * SIZE) / 100) * this.rng.range(0.72, 0.95);
      this.trace(points, round, false);
      ink.stroke();
    }
  }

  private trace(points: Points, round: boolean, closed: boolean): void {
    const { ink, rng } = this;
    const at = points.map(([x, y]) => [((x + rng.range(-0.5, 0.5)) * SIZE) / 100, ((y + rng.range(-0.5, 0.5)) * SIZE) / 100]);
    const n = at.length;
    const between = (i: number): [number, number] => [(at[i % n][0] + at[(i + 1) % n][0]) / 2, (at[i % n][1] + at[(i + 1) % n][1]) / 2];
    ink.beginPath();
    if (!round) at.forEach(([x, y]) => ink.lineTo(x, y));
    else if (closed) {
      ink.moveTo(...between(n - 1));
      for (let i = 0; i < n; i++) ink.quadraticCurveTo(at[i][0], at[i][1], ...between(i));
    } else {
      ink.moveTo(at[0][0], at[0][1]);
      for (let i = 1; i < n - 1; i++) ink.quadraticCurveTo(at[i][0], at[i][1], ...(i === n - 2 ? (at[n - 1] as [number, number]) : between(i)));
      if (n === 2) ink.lineTo(at[1][0], at[1][1]);
    }
    if (closed) ink.closePath();
  }
}

/** What each neighbor painted on the court, by the name they have in src/config.ts. Somebody without one leaves the court bare. */
const PAINTERS: Readonly<Record<string, (b: Brush) => void>> = {
  /** A podium where all three places are the first one. */
  tymko(b) {
    b.shape([[4, 58], [34, 58], [34, 92], [4, 92]]);
    b.shape([[36, 34], [65, 34], [65, 92], [36, 92]]);
    b.shape([[67, 58], [96, 58], [96, 92], [67, 92]]);
    b.bare(true);
    for (const [x, y] of [[19, 64], [50.5, 42], [82, 64]]) {
      b.stroke([[x - 5, y + 5], [x + 1, y]], 4.5, false);
      b.stroke([[x + 1, y], [x + 1, y + 21]], 5, false);
    }
    b.bare(false);
    // Tymko on top, both arms up.
    b.dot(50.5, 9, 4.5);
    b.stroke([[50.5, 16], [50.5, 24]], 6, false);
    b.stroke([[49, 23], [46, 32]], 3.6, false);
    b.stroke([[52, 23], [55, 32]], 3.6, false);
    b.stroke([[49, 16], [42, 12], [38, 4]], 3.2);
    b.stroke([[52, 16], [59, 12], [63, 4]], 3.2);
  },

  /** A grasshopper: small, and nobody in the yard jumps higher. */
  marko(b) {
    b.shape([[14, 52], [22, 43], [34, 44], [60, 52], [95, 68], [92, 74], [62, 69], [34, 67], [18, 64]], true);
    b.dot(16, 51, 9.5, 10.5);
    b.stroke([[13, 42], [6, 26], [16, 10]], 2.4);
    b.stroke([[18, 41], [20, 24], [35, 12]], 2.4);
    // The leg that does it.
    b.shape([[44, 62], [50, 50], [75, 17], [81, 19], [70, 44], [54, 67]], true);
    b.stroke([[77, 20], [87, 54], [93, 90]], 3.4, false);
    b.stroke([[93, 90], [83, 92]], 3.4, false);
    b.stroke([[27, 64], [20, 78], [24, 92]], 3, false);
    b.stroke([[41, 66], [36, 80], [42, 92]], 3, false);
    b.bare(true);
    b.dot(13, 48, 2.6);
    b.stroke([[41, 61], [49, 47], [71, 15]], 1.8);
    b.stroke([[27, 46], [30, 55], [27, 65]], 1.8);
  },

  /** A thread that goes through the eye of a needle, as quiet as their shot goes through the ring. */
  lesia(b) {
    b.shape([[96, 4], [84, 23], [33, 77], [22, 87], [13, 87], [13, 78], [23, 67], [77, 16]], true);
    b.bare(true);
    b.stroke([[20, 80], [34, 66]], 5.2, false);
    b.bare(false);
    b.stroke([[4, 36], [14, 20], [32, 22], [36, 42], [27, 73], [44, 90], [64, 88], [74, 72], [62, 62], [56, 76], [72, 94], [95, 82]], 2.6);
  },

  /** A trolleybus from behind, with one of its poles off the wire. */
  halyna(b) {
    b.stroke([[4, 7], [96, 4]], 2, false);
    b.stroke([[42, 36], [36, 8]], 2.6, false);
    b.stroke([[58, 36], [72, 24], [90, 21]], 2.6);
    b.shape([[20, 40], [26, 34], [74, 34], [80, 40], [83, 86], [17, 86]]);
    b.shape([[22, 87], [34, 87], [34, 96], [22, 96]]);
    b.shape([[66, 87], [78, 87], [78, 96], [66, 96]]);
    b.bare(true);
    b.shape([[27, 42], [73, 42], [75, 59], [25, 59]]);
    b.dot(25.5, 74, 3.4);
    b.dot(74.5, 74, 3.4);
    b.stroke([[40, 71], [60, 71]], 2, false);
    b.stroke([[40, 77], [60, 77]], 2, false);
    b.bare(false);
    // The driver looks back at you out of the rear window.
    b.dot(50, 50, 4.6);
    b.shape([[41, 60], [44, 55], [56, 55], [59, 60]]);
  },

  /** A magpie that has got away with the ball. */
  zlata(b) {
    b.shape([[31, 27], [40, 18], [50, 22], [55, 34], [68, 48], [72, 60], [62, 74], [46, 74], [35, 60], [33, 42]], true);
    b.shape([[64, 56], [72, 52], [98, 86], [92, 92], [84, 88], [62, 70]]);
    b.shape([[33, 25], [36, 33], [18, 34]]);
    b.dot(12, 39, 10);
    b.stroke([[48, 73], [45, 92]], 2.6, false);
    b.stroke([[57, 73], [57, 92]], 2.6, false);
    b.stroke([[37, 93], [64, 93]], 2.6, false);
    b.bare(true);
    b.dot(41, 26, 2.3);
    // The white belly and shoulder of a magpie, only the other way round.
    b.shape([[37, 45], [46, 48], [50, 62], [46, 70], [39, 60]], true);
    b.stroke([[53, 42], [66, 56], [72, 66]], 3);
    b.stroke([[3, 37], [12, 40], [21, 37]], 1.5);
    b.stroke([[13, 29], [10, 39], [13, 49]], 1.5);
  },

  /** A wardrobe. Nobody has moved the one on the eleventh floor since it was carried up there. */
  ostap(b) {
    b.shape([[12, 10], [88, 10], [92, 17], [8, 17]]);
    b.shape([[13, 19], [87, 19], [87, 86], [13, 86]]);
    b.shape([[16, 87], [28, 87], [25, 96], [18, 96]]);
    b.shape([[72, 87], [84, 87], [82, 96], [75, 96]]);
    b.bare(true);
    b.stroke([[50, 21], [50, 70]], 2.4, false);
    b.stroke([[15, 71], [85, 71]], 2.4, false);
    b.dot(44, 46, 2.5);
    b.dot(56, 46, 2.5);
    b.dot(50, 79, 2.6);
    for (const x of [20, 62]) b.stroke([[x, 27], [x + 18, 27], [x + 18, 64], [x, 64], [x, 27]], 1.6, false);
  },

  /** Two house shoes, and both are left ones. */
  vasyl(b) {
    for (const [x, y] of [[4, 8], [50, 14]]) {
      b.shape([[x + 13, y], [x + 27, y - 3], [x + 40, y + 6], [x + 42, y + 26], [x + 34, y + 46], [x + 35, y + 66], [x + 27, y + 78], [x + 13, y + 76], [x + 8, y + 62], [x + 10, y + 42], [x + 4, y + 20]], true);
      b.bare(true);
      b.stroke([[x + 7, y + 36], [x + 22, y + 30], [x + 38, y + 37]], 2.6);
      b.shape([[x + 13, y + 46], [x + 22, y + 41], [x + 30, y + 46], [x + 30, y + 64], [x + 22, y + 71], [x + 14, y + 64]], true);
      b.bare(false);
    }
  },

  /** An octopus in goal. */
  ihor(b) {
    b.stroke([[4, 96], [4, 5], [96, 5], [96, 96]], 3.4, false);
    b.shape([[36, 34], [40, 19], [50, 14], [60, 19], [64, 34], [60, 50], [64, 60], [50, 64], [36, 60], [40, 50]], true);
    for (const side of [-1, 1]) {
      const x = (v: number): number => 50 + side * v;
      b.stroke([[x(9), 53], [x(24), 48], [x(28), 28], [x(38), 18]], 5);
      b.stroke([[x(9), 56], [x(28), 58], [x(34), 44], [x(41), 40]], 5);
      b.stroke([[x(8), 59], [x(24), 67], [x(33), 74], [x(41), 64]], 5);
      b.stroke([[x(5), 60], [x(10), 78], [x(22), 82], [x(27), 93]], 5);
    }
    b.bare(true);
    b.dot(44.5, 38, 3);
    b.dot(55.5, 38, 3);
  },
};

export const paints = (person: string): boolean => person in PAINTERS;

/** The painting of one neighbor, always the same one, in white. */
export function paint(person: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ink = canvas.getContext('2d')!;
  const rng = new Rng(person.length * 31 + person.charCodeAt(0));
  ink.fillStyle = ink.strokeStyle = '#fff';
  PAINTERS[person]?.(new Brush(ink, rng));
  wear(ink, rng);
  return canvas;
}

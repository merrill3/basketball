import type { Rng } from '../../sim/rng.ts';

export type Point = readonly [x: number, y: number];

/** Joints of somebody drawn from the side, in units, with the ground at 0 and up as negative numbers. */
export interface Figure {
  head: Point;
  neck: Point;
  hip: Point;
  /** Elbow and hand, then the other arm. */
  arms: readonly [readonly [Point, Point], readonly [Point, Point]];
  /** Knee and foot, then the other leg. */
  legs: readonly [readonly [Point, Point], readonly [Point, Point]];
}

/** A thick piece of chalk: draws things and people instead of letters. Nothing it draws is quite straight. */
export class ChalkPen {
  private readonly ink: CanvasRenderingContext2D;
  private readonly rng: Rng;

  constructor(ink: CanvasRenderingContext2D, rng: Rng) {
    this.ink = ink;
    this.rng = rng;
    ink.lineCap = ink.lineJoin = 'round';
  }

  /** A line that bends through its points. */
  stroke(points: readonly Point[], width: number, { sharp = false, dash = 0 } = {}): void {
    const { ink, rng } = this;
    ink.setLineDash(dash ? [dash, dash + width] : []);
    for (let pass = 0; pass < 3; pass++) {
      ink.lineWidth = width * rng.range(0.7, 0.95);
      this.trace(points, sharp, false);
      ink.stroke();
    }
    ink.setLineDash([]);
  }

  fill(points: readonly Point[], sharp = false): void {
    this.trace(points, sharp, true);
    this.ink.fill();
  }

  dot(x: number, y: number, across: number, down = across): void {
    this.fill(round(x, y, across, down));
  }

  ring(x: number, y: number, across: number, down: number, width: number): void {
    const points = round(x, y, across, down);
    this.stroke([...points, points[0], points[1]], width);
  }

  arrow(points: readonly Point[], width: number, { dash = 0, head = width * 2.6 } = {}): void {
    this.stroke(points, width, { dash });
    const [x, y] = points[points.length - 1];
    const [bx, by] = points[points.length - 2];
    const along = Math.atan2(y - by, x - bx);
    const wing = (turn: number): Point => [x - Math.cos(along + turn) * head, y - Math.sin(along + turn) * head];
    this.stroke([wing(0.62), [x, y], wing(-0.62)], width, { sharp: true });
  }

  /** What follows is left bare. */
  bare(on: boolean): void {
    this.ink.globalCompositeOperation = on ? 'destination-out' : 'source-over';
  }

  ball(x: number, y: number, r: number): void {
    this.dot(x, y, r);
    this.bare(true);
    this.stroke([[x - r, y], [x + r, y]], r * 0.17);
    this.stroke([[x, y - r], [x, y + r]], r * 0.17);
    for (const side of [-1, 1]) this.stroke([[x + side * r * 0.72, y - r * 0.74], [x + side * r * 0.36, y], [x + side * r * 0.72, y + r * 0.74]], r * 0.17);
    this.bare(false);
  }

  /** The print of a shoe from above. `turn` is where it points, 0 is up. */
  print(x: number, y: number, size: number, turn: number, left: boolean): void {
    const { ink } = this;
    const side = left ? -1 : 1;
    ink.save();
    ink.translate(x, y);
    ink.rotate(turn);
    ink.scale((size / 20) * side, size / 20);
    this.fill([[-4.4, -4], [-3.4, -9], [1, -10.6], [4.6, -7], [4.4, -1], [3.2, 2.2], [-3, 2]]);
    this.fill([[-3, 4], [3, 4], [3.4, 8], [0, 10.4], [-3.4, 8]]);
    ink.restore();
  }

  figure(x: number, y: number, size: number, { head, neck, hip, arms, legs }: Figure): void {
    const { ink } = this;
    ink.save();
    ink.translate(x, y);
    ink.scale(size / 100, size / 100);
    const [hx, hy] = head;
    for (const [knee, foot] of legs) {
      this.stroke([hip, knee, foot], 7.4, { sharp: true });
      this.stroke([foot, [foot[0] + 6, foot[1] + 0.6]], 6.4);
    }
    // The shirt: wide at the shoulders.
    const long = Math.hypot(hip[0] - neck[0], hip[1] - neck[1]);
    const nx = -(hip[1] - neck[1]) / long;
    const ny = (hip[0] - neck[0]) / long;
    const at = (p: Point, off: number): Point => [p[0] + nx * off, p[1] + ny * off];
    this.fill([at(neck, -8), at(neck, 8), at(hip, 6.6), at(hip, -6.6)], true);
    this.stroke([at(neck, -7), at(neck, 7)], 4);
    for (const [elbow, hand] of arms) this.stroke([neck, elbow, hand], 5.8, { sharp: true });
    this.dot(hx, hy, 7.6, 8.4);
    // The headband.
    this.bare(true);
    this.stroke([[hx - 9, hy - 2.6], [hx + 9, hy - 3.4]], 2.1);
    this.bare(false);
    ink.restore();
  }

  private trace(points: readonly Point[], sharp: boolean, closed: boolean): void {
    const { ink, rng } = this;
    const at = points.map(([x, y]): [number, number] => [x + rng.range(-0.55, 0.55), y + rng.range(-0.55, 0.55)]);
    const n = at.length;
    const between = (i: number): [number, number] => [(at[i % n][0] + at[(i + 1) % n][0]) / 2, (at[i % n][1] + at[(i + 1) % n][1]) / 2];
    ink.beginPath();
    if (sharp || n < 3) at.forEach(([x, y]) => ink.lineTo(x, y));
    else if (closed) {
      ink.moveTo(...between(n - 1));
      for (let i = 0; i < n; i++) ink.quadraticCurveTo(at[i][0], at[i][1], ...between(i));
    } else {
      ink.moveTo(at[0][0], at[0][1]);
      for (let i = 1; i < n - 1; i++) ink.quadraticCurveTo(at[i][0], at[i][1], ...(i === n - 2 ? at[n - 1] : between(i)));
    }
    if (closed) ink.closePath();
  }
}

const round = (x: number, y: number, across: number, down: number): Point[] =>
  Array.from({ length: 14 }, (_, i): Point => {
    const turn = (i / 14) * Math.PI * 2;
    // The bends cut the corners off, so the points stand a little farther out.
    return [x + Math.cos(turn) * across * 1.03, y + Math.sin(turn) * down * 1.03];
  });

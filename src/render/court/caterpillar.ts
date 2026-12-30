import { Group, Mesh, PlaneGeometry } from 'three';
import type { MeshLambertMaterial } from 'three';
import { clamp01, lerp } from '../../sim/vec.ts';
import type { GameView } from '../view.ts';
import type { ChalkPen, Point } from './chalk-pen.ts';
import { CHALK, ChalkSheet, YELLOW } from './chalk-sheet.ts';
import { floorPaint } from './floor-paint.ts';
import { closingAt, RING } from './ground-shader.ts';
import type { Link } from './row.ts';
import { rowOf } from './row.ts';

const LIFT = 0.013;
/** Pixels per meter, and how large a hundredth of a meter is on the sheet. */
const DENSE = 190;
/** Units per meter while drawing. */
const M = 100;
/** Ground around a mark for its feet, in meters. */
const AROUND = 0.5;
/** Width of a chalk line, in meters. */
const LINE = 0.12;
/** A mark lies where the shot came from for so long, in seconds. Then it moves up to the row, in so many. */
const LIES = 0.5;
const JOINS = 0.4;
/** The place for the next try is gone once you are this near to it, in meters. */
const THERE = 0.35;
/** After the last ball is down: seconds until the first feet are drawn, and from one pair to the next. */
const WAKES = 1.3;
const STEPS = 0.07;
const DARK = '#2a2719';
const RED = '#a03a22';

const flat = new PlaneGeometry(1, 1);
flat.rotateX(-Math.PI / 2);

/** Width of its legs, tail and feelers, in meters. */
const THIN = 0.085;

const stroke = (p: ChalkPen, points: readonly Point[], width = LINE): void => p.stroke(points.map(([x, y]): Point => [x * M, y * M]), width * M, { sharp: true });

/** A circle with one line that runs past its start. A good one is filled, stroke by stroke. */
function mark(p: ChalkPen, r: number, good: boolean): void {
  p.ring(0, 0, (r - LINE / 2) * M, (r - LINE / 2) * M, LINE * M);
  if (!good) return;
  const strokes = 7;
  for (let i = 0; i < strokes; i++) {
    const y = ((i + 0.5) / strokes - 0.5) * 2 * (r - LINE);
    const half = Math.sqrt(Math.max(0, (r - LINE) ** 2 - y * y));
    stroke(p, [[-half, y - 0.015], [half, y + 0.025]], 0.1);
  }
}

/** Two short legs on the outside of the row, with the shoes forward. */
function feet(p: ChalkPen, r: number): void {
  const apart = Math.min(0.24, r * 0.55);
  for (const x of [-apart, apart]) {
    const y = Math.sqrt(r * r - x * x) - 0.02;
    stroke(p, [[x, y], [x + 0.02, y + 0.24], [x + 0.16, y + 0.23]], THIN);
  }
}

const tail = (p: ChalkPen, r: number): void => stroke(p, [[-r, -0.04], [-r - 0.2, -0.12], [-r - 0.3, -0.36]], THIN);

function feelers(p: ChalkPen, r: number): void {
  stroke(p, [[-0.14, -r * 0.93], [-0.18, -r - 0.2], [-0.32, -r - 0.32]], THIN);
  stroke(p, [[0.12, -r * 0.93], [0.17, -r - 0.22], [0.34, -r - 0.3]], THIN);
}

/** One circle of the row, on a sheet of its own. */
class Segment {
  readonly mesh: Mesh<PlaneGeometry, MeshLambertMaterial>;
  link: Link | null = null;
  private readonly sheet = document.createElement('canvas');
  private readonly texture;
  private readonly seed: number;
  /** Where the shooter stood, and how large the circle was then, as a share of its size in the row. */
  private from = { x: 0, z: 0, size: 1 };
  private age = 0;

  constructor(seed: number) {
    this.seed = seed;
    const { texture, material } = floorPaint(this.sheet);
    this.texture = texture;
    this.mesh = new Mesh(flat, material);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
  }

  /** Always the same strokes, so that feet can be added to a circle that lies there already. */
  draw({ r }: Link, paint: (sheet: ChalkSheet, middle: number) => void): void {
    const half = (r + AROUND) * M;
    const before = this.sheet.width;
    paint(new ChalkSheet(this.sheet, 2 * half, 2 * half, DENSE / M, this.seed), half);
    // The graphics card keeps the size of the first picture.
    if (this.sheet.width !== before) this.texture.dispose();
    this.texture.needsUpdate = true;
  }

  lay(link: Link, from: { x: number; z: number; size: number }): void {
    this.link = link;
    this.from = from;
    this.age = 0;
    this.mesh.visible = true;
    this.mesh.material.opacity = 1;
    this.move(0);
  }

  hide(): void {
    this.link = null;
    this.mesh.visible = false;
  }

  move(dt: number): void {
    const { link, from, mesh } = this;
    if (!link) return;
    this.age += dt;
    const k = clamp01((this.age - LIES) / JOINS);
    const there = k * k * (3 - 2 * k);
    const size = 2 * (link.r + AROUND) * lerp(from.size, 1, there);
    mesh.position.set(lerp(from.x, link.x, there), LIFT, lerp(from.z, link.z, there));
    mesh.scale.set(size, 1, size);
  }
}

/**
 * The tries of a practice: the circle that closed in stays on the court and joins a row. After the
 * last one the row gets feet and a face.
 */
export class Caterpillar {
  readonly group = new Group();
  private readonly segments: Segment[] = [];
  private readonly head = new Segment(90);
  /** The place for the next shot: dotted, so that nobody takes it for a try. In Defense the circle closes in on it. */
  private readonly next = new Segment(91);
  private tries = 0;
  private walks = 0;
  private overFor = 0;

  constructor() {
    this.group.add(this.head.mesh, this.next.mesh);
    const place: Link = { x: 0, z: 0, r: RING, good: false, out: 0 };
    this.next.draw(place, (s, middle) => s.sketch(middle, middle, 1, CHALK, (p) => {
      const dots = 9;
      for (let i = 0; i < dots; i++) {
        const arc = Array.from({ length: 4 }, (_, k): Point => {
          const turn = ((i + (k / 3) * 0.5) / dots) * Math.PI * 2;
          return [Math.cos(turn) * (RING - LINE / 2) * M, Math.sin(turn) * (RING - LINE / 2) * M];
        });
        p.stroke(arc, 0.1 * M);
      }
    }));
  }

  /** `dt` is game time. */
  update({ round, players, phase }: GameView, dt: number): void {
    // The tries of Dribbling are a snake: snake.ts.
    this.group.visible = round !== null && round.part !== 'dribbling';
    if (!round || round.part === 'dribbling') {
      this.clear();
      return;
    }
    if (round.tries.length < this.tries) this.clear();
    const { links, next, head } = rowOf(round.tries, round.part);
    for (; this.tries < links.length; this.tries++) {
      const link = links[this.tries];
      const { x, z, progress } = round.tries[this.tries];
      const segment = this.segmentAt(this.tries);
      this.paint(segment, link, this.tries, false);
      segment.lay(link, { x, z, size: closingAt(progress) / link.r });
    }
    for (const segment of this.segments) segment.move(dt);

    const defends = round.part === 'defense';
    const shooter = players[defends ? 1 : 0];
    const waits = (this.tries > 0 || defends) && this.tries < round.total;
    if (waits) this.next.lay(next, { ...next, size: 1 });
    const far = defends || Math.hypot(shooter.x - next.x, shooter.z - next.z) > THERE;
    this.walks = clamp01(this.walks + (waits && far ? dt : -dt) / 0.2);
    this.next.mesh.material.opacity = 0.9 * this.walks;
    this.next.mesh.visible = this.walks > 0;

    this.wakeUp(links, head, phase === 'over' ? dt : -Infinity);
  }

  /** Feet from the tail on, one pair after the other, and the head at last. */
  private wakeUp(links: readonly Link[], head: Link, dt: number): void {
    const steps = (): number => Math.floor((this.overFor - WAKES) / STEPS);
    const before = steps();
    this.overFor = Math.max(0, this.overFor + dt);
    const now = steps();
    links.forEach((link, i) => {
      if (before < i && now >= i) this.paint(this.segments[i], link, i, true);
    });
    if (before >= links.length || now < links.length) return;
    this.head.draw(head, (s, middle) => {
      s.sketch(middle, middle, 1, CHALK, (p) => feelers(p, head.r));
      s.sketch(middle, middle, 1, YELLOW, (p) => p.dot(0, 0, head.r * M));
      s.sketch(middle, middle, 1, DARK, (p) => {
        for (const x of [-0.2, 0.22]) p.dot(x * M, -0.13 * M, 0.085 * M, 0.11 * M);
      });
      s.sketch(middle, middle, 1, RED, (p) => p.stroke([[-0.3, 0.14], [-0.16, 0.31], [0.12, 0.34], [0.33, 0.12]].map(([x, y]): Point => [x * M, y * M]), 0.1 * M));
    });
    this.head.lay(head, { ...head, size: 1 });
  }

  private paint(segment: Segment, link: Link, i: number, walks: boolean): void {
    segment.draw(link, (s, middle) => {
      s.sketch(middle, middle, 1, link.good ? YELLOW : CHALK, (p) => mark(p, link.r, link.good));
      if (walks) s.sketch(middle, middle, 1, CHALK, (p) => {
        feet(p, link.r);
        if (i === 0) tail(p, link.r);
      });
    });
    segment.mesh.rotation.y = link.out;
  }

  private segmentAt(i: number): Segment {
    const before = this.segments[i];
    if (before) return before;
    const made = new Segment(31 + i * 7);
    this.segments.push(made);
    this.group.add(made.mesh);
    return made;
  }

  private clear(): void {
    if (this.tries === 0 && this.overFor === 0) return;
    this.tries = this.walks = this.overFor = 0;
    for (const segment of [...this.segments, this.head, this.next]) segment.hide();
  }
}

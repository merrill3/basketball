import { Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry, Vector2, Vector3 } from 'three';
import type { PersonId } from '../../config.ts';
import { smooth } from '../../sim/vec.ts';
import { NEIGHBORS } from '../../people.ts';
import { LAYER } from './facade.ts';
import { LOOKOUTS } from './lookouts.ts';
import { windowSpot } from './tower.ts';

/** They are drawn a little larger than life, or nobody would recognize them from the court. */
const SIZE = 1.28;
/** Seconds to step up to the window, and to step away. */
const ARRIVE = 0.5;
const LEAVE = 0.22;

type Outline = readonly (readonly [number, number])[];

interface Figure {
  /** Outlines of everything that keeps still, in meters from the middle of the sill. */
  body: readonly Outline[];
  /** The greeting arm, measured from its shoulder. */
  arm: { shoulder: [number, number]; outline: Outline; swing: number; speed: number; rest: number };
  /** How far they rock from foot to foot. */
  rock: number;
}

const FIGURES: Record<PersonId, Figure> = {
  // Tymko: thin neck, a mop of hair, and he waves with the whole arm.
  tymko: {
    body: [
      [[-0.15, -0.1], [0.14, -0.1], [0.17, 0.5], [0.06, 0.6], [0.045, 0.72], [-0.045, 0.72], [-0.06, 0.6], [-0.17, 0.5]],
      [[-0.17, 0.5], [-0.31, 0.12], [-0.24, 0.03], [-0.08, 0.42]],
      [[-0.09, 0.69], [0.08, 0.68], [0.15, 0.78], [0.2, 0.84], [0.14, 0.89], [0.17, 0.98], [0.06, 0.97], [0, 1.04], [-0.06, 0.97], [-0.16, 0.99], [-0.14, 0.89], [-0.2, 0.83], [-0.14, 0.77]],
    ],
    arm: { shoulder: [0.13, 0.5], outline: [[-0.04, -0.05], [0.06, -0.05], [0.2, 0.2], [0.17, 0.5], [0.21, 0.58], [0.14, 0.66], [0.07, 0.58], [0.1, 0.5], [0.09, 0.22]], swing: 0.3, speed: 9, rest: -0.12 },
    rock: 0.03,
  },
  // Vasyl: elbow on the sill, thin on top, a mustache at the side of the face, and he lifts his cap.
  vasyl: {
    body: [
      [[-0.19, -0.1], [0.2, -0.1], [0.21, 0.2], [0.23, 0.45], [0.09, 0.57], [0.06, 0.66], [-0.06, 0.66], [-0.09, 0.57], [-0.23, 0.45], [-0.2, 0.2]],
      [[-0.22, 0.47], [-0.4, 0.2], [-0.36, 0.08], [-0.16, 0.02], [-0.15, 0.1], [-0.29, 0.17], [-0.13, 0.36]],
      [[-0.05, 0.62], [0.06, 0.62], [0.12, 0.7], [0.165, 0.7], [0.155, 0.74], [0.13, 0.76], [0.155, 0.8], [0.115, 0.83], [0.1, 0.91], [0.03, 0.955], [-0.05, 0.95], [-0.1, 0.9], [-0.145, 0.88], [-0.15, 0.78], [-0.11, 0.72]],
    ],
    arm: { shoulder: [0.19, 0.42], outline: [[-0.04, 0.05], [0, -0.07], [0.22, -0.02], [0.27, 0.05], [0.2, 0.42], [0.31, 0.45], [0.3, 0.49], [0.23, 0.49], [0.19, 0.56], [0.05, 0.58], [-0.03, 0.53], [-0.04, 0.47], [0.13, 0.42], [0.17, 0.1], [0.04, 0.06]], swing: 0.12, speed: 3.6, rest: 0 },
    rock: 0.014,
  },
  // Marko: a flat top, and a fist that goes up and down.
  marko: {
    body: [
      [[-0.17, -0.1], [0.16, -0.1], [0.15, 0.2], [0.21, 0.47], [0.07, 0.57], [0.055, 0.66], [-0.055, 0.66], [-0.07, 0.57], [-0.21, 0.47], [-0.16, 0.2]],
      [[-0.21, 0.48], [-0.33, 0.14], [-0.27, 0.03], [-0.12, 0.36]],
      [[-0.05, 0.63], [0.05, 0.63], [0.115, 0.72], [0.12, 0.84], [0.135, 1.0], [-0.135, 1.0], [-0.12, 0.84], [-0.115, 0.72]],
    ],
    arm: { shoulder: [0.16, 0.44], outline: [[-0.03, 0.03], [0.02, -0.06], [0.2, -0.04], [0.24, 0.03], [0.24, 0.3], [0.28, 0.36], [0.26, 0.47], [0.16, 0.47], [0.13, 0.37], [0.14, 0.09], [0.03, 0.07]], swing: 0.2, speed: 7, rest: 0 },
    rock: 0.03,
  },
  // Lesia: hand on the hip, the braid over her shoulder.
  lesia: {
    body: [
      [[-0.14, -0.1], [0.15, -0.1], [0.13, 0.2], [0.18, 0.5], [0.06, 0.6], [0.05, 0.7], [-0.05, 0.7], [-0.06, 0.6], [-0.18, 0.5], [-0.12, 0.2]],
      [[0.17, 0.52], [0.37, 0.24], [0.33, 0.17], [0.13, 0.04], [0.12, 0.12], [0.26, 0.24], [0.1, 0.46]],
      [[-0.05, 0.67], [0.05, 0.67], [0.12, 0.76], [0.13, 0.87], [0.07, 0.96], [-0.06, 0.96], [-0.14, 0.88], [-0.13, 0.76]],
      [[-0.1, 0.92], [-0.19, 0.8], [-0.23, 0.58], [-0.2, 0.36], [-0.16, 0.28], [-0.12, 0.36], [-0.11, 0.6], [-0.07, 0.8]],
    ],
    arm: { shoulder: [-0.14, 0.46], outline: [[0.05, -0.04], [-0.05, -0.05], [-0.2, 0.1], [-0.24, 0.36], [-0.28, 0.45], [-0.22, 0.52], [-0.15, 0.45], [-0.15, 0.34], [-0.11, 0.14]], swing: 0.16, speed: 7, rest: 0.05 },
    rock: 0.02,
  },
  // Zlata: both fists on the hips, a high ponytail, and a quick salute.
  zlata: {
    body: [
      [[-0.15, -0.1], [0.15, -0.1], [0.12, 0.18], [0.19, 0.49], [0.06, 0.6], [0.05, 0.7], [-0.05, 0.7], [-0.06, 0.6], [-0.19, 0.49], [-0.12, 0.18]],
      [[-0.18, 0.51], [-0.38, 0.24], [-0.34, 0.17], [-0.14, 0.05], [-0.13, 0.13], [-0.27, 0.24], [-0.11, 0.45]],
      [[-0.05, 0.67], [0.05, 0.67], [0.12, 0.76], [0.13, 0.87], [0.07, 0.95], [-0.07, 0.95], [-0.13, 0.87], [-0.12, 0.76]],
      [[-0.04, 0.93], [-0.1, 1.05], [-0.2, 1.05], [-0.3, 0.94], [-0.34, 0.72], [-0.31, 0.6], [-0.26, 0.74], [-0.2, 0.88], [-0.12, 0.93]],
    ],
    arm: { shoulder: [0.14, 0.46], outline: [[-0.05, -0.04], [0.05, -0.05], [0.24, 0.12], [0.25, 0.18], [0.09, 0.38], [0.03, 0.42], [0, 0.36], [0.13, 0.17], [0.02, 0.08]], swing: 0.22, speed: 8, rest: 0 },
    rock: 0.026,
  },
  // Halyna: both elbows on the sill, as for the last thirty years. The bob is longer on one side, and the free hand taps a horn that is not there.
  halyna: {
    body: [
      [[-0.23, -0.1], [0.23, -0.1], [0.22, 0.12], [0.26, 0.36], [0.1, 0.48], [0.07, 0.55], [-0.07, 0.55], [-0.1, 0.48], [-0.26, 0.36], [-0.22, 0.12]],
      [[-0.22, 0.385], [-0.29, 0.33], [-0.37, 0.2], [-0.43, 0.07], [-0.41, 0], [-0.34, -0.03], [-0.1, -0.03], [-0.1, 0.07], [-0.33, 0.08], [-0.26, 0.2], [-0.19, 0.24]],
      [[0.22, 0.385], [0.18, 0.3], [0.2, -0.03], [0.36, -0.03], [0.37, 0.05], [0.345, 0.2], [0.29, 0.33]],
      [[-0.06, 0.52], [0.06, 0.52], [0.1, 0.57], [0.155, 0.555], [0.17, 0.66], [0.15, 0.77], [0.09, 0.84], [0, 0.865], [-0.09, 0.84], [-0.15, 0.77], [-0.17, 0.66], [-0.185, 0.51], [-0.11, 0.53]],
    ],
    arm: { shoulder: [0.32, 0.02], outline: [[-0.04, 0.01], [0.02, -0.05], [0.08, 0.02], [0.13, 0.27], [0.175, 0.31], [0.19, 0.4], [0.16, 0.48], [0.075, 0.49], [0.045, 0.42], [0.06, 0.29], [0.01, 0.1]], swing: 0.16, speed: 8, rest: 0 },
    rock: 0.012,
  },
  // Ihor: too tall for the window. One hand holds on to the frame above, the head leans in under it, and the other arm waves from below.
  ihor: {
    body: [
      [[-0.15, -0.1], [0.15, -0.1], [0.15, 0.3], [0.21, 0.66], [0.08, 0.78], [0.07, 0.86], [-0.045, 0.87], [-0.08, 0.77], [-0.21, 0.66], [-0.15, 0.3]],
      [[-0.21, 0.67], [-0.34, 0.88], [-0.3, 1.13], [-0.23, 1.17], [-0.21, 1.1], [-0.25, 0.92], [-0.1, 0.72]],
      [[-0.03, 0.83], [0.07, 0.83], [0.155, 0.9], [0.19, 1.0], [0.15, 1.1], [0.05, 1.12], [-0.03, 1.05], [-0.05, 0.93]],
      [[0.12, 1.06], [0.21, 1.05], [0.26, 1.11], [0.22, 1.18], [0.14, 1.18], [0.09, 1.12]],
    ],
    arm: { shoulder: [0.18, 0.6], outline: [[-0.04, 0.05], [-0.02, -0.07], [0.2, -0.2], [0.27, -0.16], [0.3, 0.12], [0.36, 0.2], [0.33, 0.31], [0.24, 0.31], [0.21, 0.2], [0.22, 0.1], [0.19, -0.08], [0.05, 0.04]], swing: 0.17, speed: 5, rest: 0 },
    rock: 0.02,
  },
  // Ostap: a wall with a beard. He lifts his mug, and that is the whole greeting.
  ostap: {
    body: [
      [[-0.27, -0.1], [0.27, -0.1], [0.29, 0.2], [0.31, 0.48], [0.14, 0.61], [0.1, 0.7], [-0.1, 0.7], [-0.14, 0.61], [-0.31, 0.48], [-0.29, 0.2]],
      [[-0.31, 0.49], [-0.45, 0.22], [-0.38, 0.06], [-0.26, -0.02], [-0.2, 0.1], [-0.27, 0.2], [-0.2, 0.42]],
      [[-0.05, 0.52], [0.05, 0.52], [0.13, 0.62], [0.155, 0.76], [0.13, 0.9], [0.06, 0.97], [-0.06, 0.97], [-0.13, 0.9], [-0.155, 0.76], [-0.13, 0.62]],
    ],
    arm: { shoulder: [0.25, 0.44], outline: [[-0.04, 0.06], [-0.05, -0.08], [0.1, -0.3], [0.22, -0.27], [0.2, 0.02], [0.27, 0.02], [0.27, 0.06], [0.33, 0.07], [0.35, 0.17], [0.27, 0.19], [0.27, 0.24], [0.09, 0.24], [0.09, 0.0], [0.11, -0.14]], swing: 0.13, speed: 2.4, rest: 0.02 },
    rock: 0.012,
  },
};

const ink = new MeshBasicMaterial({ color: 0x1d1512 });

const cut = (outlines: readonly Outline[]): Mesh =>
  new Mesh(new ShapeGeometry(outlines.map((points) => new Shape(points.map(([x, y]) => new Vector2(x, y))))), ink);

class Neighbor {
  readonly group = new Group();
  private readonly figure: Figure;
  private readonly arm: Mesh;
  private readonly x: number;
  private readonly y: number;
  private near = 0;
  private time = 0;

  constructor(person: PersonId) {
    this.figure = FIGURES[person];
    const at = windowSpot(LOOKOUTS[person], new Vector3());
    this.x = at.x + LOOKOUTS[person].stand;
    this.y = at.y - 0.72;
    // Between the glass and the frame.
    this.group.position.set(at.x, this.y, at.z + LAYER * 1.9);
    this.group.scale.setScalar(SIZE);
    this.arm = cut([this.figure.arm.outline]);
    this.arm.position.set(...this.figure.arm.shoulder, 0);
    this.group.add(cut(this.figure.body), this.arm);
    this.group.visible = false;
  }

  update(here: boolean, dt: number): void {
    this.near = Math.min(1, Math.max(0, this.near + dt / (here ? ARRIVE : -LEAVE)));
    this.group.visible = this.near > 0;
    if (!this.group.visible) {
      this.time = 0;
      return;
    }
    this.time += dt;
    const { rock, arm } = this.figure;
    // Two steps up to the sill from behind the wall, then a slow shift of weight.
    const away = 1 - smooth(this.near);
    this.group.position.x = this.x + away * 1.7 + Math.sin(this.time * 0.9) * rock;
    this.group.position.y = this.y + Math.abs(Math.sin(away * Math.PI * 2)) * 0.05;
    // A greeting on arrival, and another one now and then.
    const greet = Math.max(0, Math.sin(this.time * 0.75 + 0.35)) ** 3;
    this.arm.rotation.z = arm.rest + Math.sin(this.time * arm.speed) * arm.swing * greet;
  }
}

/** The people you can call down, seen against the light of their own windows on the title screen. */
export class Neighbors {
  readonly group = new Group();
  private readonly all = NEIGHBORS.map((person) => ({ person, figure: new Neighbor(person) }));

  constructor() {
    for (const { figure } of this.all) this.group.add(figure.group);
  }

  /** `at` is who stands at the window, or null while a game runs. */
  update(at: PersonId | null, dt: number): void {
    for (const { person, figure } of this.all) figure.update(person === at, dt);
  }
}

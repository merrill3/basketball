import { Vector3 } from 'three';

type Triple = readonly [out: number, up: number, forward: number];

/**
 * How a hand lies on the ball. Directions are away from the body on that
 * hand's own side, up, and forward.
 */
export interface Grip {
  /** From the middle of the ball to the palm. */
  from: Triple;
  fingers: Triple;
  elbow: Triple;
  curl: number;
}

export const GRIPS = {
  /** On top of a dribble, a touch behind it. */
  dribble: { from: [0.1, 1, -0.14], fingers: [-0.15, -0.15, 1], elbow: [0.42, -0.05, -1], curl: 0.2 },
  /** Pushing the ball across the body, or taking it on the other side. */
  cross: { from: [0.74, 0.66, -0.12], fingers: [-0.2, -0.6, 0.75], elbow: [1, 0.15, -0.6], curl: 0.22 },
  /** Around the back: the palm outside and behind the ball, the fingers down, the elbow out to the side. */
  wrap: { from: [0.7, 0.35, -0.62], fingers: [-0.35, -0.9, 0.1], elbow: [1, 0.25, -0.35], curl: 0.28 },
  /** Over the top of the ball to its inner side, to send it back out. */
  roll: { from: [-0.6, 0.78, -0.1], fingers: [0.15, 0, 1], elbow: [0.9, 0.35, -0.7], curl: 0.22 },
  /** Both hands on the sides of the ball. */
  hold: { from: [0.95, -0.12, -0.28], fingers: [0.1, 0.4, 0.95], elbow: [1, -0.3, -0.15], curl: 0.2 },
  /** The shooting hand: behind the ball at the waist, under it at the forehead, behind it at the top. */
  shotLow: { from: [0.55, -0.15, -0.82], fingers: [0.3, 0.7, 0.6], elbow: [0.7, -0.5, -0.8], curl: 0.2 },
  shotHigh: { from: [0.06, -0.5, -0.86], fingers: [0, 1, -0.5], elbow: [0.35, -0.45, 1], curl: 0.2 },
  /** The other hand only steadies the ball. */
  guide: { from: [0.96, 0.02, -0.18], fingers: [0, 0.95, 0.35], elbow: [0.95, -0.55, 0.25], curl: 0.15 },
  layup: { from: [0.04, -0.62, -0.78], fingers: [0, 0.78, -0.62], elbow: [0.45, -0.25, 1], curl: 0.25 },
  /** A dunk swings from under the ball to on top of it. */
  dunkUnder: { from: [0.08, -0.5, -0.86], fingers: [0, 0.86, -0.5], elbow: [0.6, -0.1, 0.9], curl: 0.25 },
  dunkOver: { from: [0.05, 0.7, -0.71], fingers: [0, 0.71, 0.7], elbow: [0.75, 0.1, 0.5], curl: 0.3 },
  /** Over the head and down behind it: the palms on the near side of the ball, the fingers to the back. */
  dunkBack: { from: [0.35, 0.45, 0.8], fingers: [0, 0.85, -0.5], elbow: [0.95, 0.25, 0.6], curl: 0.3 },
} satisfies Record<string, Grip>;

/** A grip in motion, blended from the ones above. Same directions, with x to the right. */
export class Hold {
  readonly from = new Vector3(0, 1, 0);
  readonly fingers = new Vector3(0, 0, -1);
  readonly elbow = new Vector3(0, 0, 1);
  curl = 0.2;

  /** Sets this to a mix of two grips for the hand on side `s`. */
  mix(a: Grip, b: Grip, t: number, s: number): void {
    const put = (out: Vector3, p: Triple, q: Triple): void => {
      out.set(s * (p[0] + (q[0] - p[0]) * t), p[1] + (q[1] - p[1]) * t, -(p[2] + (q[2] - p[2]) * t));
    };
    put(this.from, a.from, b.from);
    put(this.fingers, a.fingers, b.fingers);
    put(this.elbow, a.elbow, b.elbow);
    this.from.normalize();
    this.curl = a.curl + (b.curl - a.curl) * t;
    square(this.from, this.fingers);
  }

  /** Follows another grip smoothly. */
  follow(goal: Hold, share: number): void {
    this.from.lerp(goal.from, share).normalize();
    this.fingers.lerp(goal.fingers, share);
    this.elbow.lerp(goal.elbow, share);
    this.curl += (goal.curl - this.curl) * share;
    square(this.from, this.fingers);
  }
}

/** Makes the fingers lie along the ball: at a right angle to the direction of the palm. */
export function square(palm: Vector3, fingers: Vector3): void {
  fingers.addScaledVector(palm, -fingers.dot(palm)).normalize();
}

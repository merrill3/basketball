import type { Matrix4 } from 'three';
import { Vector3 } from 'three';
import { BALL, HOOP, SIM } from '../../config.ts';
import { Rng } from '../../sim/rng.ts';
import { clamp } from '../../sim/vec.ts';

/** Knots around the ring, and rows of knots from the ring down. The first row is tied to the ring. */
export const AROUND = 12;
const ROWS = 8;
export const KNOTS = AROUND * ROWS;

/** Fixed step in seconds, and how often the cords are tightened in each one. */
const STEP = 1 / 240;
const ROUNDS = 3;
/** The longest stretch of time worked off in one frame. */
const LONGEST = 0.06;

/** How strongly the cord remembers its shape, and how quickly the air stops it. */
const SHAPE = 46;
const DRAG = 2.6;
/** The ball keeps knots this far from its middle, and drags along the ones that touch it by this share each step. */
const REACH = BALL.radius + 0.011;
const RUB = 0.16;
/** Width of the net from the ring down. Narrower than the ball at the end, so the ball has to open it. */
const WIDTHS = [1, 0.93, 0.83, 0.72, 0.62, 0.54, 0.48, 0.46];
/** Upward speed of the last row when a ball leaves the net, per meter per second it came in with, and its limits. */
const SNAP = 0.5;
const SNAP_RANGE = [1.1, 3];
/** Share of that speed that throws the cord outward, so the end opens like a skirt. */
const FLARE = 0.55;
/** Slower than this for this long, and the net hangs still. */
const STILL_SPEED = 0.012;
const STILL_TIME = 0.4;

const RING = HOOP.rimRadius + HOOP.rimTube;
/** First number of the first knot that is free to move. */
const FREE = AROUND * 3;

/**
 * The net as knots joined by cords. A cord only pulls: it can go slack but
 * never grow longer. The ball is a round wall that moves through.
 */
export class NetCloth {
  /** x, y, z of every knot, row by row from the ring down. */
  readonly at = new Float32Array(KNOTS * 3);
  /** Pairs of knots with a cord between them, the upper one first. */
  readonly cords: Uint8Array;

  private readonly lengths: Float32Array;
  private readonly home = new Float32Array(KNOTS * 3);
  private readonly speed = new Float32Array(KNOTS * 3);
  private readonly before = new Float32Array(KNOTS * 3);
  /** No two cords are alike: each knot flies a little differently. */
  private readonly weight: Float32Array;

  /** The first row as the ring sees it, and in the world at the last frame and now. */
  private readonly ties = new Float32Array(FREE);
  private readonly tiesFrom = new Float32Array(FREE);
  private readonly tiesTo = new Float32Array(FREE);
  private readonly ballFrom = new Vector3(0, 9, 0);
  private readonly ballTo = new Vector3(0, 9, 0);
  private readonly ballSpeed = new Vector3();
  private readonly spot = new Vector3();
  private owed = 0;
  private calm = 0;

  constructor(ring: Matrix4) {
    const rng = new Rng(17);
    this.weight = Float32Array.from({ length: KNOTS }, () => rng.range(0.7, 1.25));
    const pairs: number[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < AROUND; c++) {
        // Every other row sits between the knots above it, which makes the diamonds.
        const a = ((c + (r % 2) / 2) / AROUND) * Math.PI * 2;
        const x = Math.sin(a) * RING * WIDTHS[r];
        const z = Math.cos(a) * RING * WIDTHS[r];
        this.home.set([x, HOOP.rimHeight - (HOOP.netLength * r) / (ROWS - 1), z], (r * AROUND + c) * 3);
        if (r === ROWS - 1) continue;
        const beside = (c + (r % 2 ? 1 : AROUND - 1)) % AROUND;
        for (const below of [c, beside]) pairs.push(r * AROUND + c, (r + 1) * AROUND + below);
      }
    }
    this.cords = Uint8Array.from(pairs);
    this.lengths = Float32Array.from({ length: pairs.length / 2 }, (_, k) => {
      const [a, b] = [pairs[k * 2] * 3, pairs[k * 2 + 1] * 3];
      const { home: h } = this;
      return Math.hypot(h[a] - h[b], h[a + 1] - h[b + 1], h[a + 2] - h[b + 2]);
    });

    const toRing = ring.clone().invert();
    for (let i = 0; i < FREE; i += 3) this.spot.fromArray(this.home, i).applyMatrix4(toRing).toArray(this.ties, i);
    this.follow(ring);
    this.tiesFrom.set(this.tiesTo);
    this.at.set(this.home);
    // Let it hang before anyone sees it.
    for (let i = 0; i < 700; i++) this.step(1);
  }

  /** Moves on by `dt` seconds. Returns false when nothing moved. */
  update(dt: number, ring: Matrix4, ringMoves: boolean, ball: { x: number; y: number; z: number }): boolean {
    this.ballFrom.copy(this.ballTo);
    this.ballTo.set(ball.x, ball.y, ball.z);
    if (dt <= 0) return false;
    // A ball that is suddenly somewhere else was put there, it did not fly.
    if (this.ballFrom.distanceToSquared(this.ballTo) > 2) this.ballFrom.copy(this.ballTo);
    this.ballSpeed.subVectors(this.ballTo, this.ballFrom).divideScalar(dt);
    const middle = HOOP.rimHeight - HOOP.netLength / 2;
    if (ringMoves || (Math.hypot(ball.x, ball.z) < 0.8 && Math.abs(ball.y - middle) < 0.8)) this.calm = 0;
    if (this.calm > STILL_TIME) return false;

    this.tiesFrom.set(this.tiesTo);
    this.follow(ring);
    this.owed = Math.min(LONGEST, this.owed + dt);
    const steps = Math.floor(this.owed / STEP);
    this.owed -= steps * STEP;
    for (let i = 1; i <= steps; i++) this.step(i / steps);
    return steps > 0;
  }

  /** Whips the lower rows up as a ball drops out of them. `entry` is how fast it came in. */
  snap(entry: number): void {
    const { at, speed } = this;
    const up = clamp(entry * SNAP, SNAP_RANGE[0], SNAP_RANGE[1]);
    for (let i = FREE; i < at.length; i += 3) {
      const down = Math.floor(i / FREE) / (ROWS - 1);
      const kick = up * down ** 1.7 * this.weight[i / 3];
      const flat = Math.hypot(at[i], at[i + 2]) || 1;
      speed[i] = (at[i] / flat) * kick * FLARE;
      speed[i + 1] = kick;
      speed[i + 2] = (at[i + 2] / flat) * kick * FLARE;
    }
  }

  private follow(ring: Matrix4): void {
    for (let i = 0; i < FREE; i += 3) this.spot.fromArray(this.ties, i).applyMatrix4(ring).toArray(this.tiesTo, i);
  }

  /** One fixed step. `share` is how far through the frame it is, for the ring and the ball. */
  private step(share: number): void {
    const { at, speed, before, home, ballSpeed } = this;
    before.set(at);
    let sag = 0;
    for (let i = 0; i < FREE; i++) {
      at[i] = this.tiesFrom[i] + (this.tiesTo[i] - this.tiesFrom[i]) * share;
      if (i % 3 === 1) sag += (at[i] - home[i]) / AROUND;
    }
    const keep = Math.exp(-DRAG * STEP);
    for (let i = FREE; i < at.length; i++) {
      const upright = i % 3 === 1;
      const pull = (home[i] + (upright ? sag : 0) - at[i]) * SHAPE - (upright ? SIM.gravity : 0);
      speed[i] = (speed[i] + pull * STEP) * keep;
      at[i] += speed[i] * STEP;
    }

    const bx = this.ballFrom.x + (this.ballTo.x - this.ballFrom.x) * share;
    const by = this.ballFrom.y + (this.ballTo.y - this.ballFrom.y) * share;
    const bz = this.ballFrom.z + (this.ballTo.z - this.ballFrom.z) * share;
    for (let round = 0; round < ROUNDS; round++) {
      this.tighten();
      this.pushOut(bx, by, bz);
    }

    let fastest = 0;
    for (let i = FREE; i < at.length; i += 3) {
      const touching = (at[i] - bx) ** 2 + (at[i + 1] - by) ** 2 + (at[i + 2] - bz) ** 2 < (REACH + 0.002) ** 2;
      const rub = touching ? RUB : 0;
      speed[i] = lead((at[i] - before[i]) / STEP, ballSpeed.x, rub);
      speed[i + 1] = lead((at[i + 1] - before[i + 1]) / STEP, ballSpeed.y, rub);
      speed[i + 2] = lead((at[i + 2] - before[i + 2]) / STEP, ballSpeed.z, rub);
      fastest = Math.max(fastest, Math.abs(speed[i]), Math.abs(speed[i + 1]), Math.abs(speed[i + 2]));
    }
    this.calm = fastest < STILL_SPEED ? this.calm + STEP : 0;
  }

  /** Shortens every cord that is stretched. */
  private tighten(): void {
    const { at, cords, lengths } = this;
    for (let k = 0; k < lengths.length; k++) {
      const a = cords[k * 2] * 3;
      const b = cords[k * 2 + 1] * 3;
      const dx = at[b] - at[a];
      const dy = at[b + 1] - at[a + 1];
      const dz = at[b + 2] - at[a + 2];
      const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (length <= lengths[k]) continue;
      const pull = (length - lengths[k]) / length;
      // The ring does not give way, so the knot below it takes the whole pull.
      const upper = a < FREE ? 0 : pull / 2;
      const lower = pull - upper;
      at[a] += dx * upper;
      at[a + 1] += dy * upper;
      at[a + 2] += dz * upper;
      at[b] -= dx * lower;
      at[b + 1] -= dy * lower;
      at[b + 2] -= dz * lower;
    }
  }

  /** Keeps every knot outside the ball. */
  private pushOut(bx: number, by: number, bz: number): void {
    const { at } = this;
    for (let i = FREE; i < at.length; i += 3) {
      const dx = at[i] - bx;
      const dy = at[i + 1] - by;
      const dz = at[i + 2] - bz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= REACH * REACH || d2 < 1e-9) continue;
      const k = REACH / Math.sqrt(d2);
      at[i] = bx + dx * k;
      at[i + 1] = by + dy * k;
      at[i + 2] = bz + dz * k;
    }
  }
}

/** A knot's speed after the ball has dragged at it, never wildly fast. */
const lead = (own: number, ball: number, share: number): number => clamp(own + (ball - own) * share, -14, 14);

import { BALL, HOOP, SIM } from '../config.ts';
import { FENCE, RIM_CENTER } from './court.ts';
import type { BallState, PlayerId, Surface } from './types.ts';
import type { Vec3 } from './vec.ts';
import { clamp, vec } from './vec.ts';

/** Radius of the circle through the middle of the ring's metal. */
const RING = HOOP.rimRadius + HOOP.rimTube;
const R = BALL.radius;
/** What a dead ball bounces off: a body this thick, from the shins to the top of the head. */
const BODY = { radius: 0.19, from: 0.3, to: 1.7 };
/** A ball that comes up through the net gets no higher than this: its top at the ring. */
const NET_STOPS = RIM_CENTER.y - R;

export const createBall = (owner: PlayerId | null = null): BallState => ({
  pos: vec(),
  vel: vec(),
  spin: vec(),
  owner,
  lastTouch: owner ?? 0,
  shot: null,
  inNet: false,
  wasOver: false,
  freeTime: 0,
  stillTime: 0,
  hold: vec(),
  carryFrom: vec(),
  carryVel: vec(),
  carryTime: 1,
  carryLength: 0,
  carryArc: 0,
  carrySide: 1,
  carryOn: false,
  stray: vec(),
  strayVel: vec(),
  ledBy: vec(),
});

export interface BallListener {
  onContact(surface: Surface, speed: number): void;
  /** The ball dropped through the ring from above. */
  onThrough(): void;
}

/**
 * Moves a loose ball through one game step: gravity, spin, and bounces off the
 * floor, ring, backboard, pole and fence. Whether a shot goes in is decided
 * here and nowhere else.
 */
export function stepLooseBall(ball: BallState, dt: number, listener: BallListener): void {
  const n = SIM.ballSubsteps;
  const h = dt / n;
  for (let i = 0; i < n; i++) substep(ball, h, listener);
}

function substep(ball: BallState, h: number, listener: BallListener): void {
  const { pos, vel } = ball;
  const beforeY = pos.y;

  // Exact for constant gravity, so a solved shot lands where it was aimed.
  pos.x += vel.x * h;
  pos.y += vel.y * h - 0.5 * SIM.gravity * h * h;
  pos.z += vel.z * h;
  vel.y -= SIM.gravity * h;

  if (ball.inNet) holdInNet(ball, h);

  hitRing(ball, listener);
  hitBoard(ball, listener);
  hitPole(ball, listener);
  hitFence(ball, listener);
  hitFloor(ball, h, listener);

  // A rattle may send the ball up again just as it gets below the ring, so where it was one moment ago is not enough to go by.
  if (beforeY >= RIM_CENTER.y) ball.wasOver = true;
  if (ball.inNet) return;
  if (Math.hypot(pos.x, pos.z) >= HOOP.rimRadius) {
    if (pos.y < RIM_CENTER.y) ball.wasOver = false;
  } else if (vel.y < 0 && pos.y < RIM_CENTER.y && ball.wasOver) {
    ball.wasOver = false;
    ball.inNet = true;
    listener.onThrough();
  } else if (vel.y > 0 && beforeY < NET_STOPS && pos.y >= NET_STOPS) {
    // From below, the net catches the ball and drops it again.
    pos.y = NET_STOPS;
    vel.y *= -0.25;
  }
}

/** The net slows the ball, centers it, and lets it drop. */
function holdInNet(ball: BallState, h: number): void {
  const { pos, vel } = ball;
  if (pos.y < RIM_CENTER.y - HOOP.netLength || pos.y > RIM_CENTER.y + R) {
    ball.inNet = false;
    return;
  }
  const side = Math.exp(-11 * h);
  vel.x = (vel.x - pos.x * 60 * h) * side;
  vel.z = (vel.z - pos.z * 60 * h) * side;
  if (vel.y < -BALL.netFallSpeed) {
    vel.y = -BALL.netFallSpeed + (vel.y + BALL.netFallSpeed) * Math.exp(-16 * h);
  }
}

/**
 * Resolves one contact. `n` points from the surface to the ball. Friction acts
 * on the spinning contact point, so backspin bites on the rim and the board.
 */
function bounce(
  ball: BallState,
  nx: number,
  ny: number,
  nz: number,
  overlap: number,
  restitution: number,
  grip: number,
): number {
  const { pos, vel, spin } = ball;
  pos.x += nx * overlap;
  pos.y += ny * overlap;
  pos.z += nz * overlap;

  const vn = vel.x * nx + vel.y * ny + vel.z * nz;
  if (vn >= 0) return 0;

  // Speed of the ball's surface at the contact point: v + spin x (-R n).
  const cx = vel.x - R * (spin.y * nz - spin.z * ny);
  const cy = vel.y - R * (spin.z * nx - spin.x * nz);
  const cz = vel.z - R * (spin.x * ny - spin.y * nx);
  const cn = cx * nx + cy * ny + cz * nz;
  let tx = cx - cn * nx;
  let ty = cy - cn * ny;
  let tz = cz - cn * nz;
  const slip = Math.hypot(tx, ty, tz);

  const push = -(1 + restitution) * vn;
  vel.x += push * nx;
  vel.y += push * ny;
  vel.z += push * nz;

  if (slip > 1e-6) {
    tx /= slip;
    ty /= slip;
    tz /= slip;
    // 0.4 stops all slip for a hollow ball (moment of inertia 2/3 m r^2).
    const drag = Math.min(grip * push, 0.4 * slip);
    vel.x -= drag * tx;
    vel.y -= drag * ty;
    vel.z -= drag * tz;
    const k = (1.5 * drag) / R;
    spin.x += k * (ny * tz - nz * ty);
    spin.y += k * (nz * tx - nx * tz);
    spin.z += k * (nx * ty - ny * tx);
  }
  return -vn;
}

function hitRing(ball: BallState, listener: BallListener): void {
  const { pos } = ball;
  const dy = pos.y - RIM_CENTER.y;
  const reach = R + HOOP.rimTube;
  if (Math.abs(dy) > reach) return;
  const flat = Math.hypot(pos.x, pos.z);
  if (flat < 1e-6 || Math.abs(flat - RING) > reach) return;
  const ux = pos.x / flat;
  const uz = pos.z / flat;
  const outward = flat - RING;
  const dist = Math.hypot(outward, dy);
  if (dist >= reach || dist < 1e-6) return;
  const speed = bounce(
    ball,
    (ux * outward) / dist,
    dy / dist,
    (uz * outward) / dist,
    reach - dist,
    BALL.rimBounce,
    BALL.rimGrip,
  );
  if (speed > 0) listener.onContact('rim', speed);
}

/** Backboard, and the bracket that joins it to the ring. */
function hitBoard(ball: BallState, listener: BallListener): void {
  if (ball.pos.z > 0.2 || ball.pos.y < HOOP.boardBottom - 0.4) return;
  let speed = hitBox(
    ball,
    -HOOP.boardHalfWidth,
    HOOP.boardHalfWidth,
    HOOP.boardBottom,
    HOOP.boardTop,
    HOOP.boardFaceZ - HOOP.boardThickness,
    HOOP.boardFaceZ,
    BALL.boardBounce,
    BALL.boardGrip,
  );
  if (speed > 0) listener.onContact('board', speed);

  speed = hitBox(
    ball,
    -0.07,
    0.07,
    HOOP.rimHeight - 0.09,
    HOOP.rimHeight,
    HOOP.boardFaceZ,
    -RING,
    BALL.rimBounce,
    BALL.rimGrip,
  );
  if (speed > 0) listener.onContact('rim', speed);

  speed = hitArm(ball);
  if (speed > 0) listener.onContact('pole', speed);
}

/** The arm that holds the board out from the pole. It is round, so no ball stays on it. */
function hitArm(ball: BallState): number {
  const { pos } = ball;
  if (pos.z < HOOP.poleZ || pos.z > HOOP.boardFaceZ - HOOP.boardThickness) return 0;
  const dy = pos.y - HOOP.armHeight;
  const d = Math.hypot(pos.x, dy);
  const reach = R + HOOP.armRadius;
  if (d >= reach) return 0;
  const nx = d < 0.01 ? 1 : pos.x / d;
  const ny = d < 0.01 ? 0 : dy / d;
  return bounce(ball, nx, ny, 0, reach - d, BALL.rimBounce, BALL.rimGrip);
}

function hitBox(
  ball: BallState,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  restitution: number,
  grip: number,
): number {
  const { pos } = ball;
  const px = clamp(pos.x, x0, x1);
  const py = clamp(pos.y, y0, y1);
  const pz = clamp(pos.z, z0, z1);
  const dx = pos.x - px;
  const dy = pos.y - py;
  const dz = pos.z - pz;
  const d = Math.hypot(dx, dy, dz);
  if (d >= R) return 0;
  if (d < 1e-6) {
    // The center is inside the box: leave through the nearest z face.
    const toFront = z1 - pos.z;
    const toBack = pos.z - z0;
    const front = toFront <= toBack;
    return bounce(ball, 0, 0, front ? 1 : -1, R + Math.min(toFront, toBack), restitution, grip);
  }
  return bounce(ball, dx / d, dy / d, dz / d, R - d, restitution, grip);
}

function hitPole(ball: BallState, listener: BallListener): void {
  const { pos } = ball;
  if (pos.y > 3.4) return;
  const dx = pos.x;
  const dz = pos.z - HOOP.poleZ;
  const d = Math.hypot(dx, dz);
  const reach = R + HOOP.poleRadius;
  if (d >= reach || d < 1e-6) return;
  const speed = bounce(ball, dx / d, 0, dz / d, reach - d, BALL.rimBounce, BALL.rimGrip);
  if (speed > 0) listener.onContact('pole', speed);
}

function hitFence(ball: BallState, listener: BallListener): void {
  const { pos } = ball;
  let speed = 0;
  if (pos.x > FENCE.x - R) {
    speed = bounce(ball, -1, 0, 0, pos.x - (FENCE.x - R), BALL.fenceBounce, 0.1);
  } else if (pos.x < -FENCE.x + R) {
    speed = bounce(ball, 1, 0, 0, -FENCE.x + R - pos.x, BALL.fenceBounce, 0.1);
  }
  if (speed > 0) listener.onContact('fence', speed);
  speed = 0;
  if (pos.z > FENCE.maxZ - R) {
    speed = bounce(ball, 0, 0, -1, pos.z - (FENCE.maxZ - R), BALL.fenceBounce, 0.1);
  } else if (pos.z < FENCE.minZ + R) {
    speed = bounce(ball, 0, 0, 1, FENCE.minZ + R - pos.z, BALL.fenceBounce, 0.1);
  }
  if (speed > 0) listener.onContact('fence', speed);
}

function hitFloor(ball: BallState, h: number, listener: BallListener): void {
  const { pos, vel, spin } = ball;
  if (pos.y > R) return;
  if (vel.y > -0.45) {
    // Too slow to bounce: roll, with the spin matching the movement.
    pos.y = R;
    if (vel.y < 0) vel.y = 0;
    const speed = Math.hypot(vel.x, vel.z);
    if (speed > 0) {
      const k = Math.max(0, speed - BALL.rollSlowdown * h) / speed;
      vel.x *= k;
      vel.z *= k;
    }
    spin.x = vel.z / R;
    spin.y *= 0.99;
    spin.z = -vel.x / R;
    return;
  }
  const speed = bounce(ball, 0, 1, 0, R - pos.y, BALL.floorBounce, BALL.floorGrip);
  if (speed > 0) listener.onContact('floor', speed);
}

/** A ball that nobody is after bounces off whoever stands in its way. `feet` is where they stand, and `size` how tall they are compared to the usual. */
export function hitBody(ball: BallState, feet: Vec3, size = 1): void {
  const { pos } = ball;
  const dx = pos.x - feet.x;
  const dy = pos.y - clamp(pos.y, feet.y + BODY.from * size, feet.y + BODY.to * size);
  const dz = pos.z - feet.z;
  const d = Math.hypot(dx, dy, dz);
  const reach = R + BODY.radius * size;
  if (d >= reach || d < 1e-6) return;
  bounce(ball, dx / d, dy / d, dz / d, reach - d, BALL.bodyBounce, BALL.boardGrip);
}

/**
 * Launch velocity that carries a ball from `from` to `to`, peaking
 * `apexAbove` meters higher than the higher of the two points.
 */
export function solveArc(from: Vec3, to: Vec3, apexAbove: number): Vec3 {
  const g = SIM.gravity;
  const apex = Math.max(from.y, to.y) + Math.max(0.05, apexAbove);
  const vy = Math.sqrt(2 * g * (apex - from.y));
  const time = vy / g + Math.sqrt((2 * (apex - to.y)) / g);
  return { x: (to.x - from.x) / time, y: vy, z: (to.z - from.z) / time };
}

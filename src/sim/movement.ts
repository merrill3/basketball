import { COURT, HOOP, MOVE, SIM, STAMINA, STUMBLE } from '../config.ts';
import { FENCE } from './court.ts';
import type { PlayerId, PlayerInput, PlayerState } from './types.ts';
import { clamp, clamp01, lerp, vec, wrapAngle } from './vec.ts';

export function createPlayer(id: PlayerId): PlayerState {
  return {
    id,
    pos: vec(0, 0, id === 0 ? COURT.checkSpotZ : COURT.checkSpotZ - COURT.checkGap),
    vel: vec(),
    facing: id === 0 ? 0 : Math.PI,
    action: 'free',
    actionTime: 0,
    actionLength: 0,
    airborne: false,
    stamina: STAMINA.max,
    winded: false,
    sprinting: false,
    ballHand: 1,
    handSide: 1,
    dribblePhase: 0,
    awayTime: 0,
    shot: null,
    dashX: 0,
    dashZ: 0,
    jumpBuffer: 0,
    stealBuffer: 0,
    crossoverBuffer: 0,
    catchPause: 0,
    stealCooldown: 0,
    crossoverCooldown: 0,
    noGrab: 0,
    bumped: 0,
    held: { shoot: false, steal: false, crossover: false },
  };
}

export const speedOf = (p: PlayerState): number => Math.hypot(p.vel.x, p.vel.z);

/** Top speed right now. The same for both players in the same situation. */
export function topSpeed(p: PlayerState, hasBall: boolean): number {
  let speed = p.sprinting ? MOVE.sprintSpeed : MOVE.runSpeed;
  if (hasBall) speed *= MOVE.withBallFactor;
  if (p.action === 'stumble') speed = MOVE.runSpeed * STUMBLE.speedFactor;
  else if (p.action === 'steal') speed = MOVE.runSpeed * 0.7;
  else if (p.action === 'land') speed *= 0.6;
  return speed;
}

/**
 * Moves the velocity toward what the player asked for. Speeding up is quick,
 * stopping and turning take longer: that difference is the "weight".
 */
export function steer(p: PlayerState, input: PlayerInput, hasBall: boolean, dt: number): void {
  let wx = input.moveX;
  let wz = input.moveZ;
  const length = Math.hypot(wx, wz);
  if (length > 1) {
    wx /= length;
    wz /= length;
  }
  const top = topSpeed(p, hasBall);
  const legs = p.bumped > 0 ? MOVE.bumpAccel : 1;
  const dx = wx * top - p.vel.x;
  const dz = wz * top - p.vel.z;
  const speed = speedOf(p);

  if (speed < 0.05) {
    const want = Math.hypot(dx, dz);
    if (want < 1e-6) return;
    const step = Math.min(want, MOVE.accel * legs * dt) / want;
    p.vel.x += dx * step;
    p.vel.z += dz * step;
    return;
  }

  const ux = p.vel.x / speed;
  const uz = p.vel.z / speed;
  const along = dx * ux + dz * uz;
  const sx = dx - along * ux;
  const sz = dz - along * uz;
  const side = Math.hypot(sx, sz);

  const running = MOVE.runSpeed * (hasBall ? MOVE.withBallFactor : 1);
  const push = (speed >= running - 0.05 ? MOVE.sprintAccel : MOVE.accel) * legs;
  const alongStep = clamp(along, -MOVE.brake * dt, push * dt);
  const sprintShare = clamp01((speed - MOVE.runSpeed) / (MOVE.sprintSpeed - MOVE.runSpeed));
  const sideStep = Math.min(side, lerp(MOVE.turn, MOVE.sprintTurn, sprintShare) * dt);

  p.vel.x += ux * alongStep + (side > 1e-6 ? (sx / side) * sideStep : 0);
  p.vel.z += uz * alongStep + (side > 1e-6 ? (sz / side) * sideStep : 0);
}

/** Slows to a stop without any input. */
export function coast(p: PlayerState, dt: number, rate = MOVE.brake): void {
  const speed = speedOf(p);
  if (speed < 1e-6) return;
  const k = Math.max(0, speed - rate * dt) / speed;
  p.vel.x *= k;
  p.vel.z *= k;
}

export function turnToward(p: PlayerState, yaw: number, dt: number): void {
  const max = ((MOVE.faceSpeed * Math.PI) / 180) * dt;
  p.facing = wrapAngle(p.facing + clamp(wrapAngle(yaw - p.facing), -max, max));
}

export function updateStamina(p: PlayerState, input: PlayerInput, dt: number): void {
  const moving = Math.hypot(input.moveX, input.moveZ) > 0.2;
  const grounded = p.action === 'free' || p.action === 'crossover';
  p.sprinting =
    input.sprint && moving && grounded && !p.winded && p.stamina > 0 && p.bumped <= 0;
  if (p.sprinting) {
    p.stamina -= STAMINA.sprintDrain * dt;
    if (p.stamina <= 0) {
      p.stamina = 0;
      p.winded = true;
      p.sprinting = false;
    }
    return;
  }
  const rate = speedOf(p) < 0.6 ? STAMINA.restingRecovery : STAMINA.recovery;
  p.stamina = Math.min(STAMINA.max, p.stamina + rate * dt);
  if (p.winded && p.stamina >= STAMINA.sprintAgainAt) p.winded = false;
}

export function spendStamina(p: PlayerState, amount: number): void {
  p.stamina = Math.max(0, p.stamina - amount);
  if (p.stamina <= 0) p.winded = true;
}

/** Position from velocity, gravity while in the air, and the fence. Returns the landing speed, or 0. */
export function integrate(p: PlayerState, dt: number): number {
  p.pos.x += p.vel.x * dt;
  p.pos.z += p.vel.z * dt;
  let landed = 0;
  if (p.airborne) {
    p.pos.y += p.vel.y * dt - 0.5 * SIM.gravity * dt * dt;
    p.vel.y -= SIM.gravity * dt;
    if (p.pos.y <= 0 && p.vel.y < 0) {
      landed = -p.vel.y;
      p.pos.y = 0;
      p.vel.y = 0;
      p.airborne = false;
    }
  }

  const r = MOVE.bodyRadius;
  if (Math.abs(p.pos.x) > FENCE.x - r) {
    p.pos.x = Math.sign(p.pos.x) * (FENCE.x - r);
    p.vel.x = 0;
  }
  if (p.pos.z > FENCE.maxZ - r || p.pos.z < FENCE.minZ + r) {
    p.pos.z = clamp(p.pos.z, FENCE.minZ + r, FENCE.maxZ - r);
    p.vel.z = 0;
  }
  const px = p.pos.x;
  const pz = p.pos.z - HOOP.poleZ;
  const d = Math.hypot(px, pz);
  const reach = r + HOOP.poleRadius;
  if (d < reach && d > 1e-6) {
    p.pos.x = (px / d) * reach;
    p.pos.z = HOOP.poleZ + (pz / d) * reach;
  }
  return landed;
}

/**
 * Keeps two bodies apart. A defender who got to the spot first and stands
 * still holds their ground; otherwise both give way equally. Returns how hard
 * the ball handler ran into a defender who was in the way, or 0.
 */
export function separate(a: PlayerState, b: PlayerState, owner: PlayerId | null): number {
  if (Math.abs(a.pos.y - b.pos.y) > 1.3) return 0;
  const dx = b.pos.x - a.pos.x;
  const dz = b.pos.z - a.pos.z;
  const d = Math.hypot(dx, dz);
  const reach = MOVE.bodyRadius * 2;
  if (d >= reach) return 0;
  const nx = d > 1e-6 ? dx / d : 0;
  const nz = d > 1e-6 ? dz / d : 1;
  const overlap = reach - d;

  const holds = (p: PlayerState): boolean =>
    owner !== null &&
    owner !== p.id &&
    !p.airborne &&
    p.action !== 'stumble' &&
    speedOf(p) < MOVE.setDefenderSpeed;
  // Share of the collision each one absorbs by moving.
  let giveA = 0.5;
  if (holds(a)) giveA = 1 - MOVE.setDefenderHold;
  else if (holds(b)) giveA = MOVE.setDefenderHold;
  const giveB = 1 - giveA;

  a.pos.x -= nx * overlap * giveA;
  a.pos.z -= nz * overlap * giveA;
  b.pos.x += nx * overlap * giveB;
  b.pos.z += nz * overlap * giveB;

  const closing = (a.vel.x - b.vel.x) * nx + (a.vel.z - b.vel.z) * nz;
  let hit = 0;
  if (closing > 0) {
    // The handler's own speed into the contact, not the defender's.
    if (owner === a.id) hit = a.vel.x * nx + a.vel.z * nz;
    else if (owner === b.id) hit = -(b.vel.x * nx + b.vel.z * nz);
    a.vel.x -= nx * closing * giveA;
    a.vel.z -= nz * closing * giveA;
    b.vel.x += nx * closing * giveB;
    b.vel.z += nz * closing * giveB;
  }
  return Math.max(0, hit);
}

import { COURT, HOOP, JUMP, MOVE, SIM, STAMINA, STUMBLE } from '../config.ts';
import { FENCE } from './court.ts';
import type { PlayerId, PlayerInput, PlayerState } from './types.ts';
import { clamp, clamp01, lerp, vec, wrapAngle } from './vec.ts';

/** Seconds after a contact in which a body still counts as touched. */
const CONTACT_TIME = 0.15;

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
    holding: false,
    guarded: 0,
    backTurned: false,
    shot: null,
    dashX: 0,
    dashZ: 0,
    cutTime: 0,
    cutX: 0,
    cutZ: 0,
    jumpBuffer: 0,
    stealBuffer: 0,
    crossoverBuffer: 0,
    catchPause: 0,
    catchCare: 0,
    stealCooldown: 0,
    crossoverCooldown: 0,
    noGrab: 0,
    bumped: 0,
    touched: 0,
    held: { shoot: false, steal: false, crossover: false },
  };
}

export const speedOf = (p: PlayerState): number => Math.hypot(p.vel.x, p.vel.z);

/** Top speed right now. The same for both players in the same situation. */
export function topSpeed(p: PlayerState, hasBall: boolean): number {
  let speed = p.sprinting ? MOVE.sprintSpeed : MOVE.runSpeed;
  if (hasBall) speed *= MOVE.withBallFactor;
  if (p.action === 'stumble') speed = MOVE.runSpeed * STUMBLE.speedFactor;
  else if (p.action === 'land') speed *= p.actionLength > JUMP.landTime ? JUMP.followSpeed : JUMP.landSpeed;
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

  const grip = p.action === 'stumble' ? STUMBLE.grip : 1;
  const running = MOVE.runSpeed * (hasBall ? MOVE.withBallFactor : 1);
  const push = (speed >= running - 0.05 ? MOVE.sprintAccel : MOVE.accel) * legs;
  const alongStep = clamp(along, -MOVE.brake * grip * dt, push * dt);
  const sprintShare = clamp01((speed - MOVE.runSpeed) / (MOVE.sprintSpeed - MOVE.runSpeed));
  const sideStep = Math.min(side, lerp(MOVE.turn, MOVE.sprintTurn, sprintShare) * grip * dt);

  p.vel.x += ux * alongStep + (side > 1e-6 ? (sx / side) * sideStep : 0);
  p.vel.z += uz * alongStep + (side > 1e-6 ? (sz / side) * sideStep : 0);

  if (!hasBall) return;
  const x = p.pos.x < 0 ? -1 : 1;
  p.vel.x -= x * overrun(p, COURT.halfWidth - x * p.pos.x, x * p.vel.x, x * wx, dt);
  p.vel.z += overrun(p, p.pos.z - COURT.baselineZ, -p.vel.z, -wz, dt);
  p.vel.z -= overrun(p, COURT.topZ - p.pos.z, p.vel.z, wz, dt);
}

/** Speed toward a line that the feet take off, so that a slide ends in front of it. */
function overrun(p: PlayerState, room: number, speed: number, wanted: number, dt: number): number {
  if (speed <= 0 || (wanted > 0.1 && p.catchCare <= 0)) return 0;
  const safe = Math.sqrt(2 * MOVE.brake * Math.max(0, room - 0.1));
  return clamp(speed - safe, 0, MOVE.lineBrake * dt);
}

/** Whoever catches the ball in the air above the court also comes down on it, whatever pushes them. */
export function landInside(p: PlayerState): void {
  const time = (p.vel.y + Math.sqrt(p.vel.y ** 2 + 2 * SIM.gravity * p.pos.y)) / SIM.gravity;
  if (time < 0.02) return;
  const side = COURT.halfWidth - 0.15;
  const { x, z } = p.pos;
  if (Math.abs(x) < side) p.vel.x = clamp(p.vel.x, (-side - x) / time, (side - x) / time);
  const [near, far] = [COURT.baselineZ + 0.15, COURT.topZ - 0.15];
  if (z > near && z < far) p.vel.z = clamp(p.vel.z, (near - z) / time, (far - z) / time);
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

  stayInYard(p);
  return landed;
}

/** Bodies stop at the fence and at the pole. */
export function stayInYard(p: PlayerState): void {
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
}

/**
 * Walks toward a point, around the other player and the pole. Everyone passes
 * on the right unless the left is clearly shorter, so two people coming at each
 * other never block each other. Returns the distance that is left.
 */
export function walkTo(p: PlayerState, x: number, z: number, pace: number, foe: PlayerState, dt: number): number {
  const gap = Math.hypot(x - p.pos.x, z - p.pos.z);
  let wx = 0;
  let wz = 0;
  if (gap > 1e-3) {
    wx = (x - p.pos.x) / gap;
    wz = (z - p.pos.z) / gap;
    const around = (ox: number, oz: number, room: number): boolean => {
      const ax = ox - p.pos.x;
      const az = oz - p.pos.z;
      const ahead = ax * wx + az * wz;
      const off = -ax * wz + az * wx;
      if (ahead <= 0 || ahead > Math.min(4, gap) || Math.abs(off) >= room) return false;
      const side = off > 0.2 ? -room : room;
      const tx = ax - wz * side;
      const tz = az + wx * side;
      const length = Math.max(1e-3, Math.hypot(tx, tz));
      wx = tx / length;
      wz = tz / length;
      return true;
    };
    if (!around(foe.pos.x, foe.pos.z, MOVE.bodyRadius * 2 + 0.25)) {
      around(0, HOOP.poleZ, MOVE.bodyRadius + HOOP.poleRadius + 0.2);
    }
  }
  const speed = Math.min(pace, gap * 4.5);
  const blend = Math.min(1, 14 * dt);
  p.vel.x += (wx * speed - p.vel.x) * blend;
  p.vel.z += (wz * speed - p.vel.z) * blend;
  return gap;
}

/**
 * Keeps two bodies apart. Whoever stands still holds their ground, the defender
 * before the ball handler, and a defender who runs into someone in the air bounces
 * off. Otherwise both give way equally. Returns how hard the ball handler ran into
 * a defender who was in the way, or 0.
 */
export function separate(a: PlayerState, b: PlayerState, owner: PlayerId | null): number {
  if (Math.abs(a.pos.y - b.pos.y) > 1.3) return 0;
  const dx = b.pos.x - a.pos.x;
  const dz = b.pos.z - a.pos.z;
  const d = Math.hypot(dx, dz);
  const reach = MOVE.bodyRadius * 2;
  if (d >= reach) return 0;
  a.touched = CONTACT_TIME;
  b.touched = CONTACT_TIME;
  const nx = d > 1e-6 ? dx / d : 0;
  const nz = d > 1e-6 ? dz / d : 1;
  const overlap = reach - d;
  const closing = (a.vel.x - b.vel.x) * nx + (a.vel.z - b.vel.z) * nz;

  const stands = (p: PlayerState): boolean =>
    !p.airborne && p.action !== 'stumble' && speedOf(p) < MOVE.standingSpeed;
  // Share of the collision each one absorbs by moving.
  let giveA = 0.5;
  if (owner !== null) {
    const [defender, handler] = owner === a.id ? [b, a] : [a, b];
    const intoDefender = (handler.vel.x * nx + handler.vel.z * nz) * (handler === a ? 1 : -1);
    if (handler.airborne && intoDefender <= Math.max(0, closing / 2)) {
      giveA = handler === a ? 0 : 1;
    } else {
      const holder = stands(defender) ? defender : stands(handler) ? handler : null;
      if (holder) giveA = holder === a ? 1 - MOVE.standingHold : MOVE.standingHold;
    }
  }
  const giveB = 1 - giveA;

  a.pos.x -= nx * overlap * giveA;
  a.pos.z -= nz * overlap * giveA;
  b.pos.x += nx * overlap * giveB;
  b.pos.z += nz * overlap * giveB;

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

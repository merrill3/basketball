import { BODY, COURT, FLAIR, HANDS_UP, HESITATION, HOOP, JUMP, MOVE, POST, SIM, STAMINA, STUMBLE, TRICKS } from '../config.ts';
import { USUAL_BODY } from './body.ts';
import { FEET_X, FENCE } from './court.ts';
import type { PlayerId, PlayerInput, PlayerState } from './types.ts';
import { clamp, clamp01, lerp, radians, smooth, vec, wrapAngle } from './vec.ts';

/** Seconds after a contact in which a body still counts as touched. */
export const CONTACT_TIME = 0.15;

export function createPlayer(id: PlayerId): PlayerState {
  return {
    id,
    pos: vec(0, 0, id === 0 ? COURT.checkSpotZ : COURT.checkSpotZ - COURT.checkGap),
    vel: vec(),
    facing: id === 0 ? 0 : Math.PI,
    turning: 0,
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
    bounces: 0,
    cross: 'front',
    crosses: 0,
    handle: 'calm',
    prize: null,
    body: USUAL_BODY,
    flourish: null,
    flourishFor: 0,
    landed: 0,
    bounceLeft: null,
    foeAt: Infinity,
    coming: null,
    routine: [],
    routineDone: 0,
    plain: 1,
    sinceOut: Infinity,
    caught: 0,
    wary: 0,
    bought: null,
    firstStep: 0,
    stepSide: 0,
    stepFor: Infinity,
    steps: 0,
    stepRest: 0,
    stepBack: false,
    sinceSlow: 0,
    awayTime: 0,
    holding: false,
    guarded: 0,
    cover: 0,
    alert: 0,
    idle: 0,
    backTurned: false,
    awayRun: 0,
    shot: null,
    finishes: 0,
    trick: null,
    trickSide: 1,
    comesAround: 0,
    hang: 0,
    wantX: 0,
    wantZ: 0,
    dashX: 0,
    dashZ: 0,
    cutTime: 0,
    cutX: 0,
    cutZ: 0,
    jumpBuffer: 0,
    forDunk: false,
    ranFor: 'jumper',
    sinceRanFor: Infinity,
    forFinish: false,
    stealBuffer: 0,
    crossoverBuffer: 0,
    catchPause: 0,
    catchCare: 0,
    stealCooldown: 0,
    crossoverCooldown: 0,
    shoulderCooldown: 0,
    leans: false,
    handMove: 'cross',
    handMoveFor: 0,
    handMoveWas: 'cross',
    sinceWas: Infinity,
    finish: 'layup',
    finishFor: 0,
    finishWas: 'layup',
    finishSide: 1,
    heldX: 0,
    heldZ: 0,
    heldFor: 0,
    firmFor: 0,
    firmSide: 0,
    crossFrom: 1,
    pulls: 0,
    sinceRun: Infinity,
    spinSide: 1,
    spinFrom: 0,
    spinCross: false,
    burst: 0,
    fakedAt: -Infinity,
    bit: false,
    leanHold: 0,
    noGrab: 0,
    bumped: 0,
    setFor: 0,
    touched: 0,
    held: { shoot: false, steal: false, crossover: false },
    hands: 0,
    high: 0,
    hindered: 0,
    armsMiss: 0,
    raising: false,
    raisedFor: 0,
    posting: false,
    post: 0,
    leaned: 0,
    unheld: 0,
    sits: false,
    spinBy: 0,
    letGoFor: 0,
  };
}

/** A move with the ball that has a length and a speed of its own. */
export const isHandMove = ({ action }: PlayerState): boolean =>
  action === 'crossover' || action === 'spin' || action === 'stepBack' || action === 'hesitation';

export const speedOf = (p: PlayerState): number => Math.hypot(p.vel.x, p.vel.z);

/** Top speed right now. The same for two bodies of the same kind in the same situation. */
export function topSpeed(p: PlayerState, hasBall: boolean): number {
  let speed = p.sprinting ? p.body.sprint : p.body.run;
  if (p.hands > 0 && !hasBall) speed = lerp(speed, p.body.run * lerp(HANDS_UP.speedWide, HANDS_UP.speed, p.high), p.hands);
  if (hasBall && p.post > 0) speed = lerp(speed, p.body.run * POST.speed, p.post);
  if (hasBall) speed *= p.burst > 0 ? HESITATION.withBall : MOVE.withBallFactor;
  if (hasBall) speed *= 1 - HANDS_UP.lane.slow * p.hindered;
  if (p.action === 'stumble') speed = p.body.run * STUMBLE.speedFactor;
  else if (p.action === 'land') speed *= p.actionLength > JUMP.landTime ? JUMP.followSpeed : JUMP.landSpeed;
  return speed;
}

/** How much of their push the legs have back after running into someone. */
const legsOf = (p: PlayerState): number => lerp(1, MOVE.bumpAccel, smooth(p.bumped / MOVE.bumpTime));

/** The step a push makes toward a speed that is still `missing`: at most `most` hard, and fading out near the end. */
function push(missing: number, most: number, dt: number): number {
  const gap = Math.abs(missing);
  const step = Math.min(gap, Math.min(most, Math.max(MOVE.ease * gap, MOVE.leastPush)) * dt);
  return missing < 0 ? -step : step;
}

/**
 * Moves the velocity toward what the player asked for. The first step answers at
 * once, and every push fades out as the body gets to the speed it wants. Stopping
 * and turning take longer than getting going: that difference is the "weight".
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
  p.wantX = wx * top;
  p.wantZ = wz * top;
  const dx = p.wantX - p.vel.x;
  const dz = p.wantZ - p.vel.z;
  const missing = Math.hypot(dx, dz);
  if (missing > 1e-6) {
    const speed = speedOf(p);
    // Split into speeding up or braking, and turning. From a stand, everything is speeding up.
    const moving = speed > 0.05;
    const ux = moving ? p.vel.x / speed : dx / missing;
    const uz = moving ? p.vel.z / speed : dz / missing;
    const along = dx * ux + dz * uz;
    const sx = dx - along * ux;
    const sz = dz - along * uz;
    const side = Math.hypot(sx, sz);

    // Caught on the wrong foot, the legs cannot push back as hard as they would like.
    const wrong = p.cutTime > 0 && dx * p.cutX + dz * p.cutZ < 0 ? p.caught * FLAIR.heavy : 0;
    const grip = (p.action === 'stumble' ? STUMBLE.grip : 1) * (1 - wrong) * p.body.stop;
    const running = p.body.run * (hasBall ? MOVE.withBallFactor : 1);
    const start = lerp(MOVE.accel, MOVE.sprintAccel, p.burst > 0 ? 0 : smooth((speed / running - 0.7) / 0.3)) * legsOf(p) * (1 - wrong) * p.body.start;
    const back = clamp01(-(wx * ux + wz * uz));
    const brake = lerp(MOVE.brake, MOVE.brakeBack, back) * grip;
    // Feet that stand still while a body leans on them hold with all they have, however slowly they slide.
    const digsIn = p.touched > 0 && length < 0.1;
    const alongStep = digsIn ? clamp(along, -brake * dt, 0) : push(along, along < 0 ? brake : start, dt);
    const sprintShare = clamp01((speed - p.body.run) / (p.body.sprint - p.body.run));
    const sideStep = push(side, lerp(MOVE.turn, MOVE.sprintTurn, sprintShare) * grip, dt);
    p.vel.x += ux * alongStep + (side > 1e-6 ? (sx / side) * sideStep : 0);
    p.vel.z += uz * alongStep + (side > 1e-6 ? (sz / side) * sideStep : 0);
    // A curve adds no speed, and nobody slides off balance faster than they can run, whatever pushed them.
    const most = Math.max(p.action === 'stumble' ? Math.min(speed, p.body.sprint) : speed, top, 0.01);
    const over = speedOf(p) / most;
    if (over > 1) {
      p.vel.x /= over;
      p.vel.z /= over;
    }
  }

  if (hasBall) stopAtLines(p, wx, wz, dt);
}

/** Whoever has the ball comes to rest in front of a line, unless the push (`wx`, `wz`) goes over it. */
export function stopAtLines(p: PlayerState, wx: number, wz: number, dt: number): void {
  const x = p.pos.x < 0 ? -1 : 1;
  p.vel.x -= x * overrun(p, COURT.halfWidth - x * p.pos.x, x * p.vel.x, x * wx, dt);
  p.vel.z += overrun(p, p.pos.z - COURT.baselineZ, -p.vel.z, -wz, dt);
  p.vel.z -= overrun(p, COURT.topZ - p.pos.z, p.vel.z, wz, dt);
}

/** Speed toward a line that the feet take off, so that a slide ends in front of it. */
function overrun(p: PlayerState, room: number, speed: number, wanted: number, dt: number): number {
  if (speed <= 0 || (wanted > 0.1 && p.catchCare <= 0)) return 0;
  return clamp(speed - safeToward(p, room), 0, MOVE.lineBrake * dt);
}

/** The highest speed from which the feet still stop `room` meters on, in front of a line. */
const safeToward = (p: PlayerState, room: number): number => Math.sqrt(2 * MOVE.brake * p.body.stop * Math.max(0, room - MOVE.lineRoom));

/** Keeps a dash that the stick does not steer from going over a line. */
export function dashInside(p: PlayerState): void {
  const x = p.pos.x < 0 ? -1 : 1;
  p.wantX = x * Math.min(x * p.wantX, safeToward(p, COURT.halfWidth - x * p.pos.x));
  p.wantZ = clamp(p.wantZ, -safeToward(p, p.pos.z - COURT.baselineZ), safeToward(p, COURT.topZ - p.pos.z));
}

/** Sets the speed of a crossover that ends in front of the lines, unless the stick pushes over one. */
export function crossInside(p: PlayerState, input: PlayerInput): void {
  p.wantX = p.dashX;
  p.wantZ = p.dashZ;
  const x = p.dashX < 0 ? -1 : 1;
  if (x * input.moveX < 0.1) p.wantX = x * Math.min(x * p.dashX, safeToward(p, COURT.halfWidth - x * p.pos.x));
  if (-input.moveZ < 0.1) p.wantZ = Math.max(p.wantZ, -safeToward(p, p.pos.z - COURT.baselineZ));
  if (input.moveZ < 0.1) p.wantZ = Math.min(p.wantZ, safeToward(p, COURT.topZ - p.pos.z));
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

/**
 * After the whistle nobody stops on the spot. The legs run out over a few steps, a bit harder if the fence is
 * near, and then carry the player back toward `to`, or come to rest where they are when there is no such place.
 */
export function runOut(p: PlayerState, to: { x: number; z: number } | null, dt: number): void {
  const gap = to ? Math.hypot(to.x - p.pos.x, to.z - p.pos.z) : 0;
  const pace = to && gap > 0.01 ? Math.min(MOVE.stroll, gap * 2) / gap : 0;
  p.wantX = to ? (to.x - p.pos.x) * pace : 0;
  p.wantZ = to ? (to.z - p.pos.z) * pace : 0;
  const dx = p.wantX - p.vel.x;
  const dz = p.wantZ - p.vel.z;
  const missing = Math.hypot(dx, dz);
  if (missing < 1e-6) return;
  const r = p.body.radius + 0.1;
  const inFrontOf = (room: number, speed: number): number => (speed > 0 ? speed ** 2 / (2 * Math.max(0.05, room)) : 0);
  const most = Math.max(
    MOVE.runOut,
    inFrontOf(FEET_X - r - Math.abs(p.pos.x), p.vel.x * Math.sign(p.pos.x)),
    inFrontOf(FENCE.maxZ - r - p.pos.z, p.vel.z),
    inFrontOf(p.pos.z - FENCE.minZ - r, -p.vel.z),
  );
  const step = Math.min(6 * missing, most) * dt / missing;
  p.vel.x += dx * step;
  p.vel.z += dz * step;
}

/** Slows to a stop without any input. */
export function coast(p: PlayerState, dt: number, rate = MOVE.brake * p.body.stop): void {
  const speed = speedOf(p);
  if (speed < 1e-6) return;
  const k = Math.max(0, speed - rate * dt) / speed;
  p.vel.x *= k;
  p.vel.z *= k;
}

/**
 * Turns the body toward `yaw`. It has weight: a turn gets going, brakes in time and eases into its end.
 * In the air it goes on much as it was, unless `pushed`: a shooter took the turn along from the ground.
 */
export function turnToward(p: PlayerState, yaw: number, dt: number, pushed = false, ease?: number): void {
  const turn = p.airborne && !pushed ? MOVE.turnInAir : MOVE.turnBody;
  let left = wrapAngle(yaw - p.facing);
  // Nearly the other way around: whoever is turning already goes on the same way.
  if (Math.abs(left) > 2.6 && left * p.turning < 0) left += Math.sign(p.turning) * Math.PI * 2;
  const most = radians(p.comesAround > 0 ? Math.min(turn.most, TRICKS.comeAround.most) : turn.most);
  const agile = lerp(1, p.body.stop, 0.5);
  const stop = radians(turn.stop) * agile;
  const far = Math.abs(left);
  const wanted = Math.sign(left) * Math.min(most, far * (ease ?? turn.ease), Math.sqrt(1.6 * stop * far));
  const faster = Math.abs(wanted) > Math.abs(p.turning) && wanted * p.turning >= 0;
  const change = (faster ? radians(turn.start) * agile : stop) * dt;
  p.turning += clamp(wanted - p.turning, -change, change);
  p.facing = wrapAngle(p.facing + p.turning * dt);
}

export function updateStamina(p: PlayerState, input: PlayerInput, dt: number): void {
  const moving = Math.hypot(input.moveX, input.moveZ) > 0.2;
  const grounded = p.action === 'free' || p.action === 'shoulder' || isHandMove(p);
  const shaken = p.bumped > MOVE.bumpTime - MOVE.bumpNoSprint;
  p.sprinting = input.sprint && moving && grounded && !p.winded && p.stamina > 0 && !shaken;
  if (p.sprinting) {
    p.stamina -= STAMINA.sprintDrain * p.body.effort * dt;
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
  p.stamina = Math.max(0, p.stamina - amount * p.body.effort);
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

/** Wire gives: it catches a body over the last bit of the way instead of stopping it dead. */
function catchAt(p: PlayerState, axis: 'x' | 'z', fence: number, way: 1 | -1): void {
  const room = way * (fence - p.pos[axis]);
  if (room < 0) p.pos[axis] = fence;
  const most = Math.max(0, room) * MOVE.fenceCatch;
  if (way * p.vel[axis] > most) p.vel[axis] = way * most;
}

/** Bodies stop at the fence and at the pole. */
export function stayInYard(p: PlayerState): void {
  const r = p.body.radius;
  catchAt(p, 'x', FEET_X - r, 1);
  catchAt(p, 'x', r - FEET_X, -1);
  catchAt(p, 'z', FENCE.maxZ - r, 1);
  catchAt(p, 'z', FENCE.minZ + r, -1);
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
    if (!around(foe.pos.x, foe.pos.z, p.body.radius + foe.body.radius + 0.25)) {
      around(0, HOOP.poleZ, p.body.radius + HOOP.poleRadius + 0.2);
    }
  }
  const speed = Math.min(pace, gap * 4.5, Math.sqrt(2 * MOVE.walkBrake * gap));
  p.wantX = wx * speed;
  p.wantZ = wz * speed;
  const dx = p.wantX - p.vel.x;
  const dz = p.wantZ - p.vel.z;
  const missing = Math.hypot(dx, dz);
  if (missing > 1e-6) {
    const step = Math.min(14 * missing, speed > speedOf(p) ? MOVE.walkAccel : MOVE.brake) * dt / missing;
    p.vel.x += dx * Math.min(1, step);
    p.vel.z += dz * Math.min(1, step);
  }
  return gap;
}

/** How strongly two bodies that come apart again are held back, per second, so nobody bounces. */
const APART = 25;
/** Closer than this share of the give, a contact counts as running into someone. Farther out it is a brush. */
const MEET = 0.3;

/**
 * Keeps two bodies apart. They give a little before they are solid: the deeper one
 * presses into the other, the harder it gets, so a run into someone is slowed down
 * instead of cut off, and whoever comes past at an angle slides along. Whoever
 * stands still holds their ground, the defender before the ball handler, and a
 * defender who runs into someone in the air bounces off. Otherwise both give way
 * equally, as far as they are equally strong. Returns how hard the ball handler ran into a defender who was in the way, or 0.
 */
export function separate(a: PlayerState, b: PlayerState, owner: PlayerId | null, dt: number): number {
  if (Math.abs(a.pos.y - b.pos.y) > 1.3) return 0;
  const dx = b.pos.x - a.pos.x;
  const dz = b.pos.z - a.pos.z;
  const d = Math.hypot(dx, dz);
  const solid = a.body.radius + b.body.radius;
  const reach = solid + MOVE.bodyGive;
  if (d >= reach) return 0;
  a.touched = CONTACT_TIME;
  b.touched = CONTACT_TIME;
  const nx = d > 1e-6 ? dx / d : 0;
  const nz = d > 1e-6 ? dz / d : 1;
  const vx = a.vel.x - b.vel.x;
  const vz = a.vel.z - b.vel.z;
  const closing = vx * nx + vz * nz;

  // Backwards the steps are short, and they are a push all the same.
  const pushes = (p: PlayerState): boolean =>
    !p.airborne && (p.wantX * nx + p.wantZ * nz) * (p === a ? 1 : -1) > (p.posting ? MOVE.standingSpeed * POST.speed : MOVE.standingSpeed);
  // Slow, and not because the other one stops their push.
  const stands = (p: PlayerState): boolean =>
    !p.airborne && p.action !== 'stumble' && speedOf(p) < MOVE.standingSpeed && !pushes(p);
  // Share of the collision each one absorbs by moving.
  let giveA = 0.5;
  if (owner !== null) {
    const [defender, handler] = owner === a.id ? [b, a] : [a, b];
    const intoDefender = (handler.vel.x * nx + handler.vel.z * nz) * (handler === a ? 1 : -1);
    if (handler.airborne && intoDefender <= Math.max(0, closing / 2)) {
      giveA = handler === a ? 0 : 1;
    } else {
      const holder = stands(defender) ? defender : stands(handler) ? handler : null;
      // Set feet give when somebody crashes into them, not when somebody leans on them.
      const hold = lerp(1, MOVE.standingHold, smooth(closing / MOVE.leanSpeed));
      if (holder) giveA = holder === a ? 1 - hold : hold;
    }
  }
  // The stronger one gives less ground, whatever else is going on. Whoever gives none still gives none.
  const [strongA, strongB] = [a.body.strength, b.body.strength];
  giveA = (giveA * strongB) / (giveA * strongB + (1 - giveA) * strongA);
  const giveB = 1 - giveA;

  let hit = 0;
  const speed = Math.hypot(vx, vz);
  if (closing > 0 && owner !== null) {
    // How close they would pass if nobody gave way, and the handler's own speed into the one they meet.
    const meet = solid + MOVE.bodyGive * MEET;
    const pass = Math.abs(dx * vz - dz * vx) / speed;
    const own = owner === a.id ? a.vel.x * nx + a.vel.z * nz : -(b.vel.x * nx + b.vel.z * nz);
    if (pass < meet) hit = own * Math.min(1, (Math.sqrt(1 - (pass / meet) ** 2) * speed) / closing);
  }

  const depth = Math.min(1, (reach - d) / MOVE.bodyGive);
  let change = Math.max(0, MOVE.contactPush * depth + Math.min(0, closing) * APART) * dt;
  if (closing > 0) change += closing * (d <= solid ? 1 : 1 - Math.exp(-MOVE.contactGrip * depth * dt));
  a.vel.x -= nx * change * giveA;
  a.vel.z -= nz * change * giveA;
  b.vel.x += nx * change * giveB;
  b.vel.z += nz * change * giveB;

  // Chest to chest, whoever is stronger gains ground slowly. A back that leans on somebody has its own way, see leanBack.
  const gains = a.posting || b.posting ? 0 : (BODY.gainsGround * (strongA - strongB)) / (strongA + strongB);
  if (pushes(a) && pushes(b)) {
    // Both with all they have.
    const drift = ((a.vel.x + b.vel.x) * nx + (a.vel.z + b.vel.z) * nz) / 2;
    const held = (drift - gains) * (1 - Math.exp(-MOVE.contactLock * depth * dt));
    a.vel.x -= nx * held;
    a.vel.z -= nz * held;
    b.vel.x -= nx * held;
    b.vel.z -= nz * held;
  } else if (gains !== 0 && (gains > 0 ? pushes(a) && stands(b) : pushes(b) && stands(a))) {
    // Set feet hold a stronger one better, but not for good.
    const slides = gains * BODY.gainsOnSet * depth * dt;
    for (const p of [a, b]) {
      p.pos.x += nx * slides;
      p.pos.z += nz * slides;
    }
  }

  const overlap = Math.max(0, solid - d);
  a.pos.x -= nx * overlap * giveA;
  a.pos.z -= nz * overlap * giveA;
  b.pos.x += nx * overlap * giveB;
  b.pos.z += nz * overlap * giveB;
  return Math.max(0, hit);
}

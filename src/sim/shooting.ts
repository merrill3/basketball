import { CONTEST, COURT, FINISH, FLOATER, HANDS_UP, HOOK, REVERSE, SHOT, SIM } from '../config.ts';
import { solveArc } from './ball.ts';
import { overTheTop } from './body.ts';
import { RIM_CENTER } from './court.ts';
import type { Rng } from './rng.ts';
import type { Form, PlayerState, Pressure, ShotKind, Timing } from './types.ts';
import type { Vec3 } from './vec.ts';
import { clamp, clamp01, lerp, smooth } from './vec.ts';

/** How much a defender counts from behind: a hand over the shoulder of someone who runs at the ring is worth more. */
export const behindOf = (kind: ShotKind | null, airborne: boolean): number =>
  !airborne || kind === null || kind === 'jumper' ? CONTEST.behind : kind === 'dunk' ? CONTEST.chasingDunk : CONTEST.chasing;

/** The two parts of the pressure that are only about where the defender stands, 0 to 1 each. */
export function coverOf(
  shooterX: number,
  shooterZ: number,
  x: number,
  z: number,
  behind: number = CONTEST.behind,
): { near: number; front: number } {
  const dx = x - shooterX;
  const dz = z - shooterZ;
  const gap = Math.hypot(dx, dz);
  const toHoop = Math.max(0.01, Math.hypot(shooterX, shooterZ));
  const facing = gap < 0.01 ? 1 : (dx * -shooterX + dz * -shooterZ) / (gap * toHoop);
  return {
    near: 1 - clamp01((gap - CONTEST.near) / (CONTEST.far - CONTEST.near)),
    front: lerp(behind, 1, smooth(facing + 0.3)),
  };
}

/**
 * How closely a shooter is guarded, 0 to 1: distance to the defender, whether
 * the defender is between the shooter and the hoop, whether their hands
 * are up in the air, and how far over the ball those get.
 */
export function contestLevel(shooter: PlayerState, defender: PlayerState): number {
  const behind = behindOf(shooter.shot?.kind ?? null, defender.airborne);
  const { near, front } = coverOf(shooter.pos.x, shooter.pos.z, defender.pos.x, defender.pos.z, behind);

  const standing = lerp(CONTEST.standing, HANDS_UP.standing, defender.hands * defender.high);
  let hands: number = standing;
  if (defender.action === 'stumble' || defender.action === 'steal') hands *= 0.35;
  else if (defender.airborne) {
    hands = lerp(standing, CONTEST.jumping, clamp01(defender.pos.y / 0.4));
    if (defender.bit) hands *= SHOT.bitPressure;
  }
  return clamp01(near * front * hands * overTheTop(shooter.body, defender.body) * shieldOf(shooter, defender));
}

/** The ring is between a reverse layup and whoever stayed on the other side of it, and the own shoulder between a hook and whoever it leans on. */
function shieldOf(shooter: PlayerState, defender: PlayerState): number {
  if (shooter.shot?.form === 'hook') {
    // The shoulder is in the way of whoever comes from the hoop, but not of a hand on the side of the ball.
    const dx = defender.pos.x - shooter.pos.x;
    const dz = defender.pos.z - shooter.pos.z;
    const far = Math.max(0.01, Math.hypot(dx, dz) * Math.hypot(shooter.pos.x, shooter.pos.z));
    const toward = -(dx * shooter.pos.x + dz * shooter.pos.z) / far;
    return 1 - HOOK.shield * smooth((toward - 0.3) / 0.5);
  }
  if (shooter.shot?.form !== 'reverse') return 1;
  const beyond = -defender.pos.x * Math.sign(shooter.pos.x);
  return lerp(1, 1 - REVERSE.shield, smooth((beyond + 0.1) / 0.5));
}

export function pressureOf(contest: number): Pressure {
  if (contest >= CONTEST.smotheredAt) return 'smothered';
  if (contest >= CONTEST.contestedAt) return 'contested';
  return 'open';
}

export const perfectWindowOf = (kind: ShotKind, form?: Form): number =>
  kind === 'jumper'
    ? SHOT.perfectWindow
    : form === 'floater' ? FLOATER.perfectWindow : form === 'reverse' ? REVERSE.perfectWindow : form === 'hook' ? HOOK.perfectWindow : FINISH.perfectWindow;

export function timingOf(error: number, kind: ShotKind, form?: Form): Timing {
  if (kind === 'dunk' || Math.abs(error) <= perfectWindowOf(kind, form)) return 'perfect';
  return error < 0 ? 'early' : 'late';
}

export interface Aim {
  /** Average miss along the shot's path. Positive is long, negative is short. */
  drift: number;
  /** Random scatter around that, the same in every direction. */
  spread: number;
}

/**
 * How far off the aim is. Only three things count: timing, distance and how
 * closely the shooter is guarded. The result is a miss distance at the rim;
 * the ball's flight and bounces decide the rest.
 */
export function aimFor(
  kind: ShotKind,
  distance: number,
  timingError: number,
  contest: number,
  form?: Form,
): Aim {
  if (kind === 'dunk') {
    return { drift: 0, spread: 0.012 + FINISH.dunkContestError * contest };
  }
  if (kind === 'jumper') return jumperAim(distance, timingError, contest);

  // Near the hoop a perfect release is a step above any other: nothing is off about it, and it shrugs off a part of the pressure.
  const perfect = timingOf(timingError, kind, form) === 'perfect';
  const beyond = perfect ? 0 : Math.abs(timingError) - perfectWindowOf(kind, form) + FINISH.offStep;
  const pressure = contest * (perfect ? FINISH.perfectNerve : 1);
  const direction = timingError < 0 ? 1 : -1;
  if (form === 'floater' || form === 'hook') {
    const of = form === 'hook' ? HOOK : FLOATER;
    const base = of.baseError + of.errorPerMeter * distance;
    return {
      drift: direction * Math.min(0.6, beyond * of.timingDrift),
      spread: Math.hypot(base, beyond * 0.7, of.contestError * pressure),
    };
  }
  const base = form === 'reverse' ? REVERSE.baseError : FINISH.baseError;
  return {
    drift: direction * Math.min(0.5, beyond * FINISH.timingDrift),
    spread: Math.hypot(base, beyond * 0.4, FINISH.contestError * pressure),
  };
}

/**
 * A jump shot has no steps anywhere: every hundredth of a second, every meter and every hand counts a little. "Perfect"
 * is only the name for the top of that curve. It says that you shot well, not that the ball goes in.
 */
function jumperAim(distance: number, timingError: number, contest: number): Aim {
  const off = Math.abs(timingError);
  const reach = clamp(distance / COURT.arcRadius, 0.25, 1.4);
  const base = SHOT.baseError + SHOT.farError * (distance / COURT.arcRadius) ** 4;
  const guarded = SHOT.contestError * contest * (0.65 + 0.35 * reach);
  const mistimed = off * SHOT.timingScatter * (0.6 + 0.4 * reach);
  const drift = off * SHOT.timingDrift + off * off * SHOT.timingDriftGrowth;
  return {
    drift: (timingError < 0 ? 1 : -1) * Math.min(SHOT.timingDriftMax, drift) * (0.55 + 0.45 * reach),
    spread: Math.hypot(base, guarded, mistimed),
  };
}

/** The velocity a shot leaves the hands with, aim error included. */
export function shotVelocity(
  from: Vec3,
  kind: ShotKind,
  distance: number,
  timingError: number,
  contest: number,
  rng: Rng,
  form?: Form,
): Vec3 {
  const aim = aimFor(kind, distance, timingError, contest, form);
  const past = kind === 'jumper' ? Math.min(SHOT.aimPastMax, SHOT.aimPastPerMeter * distance) : 0;
  const along = past + aim.drift + aim.spread * rng.gauss();
  const across = aim.spread * rng.gauss();

  const flat = Math.max(0.05, Math.hypot(from.x, from.z));
  const dx = -from.x / flat;
  const dz = -from.z / flat;
  const target = {
    x: RIM_CENTER.x + dx * along - dz * across,
    y: RIM_CENTER.y,
    z: RIM_CENTER.z + dz * along + dx * across,
  };
  const rise =
    form === 'floater' ? FLOATER.arc + FLOATER.arcPerMeter * distance :
    form === 'hook' ? HOOK.arc + HOOK.arcPerMeter * distance :
    kind === 'layup' ? FINISH.layupArc : SHOT.arcBase + SHOT.arcPerMeter * Math.min(9, distance);
  return solveArc(from, target, rise);
}

/** Seconds from take-off to the top of a jump. */
export const apexTimeOf = (jumpSpeed: number): number => jumpSpeed / SIM.gravity;

/** Seconds in the air. */
export const airTimeOf = (jumpSpeed: number): number => (2 * jumpSpeed) / SIM.gravity;

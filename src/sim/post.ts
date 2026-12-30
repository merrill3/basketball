import { MOVE, POST } from '../config.ts';
import { shoveOf } from './body.ts';
import { exposure } from './hands.ts';
import { CONTACT_TIME, speedOf } from './movement.ts';
import type { PlayerInput, PlayerState } from './types.ts';
import { clamp01, lerp } from './vec.ts';

/**
 * Playing with the back to the basket. Whoever can do it (see `posts` in BUILDS) turns around by leaning into a defender
 * without a sprint, and then every bounce of the ball comes with a push. The answer to that is as old as the move
 * itself: step away while they push, and they sit down where you just stood. On the street that is pulling the chair.
 */

/** Where the defender stands, seen from the dribbler on the way to the hoop. */
function facing(p: PlayerState, foe: PlayerState): { gap: number; x: number; z: number; ahead: number } {
  const dx = foe.pos.x - p.pos.x;
  const dz = foe.pos.z - p.pos.z;
  const gap = Math.max(0.01, Math.hypot(dx, dz));
  const d = Math.max(0.01, Math.hypot(p.pos.x, p.pos.z));
  return { gap, x: dx / gap, z: dz / gap, ahead: -(dx * p.pos.x + dz * p.pos.z) / (gap * d) };
}

/** Turns the back to the defender or away from them again. `able`: the ball is in their hands, it counts, and the feet are free. */
export function turnBack(p: PlayerState, foe: PlayerState, input: PlayerInput, able: boolean, dt: number): void {
  p.posting = able && p.body.posts && wants(p, foe, input);
  const time = p.posting ? POST.turnIn : POST.turnOut;
  p.post = clamp01(p.post + (p.posting ? dt : -dt) / time);
  if (!p.posting) p.leaned = 0;
}

function wants(p: PlayerState, foe: PlayerState, input: PlayerInput): boolean {
  const d = Math.hypot(p.pos.x, p.pos.z);
  if (input.sprint || foe.airborne && !p.posting) return false;
  const { gap, x, z, ahead } = facing(p, foe);
  const near = gap - p.body.radius - foe.body.radius;
  const pushed = Math.hypot(input.moveX, input.moveZ);
  if (p.posting) {
    // Pulling back out ends it. No push at all does not: that is a rest between two bounces.
    const back = pushed > 0.3 && input.moveX * p.pos.x + input.moveZ * p.pos.z > 0.4 * pushed * d;
    return !back && near < POST.keeps && ahead > POST.aheadKeeps && d < POST.from + 0.5;
  }
  const into = pushed > 0.5 && input.moveX * x + input.moveZ * z > 0.6 * pushed;
  return into && near < POST.near && ahead > POST.ahead && d < POST.from && d > POST.until && speedOf(p) < POST.fast;
}

/** The back is on them, and the legs push. */
const pushes = (p: PlayerState, input: PlayerInput, x: number, z: number): boolean =>
  p.post > 0.7 && input.moveX * x + input.moveZ * z > 0.5;

/**
 * One step of leaning: moves both players toward the hoop while the ball goes down. Returns true if the weight was on
 * somebody who has just stepped away, so that there is nothing left to lean on.
 */
export function leanBack(p: PlayerState, foe: PlayerState, input: PlayerInput, dt: number): boolean {
  if (!p.posting) return false;
  const { gap, x, z, ahead } = facing(p, foe);
  const near = gap - p.body.radius - foe.body.radius;
  const leans = pushes(p, input, x, z);
  if (near < MOVE.bodyGive + 0.04 && ahead > POST.aheadKeeps && !foe.airborne) {
    p.unheld = 0;
    p.leaned = leans ? p.leaned + dt : Math.max(0, p.leaned - 2 * dt);
    if (!leans || foe.action === 'stumble') return false;
    // The push comes with the ball, and a body that holds against it takes something away from it.
    const beat = lerp(POST.between, 1, Math.sin(Math.PI * exposure(p)) ** 2);
    const against = -(foe.wantX * x + foe.wantZ * z);
    const held = foe.setFor > 0 ? POST.set : against > MOVE.standingSpeed ? POST.against : 1;
    const goes = POST.gains * shoveOf(p.body, foe.body) ** 2 * beat * held * p.post * dt;
    foe.pos.x += x * goes;
    foe.pos.z += z * goes;
    p.pos.x += x * goes;
    p.pos.z += z * goes;
    p.touched = foe.touched = CONTACT_TIME;
    return false;
  }
  p.unheld += dt;
  if (p.unheld > POST.forgets) p.leaned = 0;
  // They have to go themselves. Somebody who was shoved off is no chair that was pulled.
  const goes = Math.hypot(foe.vel.x - p.vel.x, foe.vel.z - p.vel.z);
  return leans && p.leaned >= POST.leansAfter && p.unheld >= POST.notices && goes > POST.pulled;
}

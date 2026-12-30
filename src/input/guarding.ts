import { CROSSOVER, GUARD_HELP } from '../config.ts';
import { STEP } from '../sim/game.ts';
import type { Game } from '../sim/game.ts';
import { isHandMove } from '../sim/movement.ts';
import type { PlayerId, PlayerInput } from '../sim/types.ts';
import { other } from '../sim/types.ts';
import { clamp, clamp01, lerp, radians } from '../sim/vec.ts';

/**
 * Help for a person on defense: near the ball handler your push works from where they are, not from
 * where the court is. You run along with them, and what you push comes on top of that.
 * On guard you also give ground by yourself when they come at you, and your feet go back between them and the hoop. They
 * are late, and fall for a crossover or a fake like anybody else.
 * It changes nothing but the push. The rules, the speeds and the jumps stay the same for both players.
 */
export class Guarding {
  on = true;
  private readonly me: PlayerId;
  /** How the ball handler ran a moment ago: the help is no quicker than eyes are. */
  private readonly runs: { x: number; z: number }[] = [];
  private sinceCross = Infinity;
  /** What the eyes have seen of them, the oldest first. */
  private readonly seen: { x: number; z: number; vx: number; vz: number }[] = [];
  /** How hard the feet went across the court on guard, from -1 to 1, as seen facing the hoop: to the right. */
  private across = 0;
  /** Seconds that a full push against their run has gone on. */
  private insists = 0;

  constructor(me: PlayerId) {
    this.me = me;
  }

  /** Bends `input` toward a better guard. */
  help(game: Game, input: PlayerInput): void {
    const me = game.players[this.me];
    const foe = game.players[other(this.me)];
    this.runs.push({ x: foe.vel.x, z: foe.vel.z });
    if (this.runs.length > GUARD_HELP.late / STEP) this.runs.shift();
    this.seen.push({ x: foe.pos.x, z: foe.pos.z, vx: foe.vel.x, vz: foe.vel.z });
    if (this.seen.length > GUARD_HELP.side.late / STEP) this.seen.shift();
    this.sinceCross = isHandMove(foe) ? foe.actionTime : this.sinceCross + STEP;

    const { across: went } = this;
    this.across = 0;
    const insisted = this.insists;
    this.insists = 0;
    const d = Math.hypot(foe.pos.x, foe.pos.z);
    const pushed = Math.min(1, Math.hypot(input.moveX, input.moveZ));
    const canRun = !me.airborne && (me.action === 'free' || me.action === 'land');
    // The big button is held, and the arms are up.
    const onGuard = input.shoot && me.hands > 0;
    if (!this.on || (pushed < 0.05 && !onGuard) || !canRun) return;
    if (game.phase !== 'live' || game.ball.owner !== foe.id || foe.airborne || d < 0.3) return;
    // Everything is seen from the ball handler: `a` is the way from them to the hoop, `s` the way across it.
    const ax = -foe.pos.x / d;
    const az = -foe.pos.z / d;
    const sx = -az;
    const sz = ax;
    const dx = me.pos.x - foe.pos.x;
    const dz = me.pos.z - foe.pos.z;
    // Whoever got beaten has to run after them alone.
    if (dx * ax + dz * az < -0.2) return;
    let strength = 1 - clamp01((Math.hypot(dx, dz) - GUARD_HELP.near) / (GUARD_HELP.far - GUARD_HELP.near));
    // A thumb that rests, or still pushes the old way, has not read the crossover yet.
    const believes = pushed < 0.2 || (input.moveX * sx + input.moveZ * sz) * went > 0.05 * Math.abs(went);
    if (onGuard) this.across = this.backInFront(me.pos, believes ? went : 0, strength, input.sprint ? me.body.sprint : me.body.run);
    // Reading a crossover, a spin or a hesitation is up to you.
    if (this.sinceCross < CROSSOVER.readTime) strength *= GUARD_HELP.crossover;
    if (strength === 0) return;

    const run = this.runs[0];
    const pace = Math.hypot(run.x, run.z);
    const against = pushed > 0.7 && input.moveX * run.x + input.moveZ * run.z < -0.7 * pushed * pace;
    if (against) this.insists = insisted + STEP;
    const [from, to] = GUARD_HELP.insist;
    strength *= 1 - clamp01((this.insists - from) / (to - from));
    if (strength === 0) return;

    const top = input.sprint ? me.body.sprint : me.body.run;
    const share = (strength * GUARD_HELP.along) / Math.max(1, pace / top);
    const runAcross = (run.x * sx + run.z * sz) * share;
    const runAlong = (run.x * ax + run.z * az) * share;
    // A run to the side ends in front of them, and one at them at arm's length.
    const off = dx * sx + dz * sz;
    const room = dx * ax + dz * az - GUARD_HELP.gap;
    const across = join((input.moveX * sx + input.moveZ * sz) * top, runAcross, runAcross - off * GUARD_HELP.firm, strength);
    const own = (input.moveX * ax + input.moveZ * az) * top;
    const along = join(own, runAlong, own < 0 ? runAlong - room * GUARD_HELP.firm : own, strength);

    if (pushed >= 0.05) {
      const speed = Math.hypot(across, along);
      const k = Math.min(1, top / Math.max(1e-6, speed)) / top;
      turnTo(input, (ax * along + sx * across) * k, (az * along + sz * across) * k, radians(GUARD_HELP.mostTurn));
    }
    if (onGuard) this.giveGround(input, ax, az, dx * ax + dz * az, Math.hypot(me.pos.x, me.pos.z), run.x * ax + run.z * az, strength, top);
    if (onGuard) this.goAcross(input, sx, sz);
  }

  /**
   * How hard the feet want to go across, to be on the line between the ball handler and the hoop as the eyes saw it.
   * `went` is what they did a moment ago, or 0 if the thumb has already read the crossover and stopped going along.
   */
  private backInFront(pos: { x: number; z: number }, went: number, near: number, top: number): number {
    const { share, believes } = GUARD_HELP.side;
    // They cut: for a moment the feet still believe the old way.
    if (this.sinceCross < believes) return went;
    const { x, z, vx, vz } = this.seen[0];
    const d = Math.max(0.5, Math.hypot(x, z));
    const sx = z / d;
    const sz = -x / d;
    const off = (pos.x - x) * sx + (pos.z - z) * sz;
    return (clamp(vx * sx + vz * sz - off * GUARD_HELP.firm, -top, top) / top) * share * near;
  }

  private goAcross(input: PlayerInput, sx: number, sz: number): void {
    const { across } = this;
    const own = input.moveX * sx + input.moveZ * sz;
    // The thumb has another opinion, or goes there already.
    if ((own * across < 0 && Math.abs(own) > GUARD_HELP.side.own) || Math.abs(own) >= Math.abs(across)) return;
    input.moveX += sx * (across - own);
    input.moveZ += sz * (across - own);
    atMostFull(input);
  }

  /** They come at you while you are on guard: your feet go back with them, straight toward the hoop. */
  private giveGround(input: PlayerInput, ax: number, az: number, ahead: number, fromHoop: number, coming: number, strength: number, top: number): void {
    const { room, share, from, hoop } = GUARD_HELP.back;
    const quick = clamp01((coming - from[0]) / (from[1] - from[0]));
    const back = (clamp(coming + (room - ahead) * GUARD_HELP.firm, 0, top) / top) * share * quick * strength * clamp01((fromHoop - hoop[0]) / (hoop[1] - hoop[0]));
    const more = back - (input.moveX * ax + input.moveZ * az);
    if (more <= 0) return;
    input.moveX += ax * more;
    input.moveZ += az * more;
    atMostFull(input);
  }
}

/** Nobody pushes harder than all the way. */
function atMostFull(input: PlayerInput): void {
  const length = Math.hypot(input.moveX, input.moveZ);
  if (length <= 1) return;
  input.moveX /= length;
  input.moveZ /= length;
}

/** Puts a push of your own and the run along with them together, in one direction. `stop` is the speed that ends at the right spot. */
function join(own: number, run: number, stop: number, strength: number): number {
  // Against their run it is a decision: it stops you soon, and whoever keeps at it gets there, see `insist`.
  if (own * run < 0) return own * (1 - GUARD_HELP.against * strength) + run;
  const more = Math.abs(own) > Math.abs(run) ? own : run;
  const tooFar = Math.abs(own) > 0.3 && stop * more > 0 && Math.abs(stop) < Math.abs(more);
  return tooFar ? lerp(more, stop, strength) : more;
}

/** Turns a push into another one, but never farther than `most` away from where the thumb points. */
function turnTo(input: PlayerInput, x: number, z: number, most: number): void {
  const { moveX, moveZ } = input;
  const length = Math.hypot(x, z);
  if (length < 0.02) {
    input.moveX = x;
    input.moveZ = z;
    return;
  }
  const angle = Math.atan2(moveX * z - moveZ * x, moveX * x + moveZ * z);
  const turn = clamp(angle, -most, most);
  const kept = (Math.max(0, Math.cos(angle - turn)) * length) / Math.hypot(moveX, moveZ);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  input.moveX = (moveX * c - moveZ * s) * kept;
  input.moveZ = (moveX * s + moveZ * c) * kept;
}

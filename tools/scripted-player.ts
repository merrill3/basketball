/**
 * A stand-in for a decent human player whose skill never changes. It runs a
 * small playbook and shares no code with the computer opponent, so its win
 * rate measures difficulty.
 */
import { CONTEST, COURT, SIM, STEAL } from '../src/config.ts';
import { hoopDistance, isBeyondArc } from '../src/sim/court.ts';
import type { Game } from '../src/sim/game.ts';
import { STEP } from '../src/sim/game.ts';
import { speedOf } from '../src/sim/movement.ts';
import { Rng } from '../src/sim/rng.ts';
import type { PlayerId, PlayerInput, PlayerState } from '../src/sim/types.ts';
import { idleInput, other } from '../src/sim/types.ts';
import { clamp } from '../src/sim/vec.ts';

export const SCRIPTED_SKILL = {
  /** Seconds before it reacts to what the other player does. With a screen and a thumb in between, people need about this long. */
  reaction: 0.3,
  /** Spread of its releases around the top of the jump. */
  timingSpread: 0.055,
  /** Chance to jump at a shot it could reach. */
  contest: 0.7,
  /** Chance to go for the next bounce when the ball is on the open side. */
  steal: 0.3,
};

type Play = 'drive' | 'pullUp' | 'outside' | 'crossover';

interface Seen {
  x: number;
  z: number;
  vx: number;
  vz: number;
  shooting: boolean;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballVx: number;
  ballVy: number;
  ballVz: number;
  /** The ball is free, and not a shot still on its way to the hoop. */
  loose: boolean;
}

export class ScriptedPlayer {
  private readonly rng: Rng;
  private readonly out = idleInput();
  private readonly past: Seen[] = [];
  private play: Play = 'drive';
  private side: 1 | -1 = 1;
  private clock = 0;
  private playStart = 0;
  private offset = 0;
  private answered = false;
  private jump = 0;
  private shuffle = 0;
  private still = 0;
  private ballWasHigh = false;
  readonly id: PlayerId;

  constructor(id: PlayerId, seed: number) {
    this.id = id;
    this.rng = new Rng(seed ^ 0x2545f491);
  }

  update(game: Game): PlayerInput {
    const { out } = this;
    Object.assign(out, idleInput());
    this.clock += STEP;
    const foe = game.players[other(this.id)];
    const { shot } = game.ball;
    this.past.push({
      x: foe.pos.x,
      z: foe.pos.z,
      vx: foe.vel.x,
      vz: foe.vel.z,
      shooting: foe.shot !== null,
      ballX: game.ball.pos.x,
      ballY: game.ball.pos.y,
      ballZ: game.ball.pos.z,
      ballVx: game.ball.vel.x,
      ballVy: game.ball.vel.y,
      ballVz: game.ball.vel.z,
      loose:
        game.ball.owner === null &&
        (!shot || shot.touchedRim || shot.touchedBoard || shot.touchedFloor || shot.blocked),
    });
    if (this.past.length > Math.round(SCRIPTED_SKILL.reaction / STEP)) this.past.shift();
    const seen = this.past[0];

    if (game.phase !== 'live') {
      this.pickPlay();
      return out;
    }
    const me = game.players[this.id];
    if (game.ball.owner === this.id) this.attack(game, me, seen);
    else if (game.ball.owner === null) this.chase(me, seen);
    else this.defend(me, seen);
    if (this.jump > 0) {
      this.jump--;
      out.shoot = true;
    }
    return out;
  }

  private pickPlay(): void {
    const roll = this.rng.next();
    this.play = roll < 0.34 ? 'drive' : roll < 0.54 ? 'pullUp' : roll < 0.76 ? 'outside' : 'crossover';
    this.side = this.rng.chance(0.5) ? 1 : -1;
    this.playStart = this.clock;
    this.offset = this.rng.gauss() * SCRIPTED_SKILL.timingSpread;
    this.shuffle = 0;
  }

  private walk(me: PlayerState, x: number, z: number, sprint = false): void {
    const dx = x - me.pos.x;
    const dz = z - me.pos.z;
    const d = Math.hypot(dx, dz);
    const k = Math.min(1, d * 2.5) / Math.max(0.01, d);
    this.out.moveX = dx * k;
    this.out.moveZ = dz * k;
    this.out.sprint = sprint && d > 0.6;
  }

  private attack(game: Game, me: PlayerState, seen: { x: number; z: number }): void {
    const { out } = this;
    if (me.shot) {
      const t = me.action === 'shoot' ? me.actionTime : -1;
      out.shoot = me.shot.kind === 'dunk' || t < me.shot.apexTime + this.offset - STEP;
      return;
    }
    const d = hoopDistance(me.pos);
    const t = this.clock - this.playStart;
    this.still = speedOf(me) < 0.6 ? this.still + STEP : 0;
    if (game.needsClear) {
      const a = Math.atan2(me.pos.x, Math.max(0.5, me.pos.z));
      const r = COURT.arcRadius + 0.6;
      this.walk(me, clamp(Math.sin(a) * r, -6.9, 6.9), Math.cos(a) * r, me.stamina > 40);
      this.pickPlay();
      return;
    }
    const gap = Math.hypot(seen.x - me.pos.x, seen.z - me.pos.z);
    const hurry = game.shotClock < 3;
    const infront =
      gap < 2 && -((seen.x - me.pos.x) * me.pos.x + (seen.z - me.pos.z) * me.pos.z) > 0.25 * gap * d;

    // Walled off close to the hoop: go up anyway instead of standing there.
    const walledOff = d < 4 && this.still > 0.6;
    if ((hurry || walledOff) && d < 7.6) {
      out.shoot = true;
      return;
    }
    if (this.play === 'outside') {
      if (gap > CONTEST.far * 0.68 && isBeyondArc(me.pos.x, me.pos.z) && d < 7.7 && t > 0.3) {
        out.shoot = true;
        return;
      }
      if (t > 4) this.play = 'drive';
      this.shuffle += STEP;
      const swing = Math.sin(this.shuffle * 2.4) * 2.6 * this.side;
      this.walk(me, swing, Math.sqrt(Math.max(4, 7.1 ** 2 - swing ** 2)));
      return;
    }
    if (this.play === 'crossover' && t < 1.3) {
      const across = this.side * 4;
      this.walk(me, across, 6.6);
      if (t > 0.55 && gap < 2.2 && me.crossoverCooldown <= 0) {
        out.crossover = true;
        this.side = -this.side as 1 | -1;
        this.play = 'drive';
      }
      return;
    }
    if (this.play === 'pullUp' && d < 5.2) {
      if (gap > 1.15 || t > 3.5 || !infront) {
        out.shoot = true;
        return;
      }
    }
    if (d < 2.45 && !(infront && gap < 0.8 && game.shotClock > 6 && t < 5)) {
      out.shoot = true;
      return;
    }
    // Around the defender's shoulder, then at the hoop.
    let x = 0;
    let z = 0;
    if (infront && d > 2) {
      const ux = -me.pos.x / d;
      const uz = -me.pos.z / d;
      x = seen.x - uz * this.side * 1.1;
      z = seen.z + ux * this.side * 1.1;
      if (Math.abs(x) > 6.4) this.side = -this.side as 1 | -1;
    }
    this.walk(me, x, z, true);
    out.sprint = me.stamina > 6;
    if (t > 5.5) {
      this.pickPlay();
    }
  }

  private defend(me: PlayerState, seen: Seen): void {
    if (me.action !== 'free') return;
    const x = seen.x + seen.vx * SCRIPTED_SKILL.reaction * 0.6;
    const z = seen.z + seen.vz * SCRIPTED_SKILL.reaction * 0.6;
    const d = Math.max(0.3, Math.hypot(x, z));
    const gap = Math.hypot(x - me.pos.x, z - me.pos.z);
    if (seen.shooting) {
      if (!this.answered) {
        this.answered = true;
        if (gap < 1.7 && this.rng.chance(SCRIPTED_SKILL.contest)) this.jump = 2;
      }
      this.walk(me, x * (1 - 0.7 / d), z * (1 - 0.7 / d), gap > 1.5);
      return;
    }
    this.answered = false;
    const room = d > 8.2 ? 1.9 : d > 5 ? 1.35 : 1;
    const share = Math.max(0, 1 - room / d);
    const beaten = hoopDistance(me.pos) > d - 0.2;
    this.walk(me, x * share, z * share, beaten || gap > 2.4);
    this.reachForBall(me, seen);
  }

  /** Seen coming back up to the hand, the ball is down again by the time a reach gets there. */
  private reachForBall(me: PlayerState, seen: Seen): void {
    const high = seen.ballY > 0.55;
    const rising = high && !this.ballWasHigh;
    this.ballWasHigh = high;
    if (!rising || me.stealCooldown > 0) return;
    const x = seen.ballX + seen.vx * SCRIPTED_SKILL.reaction;
    const z = seen.ballZ + seen.vz * SCRIPTED_SKILL.reaction;
    if (Math.hypot(x - me.pos.x, z - me.pos.z) > STEAL.reach - 0.2) return;
    if (this.rng.chance(SCRIPTED_SKILL.steal)) this.out.steal = true;
  }

  private chase(me: PlayerState, seen: Seen): void {
    if (me.action !== 'free') return;
    if (!seen.loose) {
      this.walk(me, 0, 1.6, hoopDistance(me.pos) > 3.5);
      return;
    }
    // Sees the ball late like everything else, but knows how a ball falls.
    const late = SCRIPTED_SKILL.reaction;
    const y = seen.ballY + seen.ballVy * late - (SIM.gravity / 2) * late * late;
    const vy = seen.ballVy - SIM.gravity * late;
    const fall = y > 2 ? (vy + Math.sqrt(Math.max(0, vy ** 2 + 2 * SIM.gravity * (y - 2)))) / SIM.gravity : 0.15;
    const x = seen.ballX + seen.ballVx * (late + fall);
    const z = seen.ballZ + seen.ballVz * (late + fall);
    this.walk(me, x, z, true);
    if (Math.hypot(x - me.pos.x, z - me.pos.z) < 0.6 && y > 2.6 && y < 3.3 && vy < 0) {
      if (this.rng.chance(0.12)) this.jump = 2;
    }
  }
}

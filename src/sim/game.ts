import {
  BALL,
  BLOCK,
  CONTROLS,
  COURT,
  CROSSOVER,
  DRIBBLE,
  EURO,
  FINISH,
  FIRST_STEP,
  FLAIR,
  FINISH_MOVES,
  FLOATER,
  HAND_MOVES,
  HANDS_UP,
  HESITATION,
  HOOK,
  JUMP,
  MOVE,
  POST,
  PRIZE,
  REBOUND,
  REVERSE,
  ROUND,
  RULES,
  SHOT,
  SHOULDER,
  SIM,
  SPIN,
  STAMINA,
  STEAL,
  STEP_BACK,
  TRICKS,
} from '../config.ts';
import type { PrizeKind } from '../config.ts';
import { createBall, hitBody, stepLooseBall } from './ball.ts';
import type { Body } from './body.ts';
import { girth, shoveOf, USUAL_BODY } from './body.ts';
import { createPrize, facingFor, goTo, leaves, placeBall, steerLap, stepKicked } from './prize.ts';
import type { Prize } from './prize.ts';
import { hoopDistance, isBeyondArc, isInBounds, isOverRing } from './court.ts';
import {
  beginCarry,
  blockingHand,
  boardBetween,
  bodyBetween,
  netBetween,
  canSwitch,
  bounceLeft,
  carryBall,
  carryOn,
  comesBack,
  goOn,
  spinPulls,
  dribble,
  exposure,
  bodyGoal,
  finishSpot,
  hasWayToRim,
  isBehindBoard,
  isDribbling,
  isShielded,
  pickUp,
  putInHands,
  slamPoint,
  keepsHand,
} from './hands.ts';
import {
  CONTACT_TIME,
  coast,
  createPlayer,
  crossInside,
  dashInside,
  integrate,
  isHandMove,
  landInside,
  runOut,
  separate,
  speedOf,
  spendStamina,
  stayInYard,
  steer,
  stopAtLines,
  turnToward,
  updateStamina,
  walkTo,
  topSpeed,
} from './movement.ts';
import { beatAhead, careOf, caughtBy, comesOut, handleOf, holdsOn, looseFrom, planBounce, stopPlaying } from './flair.ts';
import { acrossAxis, boughtBy, cutSide, hasStepped, stepAside, swing } from './first-step.ts';
import { leanBack, turnBack } from './post.ts';
import { Rng } from './rng.ts';
import { comeAt, Shooter } from './shooter.ts';
import { Doll, standsAt } from './doll.ts';
import type { GameRules } from './rules.ts';
import { isPractice, STREET_RULES } from './rules.ts';
import {
  aimFor,
  airTimeOf,
  apexTimeOf,
  contestLevel,
  pressureOf,
  shotVelocity,
  timingOf,
} from './shooting.ts';
import type {
  Action,
  BallState,
  Cross,
  Finish,
  Form,
  GameEvent,
  HandleName,
  HandMove,
  Missed,
  Part,
  Phase,
  PlayerId,
  PlayerInput,
  PlayerState,
  PlayerStats,
  Round,
  ShotAttempt,
  ShotFlight,
  ShotKind,
  Surface,
  Try,
  Violation,
} from './types.ts';
import { emptyStats, idleInput, other } from './types.ts';
import {
  clamp,
  clamp01,
  lerp,
  copy,
  distance,
  flatDistance,
  forwardX,
  forwardZ,
  radians,
  rightX,
  rightZ,
  set,
  smooth,
  vec,
  wrapAngle,
  yawOf,
  easeBoth,
} from './vec.ts';

/** Length of one game step in seconds. */
export const STEP = 1 / SIM.tickRate;

const IDLE = idleInput();

/** Speed at the hoop, below zero on the way away from it. */
const towardHoop = (p: PlayerState): number => -(p.vel.x * p.pos.x + p.vel.z * p.pos.z) / Math.max(0.01, hoopDistance(p.pos));

/** The dribble at the hip is this far around from the front of the body. */
/** The same buttons with the stick at the hoop, on a sprint. */
const straightAt = (input: PlayerInput, p: PlayerState): PlayerInput => {
  const d = Math.max(0.01, hoopDistance(p.pos));
  return { ...input, moveX: -p.pos.x / d, moveZ: -p.pos.z / d, sprint: true };
};

const HIP_ANGLE = radians(98);

/** Turning on the way that `side` says, 1 to the left, until the body looks `home` from here: once around, or only the rest of the way with the back turned. */
const wayRound = (side: number, home: number): number => {
  const rest = (((side * home) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return side * (rest < radians(SPIN.wholeTurn) ? rest + Math.PI * 2 : rest);
};

const WAYS_ACROSS: readonly Cross[] = ['front', 'behind', 'between'];
/** Never in front of a defender's hands. */
const closeWay = (p: PlayerState): Cross => (speedOf(p) < CROSSOVER.behindSpeed ? 'between' : 'behind');

/** Play starts anyway if a player still has not reached their mark after this long. */
const LONGEST_WALK = 6;
/** A ball that has hardly moved for this long is stuck, not at the top of a bounce. */
const STUCK_TIME = 0.2;

export interface GameOptions {
  seed: number;
  /** Who starts with the ball. */
  firstBall?: PlayerId;
  /** What is played for. Without it: first to eleven. */
  rules?: GameRules;
  /** How the two play with the ball. */
  handles?: readonly [HandleName, HandleName];
  /** What the two bring along. Without it both are of the usual size. */
  bodies?: readonly [Body, Body];
  /**
   * A round of practice: so many shots, each from the place that `placeFor` names, given the tries so far. It must be
   * inside the lines and at least 4 m from the hoop, or 3 m in Dribbling. In Shooting they are yours and nobody defends. In
   * Defense they are theirs, you stand in front of them, and all that counts is when you let go of Guard. In Dribbling you have
   * the ball and they defend: a push to one side counts, and when you press Cross after it.
   */
  round?: { part: Part; tries: number; placeFor(done: readonly Try[]): { x: number; z: number } };
  /** What each does with the ball after a win, in some of the games. Without it they leave it where it is. */
  prizes?: readonly [PrizeKind, PrizeKind];
  /** Hold both players on their marks until `begin` is called, for a title screen. */
  waitForStart?: boolean;
}

/**
 * One game of 1-on-1. It knows nothing about screens, sound or difficulty:
 * it takes two sets of inputs per step and reports what happened as events.
 */
export class Game {
  readonly rng: Rng;
  /** Decides how the two play with the ball, and nothing else. */
  private readonly whims: Rng;
  /** What the winner is doing with the ball. Null while the game is on, and for whoever celebrates without it. */
  prize: Prize | null = null;
  readonly players: [PlayerState, PlayerState] = [createPlayer(0), createPlayer(1)];
  readonly ball: BallState;
  readonly score: [number, number] = [0, 0];
  readonly stats: [PlayerStats, PlayerStats] = [emptyStats(), emptyStats()];

  /** What happened during the last step. */
  readonly events: GameEvent[] = [];

  time = 0;
  phase: Phase = 'check';
  phaseTime = 0;
  /** The side attacking the hoop. Changes when the other side gains the ball. */
  offense: PlayerId;
  /** The offense must take the ball past the arc before a basket counts. */
  needsClear = false;
  shotClock = RULES.shotClock;
  winner: PlayerId | null = null;
  readonly rules: GameRules;
  /** Seconds left, in a game with a clock. */
  clock: number | null;
  /** The clock ran out on a tie: the next basket wins. */
  overtime = false;
  /** The row of shots that is on, in practice only. */
  readonly round: Round | null;

  /** Who shoots in Defense practice. */
  private readonly shooter: Shooter | null;
  /** Who defends in Dribbling practice. */
  private readonly doll: Doll | null;
  private readonly placeFor: NonNullable<GameOptions['round']>['placeFor'] | null;
  /** Where the next try of the round is taken from. */
  private place = { x: 0, z: 0 };
  /** All that counts of what the player presses during a round. */
  private readonly onlyShoot = idleInput();
  private readonly firstBall: PlayerId;
  private waiting: boolean;
  private readonly walk = idleInput();
  private nextOffense: PlayerId;
  private deadLength = 0;
  /** The hand of whoever is reaching got as far as the ball. */
  private gotNear = false;
  /** They got a hand on the ball with this reach, but the dribbler held on. */
  private touched = false;
  /** What kept the reach from the ball, as of the last moment that the hand was out. */
  private missed: Missed = 'far';
  /** The play ended with a basket: both stay where they are for a moment and take it in. */
  private scored = false;
  private readonly hand = vec();
  private readonly spot = vec();
  private readonly listener = {
    onContact: (surface: Surface, speed: number) => this.onBallContact(surface, speed),
    onThrough: () => this.onThroughRing(),
  };

  constructor(options: GameOptions) {
    this.rng = new Rng(options.seed);
    this.whims = new Rng(options.seed ^ 0x2f6e2b1);
    this.waiting = options.waitForStart ?? false;
    const rules = options.rules ?? STREET_RULES;
    this.rules = options.round ? { ...rules, target: null, seconds: null } : rules;
    this.round = options.round ? { part: options.round.part, closing: null, asks: null, tries: [], total: options.round.tries } : null;
    this.placeFor = options.round?.placeFor ?? null;
    if (this.placeFor) this.place = this.placeFor([]);
    this.shooter = options.round?.part === 'defense' ? new Shooter(this.whims, options.round.tries) : null;
    this.doll = options.round?.part === 'dribbling' ? new Doll() : null;
    this.clock = this.rules.seconds;
    this.firstBall = this.offense = options.round ? (this.shooter ? 1 : 0) : options.firstBall ?? 0;
    this.nextOffense = this.offense;
    this.ball = createBall(this.offense);
    for (const p of this.players) {
      p.handle = options.handles?.[p.id] ?? 'calm';
      p.prize = options.prizes?.[p.id] ?? null;
    }
    this.startCheck(this.offense);
    for (const p of this.players) {
      const mark = this.markFor(p.id);
      set(p.pos, mark.x, 0, mark.z);
      p.facing = p.id === this.offense ? 0 : Math.PI;
      p.body = options.bodies?.[p.id] ?? USUAL_BODY;
    }
    putInHands(this.ball, this.players[this.offense]);
  }

  /** Starts a game that was created with `waitForStart`. */
  begin(): void {
    if (!this.waiting) return;
    this.waiting = false;
    this.phaseTime = 0;
  }

  private wentUp: [boolean, boolean] = [false, false];

  /** Advances the game by one fixed step. */
  step(inputs: readonly [PlayerInput, PlayerInput]): void {
    this.events.length = 0;
    this.time += STEP;
    this.phaseTime += STEP;
    this.doll?.watch(inputs[0]);

    if (this.phase === 'check') {
      this.stepCheck();
      return;
    }

    const { steps } = this.players[0];
    if (this.doll) {
      const [me, foe] = this.players;
      inputs = [this.doll.count(inputs[0], me, foe), this.doll.play(me, foe)];
      // Every Cross comes at once, also right after one out of turn.
      if (this.phase === 'live') me.crossoverCooldown = 0;
    } else if (this.round) {
      // The place is given, and one button counts.
      this.onlyShoot.shoot = inputs[0].shoot;
      inputs = [this.onlyShoot, this.shooter ? this.shooter.play(this.time, this.players[1]) : IDLE];
      if (this.shooter && this.phase === 'live') this.stepDefense(this.round, this.shooter);
    }
    // Neither of the two gets to know what the other begins in this very step.
    for (const p of this.players) {
      p.armsMiss = Math.max(0, p.armsMiss - STEP);
      p.hindered = this.armInWay(p);
    }
    this.wentUp = [this.goesUp(this.players[0]), this.goesUp(this.players[1])];
    for (const p of this.players) {
      if (this.phase === 'live') this.act(p, inputs[p.id]);
      else this.act(p, this.phase === 'over' ? this.leaveCourt(p) : IDLE);
    }
    // In a round every jump is as fresh as the first.
    if (this.round) this.players[0].stamina = this.players[1].stamina = STAMINA.max;
    if (this.doll && this.phase === 'live') this.stepDribbling(this.round!, this.doll, this.players[0].steps > steps);
    this.collide(inputs);
    this.stepBall();
    if (this.shooter && this.phase === 'live') this.watchThrow(this.shooter);

    if (this.phase === 'live') this.applyRules();
    else if (this.phase === 'dead' && this.phaseTime >= this.deadLength && this.ballIsDown()) {
      this.afterWhistle();
    }
  }

  /* ---------------------------------------------------------------- */
  /* Between plays                                                     */
  /* ---------------------------------------------------------------- */

  private markFor(id: PlayerId, offense = this.offense): { x: number; z: number } {
    if (this.round) {
      if (this.round.tries.length >= this.round.total) {
        const [x, z] = (this.doll ? ROUND.dribbling : ROUND).ends[id];
        return { x, z };
      }
      if (this.doll) return id === 0 ? this.place : standsAt(this.place, this.round.tries.length);
      if (this.shooter) {
        // Between the dummy and the hoop, near enough for a hand on the ball.
        const share = id === 1 ? 1 : 1 - ROUND.defense.gap / Math.hypot(this.place.x, this.place.z);
        return { x: this.place.x * share, z: this.place.z * share };
      }
      if (id === 0) return this.place;
      // Out of the line of the shot, on the other side of the hoop.
      return { x: this.place.x < 0 ? ROUND.standsX : -ROUND.standsX, z: ROUND.standsZ };
    }
    return {
      x: 0,
      z: id === offense ? COURT.checkSpotZ : COURT.checkSpotZ - COURT.checkGap,
    };
  }

  private startCheck(offense: PlayerId): void {
    this.phase = 'check';
    this.phaseTime = 0;
    this.offense = offense;
    this.needsClear = false;
    this.shotClock = RULES.shotClock;
    const { ball } = this;
    const p = this.players[offense];
    ball.owner = offense;
    ball.lastTouch = offense;
    ball.shot = null;
    ball.inNet = ball.wasOver = false;
    ball.freeTime = 0;
    set(ball.spin, 0, 0, 0);
    // Everybody starts with their better hand.
    p.ballHand = handleOf(p).shoots;
    const gap = distance(ball.pos, p.pos);
    beginCarry(ball, p, clamp(gap * 0.13, 0.25, 1), Math.min(1.4, gap * 0.2));
    for (const each of this.players) {
      each.shot = null;
      each.holding = each === p;
      each.guarded = 0;
      each.cover = 0;
      each.alert = 0;
      each.idle = 0;
      each.backTurned = false;
      each.awayRun = 0;
      each.noGrab = 0;
      each.jumpBuffer = 0;
      each.forDunk = false;
      each.sinceRanFor = Infinity;
      each.stealBuffer = 0;
      each.crossoverBuffer = 0;
      each.cutTime = 0;
      each.caught = 0;
      each.sinceOut = Infinity;
      stopPlaying(each);
      // In Dribbling practice nothing fancy gets in the way of the one move it is about.
      each.plain = this.doll ? Infinity : 0;
      each.burst = 0;
      each.sinceRun = Infinity;
      each.pulls = 0;
      each.posting = false;
      each.post = each.leaned = 0;
      each.handMoveFor = Infinity;
      each.handMove = 'cross';
      if (!each.airborne) this.setAction(each, 'free');
    }
    this.events.push({ type: 'check', offense });
  }

  /** After the game the winner walks to the middle, where the hoop does not hide their block. After a round both leave the row. */
  private leaveCourt(p: PlayerState): PlayerInput {
    const { prize } = this;
    if (prize?.by === p.id) return this.goForPrize(prize, p);
    const won = p.id === this.winner;
    const spots = won ? [0, 1.7] : [-5.2, 5.2];
    const to = this.round ? this.markFor(p.id) : { x: spots[p.id], z: won ? 4.6 : 2.2 };
    const dx = to.x - p.pos.x;
    const dz = to.z - p.pos.z;
    const gap = Math.hypot(dx, dz);
    // The loser is in more of a hurry, and out of the picture of the winner before long.
    const pace = gap < 0.2 ? 0 : Math.min(won ? 0.45 : 0.7, gap) / gap;
    this.walk.moveX = dx * pace;
    this.walk.moveZ = dz * pace;
    return this.walk;
  }

  /** Both players jog to their marks and the ball comes back to the top. */
  private stepCheck(): void {
    let ready = !this.waiting && this.phaseTime >= RULES.checkMinTime;
    for (const p of this.players) {
      p.actionTime += STEP;
      const mark = this.markFor(p.id);
      const foe = this.players[other(p.id)];
      let gap = Math.hypot(mark.x - p.pos.x, mark.z - p.pos.z);
      if (!p.airborne) {
        if (p.action !== 'free') this.setAction(p, 'free');
        // Fast enough to be back in time, but nobody sprints back to their mark.
        const left = Math.max(0.3, RULES.checkTime - 0.35 - this.phaseTime);
        gap = walkTo(p, mark.x, mark.z, clamp(gap / left, 2.4, MOVE.jogBack), foe, STEP);
      }
      if (integrate(p, STEP) > 0) this.setAction(p, 'free');
      if (gap > 0.25 && this.phaseTime < LONGEST_WALK) ready = false;
      const { ball } = this;
      const faceMark = gap > 1.2 && speedOf(p) > 1;
      const awaitsPass = p.id === this.offense && ball.carryTime < ball.carryLength && flatDistance(p.pos, ball.pos) > 0.6;
      const yaw = awaitsPass
        ? yawOf(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z)
        : faceMark
        ? yawOf(p.vel.x, p.vel.z)
        : p.id === this.offense
          ? yawOf(-p.pos.x, -p.pos.z)
          : yawOf(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z);
      turnToward(p, yaw, STEP);
      // On the way to the mark they bounce the ball, and take it in both hands there.
      if (p.id === this.offense && ball.carryTime >= ball.carryLength) {
        if (p.holding) p.holding = gap < DRIBBLE.walkFrom;
        else if (gap < DRIBBLE.walkTo && canSwitch(p)) p.holding = true;
      }
      p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.betweenPlays * STEP);
      if (p.stamina >= STAMINA.sprintAgainAt) p.winded = false;
      p.sprinting = false;
      p.stealCooldown = 0;
      p.crossoverCooldown = p.shoulderCooldown = 0;
      swing(p, 0, FIRST_STEP.fall, STEP);
      p.leans = false;
    }
    separate(this.players[0], this.players[1], this.offense, STEP);
    this.carry(this.players[this.offense]);
    if (ready) {
      this.players[this.offense].holding = true;
      this.phase = 'live';
      this.phaseTime = 0;
      this.shooter?.begin(this.time, this.round!.tries.length);
      this.doll?.begin(this.round!.tries.length);
      if (this.doll) this.round!.asks = this.doll.asks;
      this.events.push({ type: 'live', offense: this.offense });
    }
  }

  private endPlay(nextOffense: PlayerId, pause: number, scored = false): void {
    this.scored = scored;
    this.phase = 'dead';
    this.phaseTime = 0;
    this.deadLength = pause;
    this.nextOffense = nextOffense;
    if (this.clock !== null && !this.overtime && this.clock < RULES.tooShort) {
      this.clock = 0;
      this.settle();
    }
  }

  /** The clock is at zero and nothing is in the air any more. */
  private settle(): void {
    const [mine, theirs] = this.score;
    const tied = mine === theirs;
    if (tied) {
      this.overtime = true;
      // Whoever did not have the first ball of the game has this one.
      this.nextOffense = other(this.firstBall);
    } else this.winner = mine > theirs ? 0 : 1;
    const { owner } = this.ball;
    const late = !this.scored && owner !== null && this.players[owner].shot ? owner : null;
    this.events.push({ type: 'timeUp', tied, late });
  }

  /** The next play waits for a ball that is still up at the hoop. */
  private ballIsDown(): boolean {
    return this.ball.pos.y < 2.4 || this.phaseTime > this.deadLength + 2;
  }

  private afterWhistle(): void {
    if (this.round && this.round.tries.length >= this.round.total) {
      this.phase = 'over';
      this.phaseTime = 0;
      this.events.push({ type: 'over', winner: null });
      return;
    }
    if (this.winner !== null) {
      this.phase = 'over';
      this.phaseTime = 0;
      this.events.push({ type: 'over', winner: this.winner });
      this.pickPrize(this.winner);
      return;
    }
    this.startCheck(this.nextOffense);
  }

  /** Heads or tails: celebrate as they are, or with the ball. Whoever has it already gets rid of it for the first one. */
  private pickPrize(winner: PlayerId): void {
    const kind = this.players[winner].prize;
    const has = this.ball.owner === winner && !this.players[winner].shot;
    if (kind && this.whims.next() < PRIZE.share) {
      this.prize = createPrize(winner, kind, has);
      if (has) this.setSpot(this.prize, this.players[winner]);
    }
    if (!this.prize || !has) this.letGo(winner);
  }

  /** Not at the fence and not under the hoop: near the middle, where everybody sees it. */
  private setSpot(prize: Prize, p: PlayerState): void {
    prize.spot.x = clamp(p.pos.x, prize.kind === 'punt' ? PRIZE.punt.leastX : -PRIZE.spotX, PRIZE.spotX);
    prize.spot.z = clamp(p.pos.z, PRIZE.spotZ[0], PRIZE.spotZ[1]);
  }

  /** Right where they are. */
  private setSpotHere(prize: Prize, p: PlayerState): void {
    prize.spot.x = p.pos.x;
    prize.spot.z = p.pos.z;
  }

  /** Has brought the ball to where it is going to happen, and has it in the hand and not on the ground. */
  private nearSpot(p: PlayerState, near = 0.7): boolean {
    const { prize } = this;
    return prize?.by === p.id && (prize.stage === 'show' || (prize.stage === 'bring' && Math.hypot(p.pos.x - prize.spot.x, p.pos.z - prize.spot.z) < near && exposure(p) < 0.2));
  }

  /** The way to the ball, back with it, and whatever steps their thing needs. */
  private goForPrize(prize: Prize, p: PlayerState): PlayerInput {
    const { ball, walk } = this;
    walk.moveX = walk.moveZ = 0;
    prize.time += STEP;
    if (prize.stage === 'show') {
      if (prize.kind === 'wheel') steerLap(prize, p, topSpeed(p, true), walk);
      return walk;
    }
    if (prize.stage === 'done') return walk;
    const fetches = prize.stage === 'fetch';
    if (!fetches && prize.time < PRIZE.picks) return walk;
    // To where a rolling ball is going to be.
    const x = fetches ? ball.pos.x + ball.vel.x * 0.25 : prize.spot.x;
    const z = fetches ? ball.pos.z + ball.vel.z * 0.25 : prize.spot.z;
    const gap = Math.hypot(x - p.pos.x, z - p.pos.z);
    const free = p.action === 'free' && !p.airborne;
    if (fetches) {
      if (free && !ball.inNet && ball.owner === null && ball.pos.y < PRIZE.height && flatDistance(p.pos, ball.pos) < PRIZE.reach) {
        ball.owner = p.id;
        ball.shot = null;
        set(ball.spin, 0, 0, 0);
        p.holding = true;
        pickUp(ball, p, 0.45);
        goTo(prize, 'bring', ball, p);
        this.setSpot(prize, p);
      } else if (prize.time > PRIZE.patience) prize.stage = 'done';
    } else if (free && p.holding && gap < 0.3 && speedOf(p) < 0.35 && prize.time > 0.5 && ball.carryTime >= ball.carryLength) {
      this.setSpotHere(prize, p);
      goTo(prize, 'show', ball, p);
      return walk;
    }
    // Somebody is in the way: then right here.
    if (!fetches && prize.time > PRIZE.patience) this.setSpotHere(prize, p);
    const stop = fetches ? 0.3 : 0.12;
    const pace = gap < stop ? 0 : Math.min(fetches || gap > PRIZE.far ? PRIZE.hurry : PRIZE.back, gap * 0.5) / gap;
    walk.moveX = (x - p.pos.x) * pace;
    walk.moveZ = (z - p.pos.z) * pace;
    return walk;
  }

  /** The ball while a winner shows what they do with it. */
  private showPrize(prize: Prize, p: PlayerState): void {
    const { ball } = this;
    placeBall(prize, ball, p, STEP);
    const gone = leaves(prize);
    if (!gone) return;
    set(ball.vel, gone[0], gone[1], gone[2]);
    ball.owner = null;
    ball.freeTime = 0;
    p.holding = false;
    prize.stage = 'done';
    if (prize.kind !== 'punt') return;
    prize.kicked = true;
    set(ball.spin, 9, 0, 0);
    this.events.push({ type: 'bounce', surface: 'floor', speed: 7, x: ball.pos.x, y: ball.pos.y, z: ball.pos.z });
  }

  /** Nobody dribbles through their own celebration: the winner throws the ball up, the loser drops it. */
  private letGo(winner: PlayerId): void {
    const { ball } = this;
    if (ball.owner === null || this.players[ball.owner].shot) return;
    const p = this.players[ball.owner];
    const [side, up, back] = RULES.winnersThrow;
    if (p.id === winner) set(ball.vel, side, up, back);
    else set(ball.vel, p.vel.x, 0, p.vel.z);
    set(ball.spin, 0, 0, 0);
    ball.owner = null;
    ball.shot = null;
    ball.inNet = ball.wasOver = false;
    ball.freeTime = 0;
    p.holding = false;
  }

  /* ---------------------------------------------------------------- */
  /* Players                                                           */
  /* ---------------------------------------------------------------- */

  private setAction(p: PlayerState, action: Action, length = 0): void {
    p.action = action;
    p.sits = false;
    p.stepBack = false;
    p.bounceLeft = null;
    p.actionTime = 0;
    p.actionLength = length;
  }

  private act(p: PlayerState, input: PlayerInput): void {
    const hasBall = this.ball.owner === p.id;
    const shootDown = input.shoot && !p.held.shoot;
    const stealDown = input.steal && !p.held.steal;
    const crossoverDown = input.crossover && !p.held.crossover;
    p.held.shoot = input.shoot;
    p.held.steal = input.steal;
    p.held.crossover = input.crossover;

    p.actionTime += STEP;
    p.stealCooldown = Math.max(0, p.stealCooldown - STEP);
    p.burst = hasBall ? Math.max(0, p.burst - STEP) : 0;
    p.sinceRun = Math.hypot(input.moveX, input.moveZ) > 0.2 && speedOf(p) > HESITATION.from ? 0 : p.sinceRun + STEP;
    p.crossoverCooldown = Math.max(0, p.crossoverCooldown - STEP);
    p.sinceOut += STEP;
    p.wary = Math.max(0, p.wary - STEP / FLAIR.forget);
    const pushed = Math.hypot(input.moveX, input.moveZ);
    const held = Math.hypot(p.heldX, p.heldZ);
    const same = pushed < 0.2 || held < 0.2 ? pushed < 0.2 && held < 0.2 : input.moveX * p.heldX + input.moveZ * p.heldZ > HAND_MOVES.still * pushed * held;
    p.heldFor = same ? p.heldFor + STEP : 0;
    if (!same) {
      p.heldX = input.moveX;
      p.heldZ = input.moveZ;
    }
    const inPlay = hasBall && this.phase === 'live';
    stepAside(p, input, acrossAxis(p), inPlay ? flatDistance(p.pos, this.players[other(p.id)].pos) : Infinity, STEP);
    p.shoulderCooldown = Math.max(0, p.shoulderCooldown - STEP);
    p.noGrab = Math.max(0, p.noGrab - STEP);
    if (!p.airborne) p.comesAround = Math.max(0, p.comesAround - STEP);
    p.bumped = Math.max(0, p.bumped - STEP);
    const stands = p.action === 'free' && speedOf(p) < SHOULDER.setSpeed && Math.hypot(input.moveX, input.moveZ) < 0.2;
    p.setFor = stands ? p.setFor + STEP : 0;
    p.touched = Math.max(0, p.touched - STEP);
    const kept = p.holding;
    if (this.phase === 'dead') {
      // The whistle: the ball is picked up as soon as the bounce brings it back to the hand.
      if (hasBall && isDribbling(p) && exposure(p) < 0.2) p.holding = true;
    } else if (p.holding) {
      const steps = Math.hypot(input.moveX, input.moveZ) > 0.2;
      p.holding = this.phase === 'live' && !steps && this.phaseTime < RULES.checkHold;
    }
    if (this.phase === 'over') p.holding = hasBall && (this.nearSpot(p) || (kept && this.prize !== null && (this.prize.stage !== 'bring' || this.prize.time < PRIZE.firm || this.nearSpot(p, 1.6))));
    const threat = hasBall ? this.threatTo(p) : 0;
    // A bounce that a move has caught on its way stays where it is, beside the hip.
    const shows = p.holding || (p.action !== 'free' && p.action !== 'shoulder' && !comesBack(p));
    p.guarded += ((shows ? 0 : threat) - p.guarded) * Math.min(1, STEP / 0.1);
    p.alert = hasBall ? Math.max(0, p.alert - STEP) : 0;
    const rests = hasBall && isDribbling(p) && p.action === 'free' && !p.posting && speedOf(p) < STEAL.idleSpeed;
    p.idle = rests ? p.idle + STEP : 0;
    p.cover += (threat * careOf(p) - p.cover) * Math.min(1, STEP / 0.1);
    p.stealBuffer = stealDown ? CONTROLS.inputBuffer : Math.max(0, p.stealBuffer - STEP);
    p.crossoverBuffer = crossoverDown ? CONTROLS.inputBuffer : Math.max(0, p.crossoverBuffer - STEP);
    this.rememberRun(p, hasBall, pushed);
    // Holding the key keeps the jump waiting until the body is ready for it.
    if (this.raiseHands(p, input, shootDown)) {
      p.jumpBuffer = 0;
    } else if (shootDown) {
      p.jumpBuffer = CONTROLS.inputBuffer;
      // A second tap while the dunk is on its way changes nothing about it.
      if (!p.forDunk && p.action !== 'gather' && p.action !== 'shoot') p.trick = null;
      p.forFinish = hasBall && this.shotAhead(p.id) !== 'jumper';
    } else if (!input.shoot && !(p.forFinish && isHandMove(p))) {
      // A tap for a layup outlasts the crossover it came in.
      p.jumpBuffer = p.catchPause > 0 ? 0 : Math.max(0, p.jumpBuffer - STEP);
    }
    p.catchPause = Math.max(0, p.catchPause - STEP);
    if (!p.airborne) p.catchCare = Math.max(0, p.catchCare - STEP);
    if (p.cutTime > 0 && p.bought !== null && !hasBall) this.goesAlong(p, p.bought);
    if (p.cutTime > 0 && (p.cutTime -= STEP) <= 0 && !hasBall) this.checkBalance(p, input);
    if (hasBall && p.action === 'free' && (p.forDunk || (p.jumpBuffer > 0 && p.forFinish && this.shotAhead(p.id) === 'dunk'))) {
      // It is going to be a dunk: the run goes on by itself, and the thumb is free to pick which one.
      // The turn toward the hoop may cost a little speed, and somebody may step in: it goes on all the same.
      if (p.jumpBuffer > 0 && p.catchPause <= 0 && (this.almostDunks(p) || this.liftedFrom(p) === 'dunk')) p.forDunk = true;
      this.readTrick(p, input);
      input = straightAt(input, p);
    }
    updateStamina(p, input, STEP);

    // Whoever is not running on their own goes on as they are.
    p.wantX = p.vel.x;
    p.wantZ = p.vel.z;
    if (p.action !== 'free') {
      p.handMoveFor = -1;
      p.finishFor = -1;
      turnBack(p, this.players[other(p.id)], input, false, STEP);
    }
    switch (p.action) {
      case 'free':
        if (this.phase === 'dead') {
          this.windDown(p, hasBall);
          break;
        }
        turnBack(p, this.players[other(p.id)], input, hasBall && !p.holding && this.phase === 'live' && !this.needsClear, STEP);
        steer(p, this.runsOut(p, input), hasBall, STEP);
        this.faceNaturally(p, hasBall);
        if (hasBall && !this.prize) this.switchHandNaturally(p);
        this.lean(p, hasBall);
        this.sayMove(p, hasBall ? this.pickMove(p, input) : 'cross');
        this.sayFinish(p, hasBall ? this.pickFinish(p, input) : 'layup');
        // The time in which a shoulder stays a shoulder begins when the button says so.
        if (p.leans && p.handMove !== 'shoulder') p.leanHold = SHOULDER.keep.time;
        if (this.runsUp(p, hasBall)) break;
        if (p.jumpBuffer > 0 && (hasBall ? p.catchPause <= 0 : this.phase === 'live')) {
          p.jumpBuffer = 0;
          if (hasBall) this.startShot(p, input);
          else this.startGather(p);
        } else if (p.stealBuffer > 0 && !hasBall && p.stealCooldown <= 0 && this.canBeRobbed(this.players[other(p.id)])) {
          p.stealBuffer = 0;
          this.startSteal(p);
        } else if (p.crossoverBuffer > 0 && hasBall && p.crossoverCooldown <= 0) {
          p.crossoverBuffer = 0;
          this.startMove(p, input);
        }
        break;

      case 'gather':
        this.stepGather(p, input);
        break;

      case 'shoot':
        this.faceShot(p);
        this.stepShot(p, input);
        break;

      case 'jump':
        if (hasBall) coast(p, STEP, REBOUND.airBrake);
        this.faceNaturally(p, hasBall);
        break;

      case 'land':
        if (this.phase === 'dead') this.windDown(p, hasBall);
        else {
          steer(p, input, hasBall, STEP);
          this.faceNaturally(p, hasBall);
        }
        if (p.actionTime >= p.actionLength) this.setAction(p, 'free');
        break;

      case 'steal':
        this.stepSteal(p);
        break;

      case 'stumble':
        steer(p, input, hasBall, STEP);
        if (p.sits && !hasBall) p.sits = false;
        turnToward(p, p.facing, STEP);
        if (p.actionTime >= p.actionLength) this.setAction(p, 'free');
        break;

      case 'crossover':
        crossInside(p, input);
        this.goFor(p, p.wantX, p.wantZ, CROSSOVER.ease, CROSSOVER.push);
        if (p.actionTime >= CROSSOVER.time || !hasBall) this.setAction(p, 'free');
        this.faceNaturally(p, hasBall);
        break;

      case 'spin':
        this.stepSpin(p, hasBall);
        break;

      case 'stepBack':
        this.stepStepBack(p, input, hasBall);
        break;

      case 'hesitation':
        this.stepHesitation(p, input, hasBall);
        break;

      case 'fake':
        coast(p, STEP, MOVE.brake / 2);
        stopAtLines(p, 0, 0, STEP);
        this.faceHoop(p);
        if (p.actionTime >= p.actionLength || !hasBall) this.endFake(p);
        break;

      case 'shoulder':
        this.stepShoulder(p);
        this.faceNaturally(p, hasBall);
        break;
    }

    const landing = integrate(p, STEP);
    if (p.airborne) this.hangOn(p);
    else p.hang = 0;
    if (landing > 0) {
      const { shot } = this.ball;
      const own = p.action === 'shoot' && shot?.shooter === p.id;
      // A shooter watches the ball go; one who got blocked comes down off balance.
      if (own && shot.form === 'behind') p.comesAround = TRICKS.comeAround.time;
      this.setAction(p, 'land', own && (shot.blocked || shot.kind === 'jumper') ? JUMP.followThrough : JUMP.landTime);
      this.events.push({ type: 'land', player: p.id, speed: landing });
    }
  }

  /** The play is over: run it out, and unless there is a basket to take in, turn around and stroll back. */
  private windDown(p: PlayerState, hasBall: boolean): void {
    runOut(p, this.scored ? null : this.markFor(p.id, this.nextOffense), STEP);
    if (this.scored || speedOf(p) < 0.5) this.faceNaturally(p, hasBall);
    else turnToward(p, yawOf(p.vel.x, p.vel.z), STEP, false, 5);
  }

  /** Bodies push apart, and running into a defender costs the ball handler their stride. */
  private collide(inputs: readonly [PlayerInput, PlayerInput]): void {
    const { owner } = this.ball;
    const hit = separate(this.players[0], this.players[1], owner, STEP);
    for (const p of this.players) if (p.touched > 0) stayInYard(p);
    if (owner === null) return;
    const p = this.players[owner];
    if (p.airborne) {
      if (p.action === 'jump') landInside(p);
      return;
    }
    if (p.action === 'free' && leanBack(p, this.players[other(owner)], inputs[owner], STEP)) this.sitDown(p);
    if (p.touched > 0 && this.phase === 'live') this.holdLine(p, inputs[owner]);
    if (hit < MOVE.bumpSpeed * shoveOf(p.body, this.players[other(owner)].body) || p.bumped > 0 || p.action === 'shoulder') return;
    p.bumped = MOVE.bumpTime;
    this.events.push({ type: 'bump', player: owner, speed: hit });
  }

  /** Nobody there any more to lean on. */
  private sitDown(p: PlayerState): void {
    const d = Math.max(0.01, hoopDistance(p.pos));
    p.vel.x = (-p.pos.x / d) * POST.fallSpeed;
    p.vel.z = (-p.pos.z / d) * POST.fallSpeed;
    p.leaned = 0;
    p.cover = 0;
    p.alert = 0;
    this.stumble(p, POST.falls, 'chair');
    p.sits = true;
  }

  /** A shove over the line is not the ball handler's mistake: the line stops them, unless they were going there. */
  private holdLine(p: PlayerState, input: PlayerInput): void {
    const x = clamp(p.pos.x, -COURT.halfWidth, COURT.halfWidth);
    const z = clamp(p.pos.z, COURT.baselineZ, COURT.topZ);
    const outX = p.pos.x - x;
    const outZ = p.pos.z - z;
    const out = Math.hypot(outX, outZ);
    // Farther out than one step can carry them, they were outside before the contact.
    if (out === 0 || out > 0.1) return;
    if (input.moveX * outX + input.moveZ * outZ > 0) return;
    p.pos.x = x;
    p.pos.z = z;
    if (outX !== 0) p.vel.x = 0;
    if (outZ !== 0) p.vel.z = 0;
  }

  /** How much a dribbler has to protect the ball: a defender close by, and not beaten yet. */
  private threatTo(p: PlayerState): number {
    const foe = this.players[other(p.id)];
    const gap = flatDistance(p.pos, foe.pos);
    const near = 1 - clamp01((gap - DRIBBLE.guardNear) / (DRIBBLE.guardFar - DRIBBLE.guardNear));
    if (near === 0) return 0;
    const toward =
      ((foe.pos.x - p.pos.x) * -p.pos.x + (foe.pos.z - p.pos.z) * -p.pos.z) /
      Math.max(0.01, gap * hoopDistance(p.pos));
    return near * clamp01(1 + 2 * toward);
  }

  private faceHoop(p: PlayerState): void {
    turnToward(p, yawOf(-p.pos.x, -p.pos.z), STEP, true);
  }

  /** Side-on for a hook: the shoulder without the ball points at the hoop. */
  private faceAside(p: PlayerState): void {
    turnToward(p, yawOf(-p.pos.x, -p.pos.z) - p.ballHand * radians(HOOK.turn), STEP, true);
  }

  /** The shooter looks at the hoop. After a layup or a dunk the body flies on the way it is, past the hoop. */
  private faceShot(p: PlayerState): void {
    const { shot } = this.ball;
    if (p.shot?.kind === 'dunk') this.turnInDunk(p, p.shot);
    else if (p.shot?.form === 'reverse') turnToward(p, 0, STEP);
    else if (p.shot?.form === 'hook') this.faceAside(p);
    else if (p.shot || (shot?.shooter === p.id && shot.kind === 'jumper')) this.faceHoop(p);
    else turnToward(p, p.facing, STEP);
  }

  /** Where the ball handler looks: at the hoop, opening up to the side while moving across. */
  private lookOf(p: PlayerState): number {
    const speed = speedOf(p);
    const hoopYaw = yawOf(-p.pos.x, -p.pos.z);
    const turn = speed > 0.3 ? wrapAngle(yawOf(p.vel.x, p.vel.z) - hoopYaw) : 0;
    const wide = Math.abs(turn);
    // A run away from the hoop turns the back to it. A step back does not, so it shows only after a moment.
    const away = wide > 2.5 && speed > 2.8 && p.wantX * p.pos.x + p.wantZ * p.pos.z > 0;
    p.awayRun = away ? p.awayRun + STEP : 0;
    if (p.awayRun > DRIBBLE.stepBack) p.backTurned = true;
    else if (wide < 1.9 || speed < 1.4) p.backTurned = false;
    if (p.backTurned) return hoopYaw + turn;
    const most = Math.min(1.05, wide, (Math.PI - wide) * 0.8);
    return hoopYaw + Math.sign(turn) * most * smooth((speed - 0.4) / 1.6);
  }

  private faceNaturally(p: PlayerState, hasBall: boolean): void {
    if (this.prize?.by === p.id) {
      turnToward(p, facingFor(this.prize, p, this.ball), STEP, false, 5);
      return;
    }
    const foe = this.players[other(p.id)];
    if (hasBall) {
      const look = this.lookOf(p);
      let tuck = 0;
      if (p.guarded > 0) {
        // Turn the body between the ball and a close defender.
        const foeYaw = yawOf(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z);
        const ballAt = wrapAngle(look - p.ballHand * HIP_ANGLE - foeYaw);
        // Nobody sprints sideways: the faster, the less the body can turn away.
        const free = 1 - 0.8 * clamp01((speedOf(p) - 2.5) / 2);
        const most = radians(DRIBBLE.guardMaxTurn) * free;
        const missing = clamp(radians(DRIBBLE.guardAngle) - Math.abs(ballAt), 0, most);
        tuck = (ballAt < 0 ? -missing : missing) * p.guarded;
      }
      if (p.post > 0) {
        const hoopYaw = yawOf(-p.pos.x, -p.pos.z);
        const foeYaw = yawOf(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z);
        const back = hoopYaw + wrapAngle(foeYaw - hoopYaw) * 0.6 - p.ballHand * radians(POST.turn);
        tuck += wrapAngle(back - look - tuck) * smooth(p.post);
      }
      // Eased, so quick changes of mind do not make the body twitch.
      turnToward(p, look + tuck, STEP, false, 1 / DRIBBLE.turnTime);
      return;
    }
    const speed = speedOf(p);
    const watch = this.ball.owner === foe.id ? foe.pos : this.ball.pos;
    const gap = flatDistance(p.pos, watch);
    if (p.sprinting && gap > 2.6 && speed > 2) {
      turnToward(p, yawOf(p.vel.x, p.vel.z), STEP);
    } else if (gap > 0.15) {
      // The eyes go after a shot at once, the body turns around to it in its own time.
      const calm = this.ball.owner === null && this.ball.shot !== null && !this.ball.shot.touchedFloor;
      turnToward(p, yawOf(watch.x - p.pos.x, watch.z - p.pos.z), STEP, false, calm ? MOVE.turnAfterShot : undefined);
    } else {
      // Right under the ball there is no direction to look in. The turn runs out.
      turnToward(p, p.facing, STEP);
    }
  }

  /**
   * Picks the dribbling hand: the one farther from a close defender, then the
   * outside hand while moving across, otherwise the hand away from the baseline.
   */
  private switchHandNaturally(p: PlayerState): void {
    // Busy with it already.
    if (p.flourish || (p.routine.length > 0 && p.guarded <= 0.4)) return;
    const axis = acrossAxis(p);
    const across = p.vel.x * axis.x + p.vel.z * axis.z;
    const bodyRight = rightX(p.facing) * axis.x + rightZ(p.facing) * axis.z;
    const threatened = p.guarded > 0.4;
    let side = 0;
    if (threatened) {
      const foe = this.players[other(p.id)];
      const foeAt = wrapAngle(yawOf(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z) - this.lookOf(p));
      // Straight ahead or right behind, both hands are the same.
      if (Math.abs(Math.sin(foeAt)) > 0.3) side = foeAt;
    } else if (Math.abs(across) > 1.6) {
      side = Math.abs(bodyRight) > 0.3 ? across * bodyRight : 0;
    } else if (Math.abs(rightZ(p.facing)) > 0.35) {
      side = rightZ(p.facing);
    }

    if (side * p.ballHand >= 0) {
      p.awayTime = 0;
      return;
    }
    p.awayTime += STEP;
    if (p.awayTime > (threatened ? 0.06 : 0.3) && canSwitch(p)) {
      p.ballHand = side > 0 ? 1 : -1;
      p.cross = threatened ? closeWay(p) : 'front';
      p.awayTime = 0;
    }
  }

  /* ---------------------------------------------------------------- */
  /* Jumping and shooting                                              */
  /* ---------------------------------------------------------------- */

  /** A shot is on its way up in their hands, or it looks like one. */
  goesUp(p: PlayerState): boolean {
    return p.shot !== null || (p.action === 'fake' && p.actionTime < SHOT.fakeTime / 2);
  }

  /**
   * Jump held against somebody who has the ball: hands up, and no jump before it is let go. Returns whether the
   * key means that right now. Once the hands are up, letting go is what a press is otherwise.
   */
  private raiseHands(p: PlayerState, input: PlayerInput, shootDown: boolean): boolean {
    const foe = this.players[other(p.id)];
    const guards = this.phase === 'live' && this.ball.owner === foe.id;
    const upright = p.action === 'free' || p.action === 'land';
    if (shootDown && guards && !this.wentUp[foe.id]) {
      p.raising = true;
      p.raisedFor = 0;
    }
    if (p.raising) {
      if (input.shoot && this.phase === 'live' && this.ball.owner !== p.id) p.raisedFor += STEP;
      else {
        p.raising = false;
        if (guards) {
          if (p.raisedFor < HANDS_UP.tap) p.jumpBuffer = CONTROLS.inputBuffer + STEP;
          else p.letGoFor = HANDS_UP.early + STEP;
        }
      }
    }
    p.letGoFor = Math.max(0, p.letGoFor - STEP);
    if (p.letGoFor > 0 && this.ball.owner === foe.id && (this.goesUp(foe) || this.time - foe.fakedAt < HANDS_UP.fooled)) {
      p.letGoFor = 0;
      p.jumpBuffer = CONTROLS.inputBuffer + STEP;
    }
    // Up they stay for the jump that comes out of it.
    if (!p.airborne && p.action !== 'gather') {
      const wanted = upright && (p.raising || p.letGoFor > 0 || (p.jumpBuffer > 0 && p.hands > 0)) && this.ball.owner !== p.id;
      p.hands = clamp01(p.hands + (wanted ? STEP / HANDS_UP.rise : -STEP / HANDS_UP.fall));
    }
    this.placeArms(p, foe);
    return p.raising;
  }

  /** How much a wide arm is in the way of a dribbler: near enough, in front of the defender, and not on the way back. */
  private armInWay(p: PlayerState): number {
    const foe = this.players[other(p.id)];
    if (this.phase !== 'live' || this.ball.owner !== p.id || foe.airborne || foe.armsMiss > 0 || p.action === 'shoulder' || p.airborne || p.post > 0.5) return 0;
    if (foe.action !== 'free' && foe.action !== 'land') return 0;
    const dx = p.pos.x - foe.pos.x;
    const dz = p.pos.z - foe.pos.z;
    const gap = Math.max(0.01, Math.hypot(dx, dz));
    const near = clamp01((HANDS_UP.lane.reach + HANDS_UP.lane.fade - gap) / HANDS_UP.lane.fade);
    const front = clamp01(1 + 2 * ((dx * forwardX(foe.facing) + dz * forwardZ(foe.facing)) / gap));
    const speed = Math.max(0.5, speedOf(p));
    const away = (p.vel.x * dx + p.vel.z * dz) / (gap * speed);
    return foe.hands * (1 - foe.high) * near * front * clamp01(2 - 2.5 * away);
  }

  /** Low and wide while they dribble or drive, high once they stop, pick the ball up or seem to shoot. */
  private placeArms(p: PlayerState, foe: PlayerState): void {
    if (this.ball.owner !== foe.id) return;
    const below = HANDS_UP.highFor[p.high > 0.5 ? 1 : 0];
    const high = this.goesUp(foe) || (!isHandMove(foe) && (foe.holding || speedOf(foe) < below));
    p.high = clamp01(p.high + (high ? STEP : -STEP) / HANDS_UP.change);
  }

  private startGather(p: PlayerState): void {
    // With the hands high the knees are loaded for a jump already. Low and wide they are set for a slide.
    this.setAction(p, 'gather', JUMP.gather * lerp(1, HANDS_UP.bend, p.hands * p.high));
    p.shot = null;
    const foe = this.players[other(p.id)];
    const since = foe.action === 'shoot' && foe.shot ? foe.shot.steps + foe.shot.bend + foe.actionTime : foe.actionTime;
    const sawShot = foe.shot !== null && since >= SHOT.fakeEyes;
    p.bit = !sawShot && this.time - foe.fakedAt < SHOT.fakeLasts;
  }

  /** What a press on Shoot would turn into right now. */
  shotAhead(id: PlayerId): ShotKind {
    const p = this.players[id];
    if (this.almostDunks(p)) return 'dunk';
    const kind = this.kindOf(p);
    if (kind === 'dunk') return kind;
    const was = this.liftedFrom(p);
    return was === 'jumper' ? kind : was;
  }

  /** Whoever lifts the thumb slows down at once. What the run was good for until then is what the press is meant for. */
  private rememberRun(p: PlayerState, hasBall: boolean, pushed: number): void {
    if (!hasBall || p.action !== 'free') p.sinceRanFor = Infinity;
    else {
      const lifted = pushed < 0.2;
      if (!lifted || p.sinceRanFor === 0) p.ranFor = this.almostDunks(p) ? 'dunk' : this.kindOf(p);
      p.sinceRanFor = lifted ? p.sinceRanFor + STEP : 0;
    }
  }

  /** Nobody stops dead from a sprint right in front of the hoop: a run that was good for a dunk goes on for a last step. */
  private runsOut(p: PlayerState, input: PlayerInput): PlayerInput {
    const lifted = p.sinceRanFor > 0 && p.sinceRanFor <= FINISH.lifted.step && p.ranFor === 'dunk';
    if (!lifted || Math.hypot(input.moveX, input.moveZ) > 0.2 || towardHoop(p) < FINISH.minSpeed) return input;
    // As fast as it is, and no faster.
    const top = Math.max(speedOf(p), topSpeed(p, true));
    return { ...input, moveX: p.vel.x / top, moveZ: p.vel.z / top };
  }

  /** The dunk or layup that a run still counts as, a moment after the thumb went up. */
  private liftedFrom(p: PlayerState): ShotKind {
    if (p.ranFor === 'jumper' || p.sinceRanFor === 0 || p.sinceRanFor > FINISH.lifted[p.ranFor]) return 'jumper';
    const d = hoopDistance(p.pos);
    const least = p.ranFor === 'dunk' ? FINISH.dunkSpeed : FINISH.minSpeed;
    if (d > FINISH.dunkFrom || towardHoop(p) < least * FINISH.lifted.speed) return 'jumper';
    // Where the feet leave the ground, as in kindOf.
    const from = set(this.spot, p.pos.x + p.vel.x * FINISH.lastStep, 0, p.pos.z + p.vel.z * FINISH.lastStep);
    const layup = d <= FINISH.range && hasWayToRim(from, 'layup') ? 'layup' : 'jumper';
    if (p.ranFor === 'layup') return layup;
    const room = p.body.dunks && d >= FINISH.dunkMinRange && p.stamina >= FINISH.dunkStamina && !this.wallAhead(p);
    return room && hasWayToRim(p.pos, 'dunk') ? 'dunk' : layup;
  }

  /** The way there decides about the kind of shot. */
  private kindOf(p: PlayerState, meant = false): ShotKind {
    const d = hoopDistance(p.pos);
    const toward = towardHoop(p);
    // The feet leave the ground a moment later, a bit farther on.
    const from = set(this.spot, p.pos.x + p.vel.x * FINISH.lastStep, 0, p.pos.z + p.vel.z * FINISH.lastStep);
    // Once it is going to be a dunk, a short way to the ring needs less of a run.
    const run = FINISH.dunkSpeed * (p.forDunk ? Math.min(1, d / FINISH.dunkMaxRange) : 1);
    if (
      p.body.dunks &&
      toward >= run &&
      d >= FINISH.dunkMinRange &&
      d <= FINISH.dunkMaxRange &&
      p.stamina >= FINISH.dunkStamina &&
      hasWayToRim(from, 'dunk') &&
      !this.wallAhead(p)
    ) {
      return 'dunk';
    }
    if (!p.forDunk && this.finishGives(p.id) !== 'layup') return 'layup';
    // A press for a layup stays one when a crossover has just cost the speed.
    const near = d < 1.2 || (d < FINISH.range && (toward > FINISH.minSpeed || meant));
    return near && hasWayToRim(from, 'layup') ? 'layup' : 'jumper';
  }

  /**
   * The stick decides how to get past a defender who stands in the way: let go for a floater over them, to the side for a
   * euro step around them, and on along the baseline for a reverse layup behind the ring. Otherwise it is a layup.
   */
  private pickFinish(p: PlayerState, input: PlayerInput): Finish {
    const foe = this.players[other(p.id)];
    const d = Math.max(0.01, hoopDistance(p.pos));
    if (p.post > 0.6 && d > HOOK.range[0] && d < HOOK.range[1] && p.pos.z > 0.3) return 'hook';
    if (d > EURO.range[1] + FINISH_MOVES.keep || p.pos.z < 0.05) return 'layup';
    const ux = -p.pos.x / d;
    const uz = -p.pos.z / d;
    const dx = foe.pos.x - p.pos.x;
    const dz = foe.pos.z - p.pos.z;
    const ahead = dx * ux + dz * uz;
    // What the button says already does not go away at the first small change.
    const said = p.finishFor < 0 ? 'layup' : p.finish;
    const more = said === 'layup' ? 0 : FINISH_MOVES.keep;
    const near = Math.hypot(dx, dz) < FINISH_MOVES.sees + more && foe.action !== 'stumble';
    const inWay = near && ahead > FINISH_MOVES.ahead - more && ahead < d + 0.6 && Math.abs(dx * uz - dz * ux) < FINISH_MOVES.aside + more;
    const toward = towardHoop(p);
    const pushed = Math.hypot(input.moveX, input.moveZ);
    if (pushed < 0.2) {
      if (p.heldFor < FINISH_MOVES.letGo) return said;
      return inWay && d > FLOATER.range[0] && d < FLOATER.range[1] && toward > -0.5 && p.sinceRun < FLOATER.within ? 'floater' : 'layup';
    }
    const straight = (input.moveX * ux + input.moveZ * uz) / pushed;
    const along = p.pos.z < REVERSE.slant * d && Math.abs(p.pos.x) > 0.9;
    // From the baseline the ring helps against somebody beside or behind you, not against one who stands on that very way.
    if (along && straight > REVERSE.aim - (said === 'reverse' ? FINISH_MOVES.keepAim : 0)) {
      const off = said === 'reverse' ? FINISH_MOVES.keep : 0;
      const least = REVERSE.minSpeed * (off ? FINISH_MOVES.keepSpeed : 1);
      const stands = ahead > 0.2 && ahead < d + REVERSE.past + 0.4 && Math.abs(dx * uz - dz * ux) < REVERSE.clear - off;
      const covered = near && !stands && ahead > -REVERSE.behind - off;
      return covered && d > REVERSE.range[0] - off && d < REVERSE.range[1] + off && toward > least ? 'reverse' : 'layup';
    }
    const off = said === 'euro' ? FINISH_MOVES.keep : 0;
    const wide = off ? FINISH_MOVES.keepAim : 0;
    const sideways = straight > EURO.aim[0] - wide && straight < EURO.aim[1] + wide;
    const least = EURO.minSpeed * (off ? FINISH_MOVES.keepSpeed : 1);
    if (!sideways || !inWay || d < EURO.range[0] - off || d > EURO.range[1] + off || toward < least) return 'layup';
    const side = input.moveX * -uz + input.moveZ * ux < 0 ? -1 : 1;
    // Down there the steps would end behind the board.
    if (p.pos.z + side * ux * EURO.goes[0] + uz * EURO.goes[1] < EURO.room) return 'layup';
    if (side * (p.vel.x * -uz + p.vel.z * ux) > EURO.across + off * 2) return 'layup';
    p.finishSide = side;
    return 'euro';
  }

  private sayFinish(p: PlayerState, finish: Finish): void {
    const anew = p.finishFor < 0;
    p.finishFor = anew ? 0 : p.finishFor + STEP;
    if (!anew && p.finish === finish) return;
    p.finishFor = 0;
    p.finishWas = anew ? finish : p.finish;
    p.finish = finish;
  }

  /** What a press near the hoop gives: what the button says, or said a moment ago if the thumb did not move since. */
  finishGives(id: PlayerId): Finish {
    const p = this.players[id];
    if (this.ball.owner !== id || p.finishFor < 0) return 'layup';
    // A thumb that was just lifted has moved, however late that is taken for a wish.
    const moved = p.heldFor - (Math.hypot(p.heldX, p.heldZ) < 0.2 ? FINISH_MOVES.letGo : 0) <= p.finishFor + STEP;
    if (p.finishFor >= HAND_MOVES.grace || moved) return p.finish;
    // Nobody goes for a plain layup against a word that has just come up.
    // A floater needs no more speed than is left after the run.
    return p.finishWas === 'layup' || (p.finishWas !== 'floater' && towardHoop(p) < EURO.minSpeed) ? p.finish : p.finishWas;
  }

  /** On a sprint that ends in a dunk, only a step or two too early for it. */
  private almostDunks(p: PlayerState): boolean {
    if (!p.body.dunks) return false;
    const d = hoopDistance(p.pos);
    if (d <= FINISH.dunkMaxRange || d > FINISH.dunkFrom) return false;
    const toward = towardHoop(p);
    if (toward < FINISH.dunkSpeed || p.stamina < FINISH.dunkStamina || this.wallAhead(p)) return false;
    // Along the baseline the board can still come between, by the time the feet leave the ground.
    const t = (d - FINISH.dunkMaxRange) / toward + FINISH.lastStep;
    return hasWayToRim(set(this.spot, p.pos.x + p.vel.x * t, 0, p.pos.z + p.vel.z * t), 'dunk');
  }

  /** A press for a dunk a step or two too early waits on the run, for as long as it can still be one. */
  private runsUp(p: PlayerState, hasBall: boolean): boolean {
    if (hasBall && p.jumpBuffer > 0 && this.almostDunks(p)) {
      p.forDunk = true;
      p.jumpBuffer = CONTROLS.inputBuffer;
      return true;
    }
    if (!p.forDunk) return false;
    if (hasBall) {
      const kind = this.kindOf(p);
      const picksUp = kind !== 'dunk' && hoopDistance(p.pos) > FINISH.lifted.until && p.stamina >= FINISH.dunkStamina;
      if (picksUp && towardHoop(p) > FINISH.minSpeed * FINISH.lifted.speed && !this.wallAhead(p)) {
        p.jumpBuffer = CONTROLS.inputBuffer;
        return true;
      }
      if (kind !== 'jumper') return false;
      // Somebody stepped in, but it is still a way to a layup.
      if (hoopDistance(p.pos) > FINISH.range && towardHoop(p) > FINISH.minSpeed) {
        p.jumpBuffer = CONTROLS.inputBuffer;
        return true;
      }
      if (p.held.shoot) return false;
    }
    // Neither of them any more: the press is forgotten, rather than a jump shot out of the blue.
    p.forDunk = false;
    if (!p.held.shoot) p.jumpBuffer = 0;
    return false;
  }

  private startShot(p: PlayerState, input: PlayerInput): void {
    const kind = this.kindOf(p, p.forFinish);
    const finish = kind === 'layup' && !p.forDunk ? this.finishGives(p.id) : 'layup';
    const toward = towardHoop(p);
    const jumpSpeed = kind === 'dunk' ? p.body.dunkJump : finish === 'floater' ? FLOATER.jumpSpeed * p.body.spring : finish === 'hook' ? HOOK.jumpSpeed * p.body.spring : p.body.jump;
    // From the side, finish with the hand away from the baseline: the other one would hit the glass.
    if (kind !== 'jumper' && finish !== 'hook' && p.pos.z < 1.5) p.ballHand = p.pos.x < 0 ? 1 : -1;
    // A jump shot is learned with one hand, and a floater with the same one.
    else if (kind === 'jumper' || finish === 'floater') p.ballHand = handleOf(p).shoots;
    p.holding = false;
    const bend = kind === 'jumper' ? SHOT.windUp : finish === 'floater' ? FLOATER.bend : finish === 'hook' ? HOOK.bend : FINISH.lastStep;
    let steps = 0;
    let sideX = 0;
    let sideZ = 0;
    if (finish === 'euro') {
      const axis = acrossAxis(p);
      // Not the stick of this very moment: the thumb may be on its way up.
      const side = p.finishSide;
      sideX = axis.x * side;
      sideZ = axis.z * side;
      steps = EURO.steps;
      p.ballHand = side;
      spendStamina(p, EURO.staminaCost);
    } else if (finish === 'reverse') {
      sideX = p.pos.x > 0 ? -1 : 1;
      p.ballHand = p.pos.x > 0 ? 1 : -1;
      const way = Math.hypot(sideX * REVERSE.past - p.pos.x, REVERSE.out - p.pos.z);
      steps = clamp(way / REVERSE.speed - bend - apexTimeOf(jumpSpeed), 0, REVERSE.stepsMax);
    }
    this.setAction(p, 'gather', steps + bend);
    p.shot = {
      kind,
      form: finish === 'layup' ? this.formOf(p, kind, Math.max(0, toward)) : finish,
      outside: false,
      jumpSpeed,
      apexTime: apexTimeOf(jumpSpeed),
      letGo: !input.shoot,
      broken: p.forDunk && kind === 'layup',
      slam: null,
      luck: null,
      bend,
      steps,
      sideX,
      sideZ,
      run: Math.max(0, toward),
      turnFrom: 0,
      turnBy: 0,
      turnAt: 0,
      turnEnd: 0,
    };
    if (kind === 'dunk') this.useTrick(p, p.shot);
    p.forDunk = false;
    beginCarry(this.ball, p, finish === 'euro' ? 0.12 : bend + 0.1);
  }

  /** The same finish for the same situation, whoever is playing. Where more than one fits they take turns. */
  private formOf(p: PlayerState, kind: ShotKind, toward: number): Form {
    if (kind === 'jumper') return 'jumper';
    p.finishes++;
    const foe = this.players[other(p.id)];
    const near = flatDistance(p.pos, foe.pos) < FINISH.closeRange;
    if (kind === 'dunk') {
      const beaten = hoopDistance(foe.pos) > hoopDistance(p.pos) + FINISH.beatenBy;
      if (beaten && toward > FINISH.showSpeed && p.finishes % 2 === 0) return TRICKS.show[(p.finishes / 2) % TRICKS.show.length];
      return p.finishes % 2 === (near ? 1 : 0) ? 'two' : 'one';
    }
    if (toward < FINISH.offBothFeet) return 'power';
    // On the long arm the ball gets under the ring if the way is too short.
    if (hoopDistance(p.pos) < FINISH.rollRange) return 'lay';
    return p.finishes % 3 === 0 ? (near ? 'lay' : 'roll') : near ? 'roll' : 'lay';
  }

  /** The stick after a press for a dunk. A push to the side or back counts even if the thumb is gone again. */
  private readTrick(p: PlayerState, input: PlayerInput): void {
    const pushed = Math.hypot(input.moveX, input.moveZ);
    if (pushed < 0.2) {
      if (p.heldFor >= FINISH_MOVES.letGo) p.trick ??= 'tomahawk';
      return;
    }
    const d = Math.max(0.01, hoopDistance(p.pos));
    const straight = -(input.moveX * p.pos.x + input.moveZ * p.pos.z) / (d * pushed);
    if (straight > TRICKS.side) return;
    p.trick = straight < TRICKS.back ? 'behind' : 'around';
    p.trickSide = input.moveX * p.pos.z - input.moveZ * p.pos.x < 0 ? -1 : 1;
  }

  /** Goes over to the dunk that the stick asks for, and plans the turn that belongs to it. */
  private useTrick(p: PlayerState, shot: ShotAttempt): void {
    const side = p.trick === 'around' ? p.trickSide : -p.ballHand;
    const form = p.trick ?? shot.form;
    const same = form === shot.form && (form !== 'around' || p.trick === null || shot.turnBy === 0 || side * shot.turnBy < 0);
    if (same && (shot.turnEnd > 0 || (form !== 'around' && form !== 'behind'))) return;
    shot.form = form;
    shot.turnFrom = p.facing;
    shot.turnAt = p.action === 'shoot' ? shot.bend + p.actionTime : p.actionTime;
    shot.turnEnd = 0;
    if (form !== 'around' && form !== 'behind') return;
    shot.turnEnd = shot.bend + shot.apexTime * TRICKS.turned;
    // Yaw grows to the left.
    shot.turnBy = -side * Math.PI * (form === 'around' ? 2 : 1) + wrapAngle(yawOf(-p.pos.x, -p.pos.z) - p.facing);
  }

  /** The body in a dunk: at the hoop, or around as planned. */
  private turnInDunk(p: PlayerState, shot: ShotAttempt): void {
    if (shot.turnEnd <= 0) {
      this.faceHoop(p);
      return;
    }
    const time = p.action === 'shoot' ? shot.bend + p.actionTime : p.actionTime;
    const k = clamp01((time - shot.turnAt) / (shot.turnEnd - shot.turnAt));
    const to = wrapAngle(shot.turnFrom + shot.turnBy * easeBoth(k, TRICKS.ease));
    p.turning = wrapAngle(to - p.facing) / STEP;
    p.facing = to;
  }

  /** After a dunk that counts: hands on the ring, the body swings under it. */
  private hangOn(p: PlayerState): void {
    if (p.hang <= 0 || p.pos.y > p.body.hang || p.vel.y > 0) return;
    // Pushed too far away to hold on.
    if (hoopDistance(p.pos) > FINISH.hangReach) {
      p.hang = 0;
      return;
    }
    p.hang = Math.max(0, p.hang - STEP);
    p.pos.y = p.body.hang;
    p.vel.y = 0;
    coast(p, STEP, FINISH.hangBrake);
  }

  /** A defender on their feet who is ahead, and so near the way to the ring that the bodies would meet. */
  private wallAhead(p: PlayerState): boolean {
    const foe = this.players[other(p.id)];
    if (foe.airborne || foe.action === 'stumble') return false;
    const to = finishSpot(p.pos, 'dunk', this.spot);
    const wx = to.x - p.pos.x;
    const wz = to.z - p.pos.z;
    const way = Math.hypot(wx, wz);
    if (way < 0.05) return false;
    const x = foe.pos.x - p.pos.x;
    const z = foe.pos.z - p.pos.z;
    const ahead = (x * wx + z * wz) / way;
    const solid = p.body.radius + foe.body.radius;
    return ahead > 0 && ahead < way + solid && Math.abs(x * wz - z * wx) / way < solid;
  }

  /**
   * A jump at a shooter who is about to let go carries the body to where the ball will be, `left` seconds
   * before the feet leave the ground. Returns false when there is nothing to jump at.
   */
  private leapAtBall(p: PlayerState, input: PlayerInput, left: number): boolean {
    const foe = this.players[other(p.id)];
    const { shot } = foe;
    if (!shot) return false;
    const dx = foe.pos.x - p.pos.x;
    const dz = foe.pos.z - p.pos.z;
    const gap = Math.hypot(dx, dz);
    if (gap > BLOCK.leapRange || Math.abs(wrapAngle(yawOf(dx, dz) - p.facing)) > radians(BLOCK.aside)) return false;
    if (input.moveX * dx + input.moveZ * dz < -0.35 * gap) return false;
    // Where the ball is at the top of their jump.
    const time = Math.max(0.12, shot.apexTime - (foe.action === 'shoot' ? foe.actionTime : foe.actionTime - shot.steps - shot.bend));
    const to = this.spot;
    // Nobody knows where a euro step ends before it does: whoever goes up during the steps goes for the straight way.
    const steps = foe.action === 'gather' && foe.actionTime < shot.steps;
    if (shot.form === 'euro' && steps) {
      const aside = foe.vel.x * shot.sideX + foe.vel.z * shot.sideZ;
      set(to, foe.pos.x + (foe.vel.x - aside * shot.sideX) * 0.3, 0, foe.pos.z + (foe.vel.z - aside * shot.sideZ) * 0.3);
    } else if (shot.kind === 'jumper' || shot.form === 'floater') set(to, foe.pos.x + foe.vel.x * time, 0, foe.pos.z + foe.vel.z * time);
    // Nor that they go on under the ring, until they do.
    else if (shot.form === 'reverse' && foe.pos.x * shot.sideX < -REVERSE.gone) finishSpot(foe.pos, 'layup', to);
    else if (shot.kind === 'layup') bodyGoal(foe, shot, to);
    else set(to, 0, 0, 0);
    if (shot.kind !== 'dunk') {
      const d = Math.max(0.3, Math.hypot(to.x, to.z));
      to.x -= (to.x / d) * 0.27;
      to.z -= (to.z / d) * 0.27;
    }
    const wx = to.x - p.pos.x;
    const wz = to.z - p.pos.z;
    const way = Math.hypot(wx, wz);
    const go = way > 1e-6 ? Math.max(0, way - BLOCK.leapGap * (p.body.arm / BLOCK.arm)) / way / time : 0;
    const x = wx * go - p.vel.x;
    const z = wz * go - p.vel.z;
    const missing = Math.hypot(x, z);
    const most = (BLOCK.leapPush * p.body.start * STEP) / p.actionLength;
    const share = missing > 1e-6 ? Math.min(STEP / left, most / missing) : 0;
    // Nobody jumps faster than they can run.
    const fastest = Math.max(p.body.sprint, speedOf(p));
    p.vel.x += x * share;
    p.vel.z += z * share;
    const over = fastest / Math.max(fastest, speedOf(p));
    p.vel.x *= over;
    p.vel.z *= over;
    return true;
  }

  private stepGather(p: PlayerState, input: PlayerInput): void {
    const { shot } = p;
    if (shot) {
      if (!input.shoot) shot.letGo = true;
      if (shot.kind === 'dunk') {
        this.readTrick(p, input);
        this.useTrick(p, shot);
        this.turnInDunk(p, shot);
      } else if (shot.form === 'reverse') turnToward(p, yawOf(shot.sideX, 0), STEP);
      else if (shot.form === 'hook') this.faceAside(p);
      else this.faceHoop(p);
      if (shot.form === 'euro' && p.actionTime < shot.steps) this.euroStep(p, shot);
      else if (shot.kind === 'jumper') {
        if (shot.letGo) {
          this.startFake(p);
          return;
        }
        const keep = SHOT.carrySpeed ** (STEP / shot.bend);
        p.vel.x *= keep;
        p.vel.z *= keep;
        // The stick no longer steers, so it cannot mean to go over a line either.
        stopAtLines(p, 0, 0, STEP);
      } else if (shot.form === 'floater' && shot.letGo) {
        this.startFake(p);
        return;
      } else {
        this.aimBodyAtRim(p, shot, Math.max(STEP, shot.steps + shot.bend + STEP - p.actionTime));
      }
    } else {
      // The feet are still on the ground, so whoever pulls back can stop the run before the jump.
      if (!this.leapAtBall(p, input, Math.max(STEP, p.actionLength + STEP - p.actionTime))) {
        if (input.moveX * p.vel.x + input.moveZ * p.vel.z < 0) steer(p, input, false, STEP);
        else coast(p, STEP, 9);
      }
      this.faceNaturally(p, this.ball.owner === p.id);
    }
    if (p.actionTime < p.actionLength) return;

    p.airborne = true;
    if (shot) {
      p.vel.y = shot.jumpSpeed;
      shot.outside = isBeyondArc(p.pos.x, p.pos.z);
      if (shot.kind === 'jumper' && isBehindBoard(p.pos)) p.vel.z = Math.min(0, p.vel.z);
      spendStamina(p, shot.kind === 'dunk' ? STAMINA.dunkCost : STAMINA.jumpCost);
      this.setAction(p, 'shoot');
    } else {
      p.vel.y = p.body.jump;
      spendStamina(p, STAMINA.jumpCost);
      this.setAction(p, 'jump');
    }
    this.events.push({ type: 'jump', player: p.id });
  }

  /** One step the wrong way and a long one past the defender, who has a moment to stop going the wrong way. */
  private euroStep(p: PlayerState, shot: ShotAttempt): void {
    const d = Math.max(0.01, hoopDistance(p.pos));
    const first = p.actionTime < EURO.turn;
    if (!first && p.actionTime - STEP < EURO.turn) this.wrongFoot(p, -shot.sideX, -shot.sideZ);
    const aside = first ? -EURO.wrong : EURO.right;
    // Close to the hoop there is nowhere left to go but around.
    const on = (first ? EURO.on[0] : EURO.on[1]) * smooth((d - 0.9) / 0.8);
    p.wantX = shot.sideX * aside - (p.pos.x / d) * on;
    p.wantZ = shot.sideZ * aside - (p.pos.z / d) * on;
    dashInside(p);
    this.goFor(p, p.wantX, p.wantZ, CROSSOVER.ease, EURO.push);
  }

  /**
   * Bends the last step before a layup or a dunk, `left` seconds before the feet leave the ground:
   * by then the body is on its way to the rim, and it gets there at the top of the jump.
   */
  private aimBodyAtRim(p: PlayerState, shot: ShotAttempt, left: number): void {
    if (shot.form === 'floater' || shot.form === 'hook') {
      // Up on the run, and only half of it goes on.
      const carry = shot.form === 'hook' ? HOOK.carry : FLOATER.carry;
      const share = Math.min(carry, FLOATER.carryMax / Math.max(0.1, speedOf(p))) ** (STEP / shot.bend);
      p.vel.x *= share;
      p.vel.z *= share;
      stopAtLines(p, 0, 0, STEP);
      return;
    }
    const to = bodyGoal(p, shot, this.spot);
    // A dunker takes off a bit faster than needed, because the ring brakes the end of the flight.
    const early = shot.kind === 'dunk' ? FINISH.dunkEarly : 1;
    const time = shot.apexTime / early + left / 2;
    let x = (to.x - p.pos.x - (p.vel.x * left) / 2) / time;
    let z = (to.z - p.pos.z - (p.vel.z * left) / 2) / time;
    // Already too close: only a small hop back.
    const most = shot.form === 'reverse' ? REVERSE.speed * 1.1 : hoopDistance(p.pos) < hoopDistance(to) ? 1.4 : clamp(shot.run * 1.12, 3, p.body.sprint);
    const speed = Math.hypot(x, z);
    if (speed > most) {
      x *= most / speed;
      z *= most / speed;
    }
    p.wantX = x;
    p.wantZ = z;
    p.vel.x += ((x - p.vel.x) * STEP) / left;
    p.vel.z += ((z - p.vel.z) * STEP) / left;
  }

  /** Let go a little late, a layup at full speed would come up under the ring: the arm goes up and holds the body back. */
  private stayInFront(p: PlayerState): void {
    const { gap, ease } = FINISH.layupLeast;
    const d = Math.max(0.01, hoopDistance(p.pos));
    const inward = -(p.vel.x * p.pos.x + p.vel.z * p.pos.z) / d;
    const over = Math.min(FINISH.ringGrip * STEP, inward - Math.max(0, d - gap) / ease);
    if (over <= 0 || inward <= 0) return;
    p.vel.x += (p.pos.x / d) * over;
    p.vel.z += (p.pos.z / d) * over;
  }

  /** On the way to a dunk: the reach for the ring slows the flight, so that the body hangs there at the top. */
  private brakeAtRing(p: PlayerState, left: number): void {
    // Somebody shoved in under the ring gets back out, even from a stand.
    const speed = Math.max(speedOf(p), hoopDistance(p.pos) < FINISH.dunkGap ? 1 : 0);
    if (speed < 0.01) return;
    const to = finishSpot(p.pos, 'dunk', this.spot);
    const way = flatDistance(p.pos, to);
    const wanted = Math.min(speed, (FINISH.dunkEarly * way) / Math.max(STEP, left));
    const x = way > 0.01 ? ((to.x - p.pos.x) / way) * wanted : 0;
    const z = way > 0.01 ? ((to.z - p.pos.z) / way) * wanted : 0;
    const change = Math.hypot(x - p.vel.x, z - p.vel.z);
    const share = Math.min(1, (FINISH.ringGrip * STEP) / Math.max(1e-6, change));
    p.vel.x += (x - p.vel.x) * share;
    p.vel.z += (z - p.vel.z) * share;
  }

  private stepShot(p: PlayerState, input: PlayerInput): void {
    const { shot } = p;
    if (!shot) {
      const last = this.ball.shot;
      // Blocked or not: nobody flies on through the net.
      if (last?.kind === 'dunk' && last.shooter === p.id) coast(p, STEP, FINISH.ringGrip);
      return;
    }
    if (!input.shoot) shot.letGo = true;
    const t = p.actionTime;

    if (shot.kind === 'dunk') {
      if (t < TRICKS.until) {
        this.readTrick(p, input);
        this.useTrick(p, shot);
      }
      // Whatever the defender does until the ball goes down counts.
      if (t >= shot.apexTime * 0.5) {
        const { spread } = aimFor('dunk', 0, 0, contestLevel(p, this.players[other(p.id)]));
        shot.luck ??= [this.rng.gauss(), this.rng.gauss()];
        shot.slam = slamPoint(p, shot.luck[0] * spread, shot.luck[1] * spread);
      }
      this.brakeAtRing(p, shot.apexTime - t);
      if (t >= shot.apexTime) this.release(p, 0);
      return;
    }
    if (shot.kind === 'layup' && shot.form !== 'reverse' && shot.form !== 'floater') this.stayInFront(p);

    // Holding on for too long lets the ball go just before landing.
    const last = shot.broken ? shot.apexTime + FINISH.brokenOff : airTimeOf(shot.jumpSpeed) - 0.05;
    const first = shot.broken ? shot.apexTime - FINISH.brokenOff : SHOT.earliestRelease;
    if (t >= first && (shot.letGo || t >= last)) {
      this.release(p, t - shot.apexTime);
    }
  }

  /** The ball leaves the hands. `metInHands` means a defender got to it there first. */
  private release(p: PlayerState, timingError: number, metInHands = false): void {
    const { shot } = p;
    if (!shot) return;
    const { ball } = this;
    const foe = this.players[other(p.id)];
    const contest = contestLevel(p, foe);
    const d = hoopDistance(p.pos);
    const timing = timingOf(timingError, shot.kind, shot.form);

    const flight: ShotFlight = {
      shooter: p.id,
      kind: shot.kind,
      form: shot.form,
      outside: shot.outside,
      timing,
      timingError,
      contest,
      pressure: pressureOf(contest),
      distance: d,
      run: shot.run,
      legal: !this.needsClear,
      touchedRim: false,
      touchedBoard: false,
      touchedFloor: false,
      blocked: false,
    };

    if (metInHands) {
      copy(ball.vel, p.vel);
      set(ball.spin, 0, 0, 0);
    } else if (shot.kind === 'dunk') {
      set(ball.vel, 0, -FINISH.dunkThrow, 0);
      set(ball.spin, 0, 0, 0);
      // Hang on the ring for a moment.
      p.vel.y = Math.min(p.vel.y, 0.4);
    } else {
      copy(ball.vel, shotVelocity(ball.pos, shot.kind, d, timingError, contest, this.rng, shot.form));
      const spin = BALL.backspin * Math.PI * 2 * (shot.kind === 'jumper' ? 1 : 0.4);
      const flat = Math.max(0.05, Math.hypot(ball.pos.x, ball.pos.z));
      set(ball.spin, (ball.pos.z / flat) * spin, 0, (-ball.pos.x / flat) * spin);
    }

    ball.owner = null;
    ball.lastTouch = p.id;
    ball.shot = flight;
    ball.inNet = ball.wasOver = false;
    ball.freeTime = 0;
    p.shot = null;
    p.noGrab = 0.25;
    // Letting go after the whistle is not a shot.
    if (this.phase !== 'live') return;
    if (this.round) {
      this.events.push({ type: 'shot', player: p.id, shot: flight });
      if (this.shooter) this.shooter.thrownAt = this.time;
      else this.countShot(this.round, p, shot, flight);
      return;
    }

    const stats = this.stats[p.id];
    if (flight.outside) stats.outsideTaken++;
    else stats.insideTaken++;
    if (flight.kind === 'layup') stats.layupsTaken++;
    else if (flight.kind === 'dunk') stats.dunksTaken++;
    if (timing === 'perfect' && flight.kind !== 'dunk' && !metInHands) stats.perfectReleases++;
    this.events.push({ type: 'shot', player: p.id, shot: flight });
  }

  /** Their shot in Defense practice, against the thumb on your button. */
  private stepDefense(round: Round, shooter: Shooter): void {
    if (shooter.letsGo(this.time, this.onlyShoot.shoot)) this.countGuard(round, shooter);
    round.closing = shooter.closing(this.time, round.tries.length);
  }

  /** The try is over once nobody can block the ball any more. Whoever has not let go by the time it leaves the hands is late. */
  private watchThrow(shooter: Shooter): void {
    const { ball } = this;
    if (shooter.thrownAt === null) return;
    this.countGuard(this.round!, shooter);
    this.round!.closing = null;
    if (ball.owner === null && ball.shot && !ball.shot.blocked && !ball.shot.touchedRim && ball.vel.y > 0) return;
    this.endPlay(1, Math.max(ROUND.defense.pause, ROUND.afterTry - (this.time - shooter.thrownAt)));
  }

  /** Your push and your Cross in Dribbling practice. The try is over a moment later, once everybody could see who went where. */
  private stepDribbling(round: Round, doll: Doll, stepped: boolean): void {
    const crossed = this.events.some((e) => e.type === 'crossover' && e.player === 0);
    const tried = doll.judge(this.players[0], stepped, crossed);
    round.asks = doll.asks;
    if (tried) this.count(round, tried);
    if (doll.since !== null && doll.since >= ROUND.dribbling.shows) this.endPlay(0, ROUND.dribbling.pause);
  }

  /** The first time you let go is the one that counts. */
  private countGuard(round: Round, shooter: Shooter): void {
    if (shooter.counted || shooter.feetAt === null) return;
    shooter.counted = true;
    const { x, z } = this.players[1].pos;
    const off = this.time - shooter.feetAt;
    const [early, late] = ROUND.defense.good;
    this.count(round, { x, z, off, good: off >= early && off <= late, progress: comeAt(off) });
  }

  private count(round: Round, tried: Try): void {
    round.tries.push(tried);
    this.events.push({ type: 'tried', try: tried });
    if (this.placeFor && round.tries.length < round.total) this.place = this.placeFor(round.tries);
  }

  /** Your own try is over as soon as the ball is away: it falls as it will, and they walk to the next place. */
  private countShot(round: Round, p: PlayerState, shot: ShotAttempt, { timing, timingError }: ShotFlight): void {
    const tried: Try = {
      x: p.pos.x,
      z: p.pos.z,
      off: timingError,
      good: timing === 'perfect',
      progress: 1 + timingError / (shot.bend + shot.apexTime),
    };
    this.count(round, tried);
    this.endPlay(0, ROUND.afterTry);
  }

  /* ---------------------------------------------------------------- */
  /* Crossover and steal                                               */
  /* ---------------------------------------------------------------- */

  private startCrossover(p: PlayerState, input: PlayerInput): void {
    const axis = acrossAxis(p);
    const bodyRight = rightX(p.facing) * axis.x + rightZ(p.facing) * axis.z >= 0 ? 1 : -1;
    const stepped = hasStepped(p, axis);
    const side = cutSide(p, input, axis);

    const toHoop = { x: axis.z, z: -axis.x };
    const onward = Math.max(0, p.vel.x * toHoop.x + p.vel.z * toHoop.z) * CROSSOVER.keepForward;
    const foe = this.players[other(p.id)];
    const gap = flatDistance(p.pos, foe.pos);
    const caught = p.sinceOut < FLAIR.beat && this.phase === 'live' ? caughtBy(foe, gap) : 0;
    if (caught > 0) foe.armsMiss = HANDS_UP.lane.missed;
    const speed = CROSSOVER.speed * p.body.dash * (caught > 0 ? 1 : 1 - HANDS_UP.lane.slow * p.hindered);
    p.dashX = axis.x * side * speed + toHoop.x * onward;
    p.dashZ = axis.z * side * speed + toHoop.z * onward;
    // Out of a full sprint the two add up to more than these legs can run.
    const most = Math.min(1, p.body.sprint / Math.hypot(p.dashX, p.dashZ));
    p.dashX *= most;
    p.dashZ *= most;
    p.ballHand = side * bodyRight > 0 ? 1 : -1;
    p.holding = false;
    p.crossFrom = p.handSide;
    p.cross = keepsHand(p) ? 'front' : this.wayAcross(p);
    p.crosses++;
    p.crossoverCooldown = CROSSOVER.cooldown + CROSSOVER.time;
    spendStamina(p, STAMINA.crossoverCost);
    this.setAction(p, 'crossover', CROSSOVER.time);
    p.stepBack = stepped;
    if (stepped) p.stepRest = FIRST_STEP.rest;
    beginCarry(this.ball, p, 0.07);
    p.sinceOut = Infinity;
    this.events.push({ type: 'crossover', player: p.id, side, caught, fake: stepped });
    if (gap > CROSSOVER.range) return;
    foe.caught = caught;
    foe.bought = stepped ? 0 : null;
    // In practice nobody gets wise to it, so that you can try it again and again.
    if (caught > 0 && !isPractice(this.rules)) foe.wary = Math.min(1, foe.wary + FLAIR.wary);
    foe.cutTime = CROSSOVER.readTime;
    foe.cutX = -axis.x * side;
    foe.cutZ = -axis.z * side;
  }

  /** What the small button says right now to whoever has the ball. */
  handMove(id: PlayerId): HandMove {
    const p = this.players[id];
    return this.ball.owner === id && (p.action === 'free' || isHandMove(p)) ? p.handMove : 'cross';
  }

  /**
   * How near they are to a crossover on the beat that would catch the defender: 1 is now, above 0 the ball is about to come
   * out from between the legs or behind the back.
   */
  beatOf(id: PlayerId): number {
    const p = this.players[id];
    const foe = this.players[other(id)];
    const ready = this.phase === 'live' && this.ball.owner === id && p.action === 'free' && p.crossoverCooldown <= 0;
    if (!ready || this.handMove(id) !== 'cross' || this.pressGives(id) !== 'cross' || caughtBy(foe, flatDistance(p.pos, foe.pos)) <= 0) return 0;
    return p.sinceOut < FLAIR.beat ? 1 : beatAhead(p);
  }

  /** The way the stick is measured against: at a defender who stands between here and the hoop, or else at the hoop. */
  private wayAhead(p: PlayerState): { x: number; z: number; gap: number } {
    const foe = this.players[other(p.id)];
    const d = Math.max(0.01, hoopDistance(p.pos));
    const dx = foe.pos.x - p.pos.x;
    const dz = foe.pos.z - p.pos.z;
    const gap = Math.max(0.01, Math.hypot(dx, dz));
    const inFront = gap < HAND_MOVES.sees && -(dx * p.pos.x + dz * p.pos.z) > 0.3 * gap * d;
    if (inFront) return { x: dx / gap, z: dz / gap, gap };
    return { x: -p.pos.x / d, z: -p.pos.z / d, gap: Infinity };
  }

  /**
   * The stick decides what the small button does. A body that already leans on the defender is a shoulder. A push at
   * somebody who is near is a spin, a push away a step back, and no push at all on the run a hesitation. Everything else
   * is a crossover. What the button says is kept a little longer than it takes to begin.
   */
  private pickMove(p: PlayerState, input: PlayerInput): HandMove {
    if (this.doll) return 'cross';
    const said = p.handMoveFor < 0 ? 'cross' : p.handMove;
    const pushed = Math.hypot(input.moveX, input.moveZ);
    const ahead = this.wayAhead(p);
    const straight = pushed < 0.2 ? 0 : (input.moveX * ahead.x + input.moveZ * ahead.z) / pushed;
    const backs = straight < -(said === 'stepBack' ? STEP_BACK.keepAim : STEP_BACK.aim);
    p.pulls = backs ? p.pulls + STEP : 0;
    if (backs) p.leans = false;
    const spins = said === 'spin' && straight > SPIN.keepAim;
    const promised = spins && p.handMoveFor < SPIN.promise;
    if (p.leans && !promised) return 'shoulder';
    if (pushed < 0.2) return p.sinceRun < HESITATION.within && !hasStepped(p) ? 'hesitation' : 'cross';
    if (ahead.gap < SPIN.range + (spins ? SPIN.keep : 0) && (spins || straight > SPIN.aim) && !this.players[other(p.id)].airborne) return 'spin';
    if (backs && p.pulls < STEP_BACK.within && !p.backTurned) return 'stepBack';
    return 'cross';
  }

  private sayMove(p: PlayerState, move: HandMove): void {
    const anew = p.handMoveFor < 0;
    p.handMoveFor = anew ? 0 : p.handMoveFor + STEP;
    p.sinceWas = anew ? Infinity : p.sinceWas + STEP;
    if (!anew && p.handMove === move) return;
    // A word stays until it can be read and answered, unless the thumb asks for something else or it has become impossible.
    // On its way from one side to the other a thumb passes words that nobody meant and nobody could read. A shoulder waits only a little.
    const asked = (move === 'shoulder' && p.handMoveFor >= HAND_MOVES.gives) || (p.heldFor < HAND_MOVES.answer && (move !== 'cross' || p.handMoveFor < HAND_MOVES.readable));
    if (!anew && !asked && p.handMoveFor < HAND_MOVES.stays && this.canStill(p, p.handMove)) return;
    if (!anew && p.handMoveFor >= HAND_MOVES.readable) {
      p.handMoveWas = p.handMove;
      p.sinceWas = 0;
    }
    p.handMoveFor = 0;
    p.handMove = move;
  }

  /** What the button said a moment ago would still make sense now. */
  private canStill(p: PlayerState, move: HandMove): boolean {
    const foe = this.players[other(p.id)];
    const gap = flatDistance(p.pos, foe.pos);
    if (move === 'shoulder') return !foe.airborne && gap < SHOULDER.late + girth(p.body, foe.body) && p.shoulderCooldown <= 0;
    const ahead = this.wayAhead(p);
    const pushed = Math.hypot(p.heldX, p.heldZ);
    const straight = pushed < 0.2 ? 0 : (p.heldX * ahead.x + p.heldZ * ahead.z) / pushed;
    if (move === 'spin') return !foe.airborne && gap < SPIN.range + SPIN.keep + SPIN.late && straight > -0.3;
    // Without a push, or not at all.
    if (move === 'hesitation') return pushed < 0.2;
    return move !== 'stepBack' || straight < 0.3;
  }

  /** What a press does right now. That is what the button says, or what you could read there a moment ago if the thumb did not move since. */
  pressGives(id: PlayerId): HandMove {
    const p = this.players[id];
    const now = this.handMove(id);
    if (p.sinceWas >= HAND_MOVES.grace || p.heldFor <= p.sinceWas + STEP) return now;
    return this.canStill(p, p.handMoveWas) ? p.handMoveWas : now;
  }

  private startMove(p: PlayerState, input: PlayerInput): void {
    const move = this.pressGives(p.id);
    if (move === 'shoulder') this.startShoulder(p);
    else if (move === 'cross') this.startCrossover(p, input);
    else {
      // On the way to the other hand, but not out of this one yet: then it stays here.
      if (canSwitch(p) && p.handSide * p.ballHand < 0) p.ballHand = p.ballHand > 0 ? -1 : 1;
      const left = bounceLeft(p, move !== 'hesitation');
      p.holding = false;
      // On its way across, the ball goes on the way it has begun.
      if (p.handSide * p.ballHand > 0.95) p.cross = 'front';
      if (move === 'spin') this.startSpin(p, input);
      else if (move === 'stepBack') this.startStepBack(p, input);
      else this.startHesitation(p);
      goOn(this.ball, p, left);
      p.crossoverCooldown = p.actionLength + HAND_MOVES.cooldown;
      this.events.push({ type: 'move', player: p.id, move });
    }
  }

  /** A defender near enough has a moment to stop going the way that is wrong now. */
  private wrongFoot(p: PlayerState, x: number, z: number): void {
    const foe = this.players[other(p.id)];
    if (flatDistance(p.pos, foe.pos) > CROSSOVER.range) return;
    foe.caught = 0;
    foe.bought = null;
    foe.cutTime = CROSSOVER.readTime;
    foe.cutX = x;
    foe.cutZ = z;
  }

  private startSpin(p: PlayerState, input: PlayerInput): void {
    const { x, z } = this.wayAhead(p);
    const aside = (input.moveZ * x - input.moveX * z) / Math.max(0.2, Math.hypot(input.moveX, input.moveZ));
    // Without a wish it goes the natural way, away from the ball.
    let side = Math.abs(aside) > SPIN.choose ? aside : -p.ballHand;
    // Nobody spins out of bounds.
    if (Math.abs(p.pos.x) > COURT.halfWidth - 1.6 && -z * side * p.pos.x > 0) side = -side;
    p.spinSide = side > 0 ? 1 : -1;
    p.spinFrom = p.facing;
    const home = wrapAngle(yawOf(-p.pos.x, -p.pos.z) - p.facing);
    p.spinBy = p.post > 0 ? wayRound(p.spinSide, home) : p.spinSide * Math.PI * 2 + home;
    p.dashX = x;
    p.dashZ = z;
    // The hand away from the defender pulls the ball around.
    p.spinCross = p.ballHand === p.spinSide;
    if (p.spinCross) p.ballHand = p.spinSide > 0 ? -1 : 1;
    spendStamina(p, STAMINA.spinCost);
    this.setAction(p, 'spin', SPIN.time);
    if (p.spinCross) p.cross = 'front';
    this.wrongFoot(p, z * p.spinSide, -x * p.spinSide);
  }

  private stepSpin(p: PlayerState, hasBall: boolean): void {
    const t = p.actionTime / p.actionLength;
    if (!hasBall || t >= 1) {
      p.turning = 0;
      this.setAction(p, 'free');
      return;
    }
    const angle = radians(lerp(SPIN.wide, SPIN.past, smooth((t - 0.15) / 0.6)));
    const on = Math.cos(angle) * SPIN.speed * p.body.dash;
    const aside = Math.sin(angle) * SPIN.speed * p.body.dash * p.spinSide;
    p.wantX = p.dashX * on - p.dashZ * aside;
    p.wantZ = p.dashZ * on + p.dashX * aside;
    dashInside(p);
    this.goFor(p, p.wantX, p.wantZ, CROSSOVER.ease, CROSSOVER.push);
    if (t >= spinPulls(p) && p.ballHand !== p.spinSide) p.ballHand = p.spinSide;
    // Past them on the right the body turns to the left, so that the back is always between them and the ball.
    // On the way the hoop comes to be somewhere else.
    const home = wrapAngle(yawOf(-p.pos.x, -p.pos.z) - p.spinFrom - p.spinBy);
    const before = p.facing;
    p.facing = wrapAngle(p.spinFrom + (p.spinBy + home) * smooth(t));
    p.turning = wrapAngle(p.facing - before) / STEP;
  }

  private startStepBack(p: PlayerState, input: PlayerInput): void {
    const { x, z } = this.wayAhead(p);
    const pushed = Math.hypot(input.moveX, input.moveZ);
    // The thumb may be somewhere else by now: then it is straight away from them.
    const pulls = pushed > 0.2 && input.moveX * x + input.moveZ * z < 0;
    p.dashX = pulls ? input.moveX / pushed : -x;
    p.dashZ = pulls ? input.moveZ / pushed : -z;
    spendStamina(p, STAMINA.stepBackCost);
    this.setAction(p, 'stepBack', STEP_BACK.time);
    this.wrongFoot(p, -p.dashX, -p.dashZ);
  }

  private stepStepBack(p: PlayerState, input: PlayerInput, hasBall: boolean): void {
    const speed = p.actionTime > STEP_BACK.plant && p.actionTime < STEP_BACK.lands ? STEP_BACK.speed * p.body.dash : 0;
    p.wantX = p.dashX * speed;
    p.wantZ = p.dashZ * speed;
    dashInside(p);
    this.goFor(p, p.wantX, p.wantZ, CROSSOVER.ease, CROSSOVER.push);
    // The eyes stay on the ring.
    p.awayRun = 0;
    this.faceHoop(p);
    if (hasBall && p.actionTime >= STEP_BACK.shoots && this.pullsUp(p, input)) return;
    if (!hasBall || p.actionTime >= p.actionLength) this.setAction(p, 'free');
  }

  /** A press of the big button waits for the feet and then goes straight from the move into the shot. */
  private pullsUp(p: PlayerState, input: PlayerInput): boolean {
    if (p.jumpBuffer <= 0 || this.phase !== 'live') return false;
    p.jumpBuffer = 0;
    this.setAction(p, 'free');
    this.startShot(p, input);
    return true;
  }

  private startHesitation(p: PlayerState): void {
    const { x, z } = this.wayAhead(p);
    const speed = Math.max(speedOf(p), HESITATION.from);
    const way = speedOf(p) > 0.5 ? { x: p.vel.x / speedOf(p), z: p.vel.z / speedOf(p) } : { x, z };
    p.dashX = way.x * speed;
    p.dashZ = way.z * speed;
    spendStamina(p, STAMINA.hesitationCost);
    this.setAction(p, 'hesitation', HESITATION.most);
  }

  private stepHesitation(p: PlayerState, input: PlayerInput, hasBall: boolean): void {
    p.wantX = p.dashX * HESITATION.keeps;
    p.wantZ = p.dashZ * HESITATION.keeps;
    dashInside(p);
    this.goFor(p, p.wantX, p.wantZ, CROSSOVER.ease / 2, CROSSOVER.push / 2);
    this.faceNaturally(p, hasBall);
    if (hasBall && p.actionTime >= HESITATION.least && this.pullsUp(p, input)) return;
    const goes = p.actionTime >= HESITATION.least && Math.hypot(input.moveX, input.moveZ) > 0.3;
    if (hasBall && !goes && p.actionTime < p.actionLength) return;
    this.setAction(p, 'free');
    p.crossoverCooldown = HAND_MOVES.cooldown;
    // Perhaps in the middle of a bounce.
    if (hasBall) carryOn(this.ball, p);
    if (!hasBall || !goes) return;
    // Whoever comes closer because the dribbler seemed to stop is going the wrong way now.
    const { x, z } = this.wayAhead(p);
    p.burst = HESITATION.burst;
    this.wrongFoot(p, -x, -z);
  }

  /** Whatever keeps the ball away from a defender who is close. Everyone else may show what they can do. */
  private wayAcross(p: PlayerState): Cross {
    if (flatDistance(p.pos, this.players[other(p.id)].pos) < CROSSOVER.closeRange) {
      return closeWay(p);
    }
    return WAYS_ACROSS[p.crosses % WAYS_ACROSS.length];
  }

  /** The step was a fake. Whoever goes along with it now has heavy legs on the way back, until the time to read it is over. */
  private goesAlong(p: PlayerState, before: number): void {
    const now = boughtBy(p, flatDistance(p.pos, this.players[other(p.id)].pos));
    if (now <= before) return;
    p.bought = now;
    p.caught = Math.max(p.caught, now);
    // In practice nobody gets wise to it, as with a crossover on the beat.
    if (!isPractice(this.rules)) p.wary = Math.min(1, p.wary + FLAIR.wary * (now - before));
    if (now < FIRST_STEP.fell) return;
    // Their arms are on the wrong side as well.
    p.armsMiss = Math.max(p.armsMiss, p.cutTime);
    if (before < FIRST_STEP.fell) this.events.push({ type: 'fooled', player: p.id });
  }

  /** A moment after the dribbler cut back: a defender who still runs the old way trips over their own feet. */
  private checkBalance(p: PlayerState, input: PlayerInput): void {
    if (this.phase !== 'live' || p.action !== 'free') return;
    if (input.moveX * p.cutX + input.moveZ * p.cutZ < 0.3) return;
    const lean = p.vel.x * p.cutX + p.vel.z * p.cutZ;
    // The more of them there is, the longer it takes to catch.
    const length = Math.min(CROSSOVER.stumbleMax, ((lean - CROSSOVER.leanFrom) * CROSSOVER.stumblePerLean) / Math.sqrt(p.body.stop));
    if (length >= CROSSOVER.stumbleMin) this.stumble(p, length, 'crossover');
  }

  /** Let go of the button before the jump: it only looked like a shot. */
  private startFake(p: PlayerState): void {
    p.shot = null;
    this.setAction(p, 'fake', SHOT.fakeTime);
    p.fakedAt = this.time;
    beginCarry(this.ball, p, 0.1);
    this.events.push({ type: 'fake', player: p.id });
  }

  private endFake(p: PlayerState): void {
    this.setAction(p, 'free');
    if (this.ball.owner === p.id) beginCarry(this.ball, p, 0.12);
  }

  /** The body is on the defender and the stick pushes into them: the small button is a shoulder now, no crossover. */
  private leansOn(p: PlayerState): boolean {
    const foe = this.players[other(p.id)];
    if (p.holding || foe.airborne || p.shoulderCooldown > 0 || p.post > 0) return false;
    const dx = foe.pos.x - p.pos.x;
    const dz = foe.pos.z - p.pos.z;
    const gap = Math.hypot(dx, dz);
    const pushed = Math.hypot(p.wantX, p.wantZ);
    // Once it is a shoulder it stays one for longer, so that a small step to the side does not change the button under your thumb.
    const { range, aim } = p.leans ? SHOULDER.keep : SHOULDER;
    if (gap > range + girth(p.body, foe.body) || pushed < 1.5) return false;
    return p.wantX * dx + p.wantZ * dz > aim * pushed * gap;
  }

  /** Notices whether the small button is a shoulder. It keeps its word for as long as a thumb needs to answer it. */
  private lean(p: PlayerState, hasBall: boolean): void {
    const now = hasBall && this.leansOn(p);
    if (now && !p.leans) p.leanHold = SHOULDER.keep.time;
    else p.leanHold = Math.max(0, p.leanHold - STEP);
    const foe = this.players[other(p.id)];
    const near = !foe.airborne && flatDistance(p.pos, foe.pos) < SHOULDER.keep.range + girth(p.body, foe.body);
    p.leans = now || (hasBall && p.leans && near && p.leanHold > 0);
  }

  /** A press of the small button would be a shoulder right now. */
  shoulderAhead(id: PlayerId): boolean {
    const p = this.players[id];
    return this.phase === 'live' && this.ball.owner === id && p.action === 'free' && this.pressGives(id) === 'shoulder';
  }

  private startShoulder(p: PlayerState): void {
    const foe = this.players[other(p.id)];
    const gap = Math.max(0.01, flatDistance(p.pos, foe.pos));
    p.dashX = (foe.pos.x - p.pos.x) / gap;
    p.dashZ = (foe.pos.z - p.pos.z) / gap;
    p.shoulderCooldown = SHOULDER.cooldown;
    p.crossoverCooldown = SHOULDER.time + SHOULDER.recover;
    p.leans = false;
    spendStamina(p, STAMINA.shoulderCost);
    this.setAction(p, 'shoulder', SHOULDER.time);
  }

  private stepShoulder(p: PlayerState): void {
    if (this.ball.owner !== p.id) {
      this.setAction(p, 'free');
      return;
    }
    const speed = p.actionTime < SHOULDER.lands ? SHOULDER.speed : SHOULDER.after;
    p.wantX = p.dashX * speed;
    p.wantZ = p.dashZ * speed;
    dashInside(p);
    this.goFor(p, p.wantX, p.wantZ, CROSSOVER.ease, CROSSOVER.push / 2);
    if (p.actionTime >= SHOULDER.lands && p.actionTime < SHOULDER.lands + STEP) this.landShoulder(p);
    if (p.action === 'shoulder' && p.actionTime >= p.actionLength) this.setAction(p, 'free');
  }

  private landShoulder(p: PlayerState): void {
    const foe = this.players[other(p.id)];
    if (foe.airborne || flatDistance(p.pos, foe.pos) > SHOULDER.keep.range + girth(p.body, foe.body)) return;
    const away = Math.abs(wrapAngle(yawOf(-p.dashX, -p.dashZ) - foe.facing));
    const held = foe.setFor >= SHOULDER.setAfter && away < radians(SHOULDER.setFacing);
    this.events.push({ type: 'shoulder', player: p.id, held });
    p.touched = foe.touched = CONTACT_TIME;
    const shove = shoveOf(p.body, foe.body);
    const push = held ? SHOULDER.setPush * shove ** SHOULDER.setWeight : SHOULDER.push * shove;
    const already = foe.vel.x * p.dashX + foe.vel.z * p.dashZ;
    foe.vel.x += p.dashX * Math.max(0, push - already);
    foe.vel.z += p.dashZ * Math.max(0, push - already);
    if (held) {
      // Like running into a wall.
      p.vel.x = (-p.dashX * SHOULDER.bounce) / shove;
      p.vel.z = (-p.dashZ * SHOULDER.bounce) / shove;
      p.bumped = MOVE.bumpTime;
      this.setAction(p, 'free');
    } else {
      // Somebody who is already off balance stays so for at least as long as before.
      const left = foe.action === 'stumble' ? foe.actionLength - foe.actionTime : 0;
      this.stumble(foe, Math.max(SHOULDER.stagger * shove, left), 'shoulder');
    }
  }

  private stumble(p: PlayerState, length: number, cause: 'reach' | 'crossover' | 'shoulder' | 'chair'): void {
    this.setAction(p, 'stumble', length);
    this.events.push({ type: 'stumble', player: p.id, cause, length });
  }

  /**
   * A move with a speed of its own, whatever the stick says: the body covers the share `ease` of
   * what is missing per second, but the legs push at most `most` hard.
   */
  private goFor(p: PlayerState, x: number, z: number, ease: number, most = Infinity): void {
    p.wantX = x;
    p.wantZ = z;
    const missing = Math.hypot(x - p.vel.x, z - p.vel.z);
    const pull = Math.min(1, ease * STEP, (most * p.body.start * STEP) / Math.max(1e-6, missing));
    p.vel.x += (x - p.vel.x) * pull;
    p.vel.z += (z - p.vel.z) * pull;
  }

  /** There is a dribble to reach for: not a ball in both hands, and not one on its way into a shot. */
  private canBeRobbed(p: PlayerState): boolean {
    return this.ball.owner !== p.id || (!p.holding && !p.airborne && p.shot === null && p.action !== 'fake');
  }

  private startSteal(p: PlayerState): void {
    const { ball } = this;
    this.gotNear = this.touched = false;
    this.missed = 'far';
    const dx = ball.pos.x - p.pos.x;
    const dz = ball.pos.z - p.pos.z;
    const d = Math.max(0.01, Math.hypot(dx, dz));
    p.dashX = dx / d;
    p.dashZ = dz / d;
    p.stealCooldown = STEAL.activeTo + (STEAL.missStumble + STEAL.cooldown) / p.body.hands;
    spendStamina(p, STAMINA.stealCost);
    this.setAction(p, 'steal', STEAL.activeTo);
    this.events.push({ type: 'reach', player: p.id });
  }

  private stepSteal(p: PlayerState): void {
    const { ball } = this;
    // A short lunge toward where the ball was when the key went down.
    this.goFor(p, p.dashX * STEAL.lunge, p.dashZ * STEAL.lunge, 16);
    turnToward(p, yawOf(p.dashX, p.dashZ), STEP);

    const foe = this.players[other(p.id)];
    if (this.touched) {
      // The arm goes all the way to where the ball was before they pull it back.
      if (p.actionTime >= p.actionLength) this.stumble(p, STEAL.nearStumble / p.body.hands, 'reach');
      return;
    }
    const stops = p.actionTime < STEAL.activeFrom ? 'far' : this.keepsFromBall(p);
    if (stops === null) {
      if (!this.rng.chance(holdsOn(foe, p))) {
        this.winSteal(p);
        return;
      }
      this.events.push({ type: 'touch', player: p.id });
      // The bounce shows it: the ball gets knocked aside, and the dribbler has to bring it back.
      stopPlaying(foe);
      ball.strayVel.x -= p.dashX * STEAL.touchKnock;
      ball.strayVel.z -= p.dashZ * STEAL.touchKnock;
      foe.alert = STEAL.alert;
      this.touched = true;
      p.actionLength = p.actionTime + STEAL.touchTime;
      return;
    }
    if (stops !== 'far') this.missed = stops;
    if (flatDistance(p.pos, ball.pos) < p.body.poke) this.gotNear = true;
    if (p.actionTime < STEAL.activeTo) return;
    if (ball.owner !== foe.id) {
      this.setAction(p, 'free');
      return;
    }
    this.events.push({ type: 'miss', player: p.id, why: this.missed === 'far' || foe.alert <= 0 ? this.missed : 'ready' });
    if (this.gotNear) foe.alert = STEAL.alert;
    this.stumble(p, (this.gotNear ? STEAL.nearStumble : STEAL.missStumble) / p.body.hands, 'reach');
  }

  /** Geometry only: null if the ball is out of the hand, in front, in reach and not behind the dribbler. Otherwise what is wrong. */
  private keepsFromBall(p: PlayerState): Missed | null {
    const { ball } = this;
    const foe = this.players[other(p.id)];
    if (ball.owner !== foe.id) return 'hand';
    const dx = ball.pos.x - p.pos.x;
    const dz = ball.pos.z - p.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > p.body.poke) return 'far';
    const angle = Math.abs(wrapAngle(yawOf(dx, dz) - p.facing));
    if (d > 0.2 && angle > radians(STEAL.halfAngle)) return 'far';
    if (isShielded(p.pos, ball.pos, foe.pos, foe.cover, foe.body.radius)) return 'body';
    if (foe.action !== 'free' && foe.action !== 'shoulder' && !foe.sits && !isHandMove(foe)) return 'hand';
    return exposure(foe) < looseFrom(foe) / p.body.snatch ? 'hand' : null;
  }

  private winSteal(p: PlayerState): void {
    const { ball } = this;
    const victim = this.players[other(p.id)];
    victim.noGrab = REBOUND.fumbleTime;
    // How fast the dribbler came at the thief, or ran away from them, with their back to them.
    const gap = Math.max(0.01, flatDistance(p.pos, victim.pos));
    const comes = (victim.vel.x * (p.pos.x - victim.pos.x) + victim.vel.z * (p.pos.z - victim.pos.z)) / gap;
    const run = comes > STEAL.fast ? 'fast' : comes < -STEAL.fast && Math.abs(wrapAngle(yawOf(p.pos.x - victim.pos.x, p.pos.z - victim.pos.z) - victim.facing)) > Math.PI / 2 ? 'behind' : null;
    const left = victim.idle > STEAL.idle[0] ? 'idle' : victim.winded ? 'winded' : isHandMove(victim) ? 'move' : run;
    stopPlaying(victim);
    this.events.push({ type: 'steal', player: p.id, left });
    this.setAction(p, 'free');
    if (this.rng.chance(STEAL.cleanChance)) {
      this.takeBall(p, true);
      return;
    }
    // Knocked loose past the thief.
    p.noGrab = STEAL.pokeTime;
    ball.owner = null;
    ball.shot = null;
    ball.freeTime = 0;
    ball.lastTouch = p.id;
    const swing = this.rng.range(-0.9, 0.9);
    const c = Math.cos(swing);
    const s = Math.sin(swing);
    const speed = this.rng.range(...STEAL.pokeSpeed);
    set(
      ball.vel,
      -(p.dashX * c - p.dashZ * s) * speed,
      this.rng.range(...STEAL.pokeUp),
      -(p.dashX * s + p.dashZ * c) * speed,
    );
    set(ball.spin, 0, 0, 0);
  }

  /* ---------------------------------------------------------------- */
  /* Ball                                                              */
  /* ---------------------------------------------------------------- */

  private carry(p: PlayerState): void {
    const { ball } = this;
    const low = isHandMove(p);
    const settled = ball.carryTime >= ball.carryLength || low;
    p.foeAt = flatDistance(p.pos, this.players[other(p.id)].pos);
    if (!isDribbling(p)) {
      // In both hands: the next dribble starts in the right one, not on its way there.
      p.dribblePhase = 0;
      p.handSide = p.ballHand;
      p.cross = 'front';
      p.landed = 0;
      stopPlaying(p);
    } else if (settled && dribble(p, STEP)) {
      p.landed = Math.max(0, -ball.vel.y);
      this.events.push({ type: 'dribble', player: p.id, x: ball.pos.x, z: ball.pos.z, low });
      if (p.action === 'free') {
        if (comesOut(p)) p.sinceOut = 0;
        if (this.phase === 'live') planBounce(p, p.foeAt, this.whims);
      }
    }
    if (p.action !== 'free') stopPlaying(p);
    carryBall(ball, p, STEP);
  }

  private stepBall(): void {
    const { ball } = this;
    if (ball.owner !== null) {
      const p = this.players[ball.owner];
      if (this.prize?.stage === 'show') {
        this.showPrize(this.prize, p);
        return;
      }
      this.carry(p);
      this.tryBlock();
      return;
    }
    ball.freeTime += STEP;
    if (this.prize?.kicked) {
      stepKicked(ball, STEP);
      return;
    }
    stepLooseBall(ball, STEP, this.listener);
    this.unstick();
    if (this.phase !== 'live') {
      if (!ball.inNet) for (const p of this.players) hitBody(ball, p.pos, p.body.size);
      return;
    }
    this.tryBlock();
    this.tryGrab();
  }

  /** A ball wedged on the ring gets a small push, so play never stops there. */
  private unstick(): void {
    const { ball } = this;
    const still = ball.pos.y > 1 && Math.hypot(ball.vel.x, ball.vel.y, ball.vel.z) < 0.25;
    ball.stillTime = still ? ball.stillTime + STEP : 0;
    if (ball.stillTime < STUCK_TIME) return;
    ball.stillTime = 0;
    ball.vel.x += this.rng.range(-0.9, 0.9);
    ball.vel.y += 1.6;
    ball.vel.z += 1.1;
  }

  private onBallContact(surface: Surface, speed: number): void {
    const { ball } = this;
    const { pos, shot } = ball;
    if (speed > 0.35) {
      this.events.push({ type: 'bounce', surface, speed, x: pos.x, y: pos.y, z: pos.z });
    }
    if (shot) {
      if (surface === 'rim') shot.touchedRim = true;
      else if (surface === 'board') shot.touchedBoard = true;
      else if (surface === 'floor') shot.touchedFloor = true;
    }
    if (
      this.phase === 'live' &&
      (surface === 'floor' || surface === 'fence') &&
      !isInBounds(pos.x, pos.z)
    ) {
      this.violation('outOfBounds', ball.lastTouch);
    }
  }

  private onThroughRing(): void {
    const { ball } = this;
    const { shot } = ball;
    this.events.push({ type: 'net', speed: Math.abs(ball.vel.y) });
    if (this.phase !== 'live' || !shot) return;
    if (!shot.legal) {
      this.violation('notCleared', shot.shooter);
      return;
    }
    const { shooter, outside } = shot;
    const points = outside ? this.rules.outside : this.rules.inside;
    this.score[shooter] += points;
    const stats = this.stats[shooter];
    stats.points += points;
    if (outside) stats.outsideMade++;
    else stats.insideMade++;
    if (shot.kind === 'layup') stats.layupsMade++;
    else if (shot.kind === 'dunk') {
      stats.dunks++;
      const p = this.players[shooter];
      if (p.pos.y > p.body.hang) p.hang = lerp(...FINISH.hangTime, clamp01((shot.run - FINISH.dunkSpeed) / (p.body.sprint - FINISH.dunkSpeed)));
    }
    this.events.push({
      type: 'score',
      player: shooter,
      points,
      shot,
      clean: !shot.touchedRim && !shot.touchedBoard,
    });
    const { target } = this.rules;
    if (this.overtime || (target !== null && this.score[shooter] >= target)) this.winner = shooter;
    this.endPlay(other(shooter), RULES.afterScore, true);
  }

  /** A jumping defender's hand meets the ball, in the shooter's hands or on its way up. */
  private tryBlock(): void {
    if (this.phase !== 'live') return;
    const { ball } = this;
    let shooterId: PlayerId;
    if (ball.owner !== null) {
      const p = this.players[ball.owner];
      if (p.action !== 'shoot' || !p.shot) return;
      shooterId = p.id;
    } else {
      const { shot } = ball;
      if (!shot || shot.blocked || shot.touchedRim || shot.touchedBoard || shot.touchedFloor) return;
      // Only on the way up: no swatting a shot that is dropping toward the hoop.
      if (ball.vel.y <= 0) return;
      shooterId = shot.shooter;
    }
    const blocker = this.players[other(shooterId)];
    if (!blocker.airborne || blocker.action !== 'jump' || blocker.bit) return;
    if (ball.owner !== null && ball.pos.y - this.players[shooterId].pos.y < BLOCK.fromHeight * this.players[shooterId].body.size) return;
    const hand = blockingHand(blocker, ball.pos, this.hand);
    const dx = ball.pos.x - hand.x;
    const dy = ball.pos.y - hand.y;
    const dz = ball.pos.z - hand.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > BALL.radius + BLOCK.handRadius || netBetween(blocker, ball.pos)) return;

    const shooter = this.players[shooterId];
    // The shooter's own body keeps the ball away from a hand behind it.
    if (ball.owner !== null && bodyBetween(blocker, ball.pos, shooter)) return;
    // Met the ball in the shooter's hands: it still counts as a shot taken.
    if (ball.owner !== null) this.release(shooter, 0, true);
    const { shot } = ball;
    if (shot) shot.blocked = true;
    const nx = d > 1e-4 ? dx / d : 0;
    const ny = d > 1e-4 ? dy / d : 0;
    const nz = d > 1e-4 ? dz / d : 1;
    const into = Math.min(
      0,
      (ball.vel.x - blocker.vel.x) * nx +
        (ball.vel.y - blocker.vel.y) * ny +
        (ball.vel.z - blocker.vel.z) * nz,
    );
    ball.vel.x -= 1.35 * into * nx;
    ball.vel.y -= 1.35 * into * ny;
    ball.vel.z -= 1.35 * into * nz;
    // Away from the hand, but nobody knows exactly where to: past both bodies, and if it works out, not over a line.
    ball.vel.y = Math.min(ball.vel.y, this.rng.range(0.2, 1.6));
    const fall = (ball.vel.y + Math.sqrt(ball.vel.y ** 2 + 2 * SIM.gravity * ball.pos.y)) / SIM.gravity;
    const { x: vx, z: vz } = ball.vel;
    for (let i = 1; i < 20; i++) {
      const way = blocker.facing + this.rng.range(...BLOCK.aim) * (this.rng.chance(0.5) ? 1 : -1);
      const swat = this.rng.range(...BLOCK.swat);
      ball.vel.x = vx * 0.35 + forwardX(way) * swat;
      ball.vel.z = vz * 0.35 + forwardZ(way) * swat;
      const goesOut = !isInBounds(ball.pos.x + ball.vel.x * fall, ball.pos.z + ball.vel.z * fall);
      if (!this.fliesThrough(shooter) && !this.fliesThrough(blocker) && !(goesOut && i < BLOCK.tries)) break;
    }
    // The slap makes it tumble the way it flies.
    set(ball.spin, ball.vel.z / BALL.radius / 2, 0, -ball.vel.x / BALL.radius / 2);
    ball.lastTouch = blocker.id;
    ball.freeTime = 0;
    shooter.noGrab = BLOCK.recover;
    blocker.noGrab = BLOCK.follow;
    this.stats[blocker.id].blocks++;
    this.events.push({
      type: 'block',
      player: blocker.id,
      x: ball.pos.x,
      y: ball.pos.y,
      z: ball.pos.z,
    });
  }

  /** Would the ball, as it flies now, go through this player's head or chest? */
  private fliesThrough(p: PlayerState): boolean {
    const { pos, vel } = this.ball;
    for (let t = 0.04; t < 0.8; t += 0.04) {
      const drop = (SIM.gravity * t * t) / 2;
      const feet = Math.max(0, p.pos.y + p.vel.y * t - drop);
      const height = pos.y + vel.y * t - drop - feet;
      if (height < 0) return false;
      const dx = pos.x - p.pos.x + (vel.x - p.vel.x) * t;
      const dz = pos.z - p.pos.z + (vel.z - p.vel.z) * t;
      if (height < p.body.height + BALL.radius && Math.hypot(dx, dz) < 2 * BALL.radius) return true;
    }
    return false;
  }

  /** A shot can be caught once it has hit something, or has dropped below the ring. */
  private canCatch(id: PlayerId): boolean {
    const { shot } = this.ball;
    if (!shot) return true;
    if (shot.touchedRim || shot.touchedBoard || shot.touchedFloor || shot.blocked) return true;
    return id !== shot.shooter && this.ball.vel.y < 0 && this.ball.pos.y < 2.7;
  }

  private tryGrab(): void {
    const { ball } = this;
    if (ball.inNet || isOverRing(ball.pos.x, ball.pos.y, ball.pos.z)) return;
    let best: PlayerState | null = null;
    let bestGap = Infinity;
    for (const p of this.players) {
      if (p.noGrab > 0 || p.action === 'stumble') continue;
      if (!this.canCatch(p.id)) continue;
      const above = ball.pos.y - p.pos.y;
      if (above > (p.action === 'gather' ? p.body.scoop : p.body.reach) || above < 0) continue;
      const reach = p.airborne ? p.body.airGrab : p.body.grab;
      const gap = flatDistance(p.pos, ball.pos);
      if (gap > reach || boardBetween(p.pos, ball.pos) || netBetween(p, ball.pos)) continue;
      // Between two players in reach, the closer hands win.
      const score = gap - (p.airborne ? 0.12 : 0);
      if (score < bestGap) {
        best = p;
        bestGap = score;
      }
    }
    if (best) this.takeBall(best);
  }

  private takeBall(p: PlayerState, stolen = false): void {
    const { ball } = this;
    const { shot } = ball;
    const keepsBall = p.id === this.offense;

    ball.owner = p.id;
    ball.lastTouch = p.id;
    ball.shot = null;
    ball.inNet = ball.wasOver = false;
    ball.freeTime = 0;
    set(ball.spin, 0, 0, 0);
    // A new dribble, whatever the last one was.
    stopPlaying(p);
    p.dribblePhase = 0;
    p.handSide = p.ballHand;
    p.cross = 'front';
    p.landed = 0;
    p.sinceOut = Infinity;
    p.awayTime = 0;
    p.shot = null;
    // A jump pressed before the catch was meant for the rebound.
    p.jumpBuffer = 0;
    p.forDunk = false;
    p.catchPause = CONTROLS.catchPause;
    p.catchCare = MOVE.catchCare;
    p.holding = false;
    if (p.action === 'steal' || p.action === 'gather') this.setAction(p, 'free');
    // A shooter who catches their own miss in the air comes down with it.
    else if (p.action === 'shoot') p.action = 'jump';
    beginCarry(ball, p, 0.16);

    if (keepsBall) {
      if (shot?.touchedRim) this.shotClock = RULES.shotClock;
    } else {
      if (!shot) {
        // The only way to lose the ball without a shot is to have it taken.
        this.stats[p.id].steals++;
        this.stats[other(p.id)].turnovers++;
      }
      this.offense = p.id;
      this.needsClear = true;
      this.shotClock = RULES.shotClock;
    }

    if (stolen) return;
    if (shot) {
      this.stats[p.id].rebounds++;
      this.events.push({ type: 'rebound', player: p.id, offensive: keepsBall });
    } else {
      this.events.push({ type: 'pickup', player: p.id });
    }
  }

  /* ---------------------------------------------------------------- */
  /* Rules                                                             */
  /* ---------------------------------------------------------------- */

  private violation(kind: Violation, by: PlayerId): void {
    if (this.phase !== 'live') return;
    // A miss that bounces out, or a ball the defender knocks out, is no turnover.
    const missed = kind === 'outOfBounds' && this.ball.shot !== null;
    if (by === this.offense && !missed) this.stats[by].turnovers++;
    this.events.push({ type: 'violation', player: by, kind });
    this.endPlay(other(by), RULES.afterTurnover);
  }

  private applyRules(): void {
    const { ball } = this;
    if (ball.owner !== null) {
      const p = this.players[ball.owner];
      if (!p.airborne) {
        if (!isInBounds(p.pos.x, p.pos.z)) {
          this.violation('outOfBounds', p.id);
          return;
        }
        if (this.needsClear && isBeyondArc(p.pos.x, p.pos.z)) {
          this.needsClear = false;
          this.events.push({ type: 'cleared', player: p.id });
        }
      }
    } else if (ball.pos.y < BALL.radius + 0.01 && !isInBounds(ball.pos.x, ball.pos.z)) {
      // Rolling over a line counts like bouncing outside it.
      this.violation('outOfBounds', ball.lastTouch);
      return;
    } else if (ball.freeTime > RULES.deadBallTime) {
      // Nobody can get to it: back to the top with the same offense.
      this.endPlay(this.offense, 0.4);
      return;
    }

    if (this.clock !== null && !this.overtime) {
      const before = Math.ceil(this.clock);
      this.clock = Math.max(0, this.clock - STEP);
      // A shot that left the hands in time still counts, until it comes down.
      const shot = ball.owner === null ? ball.shot : null;
      if (this.clock === 0 && (!shot || shot.blocked || shot.touchedFloor)) {
        this.endPlay(this.offense, RULES.afterScore);
        return;
      }
      const now = Math.ceil(this.clock);
      if (now < before && now > 0 && now <= 4) this.events.push({ type: 'clockTick', seconds: now });
    }

    // The shot clock waits while a shot is in the air.
    if (ball.owner === null && ball.shot) return;
    const before = Math.ceil(this.shotClock);
    if (!isPractice(this.rules)) this.shotClock -= STEP;
    if (this.shotClock <= 0) {
      this.shotClock = 0;
      this.violation('shotClock', this.offense);
      return;
    }
    const now = Math.ceil(this.shotClock);
    if (now < before && now <= 4 && (this.clock === null || this.clock > this.shotClock)) this.events.push({ type: 'clockTick', seconds: now });
  }
}

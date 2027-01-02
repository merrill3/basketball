import {
  CONTEST,
  COURT,
  CROSSOVER,
  EURO,
  FINISH,
  FIRST_STEP,
  FINISH_MOVES,
  FLOATER,
  HAND_MOVES,
  HANDS_UP,
  HESITATION,
  JUMP,
  OPPONENT,
  REVERSE,
  SHOT,
  SHOULDER,
  SPIN,
  STEAL,
  STEP_BACK,
  TACTICS,
  FLAIR,
  HANDLES,
} from '../config.ts';
import type { Rival, OpponentTuning } from '../config.ts';
import type { Body } from './body.ts';
import { girth, overTheTop, USUAL_BODY } from './body.ts';
import { hoopDistance, isBeyondArc, isInBounds } from './court.ts';
import { looseFrom } from './flair.ts';
import { cutSide } from './first-step.ts';
import type { Game } from './game.ts';
import { STEP } from './game.ts';
import { dribblePeriod, exposure, exposureAt, isDribbling, isShielded } from './hands.ts';
import { meetBall, riseTime } from './intercept.ts';
import { speedOf } from './movement.ts';
import { Rng } from './rng.ts';
import { apexTimeOf } from './shooting.ts';
import type { Action, PlayerId, PlayerInput, PlayerState, ShotKind, Trick } from './types.ts';
import { idleInput, other } from './types.ts';
import { clamp, clamp01, lerp } from './vec.ts';

/** What the opponent saw at one moment. */
interface Sight {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  action: Action;
  /** A fake looks like a shot until the ball comes down again. */
  shotKind: ShotKind | null;
  faking: boolean;
  /** On the two steps of a euro step. */
  stepping: boolean;
  /** How many first steps to the side there were, and where the last one went. */
  steps: number;
  stepSide: number;
  hasBall: boolean;
  ballDown: number;
  /** It is within reach of a hand from here on. */
  loose: number;
  /** How much the dribbler protects it. */
  cover: number;
  /** It is on the bounce, not held in both hands. */
  bounces: boolean;
  /** Seconds since the check. */
  playTime: number;
  period: number;
  dribblePhase: number;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballVx: number;
  ballVy: number;
  ballVz: number;
  /** The ball has hit the ring, the board or the floor since it was shot. */
  ballSettled: boolean;
  /** This player touched the ball last, so it goes to the other one if it leaves the court. */
  ballMine: boolean;
  /** The ball still has to be taken back past the arc. */
  needsClear: boolean;
}

type Plan = 'sizeUp' | 'drive' | 'shoot';

/**
 * Plays one side of the game. It works through the same inputs as a person,
 * and it sees the other player and the ball only after its reaction time.
 * Who it is changes what it notices and how well it decides and times things.
 * It has no other advantage.
 */
export class Opponent {
  readonly id: PlayerId;
  readonly tuning: OpponentTuning;
  private readonly rng: Rng;
  private readonly out = idleInput();
  private readonly memory: Sight[] = [];
  private readonly delay: number;
  /** The side it would rather go to, with the hoop ahead: above 0 to the right, below 0 to the left. */
  private readonly favors: number;
  /** The other player's: anybody can see how tall and wide they are. */
  private foe: Body = USUAL_BODY;

  /** How often it made up its mind for a finish, and how often the button then went down for it. Counted for the tests: a move that is picked where the rules do not offer it never comes out. */
  readonly picked = { floater: 0, euro: 0, reverse: 0 };
  readonly cameOut = { floater: 0, euro: 0, reverse: 0 };

  private clock = 0;
  private startsAt = 0;
  private nextThought = 0;
  private plan: Plan = 'sizeUp';
  private side: 1 | -1 = 1;
  private legEnds = 0;
  private triedCrossover = false;
  private sawOut = false;
  private slowTime = 0;
  private seesBlocker = false;
  /** The finish it is going for right now, until when, and whether it has thought about one on this drive. */
  private finish: 'floater' | 'euro' | 'reverse' | null = null;
  private finishUntil = 0;
  private weighedFinish = false;
  /** This drive ends in a layup, not in a dunk. */
  private laysUp = false;
  /** The dunk for show it has picked, and for which of its finishes. */
  private trick: Trick | null = null;
  private dunkFor = -1;
  private sawSlip = false;
  private openUntil = 0;
  private stickX = 0;
  private stickZ = 0;

  private shotOffset: number | null = null;
  private pressUntil = 0;
  private jumpSteps = 0;
  /** Holds the hands up in front of a shooter, and whether it has made up its mind about that. */
  private handsUp = false;
  private weighedHands = false;
  private handsFrom = 0;
  /** Dice of its own: whether the hands go up changes nothing about anything else it decides. */
  private readonly handsRng: Rng;

  private answeredShot = false;
  private wantsJump = false;
  private settleUntil = 0;
  /** Has made up its mind to jump, but does not leave the ground before this. */
  private jumpFrom = 0;
  private biteUntil = 0;
  private biteX = 0;
  private biteZ = 0;
  private lastSlide = 0;
  private overplay = 0;
  /** Waits for a good moment to reach for the ball, until then. */
  private eyesBallUntil = 0;
  private eyesOff = 0;
  /** When it looks for an open ball again. */
  private looksFrom = 0;

  private watchUntil = 0;
  private readShot = false;
  /** Goes up for show: lets go before the jump. */
  private showing = false;
  private readFake = false;
  private readStep = false;
  /** The button goes down for the finish at this moment. */
  private finishAt = 0;
  /** Leaning in for a shoulder, or standing with set feet, until then. One decision each time the two meet. */
  private leanUntil = 0;
  private braceUntil = 0;
  private met = false;
  /** The stick goes where it has to be for this move of the hands, until then. One decision for every time the two meet. */
  private move: 'spin' | 'stepBack' | 'hesitation' | null = null;
  private moveUntil = 0;
  private weighed = false;
  private roll = 1;
  private hesitated = false;
  private hesitatesFor = 0;
  /** Goes in reverse this time, whether it has thought about that, and until when it backs them down. 0: the back is not on them yet. */
  private reverses = false;
  private weighedPost = false;
  private backsUntil = 0;
  /** Between two pushes the legs rest until then, and how often somebody has pulled the chair away lately, 0 to 1. */
  private rests = false;
  private beatEnds = 0;
  private chairHabit = 0;
  /** Has seen that the dribbler in front of it steps back or hesitates. */
  private sawMove = false;
  /** Notices when a loose ball is about to leave the court. */
  private watchesLine = false;

  /** What the other player has been doing lately: 1 only outside shots, -1 only drives. */
  private outsideHabit = 0;
  /** First steps of the other player: how many it has seen, until when it waits instead of going along, and when it knows whether one was meant. */
  private sawSteps = 0;
  private waitsUntil = 0;
  private judgesAt = Infinity;
  /** The last step that turned out to be a fake. */
  private judged = 0;
  /** How often a first step was a fake lately, 0 to 1. */
  private stepHabit = 0;
  /** A shoulder fake of its own: the side it goes to first, for how long, until when it has to have worked, and whether this drive has been weighed for one. */
  private sells: 1 | -1 | 0 = 0;
  private sellsFor = 0;
  private sellsUntil = 0;
  /** Once it is slow enough for a step, the push to the side goes on until then. */
  private pushesUntil = 0;
  /** Has a sequence of its own, so that these chances do not change what it decides elsewhere. */
  private readonly stepRng: Rng;
  /** What gives it away. A run-up: on the way out, standing there, or going. Once in a play. Times are on its own clock. */
  private runUp: 'out' | 'stands' | 'goes' | null = null;
  private runUntil = 0;
  private ranUp = false;
  /** The hard stop on the wing: on the way there, or standing. */
  private stop: 'goes' | 'stands' | null = null;
  private stopUntil = 0;
  /** Would notice somebody waiting at the hoop, and stop for a jump shot. */
  private stopsShort = false;
  /** How far your baskets from outside have drawn it away from the hoop, 0 to 1. */
  private drawn = 0;
  /** Dice of its own, so that nobody without such a habit plays differently. */
  private readonly tellRng: Rng;
  /** How often crossovers have fooled it lately, 0 to 1. */
  private crossoverHabit = 0;
  /** How wise it is to crossovers right now, 0 to 1, as of `wiseAt`, and how wise it was when the last one came. */
  private wise = 0;
  private wiseAt = 0;
  private wasWise = 0;
  private sawCross = false;
  /** Until then a change of direction belongs to the crossover it just saw. */
  private crossedUntil = 0;
  /** 0..1: how often the other player has only faked lately. */
  private fakeHabit = 0;
  /** How sure it is, from 0 to 1, that its next dunk would end in your hand as well. */
  private stuffed = 0;

  constructor(id: PlayerId, level: Rival | OpponentTuning, seed: number) {
    this.id = id;
    this.tuning = typeof level === 'string' ? OPPONENT[level] : level;
    this.rng = new Rng(seed ^ 0x51ed270b);
    this.handsRng = new Rng(seed ^ 0x1f83d9ab);
    this.stepRng = new Rng(seed ^ 0x3c6ef372);
    this.tellRng = new Rng(seed ^ 0x6a09e667);
    this.favors = this.tuning.strongSide * HANDLES[this.tuning.handle].shoots;
    this.delay = Math.max(1, Math.round(this.tuning.reaction / STEP));
  }

  /** Called once per game step. Returns what this player presses. */
  update(game: Game): PlayerInput {
    const { out } = this;
    out.moveX = 0;
    out.moveZ = 0;
    out.sprint = false;
    out.shoot = false;
    out.steal = false;
    out.crossover = false;
    this.clock += STEP;

    this.learn(game);
    const seen = this.look(game);
    if (game.phase !== 'live') {
      this.rest(game);
      return out;
    }

    const me = game.players[this.id];
    this.foe = game.players[other(this.id)].body;
    const mine = game.ball.owner === this.id;
    // Every new loose ball has to be read again.
    if (mine || seen.hasBall) this.readShot = false;
    if (!mine) {
      this.shotOffset = null;
      this.pressUntil = 0;
      this.reverses = this.weighedPost = false;
      this.backsUntil = 0;
      this.runUp = null;
      this.stop = null;
      this.ranUp = false;
    }
    if (mine) this.attack(game, me, seen);
    else if (seen.hasBall) this.guard(me, seen, game.ball.owner === other(this.id) && !game.goesUp(game.players[other(this.id)]));
    else this.chase(me, seen);

    if (mine || !seen.hasBall) this.handsUp = this.weighedHands = false;
    if (this.jumpSteps > 0) {
      this.jumpSteps--;
      out.shoot = true;
    } else if (this.handsUp) out.shoot = true;
    const swing = Math.min(1, STEP / TACTICS.stickTime);
    this.stickX += (out.moveX - this.stickX) * swing;
    this.stickZ += (out.moveZ - this.stickZ) * swing;
    // Several wishes at once can add up to more, but no stick goes farther than all the way.
    const pushed = Math.max(1, Math.hypot(this.stickX, this.stickZ));
    out.moveX = this.stickX / pushed;
    out.moveZ = this.stickZ / pushed;
    return out;
  }

  /** Nobody falls for the same thing all game long. */
  private learn(game: Game): void {
    for (const e of game.events) {
      if (e.type === 'shot' && e.player !== this.id) {
        this.outsideHabit += ((e.shot.outside ? 1 : -1) - this.outsideHabit) * 0.35;
        this.crossoverHabit *= 0.8;
        this.fakeHabit *= 0.75;
      } else if (e.type === 'score' && e.player !== this.id && this.tuning.drawnOut > 0) {
        this.drawn = clamp01(this.drawn + (e.shot.outside ? 1 : -1) / this.tuning.drawnOut);
      } else if (e.type === 'crossover' && e.player !== this.id && e.fake) {
        this.stepHabit += (1 - this.stepHabit) * TACTICS.step.minds;
        this.judgesAt = Infinity;
        // This may come before the eyes have even seen the step.
        this.judged = game.players[e.player].steps;
      } else if (e.type === 'fake' && e.player !== this.id) {
        this.fakeHabit = Math.min(1, this.fakeHabit + 0.35);
      } else if (e.type === 'stumble' && e.player === this.id && e.cause === 'crossover') {
        this.crossoverHabit = Math.min(1, this.crossoverHabit + 0.4);
      } else if (e.type === 'stumble' && e.player === this.id && e.cause === 'chair') {
        this.chairHabit = Math.min(1, this.chairHabit + 0.5);
      } else if (e.type === 'shot' && e.shot.kind === 'dunk') {
        // Every dunk that gets away makes it bolder again. A block comes in the same moment or after this.
        this.stuffed *= TACTICS.forgetsStuff;
      } else if (e.type === 'block' && e.player !== this.id && game.ball.shot?.kind === 'dunk') {
        this.stuffed = Math.min(1, this.stuffed + TACTICS.minds);
        this.laysUp = this.prefersLayup();
      }
    }
  }

  private rest(game: Game): void {
    this.plan = 'sizeUp';
    this.legEnds = 0;
    this.startsAt = this.clock + this.rng.range(...TACTICS.firstStep);
    this.nextThought = this.startsAt + this.rng.range(...this.tuning.patience) - 0.4;
    this.triedCrossover = false;
    this.answeredShot = false;
    this.jumpSteps = 0;
    this.handsUp = this.weighedHands = false;
    this.shotOffset = null;
    this.pressUntil = 0;
    this.biteUntil = 0;
    this.overplay = 0;
    this.eyesBallUntil = 0;
    this.readShot = false;
    this.watchUntil = 0;
    this.sawSlip = false;
    this.openUntil = 0;
    this.showing = this.met = false;
    this.move = null;
    this.finish = null;
    this.weighed = this.weighedFinish = this.hesitated = this.sawMove = false;
    this.leanUntil = this.braceUntil = 0;
    this.reverses = this.weighedPost = false;
    this.backsUntil = 0;
    this.waitsUntil = 0;
    this.sells = 0;
    this.runUp = null;
    this.stop = null;
    this.ranUp = false;
    this.stickX = 0;
    this.stickZ = 0;
    if (game.phase === 'check') {
      this.side = this.rng.chance(0.5 + 0.5 * this.favors) ? 1 : -1;
      this.seesBlocker = this.rng.chance(this.tuning.finishRead);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Seeing                                                            */
  /* ---------------------------------------------------------------- */

  /** Remembers this moment and returns the one from a reaction time ago. */
  private look(game: Game): Sight {
    const foe = game.players[other(this.id)];
    const { ball } = game;
    const { shot } = ball;
    const now = this.memory.length > this.delay ? this.memory.shift()! : ({} as Sight);
    now.x = foe.pos.x;
    now.y = foe.pos.y;
    now.z = foe.pos.z;
    now.vx = foe.vel.x;
    now.vz = foe.vel.z;
    now.action = foe.action;
    now.faking = foe.action === 'fake';
    now.stepping = foe.shot?.form === 'euro' && foe.action === 'gather' && foe.actionTime < foe.shot.steps;
    now.shotKind = foe.shot?.kind ?? (now.faking && foe.actionTime < SHOT.fakeTime / 2 ? 'jumper' : null);
    now.steps = foe.steps;
    now.stepSide = foe.stepSide;
    now.hasBall = ball.owner === foe.id;
    now.ballDown = exposure(foe);
    now.loose = looseFrom(foe);
    now.cover = foe.cover;
    now.bounces = isDribbling(foe);
    now.playTime = game.phaseTime;
    now.period = dribblePeriod(foe);
    now.dribblePhase = foe.dribblePhase;
    now.ballX = ball.pos.x;
    now.ballY = ball.pos.y;
    now.ballZ = ball.pos.z;
    now.ballVx = ball.vel.x;
    now.ballVy = ball.vel.y;
    now.ballVz = ball.vel.z;
    now.ballMine = ball.lastTouch === this.id;
    now.needsClear = game.needsClear;
    now.ballSettled =
      ball.owner === null &&
      (!shot || shot.touchedRim || shot.touchedBoard || shot.touchedFloor || shot.blocked);
    this.memory.push(now);
    const seen = this.memory[0];
    // A shooter going up shows sooner than a turn.
    const early = this.memory[Math.min(this.memory.length - 1, Math.round(this.tuning.shotEye / STEP))];
    seen.shotKind = early.shotKind;
    seen.faking = early.faking;
    return seen;
  }

  /** Where the other player probably is by now. */
  private guess(seen: Sight): { x: number; z: number } {
    const ahead = this.tuning.reaction * this.tuning.anticipation;
    return { x: seen.x + seen.vx * ahead, z: seen.z + seen.vz * ahead };
  }

  /** How fast the dribbler can go on moving: a good defender knows that the lines will stop them. */
  private lasting(seen: Sight): { x: number; z: number } {
    const sense = this.shotSense();
    const x = clamp(seen.x + seen.vx * TACTICS.lineLook, 0.3 - COURT.halfWidth, COURT.halfWidth - 0.3);
    const z = clamp(seen.z + seen.vz * TACTICS.lineLook, COURT.baselineZ + 0.3, COURT.topZ - 0.3);
    return {
      x: lerp(seen.vx, (x - seen.x) / TACTICS.lineLook, sense),
      z: lerp(seen.vz, (z - seen.z) / TACTICS.lineLook, sense),
    };
  }

  /** How well it reads a dribbler who is about to stop and shoot. Better against someone who does little else. */
  private shotSense(): number {
    const { anticipation, learning } = this.tuning;
    return clamp01(Math.min(TACTICS.mostTrust, anticipation) + learning * Math.max(0, this.outsideHabit) * 0.7);
  }

  /* ---------------------------------------------------------------- */
  /* With the ball                                                     */
  /* ---------------------------------------------------------------- */

  private attack(game: Game, me: PlayerState, seen: Sight): void {
    if (me.shot) {
      this.pressUntil = 0;
      if (this.showing) return;
      this.holdShot(me);
      return;
    }
    if (this.clock < this.pressUntil) {
      // Decided to go up: keep the key down until the jump begins.
      this.out.shoot = true;
      return;
    }
    if (me.action === 'fake') this.nextThought = this.clock;
    if (me.action === 'hesitation') {
      // The stick rests until it is time to go.
      if (me.actionTime >= this.hesitatesFor) this.driveIn(me, this.guess(seen), seen, hoopDistance(me.pos));
      this.out.shoot = false;
      return;
    }
    if (me.action === 'stepBack' && this.plan === 'shoot' && me.actionTime > STEP_BACK.shoots - STEP * 2) {
      // Straight up into the shot, unless the defender comes flying: whoever does that is easy to pass.
      const foe = this.guess(seen);
      const dx = me.pos.x - foe.x;
      const dz = me.pos.z - foe.z;
      const closes = (seen.vx * dx + seen.vz * dz) / Math.max(0.01, Math.hypot(dx, dz));
      if (closes < TACTICS.closeout) this.press(me, foe, seen);
      else this.plan = 'drive';
      return;
    }
    if (me.action !== 'free' && me.action !== 'land') return;
    this.showing = false;
    if (me.holding && this.clock < this.startsAt) return;

    const foe = this.guess(seen);
    if (game.needsClear) {
      this.takeBack(me, foe);
      return;
    }

    // The other player reached and missed, lost their balance or jumped at a fake: go before they recover.
    const slip = seen.action === 'steal' || seen.action === 'stumble' || seen.action === 'jump';
    if (slip && !this.sawSlip && Math.hypot(foe.x - me.pos.x, foe.z - me.pos.z) < 3) {
      if (this.rng.chance(this.tuning.openingRead)) {
        this.openUntil = this.clock + TACTICS.openingTime;
        this.nextThought = this.clock;
      }
    }
    this.sawSlip = slip;

    const d = hoopDistance(me.pos);
    if (this.backDown(game, me, foe, seen, d)) return;
    if (this.takesRunUp(game, me, seen)) return;
    if (this.stopsHard(game, me, foe, seen)) return;
    const speed = speedOf(me);
    this.slowTime = this.plan === 'drive' && this.runUp === null && speed < 1.7 ? this.slowTime + STEP : 0;

    if (this.clock >= this.nextThought || this.slowTime > 0.3) {
      this.nextThought =
        this.clock + this.tuning.thinkTime * this.rng.range(0.7, 1.4);
      this.think(game, me, foe, seen);
      this.slowTime = 0;
    }

    if (this.useStep(game, me, foe)) {
      this.stayInBounds(me);
      return;
    }
    if (this.useShoulder(game, me, foe)) return;
    if (this.useMove(game, me, foe, seen, d)) return;
    if (this.useFinish(game, me, foe, seen, d)) return;
    if (this.plan === 'shoot') this.press(me, foe, seen);
    else if (this.plan === 'drive') this.driveIn(me, foe, seen, d);
    else this.sizeUp(me, foe, seen, d);
    if (!this.out.shoot) this.stayInBounds(me);
  }

  /** What this shot is worth on average, as the opponent judges it. A sure basket from inside is 1. */
  private shotWorth(game: Game, x: number, z: number, contest: number): number {
    const d = Math.hypot(x, z);
    const { inside, outside } = game.rules;
    const near = this.needsLong(game) ? TACTICS.tooLittle : 1;
    const points = isBeyondArc(x, z) ? outside / inside : near;
    if (d < FINISH.range * 0.8) return near * 0.97 * (1 - 0.55 * contest);
    const range = d < 4.5 ? 0.97 : d < 7 ? lerp(0.97, 0.74, (d - 4.5) / 2.5) : lerp(0.74, 0.3, (d - 7) / 1.5);
    const hands = 1 - clamp(this.tuning.timingSpread * 4.2, 0, 0.5);
    return points * Math.max(0.02, range) * hands * (1 - 0.8 * contest);
  }

  /** In the last seconds only a basket from outside the arc still ties or wins the game. */
  private needsLong(game: Game): boolean {
    const { inside, outside } = game.rules;
    const behind = game.score[other(this.id)] - game.score[this.id];
    return !game.overtime && game.clock !== null && game.clock < TACTICS.lastSeconds && behind > inside && behind <= outside;
  }

  /** Ahead, and the shot clock outlasts the game: whoever keeps the ball now has won. */
  private canSitOnIt(game: Game): boolean {
    const ahead = game.score[this.id] > game.score[other(this.id)];
    return ahead && !game.overtime && game.clock !== null && game.clock < game.shotClock;
  }

  /** Pressure to expect at the release if it goes up now, with the defender closing in. */
  private expectedContest(me: PlayerState, foe: { x: number; z: number }, rush: number): number {
    const dx = foe.x - me.pos.x;
    const dz = foe.z - me.pos.z;
    const closing = 0.2 + 0.55 * this.tuning.anticipation + rush * (TACTICS.releaseTime + (apexTimeOf(me.body.jump) - apexTimeOf(JUMP.speed)));
    const gap = Math.max(0, Math.hypot(dx, dz) - closing);
    const near = 1 - clamp01((gap - CONTEST.near) / (CONTEST.far - CONTEST.near));
    const d = Math.max(0.1, hoopDistance(me.pos));
    const front = gap < 0.05 ? 1 : -(dx * me.pos.x + dz * me.pos.z) / (Math.hypot(dx, dz) * d);
    // Defenders do not always get a hand up in time, but one who comes running usually does.
    return near * lerp(CONTEST.behind, 1, clamp01(front + 0.4)) * lerp(0.5, 0.9, clamp01(rush / 3)) * overTheTop(me.body, this.foe);
  }

  /** Speed at which the defender comes at it, as far as this opponent takes notice. */
  private rushing(me: PlayerState, foe: { x: number; z: number }, seen: Sight): number {
    const dx = me.pos.x - foe.x;
    const dz = me.pos.z - foe.z;
    const gap = Math.max(0.1, Math.hypot(dx, dz));
    const speed = ((seen.vx - me.vel.x * 0.35) * dx + (seen.vz - me.vel.z * 0.35) * dz) / gap;
    return Math.max(0, speed) * this.tuning.anticipation;
  }

  /** The defender's place relative to the straight line to the hoop. */
  private lane(me: PlayerState, foe: { x: number; z: number }) {
    const d = Math.max(0.1, hoopDistance(me.pos));
    const ux = -me.pos.x / d;
    const uz = -me.pos.z / d;
    const dx = foe.x - me.pos.x;
    const dz = foe.z - me.pos.z;
    return {
      ux,
      uz,
      /** Distance toward the hoop. Negative means already beaten. */
      ahead: dx * ux + dz * uz,
      /** Distance off the line. Positive is to the right as I face the hoop. */
      off: dx * -uz + dz * ux,
    };
  }

  private think(game: Game, me: PlayerState, foe: { x: number; z: number }, seen: Sight): void {
    const { rng, tuning } = this;
    const d = hoopDistance(me.pos);
    const left = game.overtime || game.clock === null ? game.shotClock : Math.min(game.shotClock, game.clock);
    const lane = this.lane(me, foe);
    const gap = Math.hypot(foe.x - me.pos.x, foe.z - me.pos.z);
    const open = this.clock < this.openUntil;

    const rush = open ? 0 : this.rushing(me, foe, seen);
    const contest = this.expectedContest(me, foe, rush) * (open ? 0.35 : 1);
    const shoot = this.shotWorth(game, me.pos.x, me.pos.z, contest) + (d > TACTICS.shooterFrom ? tuning.longShots : 0);

    // A drive is worth more against someone too close, leaning away, or beaten.
    const side = this.driveSide(lane.off, seen, me);
    const slide = -(seen.vx * lane.uz) + seen.vz * lane.ux;
    let drive = 0.6;
    if (open) drive = 0.95;
    else if (lane.ahead < 0.35 || Math.abs(lane.off) > 1.15) drive = 0.9;
    else {
      drive += clamp((1.5 - gap) * 0.25, -0.2, 0.2);
      drive += clamp(-slide * side * 0.09, -0.12, 0.25);
      // Someone running at it cannot stop in time.
      drive += clamp(rush * 0.05, 0, 0.25);
    }
    drive -= Math.max(0, d - 6) * 0.03;
    if (me.stamina < 20) drive -= 0.12;
    const needsLong = this.needsLong(game);
    if (needsLong) drive = TACTICS.tooLittle;

    // Holding on is worth less as the clock runs down.
    let wait = left > 8 ? 0.8 : left > 3 ? lerp(0.42, 0.8, (left - 3) / 5) : lerp(0, 0.42, left / 3);
    if (me.routine.length > 0 && left > 5) wait += TACTICS.inRhythm;
    if (this.canSitOnIt(game)) wait = TACTICS.sitsOnIt;
    // Inside the arc there is nothing left to win: back out first.
    else if (needsLong && !isBeyondArc(me.pos.x, me.pos.z)) wait = Math.max(wait, 0.4);

    if (!open && rng.chance(tuning.mistakeChance)) {
      const roll = rng.next();
      this.plan = roll < 0.4 && d < (me.body.posts ? TACTICS.closeOnly : 7.8) ? 'shoot' : roll < 0.75 ? 'drive' : 'sizeUp';
      if (this.plan === 'drive') this.side = rng.chance(0.5 + 0.5 * this.favors) ? 1 : -1;
      return;
    }
    const noise = (): number => rng.gauss() * 0.05;
    const s = shoot + noise();
    const v = drive + noise();
    const w = wait + noise();
    if (s >= v && s >= w) this.plan = 'shoot';
    else if (this.plan !== 'drive' && !open && !needsLong && !this.canSitOnIt(game) && lane.ahead > 0.7 * gap && this.wantsRunUp(me, left)) {
      this.side = side;
      this.plan = 'drive';
    } else if (!open && !needsLong && !this.canSitOnIt(game) && lane.ahead > 0.7 * gap && this.wantsToStop(me, left)) {
      this.plan = 'sizeUp';
    } else if (v >= w || (this.plan === 'drive' && !needsLong)) {
      const starts = this.plan !== 'drive';
      if (starts || this.slowTime > 0) this.side = side;
      this.plan = 'drive';
      if (starts && !open && lane.ahead > 0.7 * gap) this.maySell(me, gap, left);
    } else {
      this.plan = 'sizeUp';
    }
    if (this.slowTime > 0.3 && this.plan === 'drive') {
      // Walled off: switch sides, or step back out and start again.
      if (me.crossoverCooldown <= 0 && rng.chance(tuning.crossoverChance)) {
        this.out.crossover = true;
        this.side = side;
      } else if (left > 5) {
        this.plan = 'sizeUp';
        this.legEnds = 0;
      }
    }
  }

  /** Decides to go, and whether that begins with a run-up. Each play has room for one. */
  private wantsRunUp(me: PlayerState, left: number): boolean {
    const { tuning, tellRng } = this;
    const { stamina, time, most } = TACTICS.runUp;
    if (tuning.runUp === 0 || this.ranUp || !me.body.dunks || me.stamina < stamina || left < time) return false;
    this.ranUp = true;
    if (!tellRng.chance(tuning.runUp)) return false;
    this.runUp = 'out';
    this.runUntil = this.clock + most;
    return true;
  }

  /** A dunk needs speed, and speed needs room: back out to the middle behind the arc, and from there straight down the lane. */
  private takesRunUp(game: Game, me: PlayerState, seen: Sight): boolean {
    if (this.runUp === null) return false;
    const { from, near, stands, goes } = TACTICS.runUp;
    if (this.needsLong(game)) {
      // Only a basket from outside still helps: think again.
      this.runUp = null;
      this.nextThought = this.clock;
      return false;
    }
    if (this.runUp === 'goes') {
      const { waits, from: far, to } = TACTICS.stopsShort;
      const d = hoopDistance(me.pos);
      if (this.clock > this.runUntil || this.plan !== 'drive') this.runUp = null;
      else if (this.stopsShort && d < far && d > to && Math.hypot(seen.x, seen.z) < waits) {
        this.runUp = null;
        this.plan = 'shoot';
      }
      return false;
    }
    // An opening is worth more than a run-up, and the clock does not wait for one.
    if (this.clock < this.openUntil || game.shotClock < 3) {
      this.runUp = null;
      return false;
    }
    const dx = -me.pos.x;
    const dz = from - me.pos.z;
    const far = Math.hypot(dx, dz);
    if (this.runUp === 'out' && far > near && this.clock < this.runUntil) {
      this.out.moveX = dx / far;
      this.out.moveZ = dz / far;
      return true;
    }
    if (this.runUp === 'out') {
      this.runUp = 'stands';
      this.runUntil = this.clock + this.tellRng.range(...stands);
    }
    if (this.clock < this.runUntil) return true;
    this.plan = 'drive';
    this.side = this.driveSide(this.lane(me, this.guess(seen)).off, seen, me);
    this.runUp = 'goes';
    this.stopsShort = this.tellRng.chance(this.tuning.finishRead);
    this.runUntil = this.nextThought = this.clock + goes;
    return false;
  }

  /** Each play has room for one hard stop, from far enough away to get up to speed. */
  private wantsToStop(me: PlayerState, left: number): boolean {
    const { x, z, away, most, time } = TACTICS.hardStop;
    if (this.tuning.stops === 0 || this.ranUp || left < time || Math.hypot(x - me.pos.x, z - me.pos.z) < away) return false;
    this.ranUp = true;
    if (!this.tellRng.chance(this.tuning.stops)) return false;
    this.stop = 'goes';
    this.stopUntil = this.clock + most;
    return true;
  }

  /** Fast to the wing, and the feet stop dead: nobody shoots well on the run. Then up, or first a step back from whoever came too close. */
  private stopsHard(game: Game, me: PlayerState, foe: { x: number; z: number }, seen: Sight): boolean {
    if (this.stop === null) return false;
    const { x, z, near, least, thinks, quick, crowds } = TACTICS.hardStop;
    const { tuning, tellRng } = this;
    // An opening is worth more, and the clock does not wait.
    if (this.clock < this.openUntil || game.shotClock < 2) {
      this.stop = null;
      this.nextThought = this.clock;
      return false;
    }
    const dx = x - me.pos.x;
    const dz = z - me.pos.z;
    const far = Math.hypot(dx, dz);
    if (this.stop === 'goes') {
      if (far > near && this.clock < this.stopUntil) {
        this.out.moveX = dx / far;
        this.out.moveZ = dz / far;
        this.out.sprint = me.stamina > 12;
        return true;
      }
      this.stop = 'stands';
      this.stopUntil = this.clock + least + thinks * tuning.thinkTime;
    }
    if (this.clock < this.stopUntil) return true;
    this.stop = null;
    this.nextThought = this.clock + 0.7;
    const early = seen.y > 0.05 || Math.hypot(foe.x - me.pos.x, foe.z - me.pos.z) < crowds;
    if (!tellRng.chance(quick)) this.plan = 'drive';
    else if (early && me.crossoverCooldown <= 0 && tellRng.chance(tuning.fakeRead)) {
      this.plan = 'shoot';
      this.begin('stepBack');
      return false;
    } else {
      this.goUp();
      return true;
    }
    return false;
  }

  /** The side of the defender with more room, or the one they are moving away from. */
  private driveSide(off: number, seen: Sight, me: PlayerState): 1 | -1 {
    const d = Math.max(0.1, hoopDistance(me.pos));
    const slide = (seen.vx * me.pos.z - seen.vz * me.pos.x) / d;
    const room = -off - slide * 0.35 - (me.pos.x / COURT.halfWidth) * 0.5 + this.favors;
    if (Math.abs(room) < 0.12) return this.side;
    return room > 0 ? 1 : -1;
  }

  private sizeUp(me: PlayerState, foe: { x: number; z: number }, seen: Sight, d: number): void {
    const { rng, tuning, out } = this;
    if (this.clock >= this.legEnds) {
      this.legEnds = this.clock + rng.range(0.45, 1);
      const was = this.side;
      this.side = me.pos.x > 3.6 ? -1 : me.pos.x < -3.6 ? 1 : rng.chance(0.6) ? (-this.side as 1 | -1) : this.side;
      const { x, pull } = tuning.home;
      if (Math.abs(me.pos.x - x) > TACTICS.homeWithin && this.tellRng.chance(pull)) this.side = x > me.pos.x ? 1 : -1;
      // Turning back anyway: every now and then with a crossover, to see whether you go for it.
      if (this.side !== was && me.crossoverCooldown <= 0 && me.stamina > TACTICS.showStamina && rng.chance(tuning.showChance)) {
        out.crossover = true;
      }
      this.triedCrossover = false;
    }
    const lane = this.lane(me, foe);
    // Slide around the arc, holding a distance from which a shot is a threat.
    const rightX = -lane.uz;
    const rightZ = lane.ux;
    const hold = clamp((d - 7.15) * 0.9, -1, 1);
    out.moveX = rightX * this.side * 0.72 + lane.ux * hold;
    out.moveZ = rightZ * this.side * 0.72 + lane.uz * hold;
    // A dribble right in front of a hand is a gift: back off until the ball is out of reach.
    const close = Math.hypot(foe.x - me.pos.x, foe.z - me.pos.z);
    const back = clamp01((TACTICS.outOfReach - close) / TACTICS.backsOff) * clamp01((TACTICS.backsUntil - d) / 1);
    out.moveX += ((me.pos.x - foe.x) / Math.max(0.1, close)) * back;
    out.moveZ += ((me.pos.z - foe.z) / Math.max(0.1, close)) * back;

    // The ball has just come out from between the legs, and the defender is close enough to be caught by it.
    if (me.sinceOut > STEP && me.sinceOut < FLAIR.beat && !this.sawOut) {
      this.sawOut = true;
      const near = Math.hypot(foe.x - me.pos.x, foe.z - me.pos.z) < FLAIR.full;
      if (near && me.crossoverCooldown <= 0 && me.stamina > TACTICS.showStamina && rng.chance(tuning.onBeat)) {
        out.crossover = true;
        this.side = cutSide(me, { moveX: this.stickX, moveZ: this.stickZ });
        this.plan = 'drive';
        this.nextThought = this.clock + 0.35;
        return;
      }
    } else if (me.sinceOut >= FLAIR.beat) this.sawOut = false;

    // The defender slides along at speed: cut back the other way.
    const slide = (seen.vx * rightX + seen.vz * rightZ) * this.side;
    const gap = Math.hypot(foe.x - me.pos.x, foe.z - me.pos.z);
    if (
      !this.triedCrossover &&
      gap < CROSSOVER.range - 0.1 &&
      slide > CROSSOVER.leanFrom + 0.4 &&
      me.crossoverCooldown <= 0
    ) {
      this.triedCrossover = true;
      // Seldom over to the worse side.
      const likes = Math.min(1, 1 - this.side * this.favors);
      if (rng.chance(tuning.crossoverChance * likes)) {
        out.crossover = true;
        this.side = -this.side as 1 | -1;
        this.plan = 'drive';
        this.nextThought = this.clock + 0.35;
      }
    }
  }

  private driveIn(me: PlayerState, foe: { x: number; z: number }, seen: Sight, d: number): void {
    const { out } = this;
    const lane = this.lane(me, foe);
    const toward = me.vel.x * lane.ux + me.vel.z * lane.uz;
    // Someone close enough to meet a dunk at the rim: lay it up early instead.
    const guarded = lane.ahead > -0.9 && lane.ahead < d + 0.3 && Math.abs(lane.off) < 0.9;
    const { dunks } = me.body;
    const layup = this.laysUp || !dunks || (guarded && this.seesBlocker);
    const from = layup ? FINISH.range - 0.08 : FINISH.dunkMaxRange - 0.05;
    if (d < from && !(layup && dunks && toward >= FINISH.dunkSpeed) && (toward > FINISH.minSpeed + 0.2 || d < 1.15)) {
      this.press(me, foe, seen);
      return;
    }
    let tx = 0;
    let tz = 0;
    if (lane.ahead > 0.1 && lane.ahead < d - 0.4 && Math.abs(lane.off) < 1) {
      // Go around: aim past the defender's shoulder.
      const wide = 1.05 + girth(me.body, this.foe);
      tx = foe.x + -lane.uz * this.side * wide;
      tz = foe.z + lane.ux * this.side * wide;
    }
    // From behind the backboard, step out to the side first.
    if (me.pos.z < -0.1 && Math.abs(me.pos.x) < 1.6) {
      tx = Math.sign(me.pos.x || 1) * 2.4;
      tz = 1.4;
    }
    const dx = tx - me.pos.x;
    const dz = tz - me.pos.z;
    const length = Math.max(0.01, Math.hypot(dx, dz));
    out.moveX = dx / length;
    out.moveZ = dz / length;
    // Whoever could dunk does not lay it up at a full sprint: the last steps are measured.
    out.sprint = me.stamina > 8 && !(layup && dunks && d < TACTICS.measuredFrom);
  }

  /** In reverse: walks up to the defender, turns the back to them, pushes them to the hoop, and goes up from there or around them. */
  private backDown(game: Game, me: PlayerState, foe: { x: number; z: number }, seen: Sight, d: number): boolean {
    const { rng, tuning, out } = this;
    if (!me.body.posts || this.move !== null) return false;
    if (this.plan === 'drive' && !this.weighedPost) {
      this.weighedPost = true;
      this.reverses = rng.chance(tuning.postsUp);
    }
    if (!this.reverses) return false;
    const dx = foe.x - me.pos.x;
    const dz = foe.z - me.pos.z;
    const gap = Math.max(0.01, Math.hypot(dx, dz));
    if (!me.posting) {
      if (this.backsUntil > 0) {
        // They stepped off: now there is room for something else.
        this.reverses = false;
        this.nextThought = this.clock;
        if (rng.chance(tuning.openingRead)) this.openUntil = this.clock + TACTICS.openingTime;
        return false;
      }
      const lane = this.lane(me, foe);
      if (lane.ahead < 0.3 || lane.ahead > d || Math.abs(lane.off) > 1.2 || this.clock < this.openUntil) return false;
      const pace = gap < TACTICS.backsInto ? 0.58 : 0.9;
      out.moveX = (dx / gap) * pace;
      out.moveZ = (dz / gap) * pace;
      return true;
    }
    if (this.backsUntil === 0) {
      this.backsUntil = this.clock + rng.range(...TACTICS.backsFor);
      this.beatEnds = 0;
      this.rests = true;
    }
    const left = game.overtime || game.clock === null ? game.shotClock : Math.min(game.shotClock, game.clock);
    const due = (this.clock > this.backsUntil && (d < TACTICS.hookWithin || left < 4)) || d < TACTICS.hookFrom || left < 2.5;
    if (due && me.post > 0.95) {
      const near = game.finishGives(this.id) === 'hook';
      const spins = me.crossoverCooldown <= 0 && me.stamina > TACTICS.showStamina && rng.chance(tuning.spinChance);
      if (spins && d > TACTICS.spinFrom && (near || left < 5)) {
        this.reverses = false;
        this.nextThought = this.clock + 0.7;
        this.begin('spin');
        return false;
      }
      if (near || left < 3) {
        this.press(me, foe, seen);
        return true;
      }
      // Too far out for that: a few more bounces.
      this.backsUntil = this.clock + 0.4;
    }
    if (this.clock >= this.beatEnds) {
      // Whoever has sat down on the ground once does not put all the weight on it all the time.
      this.rests = !this.rests && rng.chance(tuning.learning * lerp(0.35, 1, this.chairHabit) * 1.2);
      this.beatEnds = this.clock + rng.range(...(this.rests ? TACTICS.restsFor : TACTICS.pushesFor));
    }
    if (this.rests) return true;
    out.moveX = dx / gap;
    out.moveZ = dz / gap;
    return true;
  }

  /** Meets the defender on a drive: now and then it makes room with the shoulder. */
  private useShoulder(game: Game, me: PlayerState, foe: { x: number; z: number }): boolean {
    const dx = foe.x - me.pos.x;
    const dz = foe.z - me.pos.z;
    const gap = Math.max(0.01, Math.hypot(dx, dz));
    if (gap > SHOULDER.range + girth(me.body, this.foe) + 0.4) this.met = false;
    if (this.plan !== 'drive') return false;
    if (!this.met && gap < SHOULDER.range + girth(me.body, this.foe) + 0.1 && this.lane(me, foe).ahead > 0.3) {
      this.met = true;
      const ready = me.shoulderCooldown <= 0 && me.stamina > TACTICS.showStamina;
      if (ready && this.rng.chance(this.tuning.shoulderChance)) this.leanUntil = this.clock + TACTICS.leanTime;
    }
    if (this.clock >= this.leanUntil) return false;
    this.out.moveX = dx / gap;
    this.out.moveZ = dz / gap;
    if (game.shoulderAhead(this.id)) {
      this.out.crossover = true;
      this.leanUntil = 0;
    }
    return true;
  }

  /** Met on a drive, it may spin around you or step back for a shot. On the way to you it may hesitate. */
  private useMove(game: Game, me: PlayerState, foe: { x: number; z: number }, seen: Sight, d: number): boolean {
    // No playing around on a run-up: it needs every bit of speed.
    if (this.runUp === 'goes') return false;
    const { rng, tuning, out } = this;
    const dx = foe.x - me.pos.x;
    const dz = foe.z - me.pos.z;
    const gap = Math.max(0.01, Math.hypot(dx, dz));
    const { ahead } = this.lane(me, foe);
    const ready = me.crossoverCooldown <= 0 && me.stamina > TACTICS.showStamina;
    if (gap > HAND_MOVES.sees) this.weighed = this.hesitated = false;
    if (this.plan === 'drive' && this.move === null && ready && ahead > 0.7 * gap && this.clock > this.openUntil) {
      if (!this.hesitated && gap > SPIN.range + 0.1 && gap < HAND_MOVES.sees && speedOf(me) > HESITATION.from + 0.4) {
        this.hesitated = true;
        if (rng.chance(tuning.hesitationChance)) this.begin('hesitation');
      } else if (gap < SPIN.range) {
        if (!this.weighed) this.roll = rng.next();
        const first = !this.weighed;
        this.weighed = true;
        const [from, to] = TACTICS.stepBackFrom;
        const backsUp = (seen.vx * dx + seen.vz * dz) / gap > TACTICS.stepBackWhen;
        const { roll } = this;
        if (roll < tuning.spinChance) {
          if (first) this.begin('spin');
        } else if (roll < tuning.spinChance + tuning.stepBackChance && backsUp && d > from && d < to) {
          this.roll = 1;
          this.begin('stepBack');
        }
      }
    }
    if (this.move === null) return false;
    if (this.clock > this.moveUntil) {
      this.move = null;
      return false;
    }
    const way = this.move === 'spin' ? 1 : this.move === 'stepBack' ? -1 : 0;
    out.moveX = (way * dx) / gap;
    out.moveZ = (way * dz) / gap;
    if (game.pressGives(this.id) !== this.move) return true;
    out.crossover = true;
    this.plan = this.move === 'stepBack' ? 'shoot' : 'drive';
    this.nextThought = this.clock + 0.7;
    this.hesitatesFor = rng.range(...TACTICS.hesitates);
    this.move = null;
    return true;
  }

  private begin(move: 'spin' | 'stepBack' | 'hesitation'): void {
    this.move = move;
    this.moveUntil = this.clock + TACTICS.moveTime;
  }

  /** Somebody stands between it and the hoop, near enough for a layup: over them, around them, or past the ring. */
  private useFinish(game: Game, me: PlayerState, foe: { x: number; z: number }, seen: Sight, d: number): boolean {
    const { rng, tuning, out } = this;
    const lane = this.lane(me, foe);
    if (this.finish === null) {
      if (d > EURO.range[1]) this.weighedFinish = false;
      if (this.plan !== 'drive' || this.weighedFinish || d > EURO.range[1] || this.clock < this.openUntil) return false;
      // It makes up its mind where the button would say so, as the rules see it: picking a move that is not there is a plain layup, only later.
      const toward = me.vel.x * lane.ux + me.vel.z * lane.uz;
      const aside = Math.abs(lane.off);
      const near = Math.hypot(lane.ahead, lane.off) < FINISH_MOVES.sees && seen.action !== 'stumble';
      const inWay = near && lane.ahead > FINISH_MOVES.ahead && lane.ahead < d + 0.6 && aside < FINISH_MOVES.aside;
      const along = me.pos.z < REVERSE.slant * d && Math.abs(me.pos.x) > 0.9;
      const stands = lane.ahead > 0.2 && lane.ahead < d + REVERSE.past + 0.4 && aside < REVERSE.clear;
      const behindRing = along && near && !stands && lane.ahead > -REVERSE.behind && d > REVERSE.range[0] && d < REVERSE.range[1] && toward > REVERSE.minSpeed;
      const inFront = inWay && me.pos.z >= 0.05 && toward > EURO.minSpeed;
      if (!behindRing && !inFront) return false;
      this.weighedFinish = true;
      const roll = rng.next();
      if (behindRing) this.finish = roll < tuning.reverseChance ? 'reverse' : null;
      else {
        const side = this.stepSide(me, lane, d, this.driveSide(lane.off, seen, me));
        if (roll < tuning.euroChance) this.finish = side !== 0 && d > EURO.range[0] ? 'euro' : null;
        else this.finish = roll > 1 - tuning.floaterChance ? 'floater' : null;
        if (this.finish === 'euro') this.side = side as 1 | -1;
      }
      if (this.finish === null) return false;
      this.picked[this.finish]++;
      this.finishUntil = this.clock + TACTICS.finishTime;
      this.finishAt = -1;
    }
    if (this.clock > this.finishUntil) {
      this.finish = null;
      return false;
    }
    // Still too far out for it: on with the drive until then.
    if (this.finish === 'floater' && d > FLOATER.range[1]) {
      if (this.plan !== 'drive' || d > EURO.range[1]) this.finish = null;
      this.finishUntil = this.clock + TACTICS.finishTime;
      return false;
    }
    const aside = this.finish === 'euro' ? 0.87 * this.side : 0;
    const on = this.finish === 'euro' ? 0.5 : this.finish === 'reverse' ? 1 : 0;
    out.moveX = lane.ux * on - lane.uz * aside;
    out.moveZ = lane.uz * on + lane.ux * aside;
    if (game.shotAhead(this.id) === 'layup' && game.finishGives(this.id) === this.finish) {
      if (this.finishAt < 0) this.finishAt = this.clock + rng.range(...TACTICS.finishThumb);
      if (this.clock >= this.finishAt) {
        this.cameOut[this.finish]++;
        this.finish = null;
        this.goUp();
      }
    }
    return true;
  }

  /** The side a euro step can go to: the one it would rather, or the other. Not the one it is running to already, and not behind the board. 0: neither. */
  private stepSide(me: PlayerState, lane: { ux: number; uz: number }, d: number, rather: 1 | -1): 1 | -1 | 0 {
    const across = me.vel.x * -lane.uz + me.vel.z * lane.ux;
    const beside = me.pos.z < 0.8 * d ? (me.pos.x < 0 ? 1 : -1) : rather;
    for (const side of [beside, -beside] as (1 | -1)[]) {
      if (side * across > EURO.across - TACTICS.stepSure.across) continue;
      if (me.pos.z + side * lane.ux * EURO.goes[0] + lane.uz * EURO.goes[1] < EURO.room + TACTICS.stepSure.room) continue;
      return side;
    }
    return 0;
  }

  /** Goes up for a shot and picks when to let go. */
  private press(me: PlayerState, foe: { x: number; z: number }, seen: Sight): void {
    this.out.shoot = true;
    const near = Math.hypot(foe.x - me.pos.x, foe.z - me.pos.z) < this.tuning.fakesFrom;
    if (near && this.clock > this.openUntil && hoopDistance(me.pos) > FINISH.range && this.rng.chance(this.tuning.fakeShare)) {
      // Only for show. The button is up again as soon as the knees bend.
      this.showing = true;
      this.pressUntil = 0;
      this.plan = 'drive';
      this.openUntil = this.clock;
      // Whoever has a better side goes past there, unless you stand in the way.
      if (this.favors !== 0) this.side = this.driveSide(this.lane(me, foe).off, seen, me);
      return;
    }
    this.goUp();
  }

  private goUp(): void {
    this.out.shoot = true;
    this.pressUntil = this.clock + 0.3;
    this.seesBlocker = this.rng.chance(this.tuning.finishRead);
    this.laysUp = this.prefersLayup();
    if (this.shotOffset === null) {
      this.shotOffset = clamp(this.rng.gauss() * this.tuning.timingSpread, -0.28, 0.3);
    }
    this.plan = 'sizeUp';
    this.legEnds = 0;
  }

  /** Whoever had a dunk or two blocked lays the next ones up. */
  private prefersLayup(): boolean {
    const { layupShare, learning } = this.tuning;
    return this.rng.chance(layupShare + (1 - layupShare) * this.stuffed * lerp(TACTICS.stubborn, 1, learning));
  }

  private holdShot(me: PlayerState): void {
    const { shot } = me;
    if (!shot) return;
    if (this.shotOffset === null) this.shotOffset = this.rng.gauss() * this.tuning.timingSpread;
    const up = me.action === 'shoot' ? me.actionTime : -1;
    if (shot.kind === 'dunk') this.showOff(me);
    this.out.shoot = shot.kind === 'dunk' || up < shot.apexTime + this.shotOffset - STEP;
  }

  /** Picks a dunk with the stick, as the player does. Everybody has a favorite. */
  private showOff(me: PlayerState): void {
    if (this.dunkFor !== me.finishes) {
      this.dunkFor = me.finishes;
      const { tomahawk, behind, around } = this.tuning.tricks;
      const roll = this.rng.next();
      this.trick = roll < tomahawk ? 'tomahawk' : roll < tomahawk + behind ? 'behind' : roll < tomahawk + behind + around ? 'around' : null;
    }
    const d = Math.max(0.01, hoopDistance(me.pos));
    const x = -me.pos.x / d;
    const z = -me.pos.z / d;
    const side = me.ballHand;
    this.out.moveX = this.trick === 'tomahawk' ? 0 : this.trick === 'behind' ? -x : this.trick === 'around' ? z * side : x;
    this.out.moveZ = this.trick === 'tomahawk' ? 0 : this.trick === 'behind' ? -z : this.trick === 'around' ? -x * side : z;
  }

  /** After a rebound or steal: back past the arc by the most open way. */
  private takeBack(me: PlayerState, foe: { x: number; z: number }): void {
    const { out } = this;
    let bestX = 0;
    let bestZ = COURT.arcRadius + 0.6;
    let bestCost = Infinity;
    for (let i = -4; i <= 4; i++) {
      const a = (i / 4) * 1.35;
      const r = COURT.arcRadius + 0.55;
      const x = clamp(Math.sin(a) * r, -COURT.cornerX - 0.45, COURT.cornerX + 0.45);
      const z = Math.cos(a) * r;
      const far = Math.hypot(x - me.pos.x, z - me.pos.z);
      // Closest point of the path to the defender.
      const t = clamp01(
        ((foe.x - me.pos.x) * (x - me.pos.x) + (foe.z - me.pos.z) * (z - me.pos.z)) / (far * far + 0.01),
      );
      const near = Math.hypot(me.pos.x + (x - me.pos.x) * t - foe.x, me.pos.z + (z - me.pos.z) * t - foe.z);
      const cost = far + Math.max(0, 1.7 - near) * 3 + Math.abs(i) * 0.12;
      if (cost < bestCost) {
        bestCost = cost;
        bestX = x;
        bestZ = z;
      }
    }
    const dx = bestX - me.pos.x;
    const dz = bestZ - me.pos.z;
    const length = Math.max(0.01, Math.hypot(dx, dz));
    out.moveX = dx / length;
    out.moveZ = dz / length;
    out.sprint = me.stamina > 45;
    this.plan = 'sizeUp';
    this.stayInBounds(me);
  }

  /** Turns away from a line it is about to cross. */
  private stayInBounds(me: PlayerState): void {
    const { out } = this;
    const look = 0.32;
    const x = me.pos.x + me.vel.x * look;
    const z = me.pos.z + me.vel.z * look;
    if (isInBounds(x * 1.03, z)) return;
    if (Math.abs(x * 1.03) > COURT.halfWidth && Math.sign(out.moveX) === Math.sign(x)) out.moveX = -Math.sign(x) * 0.6;
    if (z < COURT.baselineZ) out.moveZ = Math.max(0.7, out.moveZ);
    if (z > COURT.topZ) out.moveZ = Math.min(-0.7, out.moveZ);
    out.sprint = false;
  }

  /* ---------------------------------------------------------------- */
  /* Without the ball                                                  */
  /* ---------------------------------------------------------------- */

  /** Moves toward a point, slowing down in time to stop on it. */
  private goTo(me: PlayerState, x: number, z: number, leadX = 0, leadZ = 0, hurry = false): void {
    const { out } = this;
    const top = hurry ? me.body.sprint : me.body.run;
    let wx = (x - me.pos.x) * 5.5 + leadX;
    let wz = (z - me.pos.z) * 5.5 + leadZ;
    const want = Math.hypot(wx, wz);
    if (want > top) {
      wx *= top / want;
      wz *= top / want;
    }
    out.moveX = wx / top;
    out.moveZ = wz / top;
    out.sprint = hurry && want > me.body.run * 0.95;
  }

  /** Whoever was just fooled falls for the next change of direction less often. */
  private biteChance(): number {
    return this.tuning.biteChance * (1 - this.tuning.learning * this.crossoverHabit);
  }

  /** The same for a change of direction to the side: less in a crossover it sees, and less for a while after one. */
  private biteAside(): number {
    const now = this.clock < this.crossedUntil ? this.tuning.crossBite * (1 - this.wasWise) : 1 - this.wiseNow();
    return this.biteChance() * now;
  }

  private wiseNow(): number {
    return this.wise * 0.5 ** ((this.clock - this.wiseAt) / TACTICS.cross.forgets);
  }

  /** The same thing twice in a short time hardly works. It counts from when the eyes see it. */
  private seesCross(seen: Sight): void {
    const crosses = seen.action === 'crossover';
    if (crosses && !this.sawCross) {
      const { learns, lasts } = TACTICS.cross;
      this.wasWise = this.wiseNow();
      this.wise = this.wasWise + (1 - this.wasWise) * learns;
      this.wiseAt = this.clock;
      this.crossedUntil = this.clock + lasts;
      // Leaning the wrong way already, it may still catch itself.
      if (this.tellRng.chance(1 - this.tuning.crossBite * (1 - this.wasWise))) this.biteUntil = this.overplay = 0;
    }
    this.sawCross = crosses;
  }

  private guard(me: PlayerState, seen: Sight, canHold: boolean): void {
    const { rng, tuning, out } = this;
    this.readSteps(me, seen);
    this.seesCross(seen);
    if (me.action !== 'free' && me.action !== 'land') return;

    const shooting = seen.shotKind !== null;
    if (!shooting) {
      this.answeredShot = false;
      this.settleUntil = 0;
    }

    const run = this.lasting(seen);
    const ahead = tuning.reaction * this.shotSense();
    const foe = { x: seen.x + run.x * ahead, z: seen.z + run.z * ahead };
    const d = Math.max(0.2, Math.hypot(foe.x, foe.z));
    const ux = -foe.x / d;
    const uz = -foe.z / d;
    const gap = Math.hypot(foe.x - me.pos.x, foe.z - me.pos.z);
    const myD = hoopDistance(me.pos);

    if (shooting) {
      if (!this.answeredShot) {
        this.answeredShot = true;
        this.readFake = this.readStep = false;
        this.wantsJump = false;
        const reach = seen.shotKind === 'jumper' ? TACTICS.jumpAtShot : TACTICS.jumpAtFinish;
        if (gap < reach && rng.chance(tuning.contestChance)) {
          this.wantsJump = true;
          // At a run, a good defender gathers first. Otherwise the jump carries them past the shooter.
          this.settleUntil = this.clock + (rng.chance(this.shotSense()) ? TACTICS.settleTime : 0);
          const wait = seen.shotKind === 'jumper' ? 1 : TACTICS.finishDelay;
          this.jumpFrom = this.clock + rng.range(...tuning.jumpDelay) * wait;
        }
      }
      if (this.wantsJump) {
        if (seen.faking && !this.readFake) {
          this.readFake = true;
          const sees = Math.min(0.95, tuning.fakeRead + tuning.learning * this.fakeHabit * 0.5);
          if (rng.chance(sees)) this.wantsJump = false;
          // Fooled: up it goes, at once.
          else this.jumpFrom = this.settleUntil = this.clock;
        }
      }
      if (this.wantsJump && seen.stepping && !this.readStep) {
        this.readStep = true;
        if (rng.chance(tuning.stepRead)) this.jumpFrom = Math.max(this.jumpFrom, this.clock + TACTICS.stepWait);
      }
      if (this.wantsJump) {
        if (this.clock < this.jumpFrom) {
          this.goTo(me, foe.x + ux * 0.8, foe.z + uz * 0.8, seen.vx * 0.5, seen.vz * 0.5, gap > 1.6);
          return;
        }
        if (this.clock < this.settleUntil && speedOf(me) > TACTICS.settleSpeed) return;
        this.wantsJump = false;
        // With the hands up it is letting go that jumps.
        if (this.handsUp) this.handsUp = false;
        else this.jumpSteps = 2;
        // Jump at the shooter, not just straight up.
        this.goTo(me, foe.x + ux * 0.55, foe.z + uz * 0.55, seen.vx, seen.vz);
        return;
      }
      this.goTo(me, foe.x + ux * 0.8, foe.z + uz * 0.8, seen.vx * 0.5, seen.vz * 0.5, gap > 1.6);
      return;
    }

    // Sideways movement of the dribbler, seen facing the hoop.
    const across = seen.vx * -uz + seen.vz * ux;
    const slide = Math.abs(across) > 2.4 ? Math.sign(across) : 0;
    if (slide !== this.lastSlide) {
      if (slide !== 0 && gap < 3) {
        if (this.lastSlide === -slide || seen.action === 'crossover' || seen.action === 'spin') {
          // Changed direction hard. Biting means still going the old way.
          if (rng.chance(this.biteAside())) {
            this.biteUntil = this.clock + rng.range(...TACTICS.biteTime);
            this.biteX = -uz * -slide;
            this.biteZ = ux * -slide;
          }
        }
        this.overplay = rng.chance(this.biteAside()) ? 0.75 : 0;
      }
      this.lastSlide = slide;
    }
    const pulls = seen.action === 'stepBack' || seen.action === 'hesitation';
    if (pulls && !this.sawMove && gap < 3 && rng.chance(this.biteChance())) {
      // Fooled: it goes on backing up while they step back, and steps up to somebody who only seems to stop.
      const way = seen.action === 'stepBack' ? 1 : -1;
      this.biteUntil = this.clock + rng.range(...TACTICS.biteTime);
      this.biteX = ux * way;
      this.biteZ = uz * way;
    }
    this.sawMove = pulls;
    if (this.clock < this.biteUntil) {
      out.moveX = this.biteX;
      out.moveZ = this.biteZ;
      return;
    }

    if (this.brace(me, seen, gap)) return;

    // How much room to give: close on a shooter, loose far out.
    let room: number;
    if (seen.needsClear && !isBeyondArc(foe.x, foe.z)) room = TACTICS.roomTakeBack;
    else if (d > TACTICS.farFrom) room = TACTICS.roomFar;
    else if (d > TACTICS.shooterFrom) room = TACTICS.roomShooter;
    else room = TACTICS.roomInside;
    room += tuning.sag - this.drawn * TACTICS.crowdsOut;
    if (d > TACTICS.shooterFrom) room -= tuning.learning * this.outsideHabit * TACTICS.crowdShooter;
    // Somebody who guards the hoop like a goal lets you come, until you have shown that you need not.
    const within = tuning.staysWithin + this.drawn * TACTICS.comesOut;
    const mark = Math.min(Math.max(room, d - within), d - 0.3);

    const beaten = myD > d - 0.25 && gap > 0.5;
    const backsUp = this.drawn > 0 && myD > tuning.staysWithin + TACTICS.backsUp;
    if (beaten) {
      // Run back to a spot between the dribbler and the hoop.
      const toward = seen.vx * ux + seen.vz * uz;
      const lead = clamp(0.7 + toward * 0.22, 0.6, 2);
      this.goTo(me, foe.x + ux * lead, foe.z + uz * lead, seen.vx * 0.6, seen.vz * 0.6, me.stamina > 4 && !backsUp);
    } else if (this.goesForBall(me, seen, gap)) {
      // Up to the ball on the side where it is, past the body that is in the way, and still a little between them and the hoop.
      const ball = this.ballAhead(seen);
      const off = Math.max(0.05, Math.hypot(ball.x - foe.x, ball.z - foe.z));
      const wx = (ball.x - foe.x) / off + ux * TACTICS.staysInFront;
      const wz = (ball.z - foe.z) / off + uz * TACTICS.staysInFront;
      const near = (me.body.poke * TACTICS.stepsUp) / Math.max(0.2, Math.hypot(wx, wz));
      const x = ball.x + wx * near;
      const z = ball.z + wz * near;
      // Never past them: the way to the hoop stays closed, or a steal that fails is a free basket.
      const side = Math.hypot(seen.vx, seen.vz) < STEAL.idleSpeed ? TACTICS.aroundStill : TACTICS.goalSide;
      const short = Math.max(0, side - (x - foe.x) * ux - (z - foe.z) * uz);
      this.goTo(me, x + ux * short, z + uz * short, run.x * 0.5, run.z * 0.5);
    } else {
      const extra = this.clock < this.waitsUntil ? 0 : this.overplay * Math.sign(across);
      const lead = 0.5 + 0.45 * Math.min(TACTICS.mostTrust, tuning.anticipation);
      this.goTo(
        me,
        foe.x + ux * mark + -uz * extra,
        foe.z + uz * mark + ux * extra,
        run.x * lead,
        run.z * lead,
        // Sprint to stay in front of a drive, or to close out on open space.
        (Math.hypot(seen.vx, seen.vz) > me.body.run * 0.95 || gap > room + 0.8) && me.stamina > 12,
      );
    }
    if (gap < 3) {
      // Crossed a moment ago: it goes along to the side less hard, and keeps its feet for the next one. A straight drive gets by more easily.
      const aside = (out.moveX * -uz + out.moveZ * ux) * this.wiseNow() * TACTICS.cross.careful;
      out.moveX -= -uz * aside;
      out.moveZ -= ux * aside;
    }
    if (this.clock < this.waitsUntil && this.clock >= this.biteUntil) {
      // Not sure whether that step is meant: only as far to that side as costs nothing if it was not. The other way there is nothing to wait for.
      const along = (out.moveX * -uz + out.moveZ * ux) * seen.stepSide;
      const less = Math.max(0, along) * seen.stepSide * (1 - TACTICS.step.share);
      out.moveX -= -uz * less;
      out.moveZ -= ux * less;
    }

    this.maybeSteal(me, seen, gap);
    this.raise(me, seen, gap, d, canHold);
  }

  /** The start of a drive, or a fake? Nobody can see it. Whoever has been had a few times waits a moment, and is late if it was meant. */
  private readSteps(me: PlayerState, seen: Sight): void {
    if (this.clock >= this.judgesAt) {
      this.stepHabit *= TACTICS.step.forgets;
      this.judgesAt = Infinity;
    }
    if (seen.steps === this.sawSteps) return;
    this.sawSteps = seen.steps;
    if (Math.hypot(seen.x - me.pos.x, seen.z - me.pos.z) > TACTICS.step.within) return;
    if (seen.steps !== this.judged) this.judgesAt = this.clock + FIRST_STEP.fake;
    const trust = this.tuning.stepTrust * (1 - this.tuning.learning * this.stepHabit);
    if (!this.stepRng.chance(trust)) this.waitsUntil = this.clock + TACTICS.step.waits;
  }

  /** A shoulder fake: stops, goes hard to one side like a drive, and crosses over to the other. */
  private useStep(game: Game, me: PlayerState, foe: { x: number; z: number }): boolean {
    if (this.sells === 0) return false;
    const { out } = this;
    const { ux, uz, ahead } = this.lane(me, foe);
    const gap = Math.hypot(foe.x - me.pos.x, foe.z - me.pos.z);
    const steps = me.stepSide === this.sells && me.stepFor < FIRST_STEP.fake;
    const pushes = this.pushesUntil > 0;
    const off = !steps && (this.plan !== 'drive' || (pushes && this.clock > this.pushesUntil));
    if (off || this.clock > this.sellsUntil || ahead < 0.3 || gap > FIRST_STEP.near) {
      this.sells = 0;
      return false;
    }
    if (!steps && !pushes) {
      if (speedOf(me) > FIRST_STEP.from - 0.2) return true;
      this.pushesUntil = this.clock + TACTICS.step.pushes;
    }
    out.moveX = -uz * this.sells;
    out.moveZ = ux * this.sells;
    if (steps && me.stepFor >= this.sellsFor && game.pressGives(this.id) === 'cross') {
      out.crossover = true;
      this.side = -this.sells as 1 | -1;
      this.sells = 0;
      this.plan = 'drive';
      this.nextThought = this.clock + 0.4;
    }
    return true;
  }

  /** Decides to go: now and then it looks first as if it went the other way. */
  private maySell(me: PlayerState, gap: number, left: number): void {
    const { near, far, lasts, most } = TACTICS.step;
    const ready = me.crossoverCooldown <= 0 && me.stamina > TACTICS.showStamina && gap > near && gap < far && me.post === 0 && me.stepRest <= 0 && left > TACTICS.step.time;
    if (!ready || !this.stepRng.chance(this.tuning.stepFake)) return;
    this.sells = -this.side as 1 | -1;
    this.sellsFor = this.stepRng.range(...lasts);
    this.sellsUntil = this.clock + most;
    this.pushesUntil = 0;
  }

  /**
   * On guard against somebody in front of it within range, and off again once they are past or away.
   * A press at a shot is a jump, and it cannot have meant one before it has seen the shot: so it only begins
   * while the dribbler really has the ball and is not going up.
   */
  private raise(me: PlayerState, seen: Sight, gap: number, d: number, canHold: boolean): void {
    const { near, range, chance } = TACTICS.handsUp;
    const more = this.handsUp ? 1.3 : 1;
    const right = gap < near * more && d < range && hoopDistance(me.pos) < d && !seen.needsClear;
    // Taken down again too soon, it would be a tap, and that is a jump.
    if (this.handsUp && this.clock < this.handsFrom + HANDS_UP.tap + 0.04) return;
    if (!right) this.handsUp = this.weighedHands = false;
    else if (!this.weighedHands && canHold && this.clock >= this.eyesBallUntil) {
      this.weighedHands = true;
      this.handsUp = this.handsRng.chance(chance);
      this.handsFrom = this.clock;
    }
  }

  /** Someone comes straight in with their body: a good defender stops their feet and takes it. */
  private brace(me: PlayerState, seen: Sight, gap: number): boolean {
    if (gap > SHOULDER.range + girth(me.body, this.foe) + 0.5) this.met = false;
    const at = (seen.vx * (me.pos.x - seen.x) + seen.vz * (me.pos.z - seen.z)) / Math.max(0.1, gap);
    if (!this.met && gap < SHOULDER.range + girth(me.body, this.foe) + 0.25 && (me.touched > 0 || at > 1)) {
      this.met = true;
      if (this.rng.chance(this.tuning.braceChance)) this.braceUntil = this.clock + this.rng.range(...TACTICS.braceTime);
    }
    // It holds its ground for as long as they push into it, and lets go once they turn off or back out.
    const past = Math.hypot(seen.vx, seen.vz) - Math.abs(at);
    if (past > TACTICS.turnedOff || gap > SHOULDER.range + girth(me.body, this.foe) + 0.35) this.braceUntil = 0;
    return this.clock < this.braceUntil && hoopDistance(me.pos) < Math.hypot(seen.x, seen.z);
  }

  private watchBall(): void {
    this.eyesBallUntil = this.clock + this.rng.range(...TACTICS.eyesBall);
    this.eyesOff = this.rng.gauss() * TACTICS.eyesOff;
  }

  /** Where the dribble is by the time a hand gets there. */
  private ballAhead(seen: Sight): { x: number; z: number } {
    const ahead = this.tuning.reaction * this.tuning.anticipation;
    return { x: seen.ballX + seen.vx * ahead, z: seen.ballZ + seen.vz * ahead };
  }

  /** It has seen its chance, and whoever has the ball is not on the way past. */
  private goesForBall(me: PlayerState, seen: Sight, gap: number): boolean {
    const d = Math.max(0.2, Math.hypot(seen.x, seen.z));
    // Stepping up to somebody on their way in would only let them by.
    const comes = -(seen.vx * seen.x + seen.vz * seen.z) / d;
    const slow = Math.hypot(seen.vx, seen.vz) < TACTICS.chanceBelow && comes < TACTICS.chanceComing;
    const near = gap < me.body.poke + TACTICS.chanceWithin;
    return near && slow && this.clock < this.eyesBallUntil && seen.cover < TACTICS.careless && me.stealCooldown <= 0;
  }

  private maybeSteal(me: PlayerState, seen: Sight, gap: number): void {
    const { rng, tuning, out } = this;
    if (seen.playTime < TACTICS.settles || gap > me.body.poke + TACTICS.chanceWithin || me.stealCooldown > 0 || me.stamina < 18) return;
    const ball = this.ballAhead(seen);
    const far = Math.hypot(ball.x - me.pos.x - me.vel.x * STEAL.activeFrom, ball.z - me.pos.z - me.vel.z * STEAL.activeFrom);
    const near = gap < me.body.poke + TACTICS.triesWithin;
    if (near && rng.chance(tuning.stealRate * STEP)) {
      if (rng.chance(tuning.stealPatience)) this.watchBall();
      else {
        out.steal = true;
        return;
      }
    }
    // Left open: that is worth stepping up for.
    const open = seen.cover < TACTICS.careless && seen.bounces && this.clock >= this.looksFrom;
    if (open && this.clock >= this.eyesBallUntil) {
      this.looksFrom = this.clock + TACTICS.looksAgain;
      if (rng.chance(tuning.chanceRead)) this.watchBall();
    }
    if (this.clock < this.eyesBallUntil) {
      // Wait until the ball will be low, near and not behind the dribbler when the hand arrives.
      const phase = (seen.dribblePhase + Math.max(0, tuning.reaction + 0.09 + this.eyesOff) / seen.period) % 1;
      if (exposureAt(phase) < seen.loose / me.body.snatch) return;
      if (far > me.body.poke - TACTICS.sureOf) return;
      if (isShielded(me.pos, ball, this.guess(seen), seen.cover, this.foe.radius)) return;
      this.eyesBallUntil = 0;
      out.steal = true;
    }
  }

  /** Steps back into the court, out of the way of a ball that should not be touched. */
  private keepClear(me: PlayerState, x: number, z: number): void {
    const d = Math.max(0.1, Math.hypot(me.pos.x - x, me.pos.z - z));
    if (d > me.body.airGrab + 0.7) return;
    const inX = clamp(me.pos.x + (me.pos.x - x) / d, 0.6 - COURT.halfWidth, COURT.halfWidth - 0.6);
    const inZ = clamp(me.pos.z + (me.pos.z - z) / d, COURT.baselineZ + 0.6, COURT.topZ - 0.6);
    this.goTo(me, inX, inZ, 0, 0, true);
  }

  /** The ball is loose or in the air: read it and go get it. */
  private chase(me: PlayerState, seen: Sight): void {
    const { rng, tuning } = this;
    if (!this.readShot) {
      this.readShot = true;
      this.watchesLine = rng.chance(tuning.reboundRead);
      if (!rng.chance(tuning.reboundRead)) this.watchUntil = this.clock + rng.range(...TACTICS.watchTime);
    }
    if (me.action !== 'free' && me.action !== 'land') return;

    const settled = seen.ballSettled;
    if (!settled) {
      // A shot on its way: take a spot in front of the hoop, on the far side.
      const flat = Math.max(0.5, Math.hypot(seen.ballVx, seen.ballVz));
      const x = clamp((seen.ballVx / flat) * 0.9, -1.3, 1.3);
      this.goTo(me, x, 1.5, 0, 0, hoopDistance(me.pos) > 3.2 && me.stamina > 20);
      return;
    }
    if (this.clock < this.watchUntil) return;

    // Run to where the ball will be, not to where it was: eyes are late, but they do read a path.
    const late = tuning.reaction * (1 - tuning.pathRead);
    const { x, y, z, wait } = meetBall(
      me,
      { x: seen.ballX, y: seen.ballY, z: seen.ballZ, vx: seen.ballVx, vy: seen.ballVy, vz: seen.ballVz },
      tuning.reaction * tuning.pathRead,
    );
    if (wait === null && this.watchesLine && !seen.ballMine) {
      // It goes out off the other player before anybody gets there: hands off, and it is ours.
      this.keepClear(me, x, z);
      return;
    }
    const limit = COURT.halfWidth + 0.6;
    const bx = clamp(x - seen.ballVx * late, -limit, limit);
    const bz = clamp(z - seen.ballVz * late, COURT.baselineZ - 0.6, COURT.topZ + 0.6);
    this.goTo(me, bx, bz, 0, 0, true);

    // Up in the air is the first place to get it: jump in time.
    const rise = riseTime(me, y);
    if (wait !== null && rise !== null && rise > 0 && wait <= rise + JUMP.gather + STEP && me.stamina > 8) {
      if (rng.chance(tuning.reboundRead * STEP * 25)) this.jumpSteps = 2;
    }
  }
}

import type { Body } from '../sim/body.ts';
import { USUAL_BODY } from '../sim/body.ts';
import { acrossAxis } from '../sim/first-step.ts';
import type { Game } from '../sim/game.ts';
import { dribblePeriod, exposure, isDribbling, sitting } from '../sim/hands.ts';
import { isUpForGrabs } from '../sim/loose.ts';
import type { Prize } from '../sim/prize.ts';
import type { GameRules } from '../sim/rules.ts';
import { STREET_RULES } from '../sim/rules.ts';
import type { Action, Cross, Finish, Flourish, Form, HandMove, Phase, PlayerId, Round, ShotFlight, ShotKind } from '../sim/types.ts';
import { lerp, rightX, rightZ, wrapAngle } from '../sim/vec.ts';
import { DRIBBLE, SHOULDER, STAMINA } from '../config.ts';

/**
 * What drawing code gets to see. Everything here is read-only: the renderer,
 * the sound and the screens can never change the game.
 */
export interface PlayerView {
  id: PlayerId;
  /** How tall, heavy and strong they are. */
  body: Body;
  /** Feet. y is height above the ground. */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Speed along the ground. */
  speed: number;
  /** Speed the feet are working toward. The difference is what the body leans into. */
  wantX: number;
  wantZ: number;
  /** Facing. Matches rotation.y of a model that looks toward -z. */
  yaw: number;
  action: Action;
  actionTime: number;
  /** Length of the current action where it has a fixed one (landing, stumble, reach). */
  actionLength: number;
  airborne: boolean;
  hasBall: boolean;
  /** The ball is on the bounce. With the ball but not dribbling, it is in the hands. */
  dribbling: boolean;
  /** 0..1: turned sideways to keep the ball away from a close defender. */
  guarded: number;
  /**
   * -1..1: how far shoulders and weight are in a first step to the side, 1 to their own right. It goes smoothly through 0 when
   * a crossover takes them back the other way. Nobody can see from it whether the step is meant.
   */
  firstStep: number;
  /** 1 right, -1 left. handSide moves smoothly between them during a crossover. */
  ballHand: 1 | -1;
  handSide: number;
  /** 0 ball in the hand, 1 ball on the floor. */
  ballDown: number;
  dribblePhase: number;
  /** Seconds this bounce takes. */
  dribblePeriod: number;
  /** The way the ball takes to the other hand in a crossover. */
  cross: Cross;
  /** Playing with the ball: what this bounce is, how far along it is, 0..1, and what the next one is going to be. */
  flourish: Flourish | null;
  flourishFor: number;
  coming: Flourish | null;
  /** Set from the start of a shot until landing. */
  shotKind: ShotKind | null;
  /** Jumped at a fake. */
  bit: boolean;
  /** 0..1: how far a defender's hands are up, on the ground and through the jump that follows. */
  hands: number;
  /** 0..1: 0 the arms are low and out to both sides, 1 they are high. */
  high: number;
  /** 0..1: how far they have turned the back to the defender, and seconds that they have leaned on them. */
  post: number;
  leaned: number;
  /** 0..1: how far down on the ground they are, because nobody stands there any more. */
  sits: number;
  shotForm: Form;
  /** Seconds left of holding on to the ring. */
  hang: number;
  /** 0 when the shot starts, 1 at the top of the jump, above 1 on the way down. */
  shotProgress: number;
  /** Seconds of the last steps before the one that jumps: a euro step or a run along the baseline. */
  shotSteps: number;
  /** The ball has left the hands in this jump. */
  released: boolean;
  /** 0..1. */
  stamina: number;
  winded: boolean;
  /** Minds the ball: a hand has just come for it. */
  alert: boolean;
  /** Stands still for long enough to hold a shoulder. */
  feetSet: boolean;
  sprinting: boolean;
}

export interface BallView {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Turning speed in radians per second around each axis. */
  spinX: number;
  spinY: number;
  spinZ: number;
  owner: PlayerId | null;
  inNet: boolean;
  shot: ShotFlight | null;
}

export interface GameView {
  /** Seconds of play since the game began. Stands still while paused. */
  time: number;
  phase: Phase;
  phaseTime: number;
  players: [PlayerView, PlayerView];
  ball: BallView;
  offense: PlayerId;
  needsClear: boolean;
  /** Nobody has the ball, and there is no shot left to block. */
  upForGrabs: boolean;
  /** What a press on Shoot would turn into for you, while you have the ball. */
  shotAhead: ShotKind;
  /** Which finish that would be, near the hoop. */
  finishAhead: Finish;
  /** What the small button would do for you right now with the ball. */
  handMove: HandMove;
  /** How near you are to a crossover on the beat: 1 is now. See beatOf in src/sim/game.ts. */
  beat: number;
  shotClock: number;
  /** Seconds left in a game with a clock. */
  clock: number | null;
  /** The next basket wins. */
  overtime: boolean;
  rules: GameRules;
  /** The row of shots that is on, in practice only. */
  round: Round | null;
  score: [number, number];
  winner: PlayerId | null;
  /** What the winner is doing with the ball. */
  prize: Prize | null;
}

/** A foot of a moving player that has just come down. Seen by the figures, heard by the shoes. */
export interface Footfall {
  player: PlayerId;
  x: number;
  z: number;
  /** Speed of the body along the ground. */
  vx: number;
  vz: number;
  /** 0..1: how hard this foot has to brake the body or turn it aside. A foot that speeds it up slides nowhere. */
  strain: number;
}

const blankPlayer = (id: PlayerId): PlayerView => ({
  id,
  body: USUAL_BODY,
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  speed: 0,
  wantX: 0,
  wantZ: 0,
  yaw: 0,
  action: 'free',
  actionTime: 0,
  actionLength: 0,
  airborne: false,
  hasBall: false,
  dribbling: false,
  guarded: 0,
  firstStep: 0,
  ballHand: 1,
  handSide: 1,
  ballDown: 0,
  dribblePhase: 0,
  dribblePeriod: DRIBBLE.periodStanding,
  cross: 'front',
  flourish: null,
  flourishFor: 0,
  coming: null,
  shotKind: null,
  bit: false,
  hands: 0,
  high: 0,
  post: 0,
  leaned: 0,
  sits: 0,
  shotForm: 'jumper',
  hang: 0,
  shotProgress: 0,
  shotSteps: 0,
  released: false,
  stamina: 1,
  winded: false,
  alert: false,
  feetSet: false,
  sprinting: false,
});

const blankView = (): GameView => ({
  time: 0,
  phase: 'check',
  phaseTime: 0,
  players: [blankPlayer(0), blankPlayer(1)],
  ball: {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spinX: 0,
    spinY: 0,
    spinZ: 0,
    owner: null,
    inNet: false,
    shot: null,
  },
  offense: 0,
  needsClear: false,
  upForGrabs: false,
  shotAhead: 'jumper',
  finishAhead: 'layup',
  handMove: 'cross',
  beat: 0,
  shotClock: 0,
  clock: null,
  overtime: false,
  rules: STREET_RULES,
  round: null,
  score: [0, 0],
  winner: null,
  prize: null,
});

/**
 * Keeps the last two steps of the game and blends between them, so motion is
 * smooth on any display while the game itself always runs at a fixed rate.
 */
export class ViewBuffer {
  private from = blankView();
  private to = blankView();
  private readonly out = blankView();
  private readonly lastShot: [ShotKind | null, ShotKind | null] = [null, null];
  private readonly lastForm: [Form, Form] = ['jumper', 'jumper'];
  private readonly lastApex: [number, number] = [0.4, 0.4];
  private readonly lastBend: [number, number] = [0.1, 0.1];
  private readonly lastSteps: [number, number] = [0, 0];

  constructor(game: Game) {
    this.capture(game);
    this.capture(game);
  }

  /** Call once after every game step. */
  capture(game: Game): void {
    const v = this.from;
    this.from = this.to;
    this.to = v;
    v.time = game.time;
    v.phase = game.phase;
    v.phaseTime = game.phaseTime;
    v.offense = game.offense;
    v.needsClear = game.needsClear;
    v.upForGrabs = isUpForGrabs(game.phase, game.ball);
    v.shotAhead = game.shotAhead(0);
    v.finishAhead = game.finishGives(0);
    v.handMove = game.handMove(0);
    v.beat = game.beatOf(0);
    v.shotClock = game.shotClock;
    v.clock = game.clock;
    v.overtime = game.overtime;
    v.rules = game.rules;
    v.round = game.round;
    v.score[0] = game.score[0];
    v.score[1] = game.score[1];
    v.winner = game.winner;
    v.prize = game.prize;

    const { ball } = game;
    const b = v.ball;
    b.x = ball.pos.x;
    b.y = ball.pos.y;
    b.z = ball.pos.z;
    b.vx = ball.vel.x;
    b.vy = ball.vel.y;
    b.vz = ball.vel.z;
    b.spinX = ball.spin.x;
    b.spinY = ball.spin.y;
    b.spinZ = ball.spin.z;
    b.owner = ball.owner;
    b.inNet = ball.inNet;
    b.shot = ball.shot;

    for (const p of game.players) {
      const o = v.players[p.id];
      o.body = p.body;
      o.x = p.pos.x;
      o.y = p.pos.y;
      o.z = p.pos.z;
      o.vx = p.vel.x;
      o.vy = p.vel.y;
      o.vz = p.vel.z;
      o.speed = Math.hypot(p.vel.x, p.vel.z);
      o.wantX = p.wantX;
      o.wantZ = p.wantZ;
      o.yaw = p.facing;
      o.action = p.action;
      o.actionTime = p.actionTime;
      o.actionLength = p.actionLength;
      o.airborne = p.airborne;
      o.hasBall = ball.owner === p.id;
      o.dribbling = o.hasBall && isDribbling(p);
      o.guarded = p.guarded;
      const axis = acrossAxis(p);
      o.firstStep = p.firstStep * (rightX(p.facing) * axis.x + rightZ(p.facing) * axis.z);
      o.ballHand = p.ballHand;
      o.handSide = p.handSide;
      o.dribblePhase = p.dribblePhase;
      o.dribblePeriod = dribblePeriod(p);
      o.cross = p.cross;
      o.flourish = p.flourish;
      o.flourishFor = p.flourishFor;
      o.coming = p.coming;
      o.ballDown = exposure(p);
      o.stamina = p.stamina / STAMINA.max;
      o.winded = p.winded;
      o.alert = p.alert > 0;
      o.feetSet = p.setFor >= SHOULDER.setAfter;
      o.sprinting = p.sprinting;

      if (p.shot) {
        this.lastShot[p.id] = p.shot.kind;
        this.lastForm[p.id] = p.shot.form;
        this.lastApex[p.id] = p.shot.apexTime;
        this.lastBend[p.id] = p.shot.bend;
        this.lastSteps[p.id] = p.shot.steps;
      } else if (p.action !== 'shoot') {
        this.lastShot[p.id] = null;
        this.lastForm[p.id] = 'jumper';
      }
      o.shotKind = this.lastShot[p.id];
      o.bit = p.bit;
      o.hands = p.hands;
      o.high = p.high;
      o.post = p.post;
      o.leaned = p.leaned;
      o.sits = sitting(p);
      o.shotForm = this.lastForm[p.id];
      o.hang = p.hang;
      o.released = o.shotKind !== null && p.shot === null;
      const bend = this.lastBend[p.id];
      const total = bend + this.lastApex[p.id];
      const since = p.action === 'gather' ? Math.max(0, p.actionTime - this.lastSteps[p.id]) : bend + p.actionTime;
      o.shotProgress = o.shotKind ? since / total : 0;
      o.shotSteps = o.shotKind ? this.lastSteps[p.id] : 0;
    }
  }

  /** `t` is how far the display is between the last two steps, 0..1. */
  sample(t: number): GameView {
    const { from: a, to: b, out } = this;
    out.time = lerp(a.time, b.time, t);
    out.phase = b.phase;
    out.phaseTime = b.phaseTime;
    out.offense = b.offense;
    out.needsClear = b.needsClear;
    out.upForGrabs = b.upForGrabs;
    out.shotAhead = b.shotAhead;
    out.finishAhead = b.finishAhead;
    out.handMove = b.handMove;
    out.beat = b.beat;
    out.shotClock = b.shotClock;
    out.clock = b.clock;
    out.overtime = b.overtime;
    out.rules = b.rules;
    out.round = b.round;
    out.score[0] = b.score[0];
    out.score[1] = b.score[1];
    out.winner = b.winner;
    out.prize = b.prize;
    Object.assign(out.ball, b.ball);
    out.ball.x = lerp(a.ball.x, b.ball.x, t);
    out.ball.y = lerp(a.ball.y, b.ball.y, t);
    out.ball.z = lerp(a.ball.z, b.ball.z, t);
    for (const id of [0, 1] as const) {
      const pa = a.players[id];
      const pb = b.players[id];
      const po = out.players[id];
      Object.assign(po, pb);
      po.x = lerp(pa.x, pb.x, t);
      po.y = lerp(pa.y, pb.y, t);
      po.z = lerp(pa.z, pb.z, t);
      po.yaw = pa.yaw + wrapAngle(pb.yaw - pa.yaw) * t;
    }
    return out;
  }
}

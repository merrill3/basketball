import type { Flourish, HandleName, PrizeKind } from '../config.ts';
import type { Body } from './body.ts';
import type { Vec3 } from './vec.ts';

/** 0 is the human player, 1 is the opponent. The rules treat both the same. */
export type PlayerId = 0 | 1;
export const other = (id: PlayerId): PlayerId => (id === 0 ? 1 : 0);

/** Everything a player can ask for. People and the computer both play through this. */
export interface PlayerInput {
  /** Wanted direction along the ground, in court space. Length 0..1. */
  moveX: number;
  moveZ: number;
  sprint: boolean;
  /** Held: jump while down, shoot on release when holding the ball. */
  shoot: boolean;
  steal: boolean;
  crossover: boolean;
}

export const idleInput = (): PlayerInput => ({
  moveX: 0,
  moveZ: 0,
  sprint: false,
  shoot: false,
  steal: false,
  crossover: false,
});

export type Action =
  /** On the ground and in control: running, dribbling, guarding. */
  | 'free'
  /** Bending the knees before leaving the ground. */
  | 'gather'
  /** In the air with a shot, layup or dunk. */
  | 'shoot'
  /** In the air without the ball, to block or rebound. */
  | 'jump'
  /** Just landed. */
  | 'land'
  /** Reaching for the ball. */
  | 'steal'
  /** Off balance after a missed steal or a crossover. */
  | 'stumble'
  | 'crossover'
  /** Rolling around a defender, back first. */
  | 'spin'
  /** A hop away from the defender. */
  | 'stepBack'
  /** Rising up on the run as if to stop. */
  | 'hesitation'
  /** Showing a jump shot with the feet on the ground. */
  | 'fake'
  /** Leaning into a defender to make room. */
  | 'shoulder';

/** What the small button does with the ball in hand. The stick decides. */
/** What is left of a bounce when a move of the hands begins. */
export interface BounceLeft {
  /** See PlayerState.dribblePhase, and how high the hand was and how high it catches the ball after the floor, in meters. */
  phase: number;
  top: number;
  caught: number;
  /** Seconds after the start of the move until it is on the floor (0 if it has been there) and in the hand. */
  floorIn: number;
  handIn: number;
}

export type HandMove = 'cross' | 'spin' | 'stepBack' | 'hesitation' | 'shoulder';

export type ShotKind = 'jumper' | 'layup' | 'dunk';
/** What a press near the hoop turns into. The stick decides, as with the moves of the hands. */
export type Finish = 'layup' | 'floater' | 'euro' | 'reverse' | 'hook';
export type Timing = 'early' | 'perfect' | 'late';
export type Pressure = 'open' | 'contested' | 'smothered';

/** A shot that has started but has not left the hands. */
export interface ShotAttempt {
  kind: ShotKind;
  /** How the ball gets up there. Changes the picture, not the aim. */
  form: Form;
  /** Taken from outside the arc. */
  outside: boolean;
  /** Take-off speed, and seconds from take-off to the top of the jump. */
  jumpSpeed: number;
  apexTime: number;
  /** The shoot key came up. The ball leaves as soon as it can. A dunk does not wait for it. */
  letGo: boolean;
  /** Pressed for a dunk that somebody then stood in the way of. The ball goes near the top by itself. */
  broken: boolean;
  /** Where the ball comes down on a dunk, aim error included. Worked out anew on the way up, until it goes down. */
  slam: Vec3 | null;
  /** Seconds of the last step, until the feet leave the ground. */
  bend: number;
  /** Seconds on the ground before that: the two steps of a euro step, or the way along the baseline. */
  steps: number;
  /** The side a euro step ends on, as a direction. */
  sideX: number;
  sideZ: number;
  /** How lucky the slam is: two numbers around 0 that the pressure of a defender multiplies. */
  luck: [number, number] | null;
  /** Speed toward the hoop when it began. */
  run: number;
  /** A dunk that turns the body: which way it looked, how far it turns, and from when until when, in seconds since the shot began. */
  turnFrom: number;
  turnBy: number;
  turnAt: number;
  turnEnd: number;
}

/**
 * Ways to finish: a jump shot, an overhand layup, a finger roll, off both feet with both hands;
 * a floater, a layup out of a euro step, one from the far side of the ring, a hook over the shoulder; a dunk with one hand, with two, a windmill,
 * one from far behind the head, one with the back to the ring, and one after a full turn.
 */
export type Form = 'jumper' | 'lay' | 'roll' | 'power' | 'floater' | 'euro' | 'reverse' | 'hook' | 'one' | 'two' | 'mill' | Trick;

/** Dunks that the stick asks for. */
export type Trick = 'tomahawk' | 'behind' | 'around';

/** Ways to bring the ball to the other hand. */
export type Cross = 'front' | 'between' | 'behind';

export type { Flourish, HandleName };

export interface PlayerState {
  id: PlayerId;
  /** Position of the feet. y is height above the ground. */
  pos: Vec3;
  vel: Vec3;
  /** Yaw in radians. 0 faces the hoop end. */
  facing: number;
  /** How fast the body is turning, in radians per second. */
  turning: number;
  action: Action;
  /** Seconds since the current action began. */
  actionTime: number;
  /** Length of the current action, where it has a fixed one. */
  actionLength: number;
  airborne: boolean;
  stamina: number;
  /** Ran dry: no sprinting until stamina recovers a little. */
  winded: boolean;
  sprinting: boolean;
  /** Which hand dribbles: 1 right, -1 left. handSide follows it smoothly. */
  ballHand: 1 | -1;
  handSide: number;
  /** 0..1 through one bounce. 0 and 1 are in the hand, DRIBBLE.floorAt is on the floor. */
  dribblePhase: number;
  /** Bounces so far. No two in a row are quite the same. */
  bounces: number;
  /** The way the ball takes to the other hand in a crossover, and how many there were. */
  cross: Cross;
  crosses: number;
  /** Plays with the ball like this. */
  handle: HandleName;
  /** What they do with the ball after a win. */
  prize: PrizeKind | null;
  /** How tall and strong they are, and how fast, high and far that takes them. */
  body: Body;
  /** What this bounce is, if it is more than a bounce, for how many seconds it has been on its way, and what the next one is going to be. */
  flourish: Flourish | null;
  flourishFor: number;
  coming: Flourish | null;
  /** How fast the ball hit the floor in this bounce, or in the one before while it is on its way down. 0: there was none yet. */
  landed: number;
  /** The rest of the bounce that was on its way when a move of the hands began, until the ball is in the hand and a little longer. */
  bounceLeft: BounceLeft | null;
  /** Meters to the other player. */
  foeAt: number;
  /** The routine it belongs to, how many of it are done, and how many plain bounces there will be before the next routine. */
  routine: readonly Flourish[];
  routineDone: number;
  plain: number;
  /** Seconds since the ball came off the floor behind the back, between the legs or out of an in-and-out. */
  sinceOut: number;
  /** 0..1: how much a crossover on the beat has caught this defender on the wrong foot, and how much they expect the next one. */
  caught: number;
  wary: number;
  /** 0..1: how much they have gone along with a shoulder fake in the time they have to read it, or null if there was none. */
  bought: number | null;
  /**
   * -1..1: how far shoulders and weight have gone into a first step, 1 to the right as seen facing the hoop. It moves through 0,
   * it never jumps, and it does not say whether the step is meant.
   */
  firstStep: number;
  /** The side of the last one (0: there was none), seconds since it began, how many there were, and seconds until there can be another. */
  stepSide: 1 | -1 | 0;
  stepFor: number;
  steps: number;
  stepRest: number;
  /** This crossover comes out of one. */
  stepBack: boolean;
  /** Seconds since they were slow. */
  sinceSlow: number;
  /** Seconds spent moving away from the dribbling hand, for the natural hand switch. */
  awayTime: number;
  /** Has the ball in both hands and has not started to dribble. Nobody can reach it. */
  holding: boolean;
  /** 0..1: turned sideways, with the ball tucked away from a close defender. */
  guarded: number;
  /** 0..1: how well the ball is kept away from a hand. The same, but it goes on during a dribble move and begins with the play. */
  cover: number;
  /** Seconds left of minding the ball after a hand came for it, and seconds of dribbling on the spot so far. */
  alert: number;
  idle: number;
  /** Running away from the hoop with the ball, back turned to it, and for how many seconds they have run away so far. */
  backTurned: boolean;
  awayRun: number;
  shot: ShotAttempt | null;
  /** Layups and dunks so far. With room they take turns, too. */
  finishes: number;
  /** What the stick has asked for since the press for a dunk, and to which side of the way to the hoop. */
  trick: Trick | null;
  trickSide: 1 | -1;
  /** Seconds left in which the body turns no faster than the feet can step, after landing with the back to the court. */
  comesAround: number;
  /** Seconds left of holding on to the ring after a dunk. */
  hang: number;
  /** Speed the feet are working toward, along the ground. What the body does with it takes a moment. */
  wantX: number;
  wantZ: number;
  /** Where a steal lunges to, as a direction, and the speed a crossover goes for. */
  dashX: number;
  dashZ: number;
  /** The dribbler in front of this defender just cut back: time left to react, and the way that is wrong now. */
  cutTime: number;
  cutX: number;
  cutZ: number;
  /** Remaining time during which an early press of each action key still counts. */
  jumpBuffer: number;
  /** That press was for a dunk. It waits until they are close enough, also when the key is up again. */
  forDunk: boolean;
  /** What a run at the hoop was good for while the stick was still pushed, and the seconds since then. */
  ranFor: ShotKind;
  sinceRanFor: number;
  /** That press was for a layup or a dunk, as the button said. */
  forFinish: boolean;
  stealBuffer: number;
  crossoverBuffer: number;
  /** Time left after a catch in which a tap of the shoot key is ignored. */
  catchPause: number;
  /** Time left after a catch in which the feet stop at every line. */
  catchCare: number;
  stealCooldown: number;
  crossoverCooldown: number;
  shoulderCooldown: number;
  /** What the small button would do right now. */
  handMove: HandMove;
  /** For how many seconds that has been so. Below zero during anything but standing and running: then the button starts anew. */
  handMoveFor: number;
  /** The last thing it said before that for long enough to be read, and how many seconds ago it stopped saying so. */
  handMoveWas: HandMove;
  sinceWas: number;
  /** And the big one near the hoop: now, for how many seconds, and before that. */
  finish: Finish;
  finishFor: number;
  finishWas: Finish;
  /** The side of the last euro step the stick asked for, seen on the way to the hoop: 1 right, -1 left. */
  finishSide: 1 | -1;
  /** Which way the stick has been held, and for how many seconds. */
  heldX: number;
  heldZ: number;
  heldFor: number;
  /** Seconds since the push became firm to this side, seen facing the hoop: 1 right, -1 left, 0 no such push. */
  firmFor: number;
  firmSide: number;
  /** Where the ball was, as `handSide`, when a crossover began. */
  crossFrom: number;
  /** Seconds that the stick has pulled away from the defender. */
  pulls: number;
  /** Seconds since they last ran because the stick said so. */
  sinceRun: number;
  /** The side a spin goes to, seen from the dribbler: 1 right, -1 left. And where the body looked when it began. */
  spinSide: 1 | -1;
  spinFrom: number;
  /** The ball was in the wrong hand for the spin and goes across first. */
  spinCross: boolean;
  /** Seconds left in which the legs push harder, after a hesitation. */
  burst: number;
  /** Pushes right into the other player: the small button is a shoulder. */
  leans: boolean;
  /** Game time at which their last fake began. */
  fakedAt: number;
  /** This jump answered a fake. It cannot stop the shot after it. */
  bit: boolean;
  /** Seconds that it stays one, whatever the feet do. */
  leanHold: number;
  /** Cannot grab the ball while this is above 0. */
  noGrab: number;
  /** Knocked off stride by a defender's body while this is above 0. */
  bumped: number;
  /** Seconds that the feet have been set: standing still, without a push. */
  setFor: number;
  /** The other player's body was touching this one less than this long ago, while above 0. */
  touched: number;
  held: { shoot: boolean; steal: boolean; crossover: boolean };
  /** 0..1: how far a defender's hands are up. They stay up through the jump that follows. */
  hands: number;
  /** 0..1: where a defender's arms go: 0 low and out to both sides against a drive, 1 high against a shot. */
  high: number;
  /** 0..1: how much a defender's wide arm is in the way of this dribbler right now. */
  hindered: number;
  /** Seconds that a defender's arms still miss after a crossover on the beat. */
  armsMiss: number;
  /** Jump is held for that, for how many seconds, and how many are left in which having let go of it still becomes a jump. */
  raising: boolean;
  raisedFor: number;
  /** Has the back to the defender and backs them down. 0..1: how far the body has turned for that. */
  posting: boolean;
  post: number;
  /** Seconds that they have leaned on the defender, and since there was somebody to lean on. */
  leaned: number;
  unheld: number;
  /** Off balance because the defender stepped away from under them: on the way down backwards, with the ball in one hand. */
  sits: boolean;
  /** Radians that this spin turns the body. */
  spinBy: number;
  letGoFor: number;
}

/** A shot in the air. */
export interface ShotFlight {
  shooter: PlayerId;
  kind: ShotKind;
  form: Form;
  /** Taken from outside the arc. */
  outside: boolean;
  timing: Timing;
  /** Seconds from the top of the jump. Negative is early. */
  timingError: number;
  /** 0 open .. 1 smothered. */
  contest: number;
  /** Speed toward the hoop when it began. */
  run: number;
  pressure: Pressure;
  distance: number;
  /** The shooter had taken the ball back past the arc when needed. */
  legal: boolean;
  touchedRim: boolean;
  touchedBoard: boolean;
  touchedFloor: boolean;
  blocked: boolean;
}

/** One try of a round in practice. */
export interface Try {
  /** Where the shooter stood, or in Dribbling you as you pushed, in meters. */
  x: number;
  z: number;
  /**
   * Seconds from the right moment: the top of your jump, in Defense their feet leaving the ground, in Dribbling the
   * middle of the time in which a Cross after the push fools them. Negative is early.
   */
  off: number;
  /** You let go in time, whether the ball went in or not. In Dribbling: you pressed in time, and they fell for it. */
  good: boolean;
  /** How far the shot, or in Dribbling the push, had come at that moment, 1 at the right one. */
  progress: number;
  /** Dribbling only: which way you pushed, 1 to the right as seen facing the hoop. */
  side?: 1 | -1;
}

/** What a round of practice is about: your own shots, making them go the wrong way, or their shots. */
export type Part = 'shooting' | 'dribbling' | 'defense';

/** What Dribbling waits for: a push to the side, a firmer one, or the Cross after it. */
export type Asks = 'side' | 'farther' | 'cross';

/** A row of shots in practice: so many tries, and the ones that are done. */
export interface Round {
  part: Part;
  /** How far their shot has come while a circle helps you to go up in time, 1 as their feet leave the ground. Null without a circle. */
  closing: number | null;
  /** Null while there is nothing to do, and in the other parts. */
  asks: Asks | null;
  tries: Try[];
  total: number;
}

export interface BallState {
  pos: Vec3;
  vel: Vec3;
  /** Angular velocity in radians per second. */
  spin: Vec3;
  owner: PlayerId | null;
  lastTouch: PlayerId;
  shot: ShotFlight | null;
  /** Dropping through the net. */
  inNet: boolean;
  /** It has been higher than the ring and has not left by the side since, so if it drops now, it drops through. */
  wasOver: boolean;
  /** Seconds since the ball was last in someone's hands. */
  freeTime: number;
  /** Seconds a free ball has hardly moved. */
  stillTime: number;
  /** Where the hands want the ball, relative to the player's feet. */
  hold: Vec3;
  /**
   * Moves the ball smoothly into a new hold: where it started and how fast it
   * went, relative to the player's feet, how long the change takes, how high it arcs on the way, and
   * on which side it goes around the body: 1 left of the straight way, -1 right.
   */
  carryFrom: Vec3;
  carryVel: Vec3;
  carryTime: number;
  carryLength: number;
  carryArc: number;
  carrySide: 1 | -1;
  /** The ball just goes on, and `carryVel` is how far it still is from where the new hold wants it, in meters. */
  carryOn: boolean;
  /**
   * On the bounce the ball has a weight of its own: how far it is from where the hand would lead it,
   * how fast that changes, and the speed the dribbler had one step ago.
   */
  stray: Vec3;
  strayVel: Vec3;
  ledBy: Vec3;
}

export type Phase =
  /** Players return to their marks; play is about to start. */
  | 'check'
  | 'live'
  /** Whistle: a basket or a turnover, before the next check. */
  | 'dead'
  | 'over';

export type Violation = 'shotClock' | 'outOfBounds' | 'notCleared';
export type Surface = 'floor' | 'rim' | 'board' | 'fence' | 'pole';

/** What kept a reach from the ball: too far away, the ball still up in the dribbler's hand, their body in between, or they were on guard. */
export type Missed = 'far' | 'hand' | 'body' | 'ready';

export type GameEvent =
  | { type: 'bounce'; surface: Surface; speed: number; x: number; y: number; z: number }
  | { type: 'dribble'; player: PlayerId; x: number; z: number; low: boolean }
  | { type: 'jump'; player: PlayerId }
  | { type: 'land'; player: PlayerId; speed: number }
  | { type: 'bump'; player: PlayerId; speed: number }
  | { type: 'shot'; player: PlayerId; shot: ShotFlight }
  | { type: 'net'; speed: number }
  | { type: 'score'; player: PlayerId; points: number; shot: ShotFlight; clean: boolean }
  | { type: 'block'; player: PlayerId; x: number; y: number; z: number }
  | { type: 'reach'; player: PlayerId }
  /** `left`: what made the ball easy to take, if it was that. */
  | { type: 'steal'; player: PlayerId; left: 'idle' | 'winded' | 'move' | 'fast' | 'behind' | null }
  /** A reach that never got to the ball. */
  | { type: 'miss'; player: PlayerId; why: Missed }
  /** Got a hand on the dribble, but the dribbler held on to it. */
  | { type: 'touch'; player: PlayerId }
  | { type: 'stumble'; player: PlayerId; cause: 'reach' | 'crossover' | 'shoulder' | 'chair'; length: number }
  /** `caught`: 0..1, how much the other one was on the wrong foot, because it came on the beat. `fake`: it came right after a first step. */
  | { type: 'crossover'; player: PlayerId; side: 1 | -1; caught: number; fake: boolean }
  /** This defender went along with a first step that was a fake. */
  | { type: 'fooled'; player: PlayerId }
  /** A spin, a step back or a hesitation has begun. */
  | { type: 'move'; player: PlayerId; move: 'spin' | 'stepBack' | 'hesitation' }
  | { type: 'fake'; player: PlayerId }
  /** `held`: the defender had set their feet and did not move. */
  | { type: 'shoulder'; player: PlayerId; held: boolean }
  | { type: 'rebound'; player: PlayerId; offensive: boolean }
  | { type: 'pickup'; player: PlayerId }
  | { type: 'cleared'; player: PlayerId }
  | { type: 'violation'; player: PlayerId; kind: Violation }
  | { type: 'check'; offense: PlayerId }
  | { type: 'live'; offense: PlayerId }
  | { type: 'clockTick'; seconds: number }
  /** The clock ran out. With a tie, the next basket wins. `late` still had the ball in the hands for a shot. */
  | { type: 'timeUp'; tied: boolean; late: PlayerId | null }
  /** A try of a round in practice: the ball has just left the hand. */
  | { type: 'tried'; try: Try }
  /** Nobody wins a round of practice. */
  | { type: 'over'; winner: PlayerId | null };

export interface PlayerStats {
  points: number;
  insideMade: number;
  insideTaken: number;
  outsideMade: number;
  outsideTaken: number;
  layupsMade: number;
  layupsTaken: number;
  dunks: number;
  dunksTaken: number;
  blocks: number;
  steals: number;
  rebounds: number;
  turnovers: number;
  perfectReleases: number;
}

export const emptyStats = (): PlayerStats => ({
  points: 0,
  insideMade: 0,
  insideTaken: 0,
  outsideMade: 0,
  outsideTaken: 0,
  layupsMade: 0,
  layupsTaken: 0,
  dunks: 0,
  dunksTaken: 0,
  blocks: 0,
  steals: 0,
  rebounds: 0,
  turnovers: 0,
  perfectReleases: 0,
});

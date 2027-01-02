/**
 * Every tuning value of the game lives in this file. Only the loudness of the
 * sounds is elsewhere, in src/audio/tuning.ts.
 *
 * Units are meters, seconds and degrees unless a comment says otherwise.
 * Change a number, save, and the dev server reloads the game with it.
 * After a change to shooting, defense or the opponent, `npm run sim` prints the
 * new shot percentages and win rates.
 *
 * The rules are the same for both players. What differs between people is their body: height, weight and a few
 * talents (BUILDS), and speed, reach and jump follow from those in the same way for everybody, you included.
 * The computer gets nothing on top: OPPONENT at the bottom only says how it sees, decides and times things.
 */

/* ------------------------------------------------------------------ */
/* Simulation                                                          */
/* ------------------------------------------------------------------ */

export const SIM = {
  /** Game steps per second. Shot timing can never be finer than one step. */
  tickRate: 120,
  /** Ball physics runs this many times per step, so a fast ball cannot skip through the rim. */
  ballSubsteps: 4,
  /** Pull of gravity on the ball and the players. */
  gravity: 9.81,
};

/* ------------------------------------------------------------------ */
/* Court and hoop. The spot on the ground under the hoop is x 0, z 0.   */
/* +z runs from the hoop toward the top of the arc, +x is to the right. */
/* ------------------------------------------------------------------ */

export const COURT = {
  /** Distance from the middle of the court to each sideline. */
  halfWidth: 7.5,
  /** The baseline, behind the hoop. */
  baselineZ: -1.575,
  /** The far line, behind the top of the arc. */
  topZ: 11,
  /** Shots from outside this distance count as outside shots. */
  arcRadius: 6.75,
  /** Near the corners the arc becomes a straight line this far from the middle. */
  cornerX: 6.6,
  /** Free-throw line and paint, for the painted markings. */
  freeThrowZ: 4.225,
  keyHalfWidth: 2.45,
  /** Gap between the lines and the fence behind the hoop and at the far end, in meters. At the sides feet stop this far out as well. */
  fenceMargin: 1.9,
  /** Gap between the side lines and the fences at the sides, in meters. Only a loose ball gets that far. */
  sideMargin: 1.9,
  /** Where each possession starts: the offense here, the defender this far in front. */
  checkSpotZ: 7.7,
  checkGap: 1.9,
};

export const HOOP = {
  rimHeight: 3.05,
  /** Inner radius of the ring, and the thickness of the metal. */
  rimRadius: 0.2286,
  rimTube: 0.009,
  /** Front face of the backboard, measured from the middle of the ring. */
  boardFaceZ: -0.38,
  boardThickness: 0.04,
  boardHalfWidth: 0.9,
  boardBottom: 2.9,
  boardTop: 3.95,
  netLength: 0.42,
  poleZ: -2.55,
  poleRadius: 0.11,
  /** The arm between the pole and the board. */
  armHeight: 3.15,
  armRadius: 0.1,
};

/* ------------------------------------------------------------------ */
/* Ball                                                                */
/* ------------------------------------------------------------------ */

export const BALL = {
  radius: 0.12,
  /** Bounciness from 0 (dead) to 1 (keeps all its speed). */
  floorBounce: 0.77,
  rimBounce: 0.52,
  boardBounce: 0.71,
  fenceBounce: 0.3,
  bodyBounce: 0.35,
  /** Grip: how strongly each surface turns spin into movement. */
  floorGrip: 0.55,
  rimGrip: 0.4,
  boardGrip: 0.35,
  /** How quickly a rolling ball slows down, in meters per second, per second. */
  rollSlowdown: 1.3,
  /** Backspin on a jump shot, in turns per second. Softens rim and board bounces. */
  backspin: 2.2,
  /** Fastest a ball falls while the net is holding it. */
  netFallSpeed: 2.7,
};

/* ------------------------------------------------------------------ */
/* Movement                                                            */
/* ------------------------------------------------------------------ */

export const CONTROLS = {
  /** A key tapped this long before the move is possible still counts. A held Space waits longer. */
  inputBuffer: 0.13,
  /**
   * For this long after catching the ball, a tap of Space does nothing, so a jump meant for
   * the rebound never turns into a shot. A held Space goes up once the time is over.
   */
  catchPause: 0.18,
};

/**
 * Guarding help: near the ball handler your push works from where they are, and you run along with them.
 * It changes only what a person pushes: the way, by a limited turn, and how hard. A light push keeps up
 * with their run, and a full one at them ends at arm's length. Only on guard the feet move without a push. Settings switch it off.
 */
export const GUARD_HELP = {
  /** Full help up to the first distance from the ball handler, none past the second. */
  near: 3,
  far: 4.5,
  /** Share of their run that yours goes along with. */
  along: 0.8,
  /** A push to the side ends in front of them and one at them this far away, this firmly, per second. */
  gap: 1.2,
  firm: 5,
  /**
   * On guard, with the arms up, the feet go straight back by themselves while the ball handler comes on, with or without a
   * push: toward so much room, with this share of what it would take, and between these speeds of theirs it sets in. It ends
   * in front of the hoop, between these distances from it.
   */
  back: { room: 1.6, share: 0.47, from: [1.4, 3] as [number, number], hoop: [1, 2] as [number, number] },
  /**
   * On guard the feet also go sideways, back to the line between the ball handler and the hoop, with this share of what it
   * would take. They go by what eyes saw so many seconds ago, as long as the rebound help needs to see a ball. After a
   * crossover, a spin or a hesitation they go on the way they were going for so long: whoever believes the first step is
   * wrong. A thumb that pushes the other way across, at least this far, decides alone.
   */
  side: { share: 0.4, late: 0.28, believes: 0.42, own: 0.35 },
  /** A push against their run loses this share, and no push is turned by more than this many degrees. */
  against: 0.2,
  mostTurn: 35,
  /** Whoever keeps pushing against their run for so long, in seconds, means it: from then on the help fades. */
  insist: [0.25, 0.4] as [number, number],
  /** Seconds it is behind, like eyes are, and the share that is left while there is a crossover to read. */
  late: 0.1,
  crossover: 0.25,
};

/**
 * Rebound help: one press while nobody has the ball, and you run to it and go up in time. It presses only
 * what you could press as well. How soon you ask for it, and where you stand by then, is up to you.
 */
export const REBOUND_HELP = {
  /** Before the shot gets to the ring: the place in front of it, and how far toward the far side. */
  inFront: 1.5,
  farSide: 0.9,
  /** Nobody knows where a ball goes before it comes off the ring, and eyes take so long to see it, in seconds. */
  eyes: 0.28,
  /** The same after your own block or poke: you know where you hit it. */
  eyesOnMine: 0.12,
  /** It looks this many seconds ahead, and a bounce on the floor keeps this share of the speed. */
  ahead: 2.5,
  bounceKeeps: 0.8,
  /** Height that hands reach from the ground for sure, and distance at which they have the ball. */
  hands: 2.35,
  close: 0.45,
  /** Seconds lost for every m/s that is missing to a sprint. */
  start: 0.035,
  /** Closer than this the run slows down, so that you do not run past the ball. */
  brake: 0.5,
  /** A thumb that is pushed at least this far and points this well at the place, as a cosine, runs right to it. */
  push: 0.2,
  points: 0.3,
  /** The same while the shot is still on its way up: there it may just as well be a run to somewhere else. */
  pointsEarly: 0.77,
  /** Whoever pulls the other way for so long, in seconds, steers alone again. */
  letGo: 0.3,
  /** After your own block or poke the thumb still pushes the way it did on defense, so that takes longer. */
  letGoOfMine: 0.6,
};

/** The stick and buttons on phones and tablets. All distances are in pixels of the page, about 6 to a millimeter. */
export const TOUCH = {
  /** The thumb may wander this far before the player moves, and gets to a full run here. */
  rest: 7,
  fullRun: 34,
  /** Past the ring you sprint. Once you do, you may come back this far inside it. */
  ring: 56,
  keepSprint: 8,
  /** The stick follows a thumb that pulls farther than this. */
  longest: 74,
  /** A touch between the two buttons goes to the bigger one by this much. */
  shootExtra: 14,
  /**
   * The small button does nothing for this many seconds after the ball changed hands, so a
   * second tap on Steal is no crossover, and one on Cross no reach for the ball.
   */
  handPause: 0.3,
  /** Another finger on a button that was pressed this many seconds ago is no accident any more. */
  longestShot: 0.8,
  /** A steering thumb that has not stirred for this long, in seconds, loses the stick to one that moves. */
  silent: 0.4,
  /** A finger is where it was last heard of, give or take this many pixels. */
  lost: 130,
};

export const MOVE = {
  /** Top speeds in meters per second. */
  runSpeed: 4.4,
  sprintSpeed: 6.4,
  /** The player with the ball is slightly slower, so a good defender can recover. */
  withBallFactor: 0.94,
  /** Getting going. High, so the first step answers at once. */
  accel: 34,
  /** Building from a run to a sprint. Lower, so a sprint has weight. */
  sprintAccel: 13,
  /** Stopping, and braking to run the opposite way: that is what a defender does all the time. */
  brake: 26,
  brakeBack: 30,
  /** Changing direction at a run and at a full sprint. */
  turn: 28,
  sprintTurn: 15,
  /**
   * The push fades as the body gets near the speed it wants: it is never more than this many times
   * the speed that is still missing. Lower glides into a run and out of it, higher starts and stops
   * like a machine.
   */
  ease: 16,
  /** The weakest push, so that every stop comes to an end. */
  leastPush: 2,
  /** Between plays nobody is in a hurry to get going, or to stop. */
  walkAccel: 17,
  walkBrake: 8,
  /**
   * After the whistle the legs run on: this is how hard a player slows down then. They stroll back
   * once a play has ended without a basket, and jog to their marks at most this fast.
   */
  runOut: 9,
  stroll: 2,
  jogBack: 4.8,
  /**
   * With the ball your feet stop at a line, this hard, unless you keep running at it.
   * For the first moment after a catch they always do, in seconds: the run to the
   * ball does not carry you out.
   */
  lineBrake: 60,
  /** The feet stay inside too, so the body stops this far in front of a line. */
  lineRoom: 0.35,
  catchCare: 0.35,
  /** The fence gives: this close to it a body may still move toward it at this many times the distance, per second. */
  fenceCatch: 14,
  /**
   * Turning around: the fastest turn in degrees per second, how quickly it gets going and brakes again
   * in degrees per second squared, and how it eases into the end, in 1/seconds.
   */
  turnBody: { most: 860, start: 10500, stop: 10500, ease: 19 },
  /** How soon the body has turned to follow a shot, in 1/seconds. Lower is slower. */
  turnAfterShot: 7,
  /** Like turnBody, but in the air, where there is nothing to push against. */
  turnInAir: { most: 260, start: 1500, stop: 9000, ease: 9 },
  /** Width of each player's body: they cannot stand closer than twice this. */
  bodyRadius: 0.34,
  /**
   * Arms and hips give before the bodies meet. This much farther out you begin to feel the other
   * player; from there on it takes away speed (per second, at the inner end) and pushes back.
   */
  bodyGive: 0.13,
  contactGrip: 80,
  contactPush: 30,
  /** Two players who push at each other lock: this brakes the pair, per second. */
  contactLock: 25,
  /** From the feet to the top of the head. */
  bodyHeight: 1.92,
  /**
   * Share of a collision that the other body absorbs when a player stands still (0.5 = equal). Slower than
   * this speed it is no collision but a lean, and the one who stands takes less of it, down to nothing.
   */
  standingHold: 0.82,
  leanSpeed: 2,
  /** A player slower than this counts as standing still. */
  standingSpeed: 1.6,
  /**
   * Driving into a defender who is in the way knocks you off your stride, if you hit them at least
   * this fast: weak legs that come back over this time, and no sprint for the first part of it.
   */
  bumpSpeed: 1.8,
  bumpTime: 0.46,
  bumpAccel: 0.3,
  bumpNoSprint: 0.32,
};

/**
 * What a player brings along. Height and weight come first, and most of what a body can do follows from them the
 * way it does for real players: see src/sim/body.ts for the rules and BODY for how strong each effect is.
 * The rest says how this person differs from others of that size. 0.5 is usual, 0 and 1 are far from it.
 */
export interface Build {
  /** In meters and in kilograms. */
  height: number;
  mass: number;
  /** Length of the arms compared to others of this height. */
  arms: number;
  /** Talents between 0 and 1, where 0.5 is usual. How high they jump, how quick the first step and the turns are, how strong the upper body is, and how long the breath lasts. */
  spring: number;
  quick: number;
  strength: number;
  engine: number;
  /** How well they look after the ball, and how quick their hands are at somebody else's. */
  handling: number;
  hands: number;
  /** Plays with the back to the basket: see POST. */
  posts?: true;
}

/** The numbers above in MOVE, and those in JUMP, BLOCK and so on, are those of a player of this size. */
export const USUAL: Build = { height: 1.92, mass: 88, arms: 1, spring: 0.5, quick: 0.5, strength: 0.5, engine: 0.5, handling: 0.5, hands: 0.5 };

/** How much size matters. Each is a power: 0 would be nothing at all, 1 in proportion. */
export const BODY = {
  /** Jump height: heavier is lower, and pounds that the height does not explain cost more. */
  jumpMass: -0.25,
  jumpStout: -0.5,
  /**
   * Top speed. Real differences are more than twice as big. But whoever has the ball is only 6% slower than their
   * defender, and all of defense lives from that. It never differs by more than `mostSpeed` either way.
   */
  speedMass: -0.12,
  mostSpeed: 0.05,
  /** Getting going, and stopping and turning. This is where weight can be seen: a heavy body needs a third more room to stop than a light one. */
  startMass: -0.35,
  stopMass: -0.5,
  /** Breath that a sprint or a jump costs. */
  effortMass: 0.3,
  /** Shoving: a shoulder moves somebody by the square root of the difference in strength, within these. */
  shoveLeast: 0.75,
  shoveMost: 1.3,
  /** Two who push at each other: the stronger one gains ground at this many m/s times the share they are stronger by. */
  gainsGround: 2,
  /** Share of that when only the stronger one pushes, and the other one stands. */
  gainsOnSet: 0.6,
  /** What the skills above add between 0 and 1. */
  spring: 0.2,
  quickSpeed: 0.06,
  quickStart: 0.16,
  strength: 0.3,
  engine: 0.3,
  handling: 0.4,
  /** For quick hands: how often a dribbler loses the ball to them, and how soon they are back after a miss. And how much nearer to the dribbler's hand they still get it. */
  hands: 0.7,
  snatch: 0.5,
  /** A hand counts for this much more in front of a shooter for every meter it gets above the usual, within this share. */
  overTheTop: 1,
  overTheTopMost: 0.25,
  /** Share of a longer arm that shows when reaching around somebody for the ball. */
  poke: 0.6,
};

export const DRIBBLE = {
  /** Where the ball bounces: this far to the side of the body, and this far in front. */
  side: 0.36,
  forwardStanding: 0.3,
  forwardSprinting: 0.55,
  /** On the way to the mark between two plays the ball is bounced if it is farther than walkFrom, and picked up this close to it. */
  walkFrom: 1.8,
  walkTo: 0.7,
  /**
   * With a defender closer than guardNear, the dribbler bounces the ball beside the hip and turns
   * until it is this many degrees around the body from the defender (180 = right behind the body),
   * but never more than guardMaxTurn away from where they would look. The effect ends at guardFar.
   */
  guardNear: 1.15,
  guardFar: 1.8,
  guardAngle: 125,
  guardMaxTurn: 75,
  sideGuarded: 0.42,
  forwardGuarded: -0.06,
  /** Seconds the dribbler's body takes to follow a change of direction. */
  turnTime: 0.07,
  /** Whoever runs away from the hoop for longer than this turns their back to it. Anything shorter is a step back. */
  stepBack: 0.2,
  /**
   * Height of the ball in the hand: standing with nobody near, at a full sprint, with a defender close,
   * and in a crossover. Low means little time out of the hand.
   */
  heightStanding: 1.02,
  heightSprinting: 0.96,
  heightGuarded: 0.65,
  lowHeight: 0.62,
  /** Pulled around the body in a spin, and hanging in the hand while the dribbler hesitates. */
  spinHeight: 0.8,
  hangHeight: 1.04,
  /**
   * Seconds per bounce in the same situations, and from running speed on. On the run one bounce goes with
   * one left and one right step.
   */
  periodStanding: 0.78,
  periodRunning: 0.56,
  periodSprinting: 0.52,
  periodGuarded: 0.45,
  /** Meters per second from which on the dribble goes with the steps. */
  runsAt: 2.4,
  /** The ball is pushed down faster than it comes back up: it is on the floor after this share of a bounce. */
  floorAt: 0.43,
  /** Nobody with time on their hands dribbles like a clock: one bounce after the other takes this much longer or shorter. */
  rhythm: [1, 1.14, 0.78, 0.78, 1.18],
  /** And no bounce goes higher than this. */
  highest: 1.08,
  /** A bounce that takes the ball to the other hand is this much quicker. */
  switchPeriod: 0.7,
  /**
   * Off the floor the ball is never faster than it came down, and never much slower: between these shares of that
   * speed. A bounce that would have to be faster ends lower, and the next one brings the ball back up to the hand.
   */
  comesUp: [0.5, 0.92] as [number, number],
  /**
   * A spin, a step back or a hesitation can begin at any point of a bounce, and the ball comes back to the hand first. It is
   * in the hand if it is less than inHand of the way to the floor. Where a move has no time to wait, it takes at most hurryDown
   * seconds to the floor and hurryUp back to the hand, no faster than hurryMost in m/s. The hand then needs settle seconds to
   * its new height.
   */
  inHand: 0.3,
  hurryDown: 0.12,
  hurryUp: 0.16,
  hurryMost: 5,
  settle: 0.12,
  /**
   * The ball has a weight of its own: when the dribbler starts, stops or cuts, it goes on as it was
   * going until the hand has it again. How firmly it is led, per second, in the hand and on the floor,
   * and how far it may stray, in meters.
   */
  leadHand: 30,
  leadFloor: 9,
  strayMost: 0.24,
};

export const STAMINA = {
  max: 100,
  /** Drain and recovery per second. */
  sprintDrain: 21,
  recovery: 15,
  restingRecovery: 24,
  /** One-off costs. */
  jumpCost: 5,
  dunkCost: 14,
  stealCost: 9,
  crossoverCost: 8,
  spinCost: 11,
  stepBackCost: 10,
  hesitationCost: 6,
  shoulderCost: 14,
  /** Recovery per second while both walk back to their marks for the next play. */
  betweenPlays: 40,
  /** After running dry you cannot sprint again until you are back to this much. */
  sprintAgainAt: 25,
};

/* ------------------------------------------------------------------ */
/* Jumping and shooting                                                */
/* ------------------------------------------------------------------ */

export const JUMP = {
  /** Take-off speed. 3.8 gives a 0.74 m jump that peaks after 0.39 s. */
  speed: 3.8,
  /** Take-off speed for a dunk, about a 1.1 m jump. */
  dunkSpeed: 4.65,
  /** Knee bend before leaving the ground. A jump shot takes longer: see SHOT.windUp. */
  gather: 0.07,
  /** Slowed steps after landing, longer after your own jump shot (the shooter watches the ball) and after a shot of yours was blocked. */
  landTime: 0.12,
  followThrough: 0.4,
  /** Share of normal speed during that time. */
  landSpeed: 0.6,
  followSpeed: 0.35,
  /** Height a player can reach with feet on the ground. */
  reach: 2.45,
};

export const SHOT = {
  /**
   * Seconds from pressing Shoot until a jump shot leaves the ground: the ball dips, the knees bend.
   * This is what a defender reads. Shorter shots are harder to block than a person can react.
   */
  windUp: 0.16,
  /**
   * Release within this many seconds of the top of the jump and the game says perfect. For a jump shot that is only a
   * word: its chance falls smoothly from the very top on, without a step at this edge.
   */
  perfectWindow: 0.05,
  /** Outside the perfect window but inside this, the feedback says "a touch" early or late. */
  closeWindow: 0.1,
  /** The ball cannot leave the hands sooner than this after take-off, even on a quick tap. */
  earliestRelease: 0.1,

  /**
   * How far off the aim is, in meters at the rim. A clean swish needs the ball
   * within about 0.1 m of the middle of the ring; past roughly 0.15 m it
   * depends on the bounce.
   */
  /** Always there, even on an open shot at the very top of the jump. */
  baseError: 0.092,
  /** Added to it at the arc. It grows with the distance to the power of four: next to nothing inside, a lot from far out. */
  farError: 0.0216,
  /**
   * A perfect shot is aimed this far past the middle of the ring per meter of
   * distance, up to the cap. Long shots get help from the back of the ring, so
   * this is where the most shots drop.
   */
  aimPastPerMeter: 0.0085,
  aimPastMax: 0.06,
  /** From here on the feedback says that it was far. */
  farOut: 7.6,
  /**
   * Early shots go long and late shots fall short, by this much per second of
   * mistiming. The second number makes big mistakes grow faster than small ones.
   */
  timingDrift: 1.3,
  timingDriftGrowth: 6,
  timingDriftMax: 1.5,
  /** Mistiming also scatters the aim, in meters per second. Without it a guarded shot from far out hardly cares about the timing. */
  timingScatter: 1.2,
  /** Meters of scatter at full contest, for a perfect release as well. */
  contestError: 0.14,

  /** Peak of the ball's path above the rim: a base height plus some per meter of distance. */
  arcBase: 0.5,
  arcPerMeter: 0.165,

  /** Height of the ball at release, above the feet. */
  releaseHeight: 2.3,
  /** How much running speed carries into a jump shot. */
  carrySpeed: 0.35,
  /** Let go before the feet leave the ground and it was only a fake. It takes this many seconds, and the ball gets this high. */
  fakeTime: 0.3,
  /**
   * Whoever goes up this soon after a fake began, before they can have seen a real shot, jumped at the fake:
   * no block, and this share of the pressure while they are in the air. Seconds.
   */
  fakeLasts: 1,
  fakeEyes: 0.2,
  bitPressure: 0.35,
  fakeHeight: 1.86,
};

/** Shots near the rim on the move become a layup or a dunk. */
export const FINISH = {
  /** Only somebody whose hand gets this high at the top of a running jump dunks. The ring is at 3.05 m. */
  dunkTouch: 3.5,
  /** Largest distance from the hoop at which a moving shot becomes a layup. */
  range: 3.1,
  /** You must be moving toward the hoop at least this fast. */
  minSpeed: 2,
  /** Dunks need this much speed toward the hoop, this much stamina and this distance. */
  dunkSpeed: 4.7,
  dunkStamina: 16,
  dunkMinRange: 0.9,
  dunkMaxRange: 2.6,
  /** Press Shoot on a sprint at the hoop from this far, and you run on until you are close enough to dunk. */
  dunkFrom: 3.6,
  /**
   * A thumb is mostly lifted from the stick just before it presses. For this many seconds after that the run still counts
   * as what it was, as long as this share of the speed is left: a dunk, or shorter a layup, because a pull-up begins the
   * same way. A sprint that was good for a dunk goes on for one more step, in seconds. After the press it picks up
   * speed again by itself, until it is this close to the hoop.
   */
  lifted: { dunk: 0.35, layup: 0.2, step: 0.16, speed: 0.4, until: 1.4 },
  /** Layups forgive more than jump shots. */
  perfectWindow: 0.085,
  /**
   * What perfect is worth near the hoop, for floaters and hooks too. Outside the window the ball is at once off by this
   * many seconds more, and inside it only this share of the pressure of a defender gets through.
   */
  offStep: 0.03,
  perfectNerve: 0.7,
  timingDrift: 1.1,
  baseError: 0.022,
  contestError: 0.22,
  /** How far from the middle of the ring the body is at the top of a layup and of a dunk. */
  layupGap: 0.72,
  /**
   * With the ball still in the hand nobody flies nearer to it than this, because from there the ball meets the ring from below.
   * The way in ends over this many seconds.
   */
  layupLeast: { gap: 0.6, ease: 0.05 },
  dunkGap: 0.47,
  /** How far in front of the body a dunker still gets the ball down. Kept farther out, the ball meets the ring. */
  dunkReach: 0.78,
  /** Peak of a layup above the rim. */
  layupArc: 0.42,
  /**
   * A dunker leaves the ground this much faster than a steady flight to the ring would need, and reaches
   * for it on the way. That, and then the ring, brakes them at most this hard.
   */
  dunkEarly: 1.3,
  ringGrip: 40,
  /** Dunks are thrown down at this speed. */
  dunkThrow: 6.5,
  /** Error at full contest for a dunk. Past about 0.11 m the ball catches the ring. */
  dunkContestError: 0.135,
  /** Somebody stands in the way of a dunk after the press: it becomes a layup that leaves the hand this much off the top. */
  brokenOff: 0.1,
  /** Knee bend of the last step before a layup or a dunk. */
  lastStep: 0.14,
  /**
   * The finish looks like the way there, for both players. Slower than this it goes up off both feet, with both hands.
   * Next to a defender this near a layup is mostly rolled in past their arms, and every other dunk needs both hands.
   * With the defender beaten, this much farther from the hoop, and this much speed there is time for a show: see TRICKS.
   */
  offBothFeet: 2.8,
  closeRange: 1.3,
  beatenBy: 0.3,
  /** Nearer to the hoop than this nobody rolls it in: the ball would come up under the ring. */
  rollRange: 1.9,
  showSpeed: 5.3,
  /** After a basket the dunker holds on to the ring: feet this high, at least and at most this long, longer with more speed. */
  hangHeight: 0.8,
  /** Farthest from the middle of the ring that the hands still hold on to it. */
  hangReach: 0.6,
  hangTime: [0.12, 0.42] as [number, number],
  /** And the ring stops the flight this hard, in m/s per second. */
  hangBrake: 22,
};

/* ------------------------------------------------------------------ */
/* Defense                                                             */
/* ------------------------------------------------------------------ */

/**
 * Finishes past a defender near the hoop. The stick picks one: let go on the run for a floater, to the side for a
 * euro step, on along the baseline for a reverse layup. Straight at the hoop stays a layup.
 */
/**
 * Dunks for show. They go in as often as the plain ones. After the press the stick picks one: let go for a tomahawk,
 * to the side for a full turn that way, back for one with the back to the ring.
 */
export const TRICKS = {
  /** Less than this along the way to the hoop is to the side, less than the other is back: cosines. */
  side: 0.55,
  back: -0.5,
  /** The stick counts until this many seconds after the feet have left the ground. */
  until: 0.06,
  /** The body has turned by this share of the way to the top. It gets going and stops over this share of the turn. */
  turned: 0.96,
  ease: 0.3,
  /** Straight on, with the defender beaten and at `FINISH.showSpeed`, every other dunk is one of these, in turn. */
  show: ['tomahawk', 'mill', 'behind', 'around'] as const,
  /** Landing with the back to the court: how fast the body comes around, in degrees per second, and for how long that holds. */
  comeAround: { most: 380, time: 0.6 },
};

export const FINISH_MOVES = {
  /** The defender counts when they are this near, at least this far ahead, and at most this far off the straight way. */
  sees: 2.7,
  ahead: 0.25,
  aside: 1.35,
  /** The stick has to be let go for this many seconds, so that a thumb on its way to the button does not count. */
  letGo: 0.08,
  /** Once the button says one of them it stays while the limits are missed by no more than this: meters, cosine, and share of the speed. */
  keep: 0.3,
  keepAim: 0.12,
  keepSpeed: 0.7,
};

export const FLOATER = {
  /** Nearest and farthest from the hoop: no farther than a layup, so that a pull-up stays a jump shot. It needs a run that ended at most `within` seconds ago. */
  range: [1.3, 3.1] as [number, number],
  within: 0.38,
  /** Up at once and not very high: the ball is gone before a blocker is up there. Let go before that, it is a fake. */
  bend: 0.09,
  jumpSpeed: 2.65,
  /** Share of the run that carries on in the air, and the fastest that is. */
  carry: 0.5,
  carryMax: 2.1,
  /** Peak above the rim: over any hand. */
  arc: 1.15,
  arcPerMeter: 0.1,
  /** Harder to time and to aim than a layup, but a hand in front of it bothers it less. */
  perfectWindow: 0.065,
  baseError: 0.03,
  errorPerMeter: 0.011,
  timingDrift: 1.7,
  contestError: 0.17,
};

/**
 * With the back to the basket: see src/sim/post.ts. Only for those whose build says `posts`: nobody
 * yet, how people play comes later. Distances to the defender are
 * between the two bodies, not between their middles.
 */
export const POST = {
  /** It begins with a push into a defender this near, straight ahead (cosine), no faster than this, between these distances from the hoop. */
  near: 0.42,
  ahead: 0.7,
  fast: 2.7,
  from: 7.6,
  until: 0.9,
  /** And it lasts until they are farther away than this, or no longer in between. */
  keeps: 0.85,
  aheadKeeps: 0.25,
  /** Seconds to turn the back to them, and to come around again. */
  turnIn: 0.34,
  turnOut: 0.24,
  /** So far around from the hoop the body ends up, in degrees: the shoulder leads, and the ball is on the far side. */
  turn: 148,
  /** Share of a run that is left with the back ahead. */
  speed: 0.46,
  /** Where the ball bounces, seen from the body. */
  forward: 0.3,
  side: 0.36,
  /**
   * Meters per second that a push gains against somebody of the same strength, as the ball goes down, and the share of
   * it between two bounces. Somebody who pushes back, or stands with set feet, gives less.
   */
  gains: 1.15,
  between: 0.2,
  against: 0.42,
  set: 0.5,
  /**
   * Pulling the chair: after leaning for this long, with nobody there for so many seconds and that one moving off at this
   * speed, whoever still pushes falls. Seconds until they stand again, and their speed on the way down.
   */
  leansAfter: 0.4,
  notices: 0.07,
  forgets: 0.3,
  pulled: 1,
  falls: 0.9,
  fallSpeed: 1.7,
  /** Down there by this share of the time, and on the way up again from this one on. The ball bounces low and beside the legs. */
  downBy: 0.28,
  upFrom: 0.6,
  sitHeight: 0.5,
  sitForward: 0.16,
  sitSide: 0.54,
};

/** Over the shoulder, side-on, with the arm that is farther from the defender. Only out of a back to the basket. */
export const HOOK = {
  range: [0.9, 3.7] as [number, number],
  /** Seconds for the step into it, a small jump, and the share of the speed that is left. */
  bend: 0.3,
  jumpSpeed: 2.3,
  carry: 0.35,
  /** So far around from the hoop the body stays, in degrees. */
  turn: 82,
  /** Peak above the rim. */
  arc: 0.95,
  arcPerMeter: 0.1,
  /** Harder than a layup, easier than a floater: it is all they ever practice. */
  perfectWindow: 0.06,
  baseError: 0.03,
  errorPerMeter: 0.016,
  timingDrift: 1.5,
  contestError: 0.19,
  /** The shoulder keeps this much of a hand away that comes from the hoop, and nothing of one from the side of the ball. */
  shield: 0.45,
};

export const EURO = {
  /** Nearest and farthest from the hoop. Closer in there is no room for two steps, and they end in the defender's arms. */
  range: [3.4, 4.4] as [number, number],
  minSpeed: 1.7,
  /** Whoever already runs to that side faster than this, in m/s, has nobody to fool any more: that stays a layup. */
  across: 2.4,
  /** The stick is to the side when at most this much of it points at the hoop, and at least this much (cosines). */
  aim: [-0.35, 0.6] as [number, number],
  /** Seconds of the two steps: one the wrong way, then a long one to the side that the stick points to. */
  steps: 0.46,
  turn: 0.14,
  /** Speeds to the side in the first and the second step, and toward the hoop in both. */
  wrong: 1.7,
  right: 6.2,
  on: [2.8, 2.6] as [number, number],
  /** The jump goes to the ring on that side: this many meters over from the straight way. */
  around: 0.9,
  /** How hard the feet push, in m/s per second. */
  push: 62,
  staminaCost: 7,
  /** Toward the baseline only if this much of the court is left in front of the board at the end, going so far aside and on. */
  room: 0.4,
  goes: [1.1, 0.7] as [number, number],
};

export const REVERSE = {
  /** Nearest and farthest from the hoop. Closer in the plain layup is there sooner. */
  range: [3, 4] as [number, number],
  minSpeed: 2.2,
  /** The defender is beside you or ahead, at most this far behind: from there nobody reaches a layup. */
  behind: 0.15,
  /** You come along the baseline: at most this share of the way to the hoop leads away from it. */
  slant: 0.6,
  /** The stick points at the hoop or past it, at least this much (cosine). */
  aim: 0.72,
  /** Nobody may stand this near to the straight way, in meters to the side. */
  clear: 0.7,
  /** Speed along the baseline, and the most extra time on the ground to get there. */
  speed: 4.7,
  stepsMax: 0.3,
  /** Where the body is at the top: this far past the ring, and this far out from the board. */
  past: 0.95,
  out: 0.27,
  /** Until they are this far from passing the ring it looks like a layup on the near side, and whoever jumps at it jumps there. */
  gone: 0,
  /** Blind over the shoulder: harder than a layup. But the ring keeps a defender on the other side off it, up to this share. */
  perfectWindow: 0.07,
  baseError: 0.035,
  shield: 0.4,
};

export const CONTEST = {
  /** Full pressure at this distance or closer, none beyond the far one. */
  near: 0.85,
  far: 2.5,
  /** Share of the pressure that counts with feet on the ground and when jumping. */
  standing: 0.62,
  jumping: 1,
  /**
   * A defender behind the shooter only counts this much, and one who jumps after a layup this much. A dunk goes
   * down with both feet over them: only somebody in front of you is a real problem.
   */
  behind: 0.3,
  chasing: 0.6,
  chasingDunk: 0.34,
  /** What the on-screen feedback calls "contested" and "smothered". */
  contestedAt: 0.18,
  smotheredAt: 0.58,
};

/**
 * The small button with the body on a defender and the stick pushing into them: a shoulder that makes room.
 * Whoever has set their feet takes it, and then the one who pushed is knocked off their stride.
 */
export const HAND_MOVES = {
  /** A defender this close and between you and the hoop is the one the stick is measured against. Otherwise it is the hoop. */
  sees: 3.2,
  /** Seconds from the end of one move until the next one. */
  cooldown: 0.45,
  /**
   * If the button changes its word for this many seconds only because the players moved, a press still gives what it
   * said before: that is what the thumb was going for. The stick counts as held still within this angle (its cosine).
   */
  grace: 0.2,
  still: 0.9,
  /** Nobody can have read a word that stood there for less than this. */
  readable: 0.12,
  /** A word on the button stays for this many seconds, or nobody could read it. Only a thumb that has moved this short ago gets a new one sooner. */
  stays: 0.4,
  answer: 0.06,
  /** With the body on the defender it makes room for Shoulder after this long. */
  gives: 0.15,
};

/**
 * A firm push to the side out of a slow dribble, with a defender near: shoulders and weight go that way at once. If the stick
 * stays there it was the start of a drive. Cross after it cuts back the other way, and then it was a fake.
 */
export const FIRST_STEP = {
  /** A defender no farther away than this, in meters, and a dribbler no faster than this, in m/s, */
  near: 3,
  from: 1.5,
  /** pushes the stick at least this far (1 is all the way), with at least this share of it across the way to the hoop. */
  firm: 0.7,
  aside: 0.55,
  /** The push has to be new, and the dribbler slow until just now: no longer ago than this, in seconds. */
  fresh: 0.12,
  /** Seconds until the body is all the way into it, and out of it again. Quick people take less, heavy ones more. */
  rise: 0.15,
  fall: 0.28,
  /** After this long it is a run like any other, and Cross this long after it began still cuts back against it. In seconds. */
  lasts: 0.35,
  fake: 0.5,
  /** Seconds from one of them until the next. */
  rest: 0.6,
  /** In the crossover out of it the weight stays for the first number of seconds, then goes over to the other side in about the second, this far. */
  stays: 0.04,
  turns: 0.1,
  over: 0.6,
  /** A defender who went along with the step at the first speed was not fooled at all, at the second one all the way. In m/s. */
  bought: [0.8, 2.6] as [number, number],
  /** From this much on it counts as fallen for. */
  fell: 0.5,
};

/** The stick at a defender who is near but does not touch you yet: roll around them, back first. */
export const SPIN = {
  /** A spin goes all the way around. Out of a stance with the back to the basket (see POST) it is only the rest of the way, if that is more than this many degrees. */
  wholeTurn: 100,
  /** Farther away than this it is a crossover. Once the button says Spin it keeps its word for this much longer, in meters. */
  range: 1.75,
  keep: 0.2,
  /** And a press that comes a little late still counts this much farther away. */
  late: 0.3,
  /** How straight the push has to go at them, and how much less is enough once the button says so (1 is dead on). */
  aim: 0.8,
  keepAim: 0.68,
  /**
   * For this many seconds after the button first says Spin it does not turn into Shoulder, even if the bodies touch.
   * A thumb needs that long to answer. Whoever goes on pushing gets the shoulder.
   */
  promise: 0.1,
  /** With the stick this far off the straight way you choose the side yourself. */
  choose: 0.33,
  time: 0.46,
  speed: 4.5,
  /** Way of the feet, in degrees off the straight way at the defender: first past them, then on. */
  wide: 80,
  past: 12,
  /** The ball stays in the pulling hand until this share of the move. Then one low bounce takes it to the other one. */
  pullUntil: 0.6,
  /** A ball in the hand on the side of the spin first goes across with a quick low bounce, over this share of the move. */
  crossUntil: 0.32,
  /**
   * Where the ball is held meanwhile, ahead of the body and to its side in meters: close to the hip, the body turns around it.
   * And how far ahead of the feet it bounces.
   */
  hip: { forward: 0.13, side: 0.33 },
  bounceAhead: 0.75,
};

/** The stick away from the defender: a hard stop and a hop backward. */
export const STEP_BACK = {
  /** How straight away the push has to go, and how much less is enough once the button says so. */
  aim: 0.7,
  keepAim: 0.55,
  /** Whoever has pulled away for longer than this, in seconds, is running and not stepping back any more. */
  within: 0.4,
  time: 0.4,
  /** The front foot digs in, then the hop, then the feet stop for a shot. Seconds. */
  plant: 0.06,
  lands: 0.27,
  /** From here on a press of the big button goes straight into the shot. */
  shoots: 0.31,
  speed: 5.4,
};

/** Letting go of the stick on the run: the dribbler rises as if to stop, and then goes. */
export const HESITATION = {
  /** You must have run this fast, no longer ago than this, in seconds. */
  from: 2.6,
  within: 0.3,
  /** It ends with the next push of the stick, but not before the first number, and by itself after the second. */
  least: 0.16,
  most: 0.55,
  /** Share of the run that is left in the meantime. */
  keeps: 0.3,
  /** Afterwards the legs push with all they have for so long, and the ball slows them down only by this factor. */
  burst: 0.5,
  withBall: 1,
};

export const SHOULDER = {
  /** Middle of one body to the middle of the other, and how straight the push has to go at them (1 is dead on). */
  range: 0.98,
  aim: 0.72,
  /** The same two while you are already leaning on them, and for how long it counts at least, in seconds. */
  keep: { range: 1.18, aim: 0.45, time: 0.35 },
  /** A press that comes a little late still reaches somebody this close. */
  late: 1.35,
  /** Length of the move, and when the shoulder lands. */
  time: 0.24,
  lands: 0.06,
  /** Speed of the step behind it, before and after it lands, and the speed it gives a defender whose feet are not set. */
  speed: 3.2,
  after: 0.9,
  push: 4.6,
  /** They are off balance for this long. */
  stagger: 0.34,
  /** Feet are set once they have stood still for this long, slower than this, and the chest faces the push, in degrees. */
  setAfter: 0.16,
  setSpeed: 0.95,
  setFacing: 75,
  /** Speed that is left of the push against set feet, and the speed the one who pushed bounces back with. */
  setPush: 0.7,
  /** Power of the difference in strength there: somebody much stronger moves even set feet back a step. */
  setWeight: 8,
  bounce: 1.7,
  /** Seconds until the next shoulder, and from the end of one until the next crossover. */
  cooldown: 1.1,
  recover: 0.2,
};

export const BLOCK = {
  /** Size of the blocking hand around its center. */
  handRadius: 0.16,
  /** The hand goes for the ball: height of the shoulder above the feet, and how far the palm gets from there. */
  shoulder: 1.565,
  arm: 0.8,
  /** It stays at least this high above the shoulder and this close to where the body faces, in degrees. */
  lowest: 0.3,
  aside: 70,
  /** Seconds after take-off between which the arm is all the way up, and how long it takes to come down. */
  armUp: [0.08, 0.3] as [number, number],
  armDown: 0.12,
  /** A ball that is still in the shooter's hands can be reached from this height above their feet on: at their forehead. */
  fromHeight: 1.97,
  /**
   * A jump at a shooter carries you toward the ball, if you face them and do not pull away: from this
   * close by, to this far from the ball, and by at most this much change of speed.
   */
  leapRange: 2.3,
  leapGap: 0.45,
  leapPush: 3,
  /**
   * Slowest and fastest speed the hand gives a blocked ball, and least and most turn to one side, in radians
   * from where the blocker looks. Straight on it would land in the shooter's hands again. This way it lies on the
   * blocker's side, so whoever goes after their own block gets it about six times in seven.
   */
  swat: [2, 3.8] as [number, number],
  aim: [1.6, 2.7] as [number, number],
  /** How often a blocker next to a line gets to look for a direction that keeps the ball in. 1 is pure luck. */
  tries: 3,
  /** Seconds until the shooter can go for the ball again, and until the blocker can: a block is no catch. */
  recover: 0.6,
  follow: 0.4,
};

/**
 * Jump held on defense, while the other one has the ball and is not going up: hands up, knees loaded. Letting go
 * while they go up is a jump without the bend of the knees. Letting go of nothing only takes the hands down.
 */
export const HANDS_UP = {
  /** Seconds until the hands are all the way up, and until they are down again. */
  rise: 0.18,
  fall: 0.14,
  /** Top speed on guard, as a share of a run, with the arms high and with the arms wide. Nobody sprints like that. */
  speed: 0.7,
  speedWide: 1,
  /**
   * Wide arms in the way of a dribbler who goes past or across: how near in meters, fading out over the second number, and
   * the share of their speed it costs. Going back is free, and so are a spin and a shoulder. A crossover on the beat makes
   * the arm miss for this many seconds; any other is shorter.
   */
  lane: { reach: 1.6, fade: 0.35, slow: 0.35, missed: 0.6 },
  /** Share of the pressure on a shot that counts with raised hands and feet on the ground: see CONTEST.standing. */
  standing: 0.74,
  /** Share of the bend of the knees that is left for the jump, see JUMP.gather: the push toward the ball still takes a moment. */
  bend: 0.4,
  /** A press shorter than this, in seconds, is a tap: a plain jump, whatever the other one does. */
  tap: 0.16,
  /** Let go this many seconds before they go up, and it still counts. */
  early: 0.1,
  /** Whoever lets go this soon after a fake began, in seconds, went for it: eyes and thumb come that much later. */
  fooled: 0.5,
  /** Seconds the arms take from wide and low to high, or back. */
  change: 0.25,
  /** They go high for a dribbler slower than this, in m/s, and stay there until that one is faster than the second. */
  highFor: [1.4, 2.2],
};

/** When a jump at their shot would get there. In practice the ring under you turns white for it. */
export const CALL = {
  /** Seconds that a quick thumb needs. The bend of the knees comes on top of it: see JUMP.gather. */
  thumb: 0.16,
  /** Share of the way up of a shot after which the ring does not turn white any more, and after which it goes dark, in a game too. */
  from: 0.35,
  until: 0.5,
  /** Next to a jump shooter or behind them a hand gets nowhere: least share of the pressure that has to be left there. */
  front: 0.4,
};

/** Ways to play with the ball on the spot or on a jog: through the legs, behind the back, low in front, in and back out, hard down, and way up. */
export type Flourish = 'between' | 'behind' | 'front' | 'inOut' | 'pound' | 'high';

export interface FlourishTuning {
  /** Seconds from hand to hand, height of the ball in the hand, and the share of the time that the hand keeps it before it goes down. */
  time: number;
  height: number;
  carry: number;
  /** Up to this speed in m/s, and with a defender no closer than this. */
  most: number;
  room: number;
  /** A steal works once the ball is this far out of the hand: less than STEAL.exposedAt, so it is easier to reach. */
  loose: number;
}

/**
 * What dribblers do with the ball on their own while they size somebody up: nobody presses anything for it, and it
 * never holds up a press. By itself it does nothing to a defender. But a crossover that comes just as the ball comes out from
 * between the legs, from behind the back or out of an in-and-out catches them with their weight on the wrong foot.
 */
export const FLAIR = {
  kinds: {
    between: { time: 0.5, height: 0.62, carry: 0.08, most: 3.6, room: 1.27, loose: 0.36 },
    behind: { time: 0.56, height: 0.74, carry: 0.3, most: 4.4, room: 1.27, loose: 0.38 },
    front: { time: 0.44, height: 0.56, carry: 0.06, most: 3.6, room: 1.3, loose: 0.26 },
    inOut: { time: 0.56, height: 0.72, carry: 0.36, most: 4.4, room: 1.5, loose: 0.32 },
    pound: { time: 0.46, height: 0.8, carry: 0.05, most: 3.8, room: 1.27, loose: 0.42 },
    high: { time: 0.98, height: 1.5, carry: 0.03, most: 3, room: 1.4, loose: 0.3 },
  } as Record<Flourish, FlourishTuning>,
  /** On a jog the body is up, so the ball comes up to at least this height in the hand. */
  jogging: 0.84,
  /** On the run there are this many plain bounces more between two of them. */
  running: 2,
  /** On the beat is a crossover at most this many seconds after the ball has come off the floor, on its way into the hand. */
  beat: 0.36,
  /**
   * What that does to a defender who is near (all of it up to `full` meters, nothing from `none` on): until the
   * time to read the crossover is over, their legs push this much less hard against the way that is wrong now.
   */
  full: 2.2,
  none: 3.2,
  heavy: 0.55,
  /** Feet that have been set for this many seconds are hard to catch: only this share of it is left. */
  setAfter: 0.15,
  set: 0.35,
  /** Whoever was caught is on their guard: every time takes away this much of the next, down to `least`, and it is forgotten after so many seconds. */
  wary: 0.35,
  least: 0.4,
  forget: 24,
};

export type HandleName = 'calm' | 'showy' | 'quick' | 'heavy' | 'sly' | 'springy' | 'thrifty' | 'lanky' | 'steady';

/**
 * How somebody plays with the ball: what follows what, how many plain bounces there are in between, and how long and how high
 * each of them is, times the usual. The rules above are the same for everybody.
 */
export interface Handle {
  /** The hand they shoot with, 1 the right and -1 the left. A layup or a dunk goes with the hand that has the ball. */
  shoots: 1 | -1;
  routines: readonly (readonly Flourish[])[];
  rest: readonly [number, number];
  pace: number;
  height: number;
}

export const HANDLES: Record<HandleName, Handle> = {
  /** Unhurried and clean. */
  calm: {
    routines: [['between'], ['between', 'front'], ['between', 'behind'], ['inOut', 'front'], ['between', 'between'], ['behind']],
    rest: [2, 3], pace: 1, height: 1, shoots: 1,
  },
  /** All show: twice around the back, up over the head, and long pauses in between. */
  showy: {
    routines: [['behind', 'behind'], ['high', 'between'], ['between', 'between', 'behind'], ['inOut', 'inOut'], ['high', 'front']],
    rest: [2, 4], pace: 1.1, height: 1.1, shoots: 1,
  },
  /** Low and quick, three in a row. */
  quick: {
    routines: [['front', 'front', 'between'], ['between', 'behind', 'front'], ['inOut', 'front', 'between'], ['between', 'front'], ['behind', 'between', 'between']],
    rest: [1, 2], pace: 0.8, height: 0.82, shoots: 1,
  },
  /** Pounds the ball like a drum, and then changes hands once. */
  heavy: {
    routines: [['pound', 'pound', 'between'], ['pound', 'between'], ['between', 'pound'], ['pound', 'behind'], ['pound', 'front']],
    rest: [1, 3], pace: 1.06, height: 1.04, shoots: 1,
  },
  /** Fakes with the ball instead of tricks: out to the side and back, over and over. */
  sly: {
    routines: [['inOut', 'inOut', 'front'], ['front', 'inOut'], ['inOut', 'behind'], ['front', 'between', 'front'], ['inOut', 'between']],
    rest: [1, 2], pace: 0.86, height: 0.88, shoots: 1,
  },
  /** The ball jumps as much as the player: up high, a hard pound, and through. */
  springy: {
    routines: [['high', 'between'], ['pound', 'high'], ['high', 'behind', 'behind'], ['high', 'inOut'], ['front', 'pound', 'high']],
    rest: [1, 3], pace: 0.92, height: 1.1, shoots: 1,
  },
  /** Nothing that does not have to be: long stretches of plain, low bounces, and then one old trick. With the left hand. */
  thrifty: {
    routines: [['pound'], ['inOut'], ['behind'], ['pound', 'inOut'], ['front']],
    rest: [3, 6], pace: 1.08, height: 0.92, shoots: -1,
  },
  /** The floor is far away: slow bounces, way up high, and never in between those legs. */
  lanky: {
    routines: [['high'], ['behind'], ['high', 'behind'], ['inOut'], ['high', 'high']],
    rest: [3, 5], pace: 1.12, height: 1.04, shoots: 1,
  },
  /** Like the tick of an indicator: one hard bounce like the other, and changing lanes only when it has to be. */
  steady: {
    routines: [['pound', 'pound'], ['pound'], ['front'], ['pound', 'pound', 'front']],
    rest: [2, 4], pace: 1.02, height: 0.94, shoots: 1,
  },
};

export const STEAL = {
  /** When the hand is out, after pressing the key. */
  activeFrom: 0.05,
  activeTo: 0.17,
  /** Distance from your body to the ball that still counts. */
  reach: 1.07,
  /** Half-angle in front of you that the hand covers, in degrees. */
  halfAngle: 80,
  /** The ball must be this far from the dribbling hand (0 = in the hand, 1 = on the floor). */
  exposedAt: 0.45,
  /** With a defender close the dribbler keeps the ball low and tight: only so near the floor can a hand get in. */
  guardedAt: 0.75,
  /** The same while the dribbler plays with the ball: a little easier. */
  playingAt: 0.72,
  /** Share of all that care that is left in the middle of a crossover, a spin or a step back, and how near the floor the ball has to be then. */
  moving: 0.8,
  crossingAt: 0.9,
  /** The ball is protected when the dribbler's body is within this distance of your reach. With you close, the other arm is out as well. */
  shield: 0.27,
  guardedShield: 0.38,
  /**
   * How well a dribbler minds the ball, compared to usual with a defender in front: for so many seconds after a hand came
   * for it, after dribbling on the spot for about so long, and out of breath. Less care leaves the ball higher and more open.
   */
  alert: 2.2,
  alertCare: 1.8,
  idleSpeed: 1.4,
  idle: [0.9, 1.8] as [number, number],
  idleCare: 0.3,
  windedCare: 0.4,
  /** Chance that a dribbler who minds the ball as usual holds on to it although a hand gets there, and the highest it can get. */
  held: 0.45,
  mostHeld: 0.9,
  /** Speed that such a touch gives the bounce. */
  touchKnock: 2,
  /** Seconds that the arm stays out after such a touch. */
  touchTime: 0.1,
  /** Somebody who lost the ball while coming at the defender faster than this ran it into them, and one who left faster was caught from behind. In meters per second. */
  fast: 2,
  /** Chance that a steal is clean. Otherwise the ball is knocked loose for both to chase. */
  cleanChance: 0.75,
  /** The knock sends it up and past the thief, slow enough to run down: speed along the ground and upward. */
  pokeSpeed: [1.3, 2.4] as [number, number],
  pokeUp: [2.8, 3.8] as [number, number],
  /** After knocking it loose, the thief needs this long before they can pick it up. */
  pokeTime: 0.2,
  /** Forward lunge speed. */
  lunge: 2.6,
  /** Seconds off balance after a miss (see STUMBLE for the speed), and until the next reach after that. */
  missStumble: 0.7,
  /** The same after a reach that got as far as the ball, only at the wrong moment or around the wrong side of the body. */
  nearStumble: 0.5,
  cooldown: 0.35,
};

export const CROSSOVER = {
  /** Toward the side that has the ball already it stays in that hand, and comes in this far on the way: 1 is the middle of the body. */
  keepsIn: 0.6,
  /** Length of the move, which ignores the stick, and its sideways speed. */
  time: 0.22,
  speed: 6.1,
  /** How hard the outside foot pushes off, and how the push fades out near the full speed, per second. */
  push: 90,
  ease: 34,
  /** Share of forward speed kept through the move. */
  keepForward: 0.45,
  cooldown: 0.5,
  /** A defender this close can be beaten by the move. */
  range: 3.2,
  /**
   * Closer than this, the ball never crosses in front of the defender's hands: it goes through the legs,
   * or behind the back from this speed on. With more room the three ways take turns.
   */
  closeRange: 1.25,
  behindSpeed: 3,
  /** Seconds they have to stop pushing the old way. Whoever still does after that loses their balance. */
  readTime: 0.4,
  /** Speed the wrong way at which that starts to matter. */
  leanFrom: 1.2,
  /** Seconds off balance per meter per second beyond that, and the cap. */
  stumblePerLean: 0.16,
  stumbleMax: 0.7,
  /** Shorter stumbles than this are ignored. */
  stumbleMin: 0.12,
};

export const STUMBLE = {
  /** Share of normal speed while off balance. */
  speedFactor: 0.28,
  /** Share of normal braking and turning: the body slides on the way it was going. */
  grip: 0.23,
};

export const REBOUND = {
  /** Distance at which hands can take a loose ball, on the ground and in the air. */
  reach: 0.78,
  airReach: 0.85,
  /** A ball this low is picked up even with the knees already bent for a jump. */
  scoop: 1.7,
  /** Pulling the ball down in the air slows you this hard, so you land near the catch. */
  airBrake: 20,
  /** A shot this high over the ground cannot be blocked any more. From then on it is about the rebound. */
  overHands: 3,
  /** After losing the ball you cannot grab it back for this long. */
  fumbleTime: 0.4,
};

/* ------------------------------------------------------------------ */
/* Rules                                                               */
/* ------------------------------------------------------------------ */

/**
 * The games to choose from on the page of a neighbor, one line each and in this order: points to win, or seconds on the clock,
 * and what a basket from inside and from outside the arc counts. The name is what the browser remembers.
 */
export const GAMES = [
  { name: '5', points: 5, inside: 1, outside: 2 },
  { name: '11', points: 11, inside: 1, outside: 2 },
  { name: '20', points: 20, inside: 2, outside: 3 },
  { name: '30', points: 30, inside: 2, outside: 3 },
  { name: '50', points: 50, inside: 2, outside: 3 },
  { name: '1:00', seconds: 60, inside: 2, outside: 3 },
  { name: '2:30', seconds: 150, inside: 2, outside: 3 },
  { name: '4:00', seconds: 240, inside: 2, outside: 3 },
] as const;
/** The game a new player gets, and whoever had chosen one that is gone. */
export const USUAL_GAME: (typeof GAMES)[number]['name'] = '11';

/** The same in every game. */
export const RULES = {
  shotClock: 14,
  /** Pause after a basket and after a turnover, before the ball goes to the top. */
  afterScore: 1.5,
  afterTurnover: 1.15,
  /** Seconds in which players try to be back on their marks, and the shortest wait before play starts. */
  checkTime: 1.6,
  checkMinTime: 0.75,
  /**
   * When play starts the ball is safe in both hands. The dribble begins with the first step, or
   * after this long without one.
   */
  checkHold: 1.2,
  /** A game with a clock ends with the play before, if there would be less than this left: too little for any shot. */
  tooShort: 0.7,
  /** Whoever wins with the ball in their hands throws it up and out behind them: to the side, up and toward the hoop, in m/s. */
  winnersThrow: [2.6, 7.6, -1.6],
  /** A ball nobody reaches for this long goes back to the offense. */
  deadBallTime: 7,
};

/** What a winner does with the ball once the game is over. Nothing of it counts for anything. */
export type PrizeKind =
  /** Up and away with it. */
  | 'throw'
  /** On the tip of the index finger, spinning. */
  | 'spin'
  /** On the ground, with one foot on it. */
  | 'foot'
  /** On the ground, and sits down on it. */
  | 'seat'
  /** A steering wheel for a lap. */
  | 'wheel'
  /** Kicked over the fence out of the hands. */
  | 'punt'
  /** Held out in one hand. */
  | 'palm';

/**
 * Celebrating with the ball. Lengths are in meters for a player of the usual size, times are in seconds.
 * Places are seen from the player: right, up and forward.
 */
export const PRIZE = {
  /** How often the winner goes and gets the ball. In all other games they celebrate without it. */
  share: 0.5,
  /** Share of a run on the way to the ball, and on the way back with it once less than `far` is left. */
  hurry: 0.62,
  back: 0.42,
  far: 2.5,
  /** It is picked up from this near and below this height. */
  reach: 0.62,
  height: 1.25,
  /** First they take it, for this long, and only then they turn around. After this long in both hands it is dribbled back. */
  picks: 0.5,
  firm: 0.75,
  /** Whoever has not got it after this long celebrates without it. */
  patience: 9,
  /** Where it may happen: how far from the middle at most, and from where to where in front of the hoop. */
  spotX: 2.4,
  spotZ: [3.6, 5.6],
  /** From the hold in front of the belt to where the ball goes, unless it says otherwise below. */
  takes: 0.45,
  /** Down with it, up with it, and there it goes. */
  throw: { dips: 0.3, lets: 0.56, low: [0, 0.78, 0.36], high: [0, 2, 0.3] },
  /**
   * Twisted and tossed up with two hands from `low`, between `twists` and `lets`, at `rise` m/s, and caught on the finger at
   * `high`, for a right hand. It turns `turns` radians per second, loses `tires` of that in every second, and gets it back from
   * a brush of the other hand every `every` seconds, `brush` long, for which that hand sets out `reaches` seconds before.
   */
  spin: { twists: 0.55, lets: 0.75, rise: 2.9, low: [0, 1.2, 0.42], high: [0.3, 1.76, 0.38], turns: 22, tires: 0.12, every: 3.4, brush: 0.3, reaches: 0.3 },
  foot: { right: 0.12, ahead: 0.34 },
  /** The ball goes around the side of the body, this far out, down to behind the feet. */
  seat: { behind: 0.36, around: 0.5, takes: 0.75 },
  /** One lap: how wide it is, which way its middle is from the spot, 0 straight away from you, how long it takes, and the stop after it. */
  wheel: { up: 1.14, ahead: 0.44, radius: 1.3, aside: 0.4, lap: 5.6, stop: 2.8 },
  /** Let go of, struck, how fast it leaves, to the right, up and toward the hoop, in m/s, and how far right they stand at least to miss the board. */
  punt: { up: 1, ahead: 0.52, drops: 0.85, strikes: 1.14, speed: [3.4, 10.3, -10.5], leastX: 0.8 },
  /** Held out for you, and then up out of your reach: how long each, and where the ball is for a right hand. */
  palm: { offers: 2, lifts: 1.7, places: [[0.26, 1.28, 0.66], [0.34, 2.2, 0.12]] },
} as const;

/** A round of practice: a row of shots, each from its own place. */
export const ROUND = {
  /** Seconds after the ball has left the hand until it may come back, if it is down by then. */
  afterTry: 0.9,
  /** Where the dummy stands by, in meters from the hoop: to the side away from the shooter, and out from the hoop. */
  standsX: 2.7,
  standsZ: 1.9,
  /** Where the shooter and the dummy go after the last try, so that nobody covers a mark: x and z in meters from the hoop. */
  ends: [[1.2, 2.6], [-1.6, 2.2]],
  /** Defense: the dummy shoots, and you let go of Guard against it. All times in seconds. */
  defense: {
    /** Meters between the two. A jump gets to the ball from 0.9 to 1.5. */
    gap: 1.1,
    /** You let go in time from so long before their feet leave the ground until so long after: exactly when a jump gets to the ball. */
    good: [-0.25, 0.165],
    /** It waits for your button, but not longer than this. */
    waits: 1.5,
    /** From then until it starts a shot or a fake. */
    first: [0.9, 1.9],
    /** So many tries have a circle that closes in, over this long, on the moment their feet leave the ground. */
    circles: 4,
    closes: 0.7,
    /**
     * So many of the others begin with a fake, for which it holds the ball up this long. The shot starts so much after the
     * fake: any sooner, and going up for the shot is still a jump at the fake, see SHOT.fakeLasts.
     */
    fakes: 3,
    fakeFor: 0.1,
    afterFake: [1.12, 1.8],
    /** Least pause after a try. */
    pause: 0.4,
  },
  /** Dribbling: you push to one side and press Cross, and the dummy goes the wrong way. All times in seconds. */
  dribbling: {
    /** It falls for a Cross from so long after the push until so long after. Sooner it has not gone along yet, later it is a run like any other (FIRST_STEP.fake). */
    good: [0.2, 0.5],
    /** Meters between the two, and how far it stands to the left or right of straight in front of you: there you would cover it. */
    gap: 1.6,
    aside: 0.45,
    /** It goes along with a push from so long after it on, and sees a Cross that does not fool it so long after that. */
    goes: 0.15,
    sees: 0.2,
    /** Once it has fallen for one it turns back so long after the Cross: before it would trip over its own feet (CROSSOVER.readTime). */
    back: 0.3,
    /** You go to one side, but not far enough: after so much of it the round says so. */
    soft: 0.8,
    /** Share of the stick to one side from which on a thumb means a side at all. */
    touch: 0.2,
    /** The play goes on for so long after the Cross, to see who went where, and this is the least pause until the next. */
    shows: 0.7,
    pause: 0.4,
    /**
     * Where the two go after the last try, clear of the line down the middle: x and z in meters from the hoop. In the picture from
     * above, held sideways, one is then under the button and the other outside, and upright both stand beside the drawing.
     */
    ends: [[2.6, 0.7], [-3.2, 2.6]],
    /** Without a Cross the try is over so long after the push. */
    late: 1,
  },
} as const;

/* ------------------------------------------------------------------ */
/* Opponent                                                            */
/* ------------------------------------------------------------------ */

export type PersonId = 'tymko' | 'vasyl' | 'marko' | 'lesia' | 'zlata' | 'halyna' | 'ihor' | 'ostap';
/** Everybody who can stand across from you: the neighbors, and the dummy you practice against. */
export type Rival = PersonId | 'bot';

export interface OpponentTuning {
  /** How it plays with the ball. */
  handle: HandleName;
  /** Seconds before it notices what you and the ball are doing. */
  reaction: number;
  /** How well it predicts through that delay: 0 not at all, 1 fully. */
  anticipation: number;
  /** Spread of its shot releases around the top of the jump, in seconds. */
  timingSpread: number;
  /** How often it rethinks its plan, in seconds. */
  thinkTime: number;
  /** Roughly the shortest and longest time it sizes you up before its first real decision. */
  patience: [number, number];
  /** Chance that it takes a worse option than the best one it sees. */
  mistakeChance: number;
  /** Chance that it lunges the wrong way when you change direction hard. */
  biteChance: number;
  /** The share of that which is left when the change of direction is a crossover. */
  crossBite: number;
  /** It sees a shooter go up this many seconds sooner than anything else. */
  shotEye: number;
  /** Chance that it goes along with a first step to the side as if a drive had begun. It gets smaller the more of them were fakes. */
  stepTrust: number;
  /** Chance that a drive of its own begins with a shoulder fake: a step to the wrong side. */
  stepFake: number;
  /** Chance that it jumps to contest a shot it could reach. */
  contestChance: number;
  /** Shortest and longest time it needs to make up its mind and jump, after it has seen the shot. */
  jumpDelay: [number, number];
  /** How often it gets its eyes on the ball while it is near, per second. It then waits for a good moment or not: see stealPatience. */
  stealRate: number;
  /** Chance that it waits for an exposed ball instead of just reaching. */
  stealPatience: number;
  /** Chance that it notices when you leave the ball open: standing around with it, out of breath, or in the middle of a move. */
  chanceRead: number;
  /** Chance that it uses a crossover when it sees you leaning. */
  crossoverChance: number;
  /** Chance to change direction with a crossover while it looks for a way in, where you can see it coming. */
  showChance: number;
  /** Chance that it waits with a crossover until its own ball comes out from between the legs, if that is about to happen. */
  onBeat: number;
  /**
   * Chance that it spins around you or steps back when you meet its drive, and that it hesitates on the way to you.
   * This is where each of them has a favorite.
   */
  spinChance: number;
  stepBackChance: number;
  hesitationChance: number;
  /** Share of drives that end in a layup, although there would be the speed for a dunk. */
  layupShare: number;
  /** How often a dunk is each of the ones for show. */
  tricks: Record<'tomahawk' | 'behind' | 'around', number>;
  /** Met by a defender on the way to the hoop: chance of a floater over them, a euro step around them, and along the baseline a reverse. */
  /** Chance that a way to the hoop with somebody on it is taken in reverse, with the back to them. Only for a build that `posts`. */
  postsUp: number;
  floaterChance: number;
  euroChance: number;
  reverseChance: number;
  /** Chance that it goes at once when it sees you miss a steal or lose your balance. */
  openingRead: number;
  /** Chance that it notices you waiting at the rim and lays the ball up early instead of dunking into you. */
  finishRead: number;
  /** Chance that it sees through a fake in time. It gets better at it when you do it again and again. */
  fakeRead: number;
  /** Chance to see through the first step of a euro step, and to go up only with the second. */
  stepRead: number;
  /** Chance that it fakes first, with you in front of its shot, and how near you have to be for that. */
  fakeShare: number;
  fakesFrom: number;
  /** Chance that it uses its shoulder when it gets to you on a drive, and that it sets its feet when you come at it. */
  shoulderChance: number;
  braceChance: number;
  /** How much rather it goes past you on the side of the hand it shoots with, 0 not at all to 1. */
  strongSide: number;
  /** Extra distance it leaves you on defense. */
  sag: number;
  /** It would rather not go farther out than this from the hoop to guard somebody, in meters. More than the court is long: it goes anywhere. */
  staysWithin: number;
  /** How much more a shot from far out seems worth to it than it is, 0 not at all. A sure basket from inside is 1. */
  longShots: number;
  /**
   * What gives somebody away: habits with a reason inside the rules, which src/levels.ts makes harder to use on a harder level. 0: not theirs.
   * `runUp`: chance, once in a play and as soon as there is no good shot, of a walk out to the middle behind the arc, for the speed that a
   * dunk needs.
   * `stops`: chance, once in a play and as soon as there is no good shot, of a fast dribble to the left wing and a hard stop there,
   * mostly for a quick shot.
   * `drawnOut`: so many baskets of yours from outside bring somebody who stays near the hoop all the way out. One from inside sends
   * them back by as much.
   */
  runUp: number;
  stops: number;
  drawnOut: number;
  /** Where it likes to be with the ball, in meters to the side of the hoop (above 0 to the right), and how often a turn goes back there, 0 to 1. The same on every level. */
  home: { x: number; pull: number };
  /**
   * How much it learns from what you keep doing, 0 to 1: closer to shooters, looser on drivers,
   * harder to fool with a second crossover.
   */
  learning: number;
  /** Chance that it reads a rebound correctly instead of standing and watching. */
  reboundRead: number;
  /** How well it runs to where a loose ball will be, 0 to 1. With 0 it runs to where the ball was. */
  pathRead: number;
}

/** How the opponent plays on every level. */
export const TACTICS = {
  /** In a game with a clock: with so many seconds left it counts whether a basket would still save the game. */
  lastSeconds: 14,
  /** What a basket that does not save it is still worth then, and what holding the ball is worth when it wins the game. */
  tooLittle: 0.1,
  sitsOnIt: 1.6,
  /** What it adds to waiting that it is in the middle of playing with the ball. A good opening is still worth more. */
  inRhythm: 0.12,
  /** Room it gives you on defense, in meters: close to the hoop, where you can shoot, and far out. */
  roomInside: 0.92,
  roomShooter: 1.18,
  roomFar: 1.9,
  /** Room while you still have to take the ball back and are inside the arc. */
  roomTakeBack: 1.5,
  /** Distances from the hoop at which you count as a shooter, and as far out. */
  shooterFrom: 5.4,
  farFrom: 8.3,
  /** It gives up to this much less room to someone who only shoots from outside, once it has learned that. */
  crowdShooter: 0.6,
  /** Somebody who stays near the hoop comes out this much farther, in meters, once you have made enough from outside: see `drawnOut`. */
  comesOut: 4,
  /** And out there, away from home, it stands this much too close to you, in meters: that makes it easy to get past. */
  crowdsOut: 1,
  /** Farther from home than this, in meters, it backs up facing the ball, as a goalkeeper does, and does not turn and sprint back. */
  backsUp: 0,
  /** It jumps at a shot that is this close: a jump shot, and a layup or dunk. */
  jumpAtShot: 1.75,
  jumpAtFinish: 1.9,
  /** A layup or a dunk is up there sooner than a jump shot: it waits only this share of its jumpDelay. */
  finishDelay: 0.3,
  /** Shortest and longest time it runs the wrong way after biting. */
  biteTime: [0.18, 0.34] as [number, number],
  /** Longest pause to get a run under control before it jumps at a shot, and the speed that is slow enough. */
  settleTime: 0.1,
  settleSpeed: 2.4,
  /**
   * First steps to the side. It reads yours within the first distance, in meters. One that turned out to be a fake makes it this
   * much more careful, one that was meant leaves this share of that. Careful means that for so many seconds only this share of its push goes
   * to the side. Its own fakes begin between `near` and `far`, last this long, and have to have worked after `most` seconds.
   * Once slow enough it pushes for `pushes` seconds to get one, and it needs this much `time` on the clock.
   */
  step: { within: 3, minds: 0.35, forgets: 0.8, waits: 0.34, share: 0.2, near: 1, far: 2.6, lasts: [0.16, 0.32] as [number, number], most: 0.8, pushes: 0.16, time: 3 },
  /**
   * A run-up: out to this far from the hoop in the middle, there within `near` meters or after `most` seconds, standing for so long, and
   * then it goes for `goes` seconds without a second thought. It needs this much stamina and this much time on the clock, in seconds.
   */
  runUp: { from: 9.3, near: 0.5, most: 2.4, stands: [0.2, 0.4] as [number, number], goes: 1.6, stamina: 35, time: 7 },
  /**
   * Somebody waits within `waits` meters of the hoop for that run-up: it may notice (`finishRead`) and stop for a jump shot between
   * `from` and `to` meters instead of running into them.
   */
  stopsShort: { waits: 3.6, from: 6.2, to: 4 },
  /**
   * The hard stop: at this spot, there within `near` meters or after `most` seconds, from at least `away` meters. The feet stand for
   * `least` seconds and `thinks` times as long as it takes to think, which is longer on an easier level. Then it shoots, this `quick` share of
   * the time. Somebody in the air or within `crowds` meters may get a step back first (`fakeRead`), and the shot after that. It needs this
   * much time on the clock, in seconds.
   */
  hardStop: { x: -5.1, z: 4.85, near: 0.6, most: 1.7, away: 2, least: 0.15, thinks: 0.7, quick: 0.8, crowds: 1.9, time: 5 },
  /**
   * Wise to crossovers: every one it sees makes it `learns` of the way more certain that the next one comes, which takes away as much of its
   * biting. Half of that is forgotten every `forgets` seconds. A change of direction up to `lasts` seconds later belongs to it.
   * While wise it also gives up as much as `careful` of its push to the side.
   */
  cross: { learns: 0.9, forgets: 12, lasts: 0.6, careful: 0.6 },
  /** At home is within this many meters to the side. */
  homeWithin: 1.2,
  /** How far ahead it looks for a line that will stop you. */
  lineLook: 0.35,
  /**
   * On defense it uses at most this much of its anticipation. One that trusts a run completely runs past the
   * dribbler at the next turn.
   */
  mostTrust: 0.6,
  /** Time it counts on from the decision to shoot until the ball leaves its hands. */
  releaseTime: 0.54,
  /** Once it has its eyes on the ball it waits for a good moment to reach for this long, in seconds. */
  eyesBall: [0.6, 1.4] as [number, number],
  /** They judge that moment wrong by so many seconds (standard deviation), and let the first moments of a play pass. */
  eyesOff: 0.03,
  /** Still looking for a way in, it backs off from a defender who is closer than this, over so many meters, but no farther out than that. */
  outOfReach: 1.5,
  backsOff: 0.5,
  backsUntil: 9.6,
  /** So little care for the ball is a chance, and after noticing one or not it looks again this much later. */
  careless: 0.85,
  looksAgain: 0.9,
  /**
   * Beyond the reach of its hand: how near you have to be for it to go for the ball at all, and to step up to an open
   * one, unless you are faster than this, or come at the hoop faster than that. It steps up on the side of the ball, but leans this much toward staying
   * in front, until the ball is within this share of its reach. It reaches when the ball seems to be this far inside it.
   */
  triesWithin: 0.45,
  chanceWithin: 0.9,
  chanceBelow: 3,
  chanceComing: 0.8,
  stepsUp: 0.75,
  staysInFront: 0.6,
  /** But it keeps at least this much closer to the hoop than you, in meters. Around somebody who only stands there it dares to go farther. */
  goalSide: 0.38,
  aroundStill: 0.1,
  sureOf: 0.15,
  settles: 0.35,
  /** How long it goes at an opening after you miss a steal or lose your balance. */
  openingTime: 0.5,
  /**
   * A dunk that you blocked makes it this sure that the next one would be blocked, too, and each dunk after that leaves this share of it.
   * Then it lays the ball up instead: always, if it learns fast, and this often at least.
   */
  minds: 1,
  forgetsStuff: 0.75,
  stubborn: 0.4,
  /** Shortest and longest wait at the top before its first step, so nobody can time a steal by the clock. */
  firstStep: [0.05, 0.95] as [number, number],
  /** Shortest and longest time it stands and watches after misreading a rebound. */
  watchTime: [0.35, 0.8] as [number, number],
  /** It sets its feet for this long, and leans in for a shoulder for at most this long. */
  braceTime: [0.65, 0.9] as [number, number],
  /**
   * With the back to somebody: shortest and longest time of backing them down before the shot, nearer than this to the hoop
   * it goes up at once, and it slows down to turn around this far from them. The legs push for so long at a time and rest
   * for so long, if it takes care. In seconds and meters.
   */
  backsFor: [1.6, 3.4] as [number, number],
  hookFrom: 2,
  /** With enough time left it goes on until it is this near. */
  hookWithin: 2.9,
  /** Nearer than this there is no room left to spin around them. */
  spinFrom: 2.5,
  /** Whoever plays like that does not even throw from farther out by mistake, in meters. */
  closeOnly: 5,
  backsInto: 2.1,
  pushesFor: [0.4, 0.8] as [number, number],
  restsFor: [0.25, 0.45] as [number, number],
  /** Whoever moves past set feet at this speed is no longer pushing: the bracing ends. */
  turnedOff: 1.2,
  leanTime: 0.5,
  /** On the way to a layup it stops sprinting this far from the hoop. */
  measuredFrom: 4.4,
  /** It gives a move of the hands this long to get the stick there, and hesitates for about so long. */
  moveTime: 0.5,
  hesitates: [0.2, 0.34] as [number, number],
  /** A step back is for a shot, between these distances from the hoop. */
  stepBackFrom: [3.8, 6.7] as [number, number],
  /** And only pays against a defender who is backing up at least this fast, in m/s. */
  stepBackWhen: 1.2,
  /** A defender who then comes back at it this fast, in m/s, gets driven past instead. */
  closeout: 3.2,
  /** Near the hoop it gives a finish this long to get the stick there. */
  finishTime: 0.4,
  /**
   * A euro step is only picked to a side where the rules are sure to give it: this much slower across than their limit, in m/s,
   * and with this much more court left in front of the board, in meters.
   */
  stepSure: { across: 0.3, room: 0.1 },
  /** Whoever reads a euro step holds the jump back this long. */
  stepWait: 0.22,
  /** Seconds from the moment a floater, a euro step or a reverse is there until the button goes down. */
  finishThumb: [0.02, 0.08] as [number, number],
  /** It only shows off a crossover with more stamina than this. */
  showStamina: 40,
  /** On guard against a dribbler this near and this close to the hoop, so often, for as long as it is the one nearer to the hoop. */
  handsUp: { near: 1.6, range: 7.2, chance: 0.25 },
  /** Time it takes to swing the stick around to a new direction. */
  stickTime: 0.045,
};

/** Everybody who can stand on the court. */
export type Who = 'you' | Rival;

/** What everybody does with the ball after a win. */
export const PRIZES: Record<Who, PrizeKind> = {
  you: 'throw',
  bot: 'throw',
  tymko: 'throw',
  vasyl: 'seat',
  marko: 'foot',
  lesia: 'throw',
  halyna: 'wheel',
  zlata: 'spin',
  ihor: 'punt',
  ostap: 'palm',
};

/** How tall and how heavy everybody is, and what they make of it. */
export const BUILDS: Record<Who, Build> = {
  /** The size that everything was tuned for, so your own timing stays what it is. */
  you: USUAL,
  bot: USUAL,
  /** All arms and legs, and nothing to push with yet. */
  tymko: { height: 1.86, mass: 68, arms: 1.02, spring: 0.45, quick: 0.5, strength: 0.2, engine: 0.45, handling: 0.6, hands: 0.5 },
  /** Played here before the others were born. The legs are gone, the hands and the shoulders are not. */
  vasyl: { height: 1.88, mass: 94, arms: 1, spring: 0.12, quick: 0.25, strength: 0.75, engine: 0.3, handling: 0.95, hands: 0.65 },
  /** The smallest of all, on springs: more than the scale has room for. Real dunkers of this height leave the ground like that. */
  marko: { height: 1.7, mass: 69, arms: 1.06, spring: 1.15, quick: 0.75, strength: 0.45, engine: 0.4, handling: 0.65, hands: 0.5 },
  /** Not tall, and gone before you have turned. The ring is out of reach, even on the run. */
  lesia: { height: 1.8, mass: 70, arms: 1, spring: 0.4, quick: 0.85, strength: 0.55, engine: 0.9, handling: 0.85, hands: 0.5 },
  /** All engine: never tired, first to every ball, and hands that find it. Not much of a jump, and the ring is out of reach. */
  zlata: { height: 1.76, mass: 69, arms: 1.03, spring: 0.3, quick: 0.9, strength: 0.5, engine: 1, handling: 0.75, hands: 1 },
  /** Kept goal in handball before the knees grew tired of the hall floor. All reach and no hurry: hardly a jump, slow to turn, and still the highest hands around. */
  ihor: { height: 2.08, mass: 92, arms: 1.02, spring: 0.15, quick: 0.22, strength: 0.25, engine: 0.45, handling: 0.45, hands: 0.45 },
  /** Forty years of steering a trolleybus with the shoulders. Hardly leaves the ground, and nobody stays where Halyna wants to park. */
  halyna: { height: 1.78, mass: 95, arms: 1.04, spring: 0.15, quick: 0.4, strength: 0.95, engine: 0.55, handling: 0.6, hands: 0.4 },
  /** A wall with long arms. Hard to move, and hard to stop on the spot as well. */
  ostap: { height: 2.02, mass: 116, arms: 1.05, spring: 0.7, quick: 0.45, strength: 0.9, engine: 0.3, handling: 0.7, hands: 0.5 },
};

/** How hard a neighbor plays. Everybody can be played on every level. */
export type Level = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard'];

/** The level on which everybody plays exactly as written in OPPONENT. */
export const OWN_LEVEL: Record<PersonId, Level> = { tymko: 'easy', vasyl: 'medium', marko: 'medium', lesia: 'medium', zlata: 'medium', halyna: 'medium', ihor: 'medium', ostap: 'hard' };

/**
 * What a level is: the usual skill on easy, medium and hard. src/levels.ts moves everybody along these,
 * and keeps what they are better or worse at than others.
 */
export const LADDER = {
  /** Seconds, and what counts like seconds: less is better. */
  times: {
    reaction: [0.33, 0.225, 0.19],
    timingSpread: [0.095, 0.07, 0.047],
    thinkTime: [0.34, 0.2, 0.12],
    sag: [0.6, 0.18, 0.09],
    stealRate: [1.4, 2.8, 4],
  },
  chances: {
    anticipation: [0.25, 0.52, 0.62],
    mistakeChance: [0.36, 0.17, 0.06],
    biteChance: [0.75, 0.45, 0.25],
    stepTrust: [0.95, 0.88, 0.8],
    stepFake: [0.05, 0.14, 0.24],
    contestChance: [0.62, 0.8, 0.92],
    stealPatience: [0.6, 0.88, 0.94],
    chanceRead: [0.3, 0.7, 0.9],
    crossoverChance: [0.25, 0.5, 0.62],
    onBeat: [0.05, 0.12, 0.25],
    openingRead: [0.35, 0.75, 0.95],
    finishRead: [0.2, 0.7, 0.92],
    fakeRead: [0.2, 0.55, 0.74],
    stepRead: [0.06, 0.3, 0.6],
    fakeShare: [0.05, 0.13, 0.2],
    braceChance: [0.12, 0.28, 0.4],
    learning: [0.15, 0.5, 0.75],
    reboundRead: [0.5, 0.76, 0.88],
    pathRead: [0.6, 0.82, 0.9],
  },
  /** An eye for somebody who goes up to shoot, in seconds. It is what Ostap lives from, so it hardly fades when they play easier. */
  shotEye: { tymko: [0.05, 0, 0], vasyl: [0.05, 0, 0], marko: [0.05, 0, 0], lesia: [0.05, 0, 0], zlata: [0.05, 0, 0], halyna: [0.05, 0, 0], ihor: [0.1, 0.02, 0], ostap: [0.14, 0.035, 0] },
  /** What gives somebody away shows less on a harder level, but never disappears: chances, and the baskets it takes to draw them out. */
  tells: { runUp: [0.85, 0.7, 0.45], stops: [0.85, 0.7, 0.45] },
  drawnOut: [3, 2, 1.3],
  /** Keeping the feet on a crossover: the share of `biteChance` that is left. On Easy the eyes are so late that they often miss it anyway. */
  crossBite: [1, 0.45, 0.35],
  /** How long they size you up. */
  pause: [1.45, 1.15, 1],
} as const;

export const OPPONENT: Record<Rival, OpponentTuning> = {
  /** Something to try things out on. It gets in the way, but it never reaches, pushes or learns, and it is slow to see anything. */
  bot: {
    handle: 'calm',
    reaction: 0.6,
    anticipation: 0,
    timingSpread: 0.22,
    thinkTime: 0.5,
    patience: [2, 4],
    mistakeChance: 0.6,
    biteChance: 0.9,
    crossBite: 1,
    stepTrust: 1,
    stepFake: 0,
    shotEye: 0,
    contestChance: 0.15,
    jumpDelay: [0.05, 0.2],
    stealRate: 0,
    stealPatience: 0,
    chanceRead: 0,
    crossoverChance: 0.1,
    showChance: 0.2,
    onBeat: 0,
    spinChance: 0,
    stepBackChance: 0,
    hesitationChance: 0,
    layupShare: 1,
    tricks: { tomahawk: 0, behind: 0, around: 0 },
    postsUp: 0,
    floaterChance: 0,
    euroChance: 0,
    reverseChance: 0,
    openingRead: 0,
    finishRead: 0,
    fakeRead: 0,
    stepRead: 0,
    fakeShare: 0,
    fakesFrom: 1.75,
    shoulderChance: 0,
    braceChance: 0,
    strongSide: 0,
    sag: 0.9,
    staysWithin: 20,
    longShots: 0,
    runUp: 0,
    stops: 0,
    drawnOut: 0,
    home: { x: 0, pull: 0 },
    learning: 0,
    reboundRead: 0.3,
    pathRead: 0.4,
  },
  tymko: {
    handle: 'showy',
    reaction: 0.33,
    anticipation: 0.25,
    timingSpread: 0.065,
    thinkTime: 0.45,
    patience: [0.7, 1.9],
    mistakeChance: 0.36,
    biteChance: 0.75,
    crossBite: 1,
    stepTrust: 0.95,
    stepFake: 0.05,
    shotEye: 0.05,
    contestChance: 0.6,
    jumpDelay: [0.06, 0.19],
    stealRate: 0.8,
    stealPatience: 0.6,
    chanceRead: 0.3,
    crossoverChance: 0.25,
    showChance: 0.3,
    onBeat: 0.05,
    spinChance: 0.1,
    stepBackChance: 0.08,
    hesitationChance: 0.6,
    layupShare: 0.7,
    tricks: { tomahawk: 0.05, behind: 0.5, around: 0.15 },
    postsUp: 0,
    floaterChance: 0.2,
    euroChance: 0.25,
    reverseChance: 0.3,
    openingRead: 0.35,
    finishRead: 0.15,
    fakeRead: 0.2,
    stepRead: 0.05,
    fakeShare: 0,
    fakesFrom: 1.75,
    shoulderChance: 0.15,
    braceChance: 0.1,
    strongSide: 0,
    sag: 0.65,
    staysWithin: 20,
    longShots: 0,
    runUp: 0,
    stops: 0,
    drawnOut: 0,
    home: { x: 0, pull: 0 },
    learning: 0.15,
    reboundRead: 0.5,
    pathRead: 0.72,
  },
  vasyl: {
    handle: 'thrifty',
    reaction: 0.25,
    anticipation: 0.6,
    timingSpread: 0.034,
    thinkTime: 0.32,
    patience: [1, 2.4],
    mistakeChance: 0.13,
    biteChance: 0.3,
    crossBite: 0.45,
    stepTrust: 0.88,
    stepFake: 0.14,
    shotEye: 0,
    contestChance: 0.78,
    jumpDelay: [0.02, 0.13],
    stealRate: 2.6,
    stealPatience: 0.93,
    chanceRead: 0.75,
    crossoverChance: 0.3,
    showChance: 0.1,
    onBeat: 0.12,
    spinChance: 0.05,
    stepBackChance: 0.25,
    hesitationChance: 0.6,
    layupShare: 1,
    tricks: { tomahawk: 0, behind: 0, around: 0 },
    postsUp: 0,
    floaterChance: 0.65,
    euroChance: 0.15,
    reverseChance: 0.25,
    openingRead: 0.75,
    finishRead: 0.85,
    fakeRead: 0.75,
    stepRead: 0.45,
    fakeShare: 0.5,
    fakesFrom: 2.8,
    shoulderChance: 0.45,
    braceChance: 0.5,
    strongSide: 0.8,
    sag: 0.3,
    staysWithin: 20,
    longShots: 0,
    runUp: 0,
    stops: 0,
    drawnOut: 0,
    home: { x: 0, pull: 0 },
    learning: 0.75,
    reboundRead: 0.9,
    pathRead: 0.95,
  },
  marko: {
    handle: 'springy',
    reaction: 0.215,
    anticipation: 0.5,
    timingSpread: 0.075,
    thinkTime: 0.28,
    patience: [0.7, 2],
    mistakeChance: 0.13,
    biteChance: 0.6,
    crossBite: 0.45,
    stepTrust: 0.88,
    stepFake: 0.14,
    shotEye: 0,
    contestChance: 0.86,
    jumpDelay: [0.02, 0.13],
    stealRate: 2.2,
    stealPatience: 0.88,
    chanceRead: 0.6,
    crossoverChance: 0.55,
    showChance: 0.35,
    onBeat: 0.15,
    spinChance: 0.15,
    stepBackChance: 0.05,
    hesitationChance: 0.65,
    layupShare: 0.1,
    tricks: { tomahawk: 0.35, behind: 0.3, around: 0.3 },
    postsUp: 0,
    floaterChance: 0.15,
    euroChance: 0.3,
    reverseChance: 0.4,
    openingRead: 0.65,
    finishRead: 0.7,
    fakeRead: 0.35,
    stepRead: 0.25,
    fakeShare: 0.1,
    fakesFrom: 1.75,
    shoulderChance: 0.1,
    braceChance: 0.25,
    strongSide: 0,
    sag: 0.2,
    staysWithin: 20,
    longShots: 0,
    runUp: 0.7,
    stops: 0,
    drawnOut: 0,
    home: { x: 0, pull: 0.6 },
    learning: 0.5,
    reboundRead: 0.9,
    pathRead: 0.9,
  },
  lesia: {
    handle: 'quick',
    reaction: 0.21,
    anticipation: 0.6,
    timingSpread: 0.036,
    thinkTime: 0.2,
    patience: [0.6, 1.7],
    mistakeChance: 0.08,
    biteChance: 0.42,
    crossBite: 0.45,
    stepTrust: 0.88,
    stepFake: 0.14,
    shotEye: 0,
    contestChance: 0.82,
    jumpDelay: [0.02, 0.15],
    stealRate: 3.5,
    stealPatience: 0.9,
    chanceRead: 0.85,
    crossoverChance: 0.5,
    showChance: 0.4,
    onBeat: 0.1,
    spinChance: 0.1,
    stepBackChance: 0.5,
    hesitationChance: 0.2,
    layupShare: 1,
    tricks: { tomahawk: 0, behind: 0, around: 0 },
    postsUp: 0,
    floaterChance: 0.6,
    euroChance: 0.45,
    reverseChance: 0.6,
    openingRead: 0.7,
    finishRead: 0.8,
    fakeRead: 0.58,
    stepRead: 0.3,
    fakeShare: 0.12,
    fakesFrom: 1.75,
    shoulderChance: 0.25,
    braceChance: 0.28,
    strongSide: 0,
    sag: 0.15,
    staysWithin: 20,
    longShots: 0,
    runUp: 0,
    stops: 0.7,
    drawnOut: 0,
    home: { x: 0, pull: 0 },
    learning: 0.6,
    reboundRead: 0.86,
    pathRead: 0.9,
  },
  zlata: {
    handle: 'sly',
    reaction: 0.205,
    anticipation: 0.62,
    timingSpread: 0.042,
    thinkTime: 0.26,
    patience: [0.4, 1.2],
    mistakeChance: 0.09,
    biteChance: 0.42,
    crossBite: 0.45,
    stepTrust: 0.88,
    stepFake: 0.14,
    shotEye: 0,
    contestChance: 0.82,
    jumpDelay: [0.03, 0.16],
    stealRate: 4.5,
    stealPatience: 0.88,
    chanceRead: 0.97,
    crossoverChance: 0.6,
    showChance: 0.4,
    onBeat: 0.2,
    spinChance: 0.25,
    stepBackChance: 0.05,
    hesitationChance: 0.5,
    layupShare: 1,
    tricks: { tomahawk: 0, behind: 0, around: 0 },
    postsUp: 0,
    floaterChance: 0.35,
    euroChance: 0.7,
    reverseChance: 0.75,
    openingRead: 0.45,
    finishRead: 0.7,
    fakeRead: 0.45,
    stepRead: 0.3,
    fakeShare: 0.1,
    fakesFrom: 1.75,
    shoulderChance: 0.1,
    braceChance: 0.2,
    strongSide: 0,
    sag: 0.12,
    staysWithin: 20,
    longShots: 0,
    runUp: 0,
    stops: 0,
    drawnOut: 0,
    home: { x: 0, pull: 0 },
    learning: 0.5,
    reboundRead: 0.85,
    pathRead: 0.95,
  },
  halyna: {
    handle: 'steady',
    reaction: 0.202,
    anticipation: 0.8,
    timingSpread: 0.045,
    thinkTime: 0.26,
    patience: [0.4, 1.3],
    mistakeChance: 0.1,
    biteChance: 0.4,
    crossBite: 0.45,
    stepTrust: 0.88,
    stepFake: 0.14,
    shotEye: 0,
    contestChance: 0.85,
    jumpDelay: [0.14, 0.28],
    stealRate: 1.8,
    stealPatience: 0.9,
    chanceRead: 0.5,
    crossoverChance: 0.2,
    showChance: 0.1,
    onBeat: 0.05,
    spinChance: 0.3,
    stepBackChance: 0,
    hesitationChance: 0.05,
    layupShare: 1,
    tricks: { tomahawk: 0, behind: 0, around: 0 },
    postsUp: 0.85,
    floaterChance: 0.1,
    euroChance: 0.1,
    reverseChance: 0.3,
    openingRead: 0.7,
    finishRead: 0.7,
    fakeRead: 0.55,
    stepRead: 0.35,
    fakeShare: 0.08,
    fakesFrom: 1.75,
    shoulderChance: 0.2,
    braceChance: 0.5,
    strongSide: 0,
    sag: 0.4,
    staysWithin: 20,
    longShots: -0.3,
    runUp: 0,
    stops: 0,
    drawnOut: 0,
    home: { x: 0, pull: 0 },
    learning: 0.5,
    reboundRead: 0.85,
    pathRead: 0.72,
  },
  ihor: {
    handle: 'lanky',
    reaction: 0.21,
    anticipation: 0.5,
    timingSpread: 0.125,
    thinkTime: 0.3,
    patience: [0.8, 2.1],
    mistakeChance: 0.26,
    biteChance: 0.35,
    crossBite: 0.45,
    stepTrust: 0.88,
    stepFake: 0.14,
    shotEye: 0.02,
    contestChance: 0.5,
    jumpDelay: [0.17, 0.32],
    stealRate: 0.7,
    stealPatience: 0.92,
    chanceRead: 0.1,
    crossoverChance: 0.3,
    showChance: 0.2,
    onBeat: 0.1,
    spinChance: 0.12,
    stepBackChance: 0.05,
    hesitationChance: 0.3,
    layupShare: 0.55,
    tricks: { tomahawk: 0.1, behind: 0, around: 0.1 },
    postsUp: 0,
    floaterChance: 0.45,
    euroChance: 0.5,
    reverseChance: 0.45,
    openingRead: 0.55,
    finishRead: 0.8,
    fakeRead: 0.4,
    stepRead: 0.45,
    fakeShare: 0.1,
    fakesFrom: 1.75,
    shoulderChance: 0.05,
    braceChance: 0.1,
    strongSide: 0,
    sag: 0.15,
    staysWithin: 3.3,
    longShots: 0.35,
    runUp: 0,
    stops: 0,
    drawnOut: 2,
    home: { x: 0, pull: 0 },
    learning: 0.35,
    reboundRead: 0.35,
    pathRead: 0.62,
  },
  ostap: {
    handle: 'heavy',
    reaction: 0.215,
    anticipation: 0.5,
    timingSpread: 0.075,
    thinkTime: 0.14,
    patience: [0.4, 1.3],
    mistakeChance: 0.25,
    biteChance: 0.32,
    crossBite: 0.35,
    stepTrust: 0.8,
    stepFake: 0.24,
    shotEye: 0,
    contestChance: 0.82,
    jumpDelay: [0.1, 0.24],
    stealRate: 1.8,
    stealPatience: 0.92,
    chanceRead: 0.45,
    crossoverChance: 0.65,
    showChance: 0.45,
    onBeat: 0.25,
    spinChance: 0.36,
    stepBackChance: 0.2,
    hesitationChance: 0.25,
    layupShare: 0.15,
    tricks: { tomahawk: 0.5, behind: 0.05, around: 0.05 },
    postsUp: 0,
    floaterChance: 0.25,
    euroChance: 0.6,
    reverseChance: 0.5,
    openingRead: 0.95,
    finishRead: 0.9,
    fakeRead: 0.65,
    stepRead: 0.5,
    fakeShare: 0.22,
    fakesFrom: 1.75,
    shoulderChance: 0.3,
    braceChance: 0.42,
    strongSide: 0,
    sag: 0.08,
    staysWithin: 20,
    longShots: 0,
    runUp: 0,
    stops: 0,
    drawnOut: 0,
    home: { x: 0, pull: 0 },
    learning: 0.6,
    reboundRead: 0.7,
    pathRead: 0.75,
  },
};

/* ------------------------------------------------------------------ */
/* Camera                                                              */
/* ------------------------------------------------------------------ */

export const CAMERA = {
  /** Vertical field of view in degrees, and the least side-to-side view on narrow windows. */
  fov: 39,
  sideFov: 63,
  /** High enough to see the defender over the shoulder of the player with the ball. */
  height: 4.15,
  /** Distance behind the player with the ball, and the closest it gets to the hoop. */
  behind: 8.5,
  minHoopDistance: 11,
  /**
   * While the neighbor has the ball you stand on the far side of them, and the better you guard, the more
   * they cover you. So the camera takes a step to the side and a little up, and swings less, which also keeps
   * the direction of a held stick steady. Heights and steps in meters, turn, slide and pan as shares;
   * the look ahead to the side fades out over `fade` meters, and the change of height takes `slower` times as long.
   */
  guarding: { height: 4.9, lookHeight: 2.4, turn: 0.3, slide: 0, side: 2.2, pan: 0.5, fade: 4, slower: 1.6 },
  /** Meters that it stands farther back in a round of practice, where the marks around the shooter count too. */
  round: 1,
  /**
   * In Dribbling: so much farther back, and so high, in meters. You stand between the camera and the dummy, and it is the dummy
   * you have to see. Upright phones show enough already and keep the others' view. It swings less after you, as a share like
   * `followTurn`, because the words lie on the ground.
   */
  dribbling: { back: 2, height: 5.65, turn: 0.2 },
  /** How much the camera swings and slides when the ball moves to one side. */
  followTurn: 0.8,
  followSide: 0.3,
  maxTurn: 0.6,
  /** Point it looks at: share of the way from the ball to the hoop, far out and close in. */
  lookAhead: 0.52,
  lookAheadNear: 0.7,
  lookHeight: 2.6,
  /**
   * Upright phones and other tall windows, fully from the second shape (width / height) on:
   * closer, so the players are not tiny, and lower, so the thumbs stay below them.
   */
  tall: { from: 0.83, to: 0.65, sideFov: 44, lookHeight: 1.4 },
  /** Seconds to catch up with play. Higher is smoother and lazier. */
  smoothTime: 0.55,
  /** When the ball changes hands it swings over gently: at this share of its pace first, at full pace after this many seconds. */
  swap: { start: 0.35, time: 0.9 },
  /** Everything important stays inside this share of the picture. */
  safeX: 0.86,
  safeTop: 0.86,
  safeBottom: 0.93,
  /** The farthest it backs up for that. */
  maxExtra: 15,
  /** Size of the camera kick on a dunk, in meters. */
  dunkKick: 0.16,
  /** While a dunker is in the air it comes this much closer, at this pace, as long as everything stays in the picture. */
  dunkPush: 2.6,
  dunkPace: 7,
  /** Seconds to glide from the title to the game and from the game to the results. The first play waits for it. */
  glideTime: 1.3,
  /** Seconds between the title and the page of a neighbor. Their framing follows the page: src/render/title-yard.ts. */
  pickTime: 0.55,
  /**
   * Every game begins up in the sky: the page goes under in a cloud, the camera falls out of it, through another one, and comes down over the
   * town to the court. From the title it is the whole way, and from one game to the next a short one. A touch or a key cuts both short.
   * Practice and the way back from a pause glide as before. See src/render/arrival.ts.
   */
  sky: {
    /** Seconds from the page into the cloud. */
    into: 0.45,
    /** Meters of fall through the clouds, and its seconds. After `lead` seconds the way over the town begins as well, and takes `down` seconds.
     * `first` is the size of the cloud around the start, and `drift` moves all others so that a big one hangs in the way, both in meters. */
    fall: 620, through: 1.8, lead: 0.9, down: 3.2, first: 190, drift: [531, 403],
    /** Whoever plays on right away joins the way over the town where the share `from` of it is behind. */
    again: { from: 0.22, fall: 260, through: 0.95, lead: 0.3, down: 1.9, first: 90, drift: [2503, 991] },
    /** The layer of clouds: its flat bottom lies so many meters above where the town first shows, and it is so thick. `cover` is how closely
     * they stand, 0..1. */
    clouds: { base: 25, deep: 300, cover: 0.58 },
    /** Shares of the way over the town: it starts slowly over the first, and comes to rest over the last. */
    look: 0.45, land: 0.22,
    /** Seconds that the camera stays in the first cloud at most, for a phone that is still building the town. Then it comes out above the court. */
    patience: 3,
    /** Seconds for the rest of the way after a touch. */
    hurry: 0.45,
    /** Where the town first shows, as seen from where the game begins: meters away, degrees above the ground, and the direction in degrees, 0 behind us
     * and below 0 on the left. The line bends from the first of them by the others to the last. */
    far: 600, tilt: 44, turns: [-16, -7, 5, 4, 0],
    /** What lies in the middle of the picture up there, in meters. */
    at: [0, 0, 36] as const,
    /** The higher, the sooner most of the height is gone. Each 1 / pace of the way takes it down to about a third. */
    pace: 4.3,
    /** Below this height, in meters, the people on the court are big enough to be drawn. */
    people: 150,
  },
  /**
   * The results: close to the winner, with their lit block next to them. Both
   * sit on the left, this many degrees from the middle (positive would be the right), so that the
   * words and Rematch stand on the right, as on every page.
   * On an upright phone nothing is beside them: the winner stands closer to the middle.
   */
  results: {
    /** Whoever gets the ball after a win is followed this far to the sides, and from here to there in front of the hoop, in meters. */
    within: [4.5, 0.5, 6.5],
    /** With the ball some of it happens on the ground: from farther away, and with the feet in the picture, also above the numbers on an upright phone. */
    withBall: { distance: 5.6, tilt: 0.5, tallTilt: -11 },
    distance: 4.1, height: 1.2, tilt: 4, winnerSide: -17, tallWinnerSide: -3, blockSide: -7, fov: 34, sideFov: 56, drift: 0.05,
  },
};

/** Practice in parts. Only Shooting is there so far. */
export const PRACTICE = {
  /** Tries in a row, as many as there are floors. */
  tries: 11,
  /** Meters from the hoop to the places you shoot from. They lie side by side on a bow around it: src/render/court/row.ts. */
  shotsFrom: 5.2,
  /** The first of them, in radians from straight in front of the hoop. Below 0 is left: the row grows to the right. */
  firstShot: -1.2,
};

/* ------------------------------------------------------------------ */
/* Daylight: the hour in the yard. Nothing here changes the game        */
/* ------------------------------------------------------------------ */

export const DAYLIGHT = {
  /** The hour at the first throw, 0..24. Null: the time on the player's phone. */
  start: null as number | null,
  /** So many hours pass from the first throw to the last point. 0 lets the light stand still. */
  hours: 5,
  /** A game begun late lasts until sunrise: five hours of night all look the same. From the first of these hours on it lasts a
   * little longer, from the second on all the way, so that no minute makes two kinds of game. 0..24. */
  late: [19, 21],
  /** The hour at which such a game ends, 0..24. The sky is bright by then, and the first sun is on the towers. */
  sunrise: 6,
  /** After a basket the light moves on to its new hour over about this many seconds. */
  ease: 1.1,
};

/* ------------------------------------------------------------------ */
/* Feel: short effects that sell what just happened                     */
/* ------------------------------------------------------------------ */

export const FEEL = {
  /** Seconds the shot feedback stays on screen. */
  feedbackTime: 1.7,
  /** The winning basket plays at this speed for this long (real seconds). */
  winSlowMotion: 0.35,
  winSlowTime: 1.1,
  /** Seconds the results wait after the final whistle. */
  resultsDelay: 0.9,
};

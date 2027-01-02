import { stance } from './pose.ts';

/**
 * Every way a player holds their body. Written for the ball in the right hand.
 * Hands are measured from the shoulder: away from the body, up, forward.
 */

/** Relaxed, weight on both feet. Everything else starts from here. */
const stand = stance({
  crouch: 0.02,
  shift: [0, 0],
  hips: [0, 0.02, 0],
  chest: [0, 0.05, 0],
  shrug: 0,
  nod: 0,
  feet: [0.125, 0.04, 0.16],
  arms: { hand: [0.085, -0.54, 0.06], elbow: [0.22, 0, -1], twist: 0.35, bend: 0.1, curl: 0.45 },
  legs: { foot: [0.02, 0.8, -0.05], point: 0.5 },
});

export const STANCES = {
  stand,

  /** Both hands on a steering wheel as wide as the shoulders, and nearly flat. */
  steer: stance({
    crouch: 0.09,
    shift: [0, 0.05],
    hips: [0, 0.08, 0],
    chest: [0, 0.1, 0],
    feet: [0.2, 0, 0.24],
    arms: { hand: [0.09, -0.2, 0.4], elbow: [0.8, -0.7, -0.3], twist: 0.6, bend: 0.1, curl: 0.85 },
  }, stand),

  /** Two flat hands far apart: a pair of doors that is about to close. */
  doors: stance({
    crouch: 0.04,
    hips: [0, 0.03, 0],
    chest: [0, 0.03, 0],
    feet: [0.19, 0, 0.22],
    arms: { hand: [0.3, 0.02, 0.36], elbow: [0.9, -0.6, 0], twist: 0, bend: -0.1, curl: 0.05 },
  }, stand),

  /** After a basket: that arm is still up, with the wrist bent over, and the other hand rests on the hip. */
  held: stance({
    crouch: 0.03,
    hips: [0, 0.02, 0],
    chest: [0.08, 0.02, -0.06],
    nod: -0.06,
    feet: [0.15, 0.05, 0.22],
    right: { hand: [-0.03, 0.5, 0.27], elbow: [0.4, -0.5, 0.9], twist: 1.5, bend: 1.15, curl: 0.35 },
    left: { hand: [0.02, -0.38, 0.03], elbow: [1, 0, -0.4], twist: 0.9, bend: 0.3, curl: 0.6 },
  }, stand),

  /** Waiting for play to start, loose but awake. */
  ready: stance({
    crouch: 0.055,
    shift: [0, 0.03],
    hips: [0, 0.12, 0],
    chest: [0, 0.2, 0],
    feet: [0.17, 0.05, 0.22],
    arms: { hand: [0.12, -0.45, 0.21], elbow: [0.28, -0.1, -1], twist: 0.5, curl: 0.4 },
  }, stand),

  /** Nobody near: almost upright, the ball bounces high beside the hip and the other arm just hangs. */
  loose: stance({
    crouch: 0.07,
    shift: [-0.02, 0.04],
    hips: [-0.1, 0.09, 0.03],
    chest: [-0.12, 0.2, 0.05],
    feet: [0.18, 0.13, 0.28],
    right: { hand: [0.14, -0.36, 0.28], elbow: [0.7, 0.1, -1], twist: 1.4, curl: 0.2 },
    left: { hand: [0.11, -0.5, 0.12], elbow: [0.35, 0, -1], twist: 0.6, bend: 0.15, curl: 0.45 },
  }, stand),

  /** A live dribble with a defender a few steps away: lower, one foot ahead, the off arm awake. */
  dribble: stance({
    crouch: 0.15,
    shift: [-0.01, 0.09],
    hips: [-0.2, 0.22, 0],
    chest: [-0.28, 0.4, 0.04],
    feet: [0.225, 0.19, 0.24],
    right: { hand: [0.14, -0.36, 0.28], elbow: [0.7, 0.1, -1], twist: 1.4, curl: 0.2 },
    left: { hand: [0.05, -0.1, 0.36], elbow: [0.8, -1, -0.1], twist: 0.8, bend: 0.05, curl: 0.4 },
  }, stand),

  /** A defender within reach: deep, wide, bent over the ball by the back foot, the off forearm out as a bar. */
  protect: stance({
    crouch: 0.235,
    shift: [-0.02, 0.13],
    hips: [-0.24, 0.36, 0],
    chest: [-0.3, 0.58, 0.07],
    nod: -0.08,
    feet: [0.3, 0.3, 0.3],
    right: { hand: [0.16, -0.4, 0.14], elbow: [0.8, 0.1, -1], twist: 1.4, curl: 0.2 },
    left: { hand: [0.12, 0, 0.37], elbow: [0.8, -1, 0.1], twist: 0.7, bend: 0, curl: 0.6 },
  }, stand),

  /** The back on the defender: low and wide, the ball on the long arm on the far side, the other elbow feels for them. */
  posted: stance({
    crouch: 0.21,
    shift: [-0.03, 0.08],
    hips: [0.1, 0.3, -0.04],
    chest: [0.16, 0.4, -0.1],
    nod: -0.1,
    feet: [0.29, 0.04, 0.32],
    right: { hand: [0.2, -0.38, 0.22], elbow: [0.8, 0.1, -1], twist: 1.4, curl: 0.2 },
    left: { hand: [0.24, -0.24, 0.02], elbow: [0.9, 0.1, -0.7], twist: 0.7, bend: 0.2, curl: 0.6 },
  }, stand),

  /** Sat down on nothing: the seat almost on the ground, the legs out in front. */
  sit: stance({
    crouch: 0.6,
    shift: [0, 0.4],
    hips: [0, -0.1, 0],
    chest: [0.1, -0.16, -0.08],
    nod: 0.12,
    feet: [0.24, 0.02, 0.3],
    right: { hand: [0.28, -0.2, 0.34], elbow: [0.9, 0, -0.6], twist: 1.3, curl: 0.2 },
    left: { hand: [0.3, -0.42, -0.14], elbow: [0.8, 0.1, -0.8], twist: 0.9, bend: -0.4, curl: 0.1 },
  }, stand),

  /** The shoulder away from the ball goes into the defender, the arm folded in front of the chest, the back leg behind it. */
  shoulder: stance({
    crouch: 0.23,
    shift: [-0.03, 0.2],
    hips: [-0.42, 0.34, 0.04],
    chest: [-0.55, 0.42, 0.2],
    nod: -0.05,
    feet: [0.28, 0.42, 0.3],
    right: { hand: [0.2, -0.42, 0.02], elbow: [0.8, 0.1, -1], twist: 1.4, curl: 0.2 },
    left: { hand: [-0.16, -0.2, 0.2], elbow: [0.9, -0.3, 0.5], twist: 0.6, bend: 0.1, curl: 0.8 },
  }, stand),

  /** Moving with the ball under control. */
  drive: stance({
    crouch: 0.075,
    shift: [0, 0.02],
    hips: [0, 0.13, 0],
    chest: [-0.06, 0.32, 0],
    feet: [0.09, 0, 0.06],
    right: { hand: [0.14, -0.36, 0.28], elbow: [0.6, 0.1, -1], twist: 1.4, curl: 0.2 },
    left: { hand: [0.06, -0.27, 0.22], elbow: [0.6, -0.4, -0.8], twist: 0.4, curl: 0.5 },
  }, stand),

  jog: stance({
    crouch: 0.075,
    hips: [0, 0.07, 0],
    chest: [0, 0.16, 0],
    feet: [0.075, 0, 0.05],
    arms: { hand: [0.03, -0.31, 0.16], elbow: [0.35, -0.2, -1], twist: 0.15, curl: 0.75 },
  }, stand),

  sprint: stance({
    crouch: 0.085,
    hips: [0, 0.17, 0],
    chest: [0, 0.37, 0],
    feet: [0.05, 0, 0.02],
    arms: { hand: [0.02, -0.25, 0.13], elbow: [0.25, -0.1, -1], twist: 0.05, curl: 0.85 },
  }, stand),

  /** Low and wide, one foot ahead, chest up. The hand on the side of the ball is low, the other one up in the way of a pass or a shot. */
  guard: stance({
    crouch: 0.245,
    shift: [0, 0.13],
    hips: [0, 0.34, 0],
    chest: [0.06, 0.5, 0.03],
    feet: [0.32, 0.13, 0.42],
    right: { hand: [0.26, -0.27, 0.42], elbow: [0.6, -0.8, -0.5], twist: 1.5, bend: -0.3, curl: 0.12 },
    left: { hand: [0.4, 0.13, 0.22], elbow: [0.5, -1, -0.1], twist: 0.7, bend: -0.35, curl: 0.1 },
  }, stand),

  /** In the way of everything, like in front of a goal: feet wide, chest up, both arms out to the sides with the palms ahead. */
  goal: stance({
    crouch: 0.17,
    shift: [0, 0.07],
    hips: [0, 0.2, 0],
    chest: [0, 0.18, 0],
    feet: [0.34, 0.03, 0.42],
    arms: { hand: [0.4, 0.2, 0.2], elbow: [0.55, -1, -0.15], twist: 1.1, bend: -0.2, curl: 0.04 },
  }, stand),

  /** The same with the ball still a few meters away: higher, and the hands not up yet. */
  wait: stance({
    crouch: 0.15,
    shift: [0, 0.08],
    hips: [0, 0.22, 0],
    chest: [0, 0.36, 0],
    feet: [0.25, 0.1, 0.34],
    right: { hand: [0.22, -0.32, 0.32], elbow: [0.5, -0.7, -0.8], twist: 1.2, bend: -0.1, curl: 0.25 },
    left: { hand: [0.26, -0.2, 0.3], elbow: [0.5, -0.9, -0.5], twist: 0.9, bend: -0.2, curl: 0.2 },
  }, stand),

  /** Feet down, one arm straight up in front of a shooter, the other one low so that it does not foul. */
  contest: stance({
    crouch: 0.1,
    shift: [0, 0.03],
    hips: [0.06, 0.12, 0.02],
    chest: [0.2, 0.17, -0.1],
    feet: [0.24, 0.12, 0.3],
    right: { hand: [-0.04, 0.5, 0.24], elbow: [0.5, -0.3, 0.9], twist: 1.4, bend: -0.1, curl: 0.05 },
    left: { hand: [0.24, -0.3, 0.16], elbow: [0.6, -0.2, -1], twist: 0.7, curl: 0.25 },
  }, stand),

  /**
   * In the way of somebody who dribbles: down low, feet wide, both arms long and out to the sides, palms to the ball handler.
   * The hand toward the ball is lower and farther ahead, where the ball would cross over; the other one bars the way past.
   */
  armsWide: stance({
    crouch: 0.27,
    shift: [0, 0.13],
    hips: [0, 0.32, 0],
    chest: [0.05, 0.4, 0.02],
    feet: [0.36, 0.08, 0.46],
    right: { hand: [0.42, -0.2, 0.34], elbow: [0.5, -0.9, -0.35], twist: 1.4, bend: -0.28, curl: 0.06 },
    left: { hand: [0.54, 0, 0.16], elbow: [0.35, -1, -0.2], twist: 1.1, bend: -0.25, curl: 0.05 },
  }, stand),

  /**
   * Hands up in front of somebody with the ball: knees loaded, one arm nearly straight up in front of their eyes,
   * the other one long and out to the side, where they would like to go or to pass.
   */
  handsUp: stance({
    crouch: 0.2,
    shift: [0, 0.08],
    hips: [0, 0.24, 0],
    chest: [0.14, 0.16, -0.08],
    feet: [0.27, 0.12, 0.32],
    right: { hand: [0, 0.6, 0.17], elbow: [0.7, -0.2, 0.7], twist: 1.4, bend: -0.12, curl: 0.05 },
    left: { hand: [0.46, 0.3, 0.24], elbow: [0.4, -1, 0.1], twist: 1.2, bend: -0.15, curl: 0.08 },
  }, stand),

  /** The same arms in the air: one all the way up, the other one stays high as well. */
  aloft: stance({
    right: { hand: [-0.05, 0.63, 0.13], elbow: [0.7, -0.2, 0.7], twist: 1.5, bend: -0.1, curl: 0.05 },
    left: { hand: [0.36, 0.42, 0.2], elbow: [0.4, -1, 0.1], twist: 1.2, bend: -0.15, curl: 0.08 },
  }, stand),

  /** They come down to the sides, not through the one in front. */
  apart: stance({
    arms: { hand: [0.46, 0.14, 0.02], elbow: [0.3, -1, -0.3], twist: 1, curl: 0.15 },
  }, stand),

  /** Knees bent, hands already on their way up, about to jump. */
  load: stance({
    crouch: 0.24,
    shift: [0, 0.1],
    hips: [0, 0.32, 0],
    chest: [0, 0.42, 0],
    feet: [0.15, 0, 0.12],
    arms: { hand: [0.12, -0.16, 0.3], elbow: [0.7, -0.8, -0.3], twist: 0.6, curl: 0.25 },
  }, stand),

  /** The dip before a jump shot: knees bent, the ball low in both hands. */
  dip: stance({
    crouch: 0.3,
    shift: [0, 0.11],
    hips: [0, 0.32, 0],
    chest: [0.03, 0.4, 0],
    nod: -0.12,
    feet: [0.17, -0.1, 0.12],
    arms: { hand: [-0.05, -0.3, 0.3], elbow: [0.8, -0.6, -0.3], twist: 0, curl: 0.15 },
    rightLeg: { foot: [0.03, 0.8, 0.02], point: 0.7 },
    leftLeg: { foot: [0.03, 0.8, 0.02], point: 0.7 },
  }, stand),

  /** Knees bent with the ball coming up in both hands. */
  gather: stance({
    crouch: 0.2,
    shift: [0, 0.07],
    hips: [0, 0.22, 0],
    chest: [0, 0.3, 0],
    feet: [0.13, -0.05, 0.08],
    arms: { hand: [-0.05, -0.2, 0.3], elbow: [0.7, -0.8, 0], twist: 0, curl: 0.15 },
  }, stand),

  /** On the way up in a jump shot: the legs long from the push. */
  rise: stance({
    crouch: -0.05,
    shift: [0, 0.02],
    hips: [0, 0.06, 0],
    chest: [0.05, -0.02, 0],
    feet: [0.13, 0, 0.08],
    right: { hand: [-0.08, 0.36, 0.22], elbow: [0.35, -0.4, 1], twist: 1.4, bend: 0.2, curl: 0.15 },
    left: { hand: [-0.03, 0.33, 0.25], elbow: [0.9, -0.3, 0.6], twist: 0, bend: 0, curl: 0.1 },
    rightLeg: { foot: [0.045, 0.84, -0.07], point: 1 },
    leftLeg: { foot: [0.055, 0.825, -0.12], point: 1.05 },
  }, stand),

  /** A fake: eyes and ball go up as for a shot, the knees stay bent and the feet on the ground. */
  show: stance({
    crouch: 0.15,
    shift: [0, 0.05],
    hips: [0, 0.13, 0],
    chest: [0.05, -0.02, 0],
    nod: -0.16,
    feet: [0.16, 0.02, 0.1],
    right: { hand: [-0.08, 0.3, 0.24], elbow: [0.35, -0.4, 1], twist: 1.4, bend: 0.2, curl: 0.15 },
    left: { hand: [-0.03, 0.27, 0.27], elbow: [0.9, -0.3, 0.6], twist: 0, bend: 0, curl: 0.1 },
  }, stand),

  /** The end of a fake: the ball is pulled down to the hip and the body is as low as before a first step. */
  loaded: stance({
    crouch: 0.27,
    shift: [0, 0.1],
    hips: [0, 0.3, 0],
    chest: [-0.06, 0.34, 0],
    nod: -0.1,
    feet: [0.19, -0.04, 0.14],
    arms: { hand: [-0.03, -0.28, 0.3], elbow: [0.95, -0.3, -0.2], twist: 0.1, curl: 0.15 },
  }, stand),

  /** Held the ball too long: everything folds again on the way down. */
  late: stance({
    crouch: -0.04,
    shift: [0, 0.06],
    hips: [0, 0.2, 0],
    chest: [0.04, 0.2, 0],
    right: { hand: [-0.08, 0.42, 0.28], elbow: [0.6, -0.6, 0.8], twist: 1.4, bend: 0.2, curl: 0.15 },
    left: { hand: [0.06, 0.16, 0.3], elbow: [0.95, -0.6, 0.2], twist: 0, bend: 0, curl: 0.15 },
    legs: { foot: [0.03, 0.72, 0.17], point: 0.35 },
  }, stand),

  /** Top of the jump: one straight line from the toes to the fingertips of the shooting hand. The other one has let go and waits beside the face. */
  peak: stance({
    crouch: 0.02,
    shift: [0, 0],
    hips: [0, -0.03, 0],
    chest: [0.05, -0.05, 0],
    right: { hand: [-0.08, 0.53, 0.22], elbow: [0.35, -0.4, 1], twist: 1.4, bend: 0.2, curl: 0.15 },
    left: { hand: [0.05, 0.27, 0.27], elbow: [0.95, -0.5, 0.35], twist: 0, bend: 0, curl: 0.12 },
    rightLeg: { foot: [0.05, 0.85, 0.0], point: 0.95 },
    leftLeg: { foot: [0.06, 0.835, 0.04], point: 0.85 },
  }, stand),

  /** After the release: the arm stays up, the hand hangs over like a swan's neck. The feet come down wide. */
  followThrough: stance({
    crouch: 0.04,
    shift: [0, 0.02],
    hips: [0.05, 0.04, 0],
    chest: [0.14, 0.03, 0],
    feet: [0.21, -0.14, 0.16],
    right: { hand: [-0.1, 0.5, 0.28], elbow: [0.4, -0.5, 0.9], twist: 1.5, bend: 1.15, curl: 0.35 },
    left: { hand: [0.07, 0.19, 0.29], elbow: [0.95, -0.6, 0.15], twist: 0.1, bend: 0, curl: 0.18 },
    rightLeg: { foot: [0.06, 0.82, 0.03], point: 0.7 },
    leftLeg: { foot: [0.09, 0.8, 0.09], point: 0.55 },
  }, stand),

  /** A moment later only that arm is still up: the hand that steadied the ball sinks in front of the chest. */
  watchIt: stance({
    crouch: 0.07,
    shift: [0, 0.04],
    hips: [0.06, 0.08, 0],
    chest: [0.18, 0.08, -0.03],
    feet: [0.21, -0.14, 0.16],
    right: { hand: [-0.08, 0.47, 0.3], elbow: [0.4, -0.5, 0.9], twist: 1.5, bend: 1.2, curl: 0.35 },
    left: { hand: [0.13, -0.18, 0.27], elbow: [0.9, -0.5, -0.4], twist: 0.7, bend: 0.1, curl: 0.35 },
    rightLeg: { foot: [0.06, 0.8, 0.04], point: 0.55 },
    leftLeg: { foot: [0.09, 0.78, 0.09], point: 0.45 },
  }, stand),

  /** Legs of a fadeaway: the knee on the side of the ball up between the two, the other leg long. */
  fade: stance({
    rightLeg: { foot: [0.03, 0.6, 0.22], point: 0.45 },
    leftLeg: { foot: [0.04, 0.85, 0.02], point: 1 },
  }, stand),

  /** One arm at full stretch, the knee on the same side driven up. */
  layup: stance({
    crouch: -0.05,
    hips: [0.1, 0, 0.06],
    chest: [0.22, 0.02, -0.16],
    right: { hand: [-0.04, 0.54, 0.2], elbow: [0.4, -0.3, 1], twist: 1.4, bend: 0.5, curl: 0.2 },
    left: { hand: [0.2, -0.02, 0.33], elbow: [0.8, -0.7, 0], twist: 0.7, curl: 0.2 },
    rightLeg: { foot: [0.02, 0.47, 0.14], point: 0.45 },
    leftLeg: { foot: [-0.01, 0.855, -0.13], point: 1.1 },
  }, stand),

  /** The ball is gone: the knee comes down, the other leg swings through, the hand still points at the ring. */
  laidUp: stance({
    crouch: -0.03,
    hips: [-0.06, 0.06, 0],
    chest: [0.1, 0.1, -0.1],
    right: { hand: [-0.03, 0.47, 0.3], elbow: [0.45, -0.4, 0.9], twist: 1.4, bend: 1.05, curl: 0.3 },
    left: { hand: [0.28, -0.12, 0.22], elbow: [0.9, -0.4, -0.2], twist: 0.7, curl: 0.2 },
    rightLeg: { foot: [0.03, 0.68, 0], point: 0.7 },
    leftLeg: { foot: [0.02, 0.76, 0.1], point: 0.7 },
  }, stand),

  /** Rolling it in from below: the ball far out in front on one hand, the other arm holds the defender off. */
  roll: stance({
    crouch: -0.03,
    shift: [0, 0.02],
    hips: [0.06, 0.1, 0.04],
    chest: [0.28, 0.2, -0.1],
    right: { hand: [0.04, 0.22, 0.5], elbow: [0.5, -0.8, 0], twist: 1.4, bend: 0.1, curl: 0.2 },
    left: { hand: [0.26, -0.06, 0.32], elbow: [0.9, -0.4, 0.1], twist: 0.9, curl: 0.35 },
    rightLeg: { foot: [0.03, 0.43, 0.2], point: 0.3 },
    leftLeg: { foot: [-0.01, 0.85, -0.2], point: 1.15 },
  }, stand),

  /** Pushed up softly from in front of the face, the body tall and still, the knee only half up. */
  float: stance({
    crouch: -0.05,
    hips: [-0.02, 0.04, 0.02],
    chest: [0.02, 0.08, -0.05],
    right: { hand: [-0.03, 0.5, 0.27], elbow: [0.35, -0.5, 1], twist: 1.45, bend: 0.75, curl: 0.2 },
    left: { hand: [0.24, -0.04, 0.33], elbow: [0.85, -0.6, 0.1], twist: 0.8, curl: 0.25 },
    rightLeg: { foot: [0.03, 0.62, 0.08], point: 0.6 },
    leftLeg: { foot: [0.01, 0.85, -0.08], point: 1.1 },
  }, stand),

  /** The ball is away, the wrist stays bent over and the legs come together. */
  floated: stance({
    crouch: -0.03,
    hips: [-0.04, 0.02, 0],
    chest: [0.04, 0.06, -0.04],
    right: { hand: [-0.02, 0.46, 0.3], elbow: [0.4, -0.5, 1], twist: 1.45, bend: 1.15, curl: 0.35 },
    left: { hand: [0.24, -0.18, 0.24], elbow: [0.9, -0.5, -0.1], twist: 0.7, curl: 0.25 },
    rightLeg: { foot: [0.04, 0.77, 0.06], point: 0.7 },
    leftLeg: { foot: [0.03, 0.8, 0.02], point: 0.8 },
  }, stand),

  /** Side-on to the hoop: a step across, the ball out on the far hip, the near elbow up against whoever is there. */
  hookStep: stance({
    crouch: 0.17,
    shift: [-0.04, 0.03],
    hips: [0.05, 0.16, 0],
    chest: [0.1, 0.22, 0.08],
    feet: [0.2, 0.12, 0.2],
    right: { hand: [0.24, -0.3, 0.26], elbow: [0.8, 0, -1], twist: 0.9, bend: 0.2, curl: 0.2 },
    left: { hand: [0.12, 0.02, 0.3], elbow: [1, 0.25, 0.2], twist: 0.7, bend: 0.2, curl: 0.5 },
  }, stand),

  /** The arm goes out long to the side, as far from the hoop as it gets, and the knee under it comes up. */
  hookReach: stance({
    crouch: -0.01,
    hips: [0.05, 0.04, 0.04],
    chest: [0.12, 0.08, 0.16],
    right: { hand: [0.56, 0.14, 0.04], elbow: [0.4, -1, -0.2], twist: 0.2, bend: 0.3, curl: 0.2 },
    left: { hand: [0.16, 0.1, 0.28], elbow: [1, 0.3, 0.2], twist: 0.7, bend: 0.2, curl: 0.5 },
    rightLeg: { foot: [0.05, 0.56, 0.16], point: 0.6 },
    leftLeg: { foot: [0.02, 0.85, -0.06], point: 1.1 },
  }, stand),

  /** And over the head in a half circle, until it points at the hoop with the wrist bent over. */
  hookOver: stance({
    crouch: -0.05,
    hips: [0.04, 0.02, -0.05],
    chest: [0.1, 0.04, -0.2],
    right: { hand: [0.02, 0.58, 0.02], elbow: [0.9, -0.3, 0.1], twist: 0.1, bend: 0.9, curl: 0.3 },
    left: { hand: [0.24, -0.04, 0.22], elbow: [1, 0, 0], twist: 0.7, bend: 0.2, curl: 0.4 },
    rightLeg: { foot: [0.04, 0.64, 0.1], point: 0.7 },
    leftLeg: { foot: [0.02, 0.84, -0.04], point: 1.1 },
  }, stand),

  /** Under the ring with the ball still low, the chest already opening up to it. */
  under: stance({
    crouch: -0.02,
    hips: [0.02, 0.06, 0],
    chest: [0.02, 0.14, -0.05],
    right: { hand: [0.08, 0.1, 0.4], elbow: [0.6, -0.7, 0.2], twist: 1.3, bend: 0.3, curl: 0.2 },
    left: { hand: [0.2, -0.02, 0.36], elbow: [0.9, -0.5, 0.1], twist: 0.8, curl: 0.3 },
    rightLeg: { foot: [0.03, 0.5, 0.16], point: 0.4 },
    leftLeg: { foot: [0, 0.85, -0.16], point: 1.1 },
  }, stand),

  /** On the far side: the back arched, the arm long beside the head, the ball laid back over the shoulder. */
  reverse: stance({
    crouch: -0.05,
    hips: [-0.12, 0.04, 0.08],
    chest: [-0.16, 0.06, 0.2],
    right: { hand: [0.1, 0.53, 0.06], elbow: [0.7, -0.2, 0.7], twist: 1.2, bend: 0.4, curl: 0.2 },
    left: { hand: [0.28, -0.1, 0.26], elbow: [0.9, -0.5, -0.1], twist: 0.7, curl: 0.25 },
    rightLeg: { foot: [0.03, 0.6, 0.06], point: 0.6 },
    leftLeg: { foot: [0, 0.82, -0.2], point: 1.1 },
  }, stand),

  /** Off both feet, the ball in both hands and the shoulders square, through whoever stands there. */
  power: stance({
    crouch: -0.04,
    hips: [0, 0.02, 0],
    chest: [0.06, -0.05, 0],
    feet: [0.2, 0, 0.16],
    right: { hand: [-0.06, 0.48, 0.24], elbow: [0.5, -0.3, 1], twist: 1.4, bend: 0.3, curl: 0.2 },
    left: { hand: [-0.03, 0.4, 0.27], elbow: [0.95, -0.3, 0.5], twist: 0, curl: 0.12 },
    rightLeg: { foot: [0.08, 0.7, -0.14], point: 0.9 },
    leftLeg: { foot: [0.08, 0.76, -0.05], point: 0.9 },
  }, stand),

  /** The start of a windmill: the arm goes down and back past the hip, the legs run on in the air. */
  wind: stance({
    crouch: -0.05,
    hips: [-0.1, 0.02, 0],
    chest: [-0.55, 0.08, 0.1],
    right: { hand: [0.32, -0.1, -0.25], elbow: [0.9, 0.2, -0.6], twist: 0.8, bend: 0, curl: 0.3 },
    left: { hand: [0.3, 0.12, 0.3], elbow: [0.8, -0.6, 0], twist: 0.8, curl: 0.15 },
    rightLeg: { foot: [0.03, 0.5, 0.2], point: 0.4 },
    leftLeg: { foot: [0.02, 0.7, -0.38], point: 1.2 },
  }, stand),

  /** Winding up with both hands: the whole front of the body one long bow. */
  soarTwo: stance({
    crouch: -0.07,
    shift: [0, -0.03],
    hips: [0, -0.12, 0],
    chest: [0, -0.2, 0],
    right: { hand: [-0.06, 0.52, 0.02], elbow: [0.9, 0.1, 0.5], twist: 1.4, bend: -0.2, curl: 0.2 },
    left: { hand: [-0.04, 0.5, 0.04], elbow: [0.9, 0.1, 0.5], twist: 0, bend: 0, curl: 0.15 },
    rightLeg: { foot: [0.09, 0.56, -0.3], point: 1.1 },
    leftLeg: { foot: [0.09, 0.64, -0.3], point: 1.1 },
  }, stand),

  slamTwo: stance({
    crouch: -0.05,
    hips: [0, 0.16, 0],
    chest: [0, 0.46, 0],
    right: { hand: [-0.08, 0.44, 0.34], elbow: [1, 0.1, 0.3], twist: 1.4, bend: 0.5, curl: 0.3 },
    left: { hand: [-0.06, 0.42, 0.34], elbow: [1, 0.1, 0.3], twist: 0.2, bend: 0.3, curl: 0.2 },
    rightLeg: { foot: [0.1, 0.68, 0.2], point: 0.6 },
    leftLeg: { foot: [0.1, 0.72, 0.12], point: 0.7 },
  }, stand),

  hangTwo: stance({
    crouch: -0.05,
    hips: [0, -0.06, 0],
    chest: [0, 0.05, 0],
    right: { hand: [-0.02, 0.55, 0.12], elbow: [0.9, 0, 0.4], twist: 1.4, bend: 0.3, curl: 0.9 },
    left: { hand: [-0.02, 0.55, 0.12], elbow: [0.9, 0, 0.4], twist: 1.4, bend: 0.3, curl: 0.9 },
    rightLeg: { foot: [0.08, 0.62, 0.05], point: 0.7 },
    leftLeg: { foot: [0.07, 0.72, -0.02], point: 0.8 },
  }, stand),

  /** Coming down with a rebound: elbows wide, the ball ripped down in front of the chin, feet far apart. */
  landed: stance({
    crouch: 0.06,
    shift: [0, 0.05],
    hips: [0, 0.18, 0],
    chest: [0, 0.24, 0],
    feet: [0.33, 0.08, 0.3],
    arms: { hand: [-0.04, -0.02, 0.3], elbow: [1, 0.15, -0.05], twist: 0.2, curl: 0.15 },
    legs: { foot: [0.17, 0.72, 0], point: 0.6 },
  }, stand),

  /** Winding up for a dunk: long, one bow from the back foot to the hand, the ball behind the head. */
  soar: stance({
    crouch: -0.07,
    shift: [0, -0.03],
    hips: [-0.05, -0.08, 0],
    chest: [-0.4, -0.2, -0.06],
    right: { hand: [0.02, 0.52, 0.08], elbow: [0.6, 0, 0.8], twist: 1.4, bend: -0.3, curl: 0.25 },
    left: { hand: [0.24, 0.12, 0.34], elbow: [0.8, -0.6, -0.1], twist: 0.8, curl: 0.15 },
    rightLeg: { foot: [0.03, 0.48, 0.12], point: 0.5 },
    leftLeg: { foot: [0.02, 0.72, -0.36], point: 1.2 },
  }, stand),

  /** The axe is up: the elbow high, the ball far down behind the head, the free arm out ahead at the ring. */
  cocked: stance({
    crouch: -0.07,
    shift: [0, -0.05],
    hips: [-0.12, -0.12, 0],
    chest: [-0.5, -0.2, -0.06],
    right: { hand: [0.12, 0.3, -0.2], elbow: [0.7, 0.75, 0.35], twist: 1.4, bend: -0.45, curl: 0.25 },
    left: { hand: [0.12, 0.3, 0.44], elbow: [0.8, -0.6, 0], twist: 0.9, curl: 0.15 },
    rightLeg: { foot: [0.04, 0.46, 0.16], point: 0.5 },
    leftLeg: { foot: [0.04, 0.6, -0.4], point: 1.25 },
  }, stand),

  /** In the turn: the ball close in both hands, the knees up, everything near the middle. */
  tuck: stance({
    crouch: -0.03,
    hips: [0, 0.06, 0],
    chest: [0, 0.12, 0],
    right: { hand: [-0.02, 0.02, 0.3], elbow: [0.9, -0.35, 0], twist: 1, bend: 0.1, curl: 0.2 },
    left: { hand: [-0.04, 0, 0.3], elbow: [0.9, -0.35, 0], twist: 0.6, bend: 0.1, curl: 0.2 },
    rightLeg: { foot: [0.04, 0.5, 0.1], point: 0.6 },
    leftLeg: { foot: [0.03, 0.64, -0.22], point: 1.1 },
  }, stand),

  /** With the back to the ring: the ball goes up over the face, the back begins to arch. */
  overBack: stance({
    crouch: -0.06,
    shift: [0, -0.04],
    hips: [0, -0.1, 0],
    chest: [0, -0.26, 0],
    nod: -0.1,
    right: { hand: [-0.08, 0.53, 0.06], elbow: [0.9, 0.1, 0.6], twist: 1.4, bend: -0.2, curl: 0.2 },
    left: { hand: [-0.08, 0.53, 0.06], elbow: [0.9, 0.1, 0.6], twist: 0.3, bend: -0.1, curl: 0.2 },
    rightLeg: { foot: [0.09, 0.56, -0.18], point: 0.9 },
    leftLeg: { foot: [0.09, 0.64, -0.24], point: 1.1 },
  }, stand),

  /** Down behind the head: one bow from the hands to the toes. */
  slamBack: stance({
    crouch: -0.07,
    shift: [0, -0.08],
    hips: [0, -0.18, 0],
    chest: [0, -0.46, 0],
    nod: -0.15,
    right: { hand: [-0.04, 0.5, -0.2], elbow: [1, 0.3, 0.5], twist: 1.4, bend: -0.5, curl: 0.3 },
    left: { hand: [-0.04, 0.5, -0.2], elbow: [1, 0.3, 0.5], twist: 0.3, bend: -0.4, curl: 0.3 },
    rightLeg: { foot: [0.12, 0.6, -0.3], point: 1.1 },
    leftLeg: { foot: [0.12, 0.66, -0.34], point: 1.2 },
  }, stand),

  hangBack: stance({
    crouch: -0.06,
    hips: [0, -0.04, 0],
    chest: [0, -0.24, 0],
    right: { hand: [0, 0.54, -0.12], elbow: [1, 0.1, 0.4], twist: 1.4, bend: -0.2, curl: 0.9 },
    left: { hand: [0, 0.54, -0.12], elbow: [1, 0.1, 0.4], twist: 1.4, bend: -0.2, curl: 0.9 },
    rightLeg: { foot: [0.09, 0.64, 0], point: 0.7 },
    leftLeg: { foot: [0.08, 0.73, -0.06], point: 0.8 },
  }, stand),

  /** The ball goes down through the ring, the whole body folds behind it. */
  slam: stance({
    crouch: -0.05,
    hips: [0.08, 0.16, 0],
    chest: [0.3, 0.45, -0.1],
    right: { hand: [-0.08, 0.46, 0.34], elbow: [0.7, 0.1, 0.5], twist: 1.4, bend: 0.5, curl: 0.3 },
    left: { hand: [0.3, -0.22, 0.02], elbow: [0.8, 0.1, -0.8], twist: 0.7, curl: 0.4 },
    rightLeg: { foot: [0.04, 0.62, 0.2], point: 0.6 },
    leftLeg: { foot: [0.04, 0.76, -0.12], point: 0.9 },
  }, stand),

  /** Holding on to the ring with the legs swinging under it. */
  hang: stance({
    crouch: -0.05,
    hips: [0.05, -0.06, 0],
    chest: [0.12, 0.08, -0.12],
    right: { hand: [-0.06, 0.55, 0.12], elbow: [0.7, 0, 0.6], twist: 1.4, bend: 0.3, curl: 0.9 },
    left: { hand: [0.3, -0.18, 0.12], elbow: [0.9, 0.2, -0.6], twist: 0.6, curl: 0.4 },
    rightLeg: { foot: [0.05, 0.6, 0.08], point: 0.6 },
    leftLeg: { foot: [0.05, 0.74, -0.04], point: 0.8 },
  }, stand),

  /** A block: one arm at full stretch, the other thrown back for balance. */
  block: stance({
    crouch: -0.09,
    shift: [0, -0.03],
    hips: [0.12, 0.04, 0.03],
    chest: [0.3, 0.16, -0.16],
    right: { hand: [-0.1, 0.52, 0.24], elbow: [0.5, -0.2, 1], twist: 1.5, bend: -0.1, curl: 0.05 },
    left: { hand: [0.22, -0.32, 0.08], elbow: [0.6, -0.1, -1], twist: 0.6, curl: 0.25 },
    rightLeg: { foot: [0.03, 0.58, 0.08], point: 0.6 },
    leftLeg: { foot: [0.04, 0.82, -0.2], point: 1.1 },
  }, stand),

  /** Going up for a rebound with both hands. */
  rebound: stance({
    crouch: -0.07,
    hips: [0, 0.03, 0],
    chest: [0, 0.03, 0],
    arms: { hand: [-0.04, 0.52, 0.2], elbow: [0.9, -0.1, 0.7], twist: 0.7, bend: -0.1, curl: 0.1 },
    rightLeg: { foot: [0.05, 0.72, -0.18], point: 0.9 },
    leftLeg: { foot: [0.05, 0.78, -0.02], point: 0.9 },
  }, stand),

  /** A goalkeeper's block: arms and legs fly apart, and one hand goes for the ball. */
  star: stance({
    crouch: -0.05,
    shift: [0, -0.02],
    hips: [0, 0, 0],
    chest: [0.06, 0.02, -0.05],
    right: { hand: [0.02, 0.52, 0.2], elbow: [0.6, -0.2, 0.9], twist: 1.5, bend: -0.1, curl: 0.04 },
    left: { hand: [0.44, 0.27, 0.12], elbow: [0.4, -1, 0.1], twist: 1.2, bend: -0.2, curl: 0.04 },
    legs: { foot: [0.36, 0.72, 0.02], point: 0.55 },
  }, stand),

  /** One arm straight out to the side, the other hand on the hip, and the eyes go along: here is the post. */
  post: stance({
    crouch: 0.05,
    hips: [-0.1, 0.02, 0],
    chest: [-0.3, 0.02, -0.08],
    feet: [0.22, 0, 0.3],
    right: { hand: [0.54, 0.1, 0.08], elbow: [0, -1, -0.4], twist: 1.3, bend: -0.7, curl: 0.05 },
    left: { hand: [0.02, -0.38, 0.03], elbow: [1, 0, -0.4], twist: 0.9, bend: 0.3, curl: 0.6 },
  }, stand),

  /** Coming down with empty hands: arms out for balance, feet looking for the ground. */
  drop: stance({
    crouch: 0.0,
    shift: [0, 0.03],
    hips: [0, 0.1, 0],
    chest: [0, 0.16, 0],
    feet: [0.18, 0, 0.16],
    arms: { hand: [0.24, -0.16, 0.26], elbow: [0.9, -0.3, -0.5], twist: 0.8, curl: 0.25 },
    legs: { foot: [0.05, 0.79, 0.06], point: 0.5 },
  }, stand),

  /** Ball held in both hands, elbows out to keep others away. */
  secure: stance({
    crouch: 0.12,
    shift: [0, 0.06],
    hips: [0, 0.18, 0],
    chest: [0, 0.26, 0],
    feet: [0.2, 0, 0.2],
    arms: { hand: [-0.04, -0.2, 0.3], elbow: [1, -0.1, -0.1], twist: 0.2, curl: 0.15 },
    legs: { foot: [0.06, 0.74, -0.04], point: 0.7 },
  }, stand),

  /** A crossover in front: as low as a dribbler gets, wide base, chest over the ball. */
  cross: stance({
    crouch: 0.28,
    shift: [0, 0.15],
    hips: [0.05, 0.42, 0],
    chest: [0.1, 0.74, 0],
    feet: [0.26, 0.1, 0.3],
    right: { hand: [0.12, -0.42, 0.26], elbow: [0.9, 0.2, -0.7], twist: 1.2, curl: 0.2 },
    left: { hand: [0.16, -0.4, 0.26], elbow: [0.9, 0.2, -0.7], twist: 1.1, curl: 0.2 },
  }, stand),

  /** Through the legs: the foot on the side the ball goes to is far ahead, the hips stay between the feet, the head stays up. */
  between: stance({
    crouch: 0.25,
    shift: [0, 0.03],
    hips: [0.12, 0.22, 0],
    chest: [0.05, 0.5, 0],
    nod: -0.1,
    feet: [0.19, -0.62, 0.22],
    right: { hand: [0.14, -0.5, 0.04], elbow: [0.8, 0.2, -1], twist: 1.2, curl: 0.2 },
    left: { hand: [0.02, -0.5, 0.1], elbow: [1, 0.1, -0.5], twist: 0.6, curl: 0.2 },
  }, stand),

  /** Behind the back: the hips give the ball room by going forward, the chest stays up, the arm wraps around. */
  behind: stance({
    crouch: 0.15,
    shift: [0.02, -0.07],
    hips: [0.18, -0.06, 0.03],
    chest: [0.32, 0.16, 0.06],
    nod: -0.05,
    feet: [0.17, 0, 0.14],
    right: { hand: [0.2, -0.44, -0.06], elbow: [0.8, 0.2, -1], twist: 1.2, curl: 0.2 },
    left: { hand: [-0.02, -0.4, -0.24], elbow: [1, 0.1, -0.7], twist: -0.6, bend: 0.3, curl: 0.25 },
  }, stand),

  /** Rolling around a defender: low and narrow, the ball pulled close at the hip, the other arm folded in front of the chest. */
  spin: stance({
    crouch: 0.2,
    shift: [0, 0.02],
    hips: [0, 0.22, 0],
    chest: [-0.12, 0.34, 0.05],
    nod: -0.1,
    feet: [0.15, 0.08, 0.2],
    right: { hand: [0.16, -0.42, 0.14], elbow: [0.8, 0.1, -1], twist: 1, curl: 0.25 },
    left: { hand: [-0.04, -0.2, 0.3], elbow: [1, -0.1, 0.1], twist: 0.4, bend: 0.2, curl: 0.5 },
  }, stand),

  /** Hopping backward: sitting in the hips, chest up, feet wide, the free arm out for balance. */
  stepBack: stance({
    crouch: 0.19,
    shift: [0, 0.07],
    hips: [0, 0.14, 0],
    chest: [0.05, 0.12, 0],
    nod: -0.08,
    feet: [0.2, 0.2, 0.2],
    right: { hand: [0.12, -0.44, 0.26], elbow: [0.8, 0.2, -0.8], twist: 1.1, curl: 0.2 },
    left: { hand: [0.26, -0.28, 0.2], elbow: [0.8, 0.1, -0.6], twist: 0.8, curl: 0.25 },
  }, stand),

  /** Rising on the run as if to pull up: tall, eyes on the ring, the free hand already coming up to the ball. */
  hesitate: stance({
    crouch: -0.01,
    shift: [0, 0],
    hips: [0, 0, 0],
    chest: [0.03, -0.02, 0],
    nod: -0.12,
    shrug: 0.03,
    feet: [0.13, 0.12, 0.18],
    right: { hand: [0.12, -0.3, 0.26], elbow: [0.9, 0.1, -0.6], twist: 1.1, curl: 0.2 },
    left: { hand: [0.02, -0.22, 0.34], elbow: [0.9, -0.2, -0.3], twist: 0.6, curl: 0.2 },
  }, stand),

  /** Arms anywhere, one leg going away: about to fall over. */
  topple: stance({
    crouch: 0.17,
    shift: [0, 0.05],
    hips: [0, 0.14, 0],
    chest: [0, 0.14, 0],
    feet: [0.27, 0.22, 0.3],
    right: { hand: [0.42, -0.22, 0.12], elbow: [0.4, 0.5, -1], twist: 0.9, bend: -0.3, curl: 0.1 },
    left: { hand: [0.42, 0.24, 0.05], elbow: [0.5, -0.9, -0.5], twist: 0.7, bend: -0.2, curl: 0.1 },
  }, stand),

  /** Lunging for the ball. */
  reach: stance({
    crouch: 0.2,
    shift: [0, 0.02],
    hips: [0.35, 0.4, 0],
    chest: [0.7, 0.72, 0.1],
    feet: [0.17, -0.3, 0.1],
    right: { hand: [0.02, -0.16, 0.54], elbow: [0.6, -0.7, 0], twist: 0.9, curl: 0.05 },
    left: { hand: [0.24, -0.25, -0.28], elbow: [0.4, 0.4, -1], twist: 0.5, curl: 0.3 },
  }, stand),

  /** Bent over, hands on the knees. */
  winded: stance({
    crouch: 0.15,
    shift: [0, 0.2],
    hips: [0, 0.62, 0],
    chest: [0, 1, 0],
    nod: 0.25,
    feet: [0.19, 0, 0.2],
    arms: { hand: [0.02, -0.5, 0.12], elbow: [0.8, 0, -0.6], twist: 1.2, curl: 0.35 },
  }, stand),

  /** A small fist after a good basket. */
  pump: stance({
    crouch: 0.05,
    chest: [0.1, 0.06, 0],
    hips: [0, 0.04, 0],
    feet: [0.15, 0.06, 0.18],
    right: { hand: [0.03, -0.12, 0.27], elbow: [0.35, -1, -0.3], twist: -0.5, bend: 0.3, curl: 1 },
    left: { hand: [0.08, -0.48, 0.14], elbow: [0.5, 0, -1], twist: 0.4, curl: 0.7 },
  }, stand),

  /** Both arms flexed, chest out. For a dunk or a long two. */
  roar: stance({
    crouch: 0.1,
    shift: [0, 0.02],
    hips: [0, 0.02, 0],
    chest: [0, -0.12, 0],
    nod: -0.25,
    shrug: 0.02,
    feet: [0.24, 0, 0.3],
    arms: { hand: [0.24, 0.1, 0.16], elbow: [0.9, -0.9, 0.05], twist: 0, bend: 0.2, curl: 1 },
  }, stand),

  /** Beaten on the play: hands on the hips. */
  sigh: stance({
    crouch: 0.02,
    chest: [0, 0.1, 0.02],
    nod: 0.3,
    feet: [0.15, 0.02, 0.22],
    arms: { hand: [0.025, -0.455, 0.0], elbow: [1, 0, -0.55], twist: 1.3, bend: -0.5, curl: 0.35 },
  }, stand),

  /** Tymko waves with the whole arm. */
  wave: stance({
    crouch: 0.02,
    chest: [0.05, -0.03, 0.12],
    hips: [0, 0, -0.04],
    nod: -0.12,
    feet: [0.12, 0.04, 0.2],
    right: { hand: [0.26, 0.48, 0.06], elbow: [1, 0, -0.2], twist: 1.2, bend: -0.1, curl: 0.05 },
    left: { hand: [0.09, -0.53, 0.05], elbow: [0.3, 0, -1], twist: 0.4, curl: 0.4 },
  }, stand),

  /** And flaps with both when it was a big one. */
  flap: stance({
    crouch: 0.06,
    chest: [0, -0.12, 0],
    nod: -0.28,
    feet: [0.16, 0.05, 0.24],
    arms: { hand: [0.5, 0.2, 0.04], elbow: [0.5, -0.8, -0.4], twist: 0.9, bend: -0.2, curl: 0.05 },
  }, stand),

  /** Both hands on the head: how could that go in? */
  headache: stance({
    crouch: 0.02,
    chest: [0, -0.02, 0],
    nod: 0.1,
    feet: [0.11, 0.05, 0.2],
    arms: { hand: [-0.08, 0.32, -0.03], elbow: [1, 0.35, 0.1], twist: 0, bend: 0.4, curl: 0.3 },
  }, stand),

  /** Lesia points straight at the hoop that did it. */
  point: stance({
    crouch: 0.1,
    shift: [0, 0.02],
    hips: [0.1, 0.05, 0],
    chest: [0.35, 0.02, -0.05],
    nod: -0.1,
    feet: [0.2, 0.2, 0.25],
    right: { hand: [0.02, 0.22, 0.5], elbow: [0.5, -0.8, 0], twist: 0.4, curl: 0.55 },
    left: { hand: [0, -0.4, 0.05], elbow: [1, 0, -0.6], twist: 1.2, bend: -0.4, curl: 0.5 },
  }, stand),

  /** Two claps and on to the next one. */
  clap: stance({
    crouch: 0.1,
    shift: [0, 0.04],
    hips: [0, 0.12, 0],
    chest: [0, 0.22, 0],
    feet: [0.19, 0.06, 0.24],
    arms: { hand: [-0.09, -0.16, 0.34], elbow: [0.8, -0.6, -0.3], twist: -0.1, curl: 0.1 },
  }, stand),

  /** Ostap folds the arms, as if nothing had happened: one hand on the other upper arm, the other one tucked in under the elbow. */
  crossed: stance({
    crouch: 0,
    chest: [0, -0.07, 0],
    nod: 0.05,
    feet: [0.19, 0, 0.3],
    right: { hand: [-0.26, -0.24, 0.15], elbow: [0.9, -0.8, 0.2], twist: 0, bend: 0.3, curl: 0.5 },
    left: { hand: [-0.31, -0.18, 0.21], elbow: [0.9, -0.8, 0.2], twist: 0, bend: 0.6, curl: 0.45 },
  }, stand),

  /** Palms flat under a roof that is to go higher. */
  roof: stance({
    crouch: 0.05,
    chest: [0, -0.08, 0],
    nod: -0.2,
    feet: [0.2, 0.03, 0.26],
    arms: { hand: [0.17, 0.24, 0.12], elbow: [1, -0.5, 0.2], twist: 0.4, bend: -1.1, curl: 0.05 },
  }, stand),

  /** One arm straight up, the other hand on the hip. */
  sky: stance({
    crouch: 0.02,
    hips: [0, -0.02, 0.04],
    chest: [0.12, -0.12, -0.07],
    nod: -0.4,
    feet: [0.16, 0.05, 0.22],
    right: { hand: [0.05, 0.53, 0.08], elbow: [1, 0, 0.3], twist: 0.3, curl: 0.7 },
    left: { hand: [-0.02, -0.46, 0], elbow: [1, 0, -0.55], twist: 1.3, bend: -0.5, curl: 0.35 },
  }, stand),

  /** A raised hand that says no. */
  wag: stance({
    crouch: 0.04,
    chest: [0.08, -0.03, 0],
    feet: [0.19, 0.06, 0.24],
    right: { hand: [0.17, 0.33, 0.26], elbow: [0.9, -0.9, 0.1], twist: 1.3, bend: -0.1, curl: 0.45 },
    left: { hand: [0.05, -0.5, 0.05], elbow: [0.8, 0, -0.8], twist: 0.5, curl: 0.5 },
  }, stand),

  /** Wings. */
  plane: stance({
    crouch: 0.07,
    hips: [0, 0.12, 0],
    chest: [0, 0.22, 0],
    nod: -0.15,
    feet: [0.12, 0.05, 0.16],
    arms: { hand: [0.56, 0.05, -0.02], elbow: [0, -0.5, -1], twist: 1.4, bend: 0, curl: 0.03 },
  }, stand),

  /** The same with somebody right beside them: a jet, with its wings swept back. */
  swept: stance({
    crouch: 0.1,
    hips: [0, 0.22, 0],
    chest: [0, 0.44, 0],
    nod: -0.35,
    feet: [0.12, 0.05, 0.16],
    arms: { hand: [0.13, -0.3, -0.4], elbow: [0.4, 0.2, -1], twist: 1.2, bend: 0, curl: 0.03 },
  }, stand),

  /** One arm out, chin up, and then a deep bow over the other one. */
  flourish: stance({
    crouch: 0.02,
    chest: [-0.1, -0.08, 0],
    nod: -0.15,
    feet: [0.1, 0.12, 0.24],
    right: { hand: [0.42, 0.28, 0.1], elbow: [0.6, -0.8, -0.2], twist: 0.9, bend: -0.3, curl: 0.05 },
    left: { hand: [0.16, -0.45, 0.02], elbow: [1, 0, -0.6], twist: 0.6, curl: 0.4 },
  }, stand),
  bow: stance({
    crouch: 0.05,
    shift: [0, 0.16],
    hips: [0, 0.6, 0],
    chest: [0, 1.05, 0],
    nod: 0.35,
    feet: [0.1, 0.18, 0.24],
    right: { hand: [-0.14, -0.24, 0.27], elbow: [1, -0.4, 0], twist: 0.1, curl: 0.25 },
    left: { hand: [0.42, 0.02, -0.3], elbow: [0.6, 0.2, -0.6], twist: 0.7, curl: 0.1 },
  }, stand),

  /** Palms up, elbows in, shoulders ready to go up. */
  shrug: stance({
    crouch: 0.03,
    chest: [0.05, 0.02, 0.1],
    nod: 0.02,
    feet: [0.16, 0.05, 0.26],
    arms: { hand: [0.32, -0.22, 0.24], elbow: [0.1, -1, -0.5], twist: -1.3, bend: -0.35, curl: 0.12 },
  }, stand),

  /** As low as it goes, both hands at the floor. */
  low: stance({
    crouch: 0.5,
    shift: [0, 0.26],
    hips: [0, 1.15, 0],
    chest: [0, 1.58, 0],
    nod: 0.25,
    feet: [0.36, 0.04, 0.4],
    arms: { hand: [0.06, 0.04, 0.56], elbow: [1, 0, -0.3], twist: 1.2, bend: -0.4, curl: 0.03 },
  }, stand),

  /** A flat hand not far above the floor. */
  small: stance({
    crouch: 0.17,
    shift: [0.03, 0.08],
    hips: [0, 0.22, 0.06],
    chest: [-0.1, 0.42, 0.26],
    nod: 0.1,
    feet: [0.22, 0.06, 0.28],
    right: { hand: [0.27, -0.44, 0.2], elbow: [0.6, 0, -1], twist: 1.2, bend: -1.35, curl: 0.03 },
    left: { hand: [0.02, -0.42, 0.02], elbow: [1, 0, -0.6], twist: 1.2, bend: -0.4, curl: 0.5 },
  }, stand),

  /** Something on the shoulder that has to go. */
  brush: stance({
    crouch: 0.01,
    chest: [0.1, -0.05, -0.05],
    nod: 0.08,
    feet: [0.2, 0.02, 0.3],
    right: { hand: [-0.3, 0.0, 0.2], elbow: [0.8, -0.5, 0.5], twist: 0.2, bend: 0.1, curl: 0.15 },
    left: { hand: [0.14, -0.5, 0.06], elbow: [0.8, 0, -0.8], twist: 0.5, curl: 0.6 },
  }, stand),

  /** A hand behind the ear, leaning toward the yard. */
  ear: stance({
    crouch: 0.05,
    shift: [0.06, 0],
    hips: [0, 0.03, 0.06],
    chest: [-0.25, 0.1, 0.24],
    nod: -0.05,
    feet: [0.2, 0.03, 0.28],
    right: { hand: [-0.07, 0.2, -0.1], elbow: [1, -0.5, 0.1], twist: 2.2, bend: 0.5, curl: 0.25 },
    left: { hand: [-0.02, -0.46, 0], elbow: [1, 0, -0.55], twist: 1.3, bend: -0.5, curl: 0.35 },
  }, stand),

  /** Open hands low in front, about to lift the noise. */
  loud: stance({
    crouch: 0.06,
    chest: [0, 0.03, 0],
    nod: -0.1,
    feet: [0.2, 0.04, 0.28],
    arms: { hand: [0.3, -0.2, 0.32], elbow: [0.5, -1, -0.3], twist: -1.3, bend: -0.2, curl: 0.05 },
  }, stand),

  /** Arms wide, chest out, chin up. */
  wide: stance({
    crouch: 0.03,
    hips: [0, -0.05, 0],
    chest: [0, -0.22, 0],
    nod: -0.42,
    feet: [0.24, 0, 0.32],
    arms: { hand: [0.47, 0.14, 0.12], elbow: [0.2, -1, -0.5], twist: -0.9, bend: 0.1, curl: 0.35 },
  }, stand),

  /** Elbows out, knees loose. */
  dance: stance({
    crouch: 0.08,
    shift: [0, 0.03],
    hips: [0, 0.1, 0],
    chest: [0, 0.05, 0],
    nod: -0.1,
    feet: [0.19, 0, 0.3],
    arms: { hand: [0.2, 0.08, 0.24], elbow: [1, -0.4, -0.1], twist: 0.7, bend: 0.2, curl: 0.6 },
  }, stand),

  /** Won: fists high. */
  cheer: stance({
    crouch: 0.03,
    hips: [0, -0.03, 0],
    chest: [0, -0.14, 0],
    nod: -0.28,
    shrug: 0.03,
    feet: [0.19, 0, 0.25],
    arms: { hand: [0.17, 0.5, 0.06], elbow: [1, -0.1, 0.35], twist: 0.6, bend: 0.1, curl: 1 },
  }, stand),

  /** Lost: shoulders down, arms hanging. */
  slump: stance({
    crouch: 0.045,
    shift: [0, 0.03],
    hips: [0, 0.05, 0],
    chest: [0, 0.27, 0],
    nod: 0.62,
    shrug: -0.035,
    feet: [0.12, 0.02, 0.2],
    arms: { hand: [0.05, -0.55, 0.12], elbow: [0.5, 0, -1], twist: 0.7, curl: 0.4 },
  }, stand),

  /** With the ball after a win. A hunter and what they brought home: one foot on it, fists on the hips, chin up. */
  trophy: stance({
    crouch: 0.02,
    shift: [-0.07, 0.03],
    hips: [0, -0.04, -0.05],
    chest: [0, -0.16, 0.05],
    nod: -0.16,
    feet: [0.13, 0, 0.2],
    arms: { hand: [0.03, -0.44, 0.08], elbow: [1, 0.05, -0.45], twist: 1.1, bend: 0.75, curl: 0.95 },
  }, stand),

  /** The ball on the tip of a finger, the other fist on the hip: nothing to it. */
  twirl: stance({
    crouch: 0.02,
    shift: [-0.05, 0.02],
    hips: [0, -0.02, -0.06],
    chest: [0.05, -0.06, 0.06],
    nod: -0.04,
    feet: [0.15, 0, 0.24],
    right: { hand: [0.08, -0.1, 0.38], elbow: [0.6, -1, 0], twist: 0, curl: 0.9 },
    left: { hand: [-0.01, -0.41, 0.06], elbow: [1, 0.05, -0.45], twist: 1.1, bend: 0.75, curl: 0.95 },
  }, stand),

  /** On the ball as on a low stool: knees up, back round, hands on them. */
  seat: stance({
    crouch: 0.64,
    shift: [0, 0.37],
    hips: [0, 0.08, 0],
    chest: [0, 0.42, 0],
    nod: -0.18,
    feet: [0.23, 0.03, 0.3],
    arms: { hand: [0.12, -0.34, 0.38], elbow: [1, -0.2, -0.3], twist: 1, curl: 0.35 },
  }, stand),

  /** One ball in one hand, the other one behind the back: here you are. */
  offer: stance({
    crouch: 0.03,
    hips: [0.06, 0, 0],
    chest: [0.14, 0.05, -0.02],
    nod: 0.1,
    feet: [0.18, 0, 0.26],
    right: { hand: [0.1, -0.2, 0.5], elbow: [0.5, -1, -0.2], twist: -1.3, curl: 0.2 },
    left: { hand: [-0.09, -0.42, -0.2], elbow: [1, 0, -0.7], twist: 0.9, bend: 0.2, curl: 0.4 },
  }, stand),
  /** And up where nobody else gets it. */
  tooHigh: stance({
    crouch: 0,
    hips: [-0.05, -0.02, -0.03],
    chest: [-0.12, -0.1, -0.08],
    nod: -0.05,
    feet: [0.18, 0, 0.26],
    right: { hand: [0.08, 0.5, 0.05], elbow: [1, 0, 0.2], twist: -1.3, curl: 0.2 },
    left: { hand: [-0.09, -0.42, -0.2], elbow: [1, 0, -0.7], twist: 0.9, bend: 0.2, curl: 0.4 },
  }, stand),

  /** Down for a big throw, and what is left of it: arms open, looking after the ball. */
  heave: stance({
    crouch: 0.24,
    shift: [0, 0.08],
    hips: [0, 0.3, 0],
    chest: [0, 0.4, 0],
    nod: 0.1,
    feet: [0.19, 0, 0.25],
    arms: { hand: [0.02, -0.4, 0.3], elbow: [1, -0.3, -0.4], twist: 0.2, curl: 0.2 },
  }, stand),
  thrown: stance({
    crouch: 0,
    hips: [0, -0.04, 0],
    chest: [0, -0.2, 0],
    nod: -0.25,
    feet: [0.19, 0, 0.25],
    arms: { hand: [0.24, 0.46, 0.1], elbow: [1, -0.2, 0.2], twist: -0.7, bend: -0.1, curl: 0.1 },
  }, stand),

  /** Leaning over the ball before the kick, and back from it when the leg is up, arms out. */
  overIt: stance({
    crouch: 0.07,
    shift: [-0.03, 0],
    hips: [0, 0.12, 0],
    chest: [0, 0.24, 0],
    nod: 0.2,
    feet: [0.11, 0.24, 0.1],
    arms: { hand: [0.02, -0.33, 0.42], elbow: [1, -0.4, -0.3], twist: 0.2, curl: 0.2 },
  }, stand),
  punt: stance({
    crouch: 0.01,
    shift: [-0.05, 0.03],
    hips: [0.1, -0.26, 0],
    chest: [0.18, 0.04, 0],
    nod: -0.15,
    feet: [0.11, 0.2, 0.1],
    right: { hand: [0.44, -0.16, -0.14], elbow: [0.3, 0.2, -1], twist: 1, curl: 0.15 },
    left: { hand: [0.42, 0.06, 0.24], elbow: [0.6, -0.6, -0.2], twist: 1, curl: 0.15 },
  }, stand),
};

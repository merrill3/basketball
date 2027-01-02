import { Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { BALL, BUILDS, COURT, HANDLES, OPPONENT, SPIN } from '../src/config.ts';
import type { Side } from '../src/render/characters/bones.ts';
import { BONE, HAIR_BONE, HAIR_BONES, JOINT, LENGTH, Rig, SIDES, limbBone, signOf } from '../src/render/characters/bones.ts';
import { Mover } from '../src/render/characters/motion/mover.ts';
import type { Style } from '../src/render/characters/motion/style.ts';
import { STYLES } from '../src/render/characters/motion/style.ts';
import { hairJoints } from '../src/render/characters/shape/hair.ts';
import { OUTFITS } from '../src/render/characters/shape/outfits.ts';
import type { GameView, PlayerView } from '../src/render/view.ts';
import { ViewBuffer } from '../src/render/view.ts';
import type { Body } from '../src/sim/body.ts';
import { BODIES, USUAL_BODY, bodyOf } from '../src/sim/body.ts';
import { Game } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import type { GameEvent, PlayerId, PlayerInput } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { ScriptedPlayer } from '../tools/scripted-player.ts';
import type { Setup } from './support/court.ts';
import { liveGame as anyGame, shootWith } from './support/court.ts';

/** Pictures per second, and game steps in each of them. */
const FPS = 60;
const STEPS = 2;
const HAIR = hairJoints(OUTFITS.you);
const UP = new Vector3(0, 1, 0);

/** The moving bones of one player, without the skin. */
class Figure {
  private readonly rig = new Rig(HAIR);
  readonly mover: Mover;
  private me!: PlayerView;

  constructor(style: Style = STYLES.you) {
    this.mover = new Mover(this.rig, HAIR, style);
  }

  update(view: GameView, id: PlayerId, events: readonly GameEvent[]): void {
    this.me = view.players[id];
    this.mover.update(this.me, view.players[id === 0 ? 1 : 0], view, events, 1 / FPS);
  }

  /** Where the middle of a palm is on the court. */
  palm(side: Side): Vector3 {
    return this.at(limbBone(side, 'hand'), LENGTH.palm);
  }

  /** How far a wrist is bent back, away from the palm, in degrees. Below 0 it is bent over. */
  bentBack(side: Side): number {
    const axis = (part: 'forearm' | 'hand', column: number, sign: number): Vector3 =>
      new Vector3().setFromMatrixColumn(this.rig.skeleton.bones[limbBone(side, part)].matrixWorld, column).multiplyScalar(sign);
    const arm = axis('forearm', 1, -1);
    return (Math.atan2(arm.dot(axis('hand', 0, -signOf(side))), arm.dot(axis('hand', 1, -1))) * 180) / Math.PI;
  }

  /** Where a joint is on the court, or a point this far along its bone. */
  at(bone: number, along = 0): Vector3 {
    const joint = new Vector3(0, -along, 0).applyMatrix4(this.rig.skeleton.bones[bone].matrixWorld);
    joint.applyAxisAngle(UP, this.mover.moment.yaw).multiplyScalar(this.mover.moment.units.scale);
    return joint.add(new Vector3(this.me.x, this.me.y, this.me.z));
  }
}

/** Shorter and taller than anybody so far, so that whoever comes next fits in between. */
const SHORT = bodyOf({ ...BUILDS.you, height: 1.7, mass: 64 });
const TALL = bodyOf({ ...BUILDS.you, height: 2.08, mass: 110, arms: 1.05 });
let bodies: readonly [Body, Body] = [USUAL_BODY, USUAL_BODY];

/** A game in play between the two bodies of this round. */
function liveGame(setup: Setup): Game {
  const game = anyGame(setup);
  game.players.forEach((p, id) => (p.body = bodies[id]));
  return game;
}

type Keys = (time: number) => Partial<PlayerInput>;

/** Plays for a while and shows every picture of the two figures. */
function film(
  game: Game,
  seconds: number,
  keys: readonly [Keys, Keys],
  show: (figures: readonly [Figure, Figure], view: GameView, time: number, events: readonly GameEvent[]) => void,
  style?: Style,
): void {
  const views = new ViewBuffer(game);
  const figures = [new Figure(style), new Figure()] as const;
  for (let i = 0; i < seconds * FPS && game.phase !== 'over'; i++) {
    const events: GameEvent[] = [];
    for (let k = 0; k < STEPS; k++) {
      const time = (i + k / STEPS) / FPS;
      game.step([{ ...idleInput(), ...keys[0](time) }, { ...idleInput(), ...keys[1](time) }]);
      views.capture(game);
      events.push(...game.events);
    }
    const view = views.sample(1);
    figures.forEach((f, id) => f.update(view, id as PlayerId, events));
    show(figures, view, i / FPS, events);
  }
}

/** How far a point is from the straight line between two others. */
function fromLine(point: Vector3, from: Vector3, to: Vector3): number {
  const way = to.clone().sub(from);
  const share = Math.min(1, Math.max(0, point.clone().sub(from).dot(way) / way.lengthSq()));
  return point.distanceTo(from.clone().addScaledVector(way, share));
}

/** Runs that end with the toes at a line: where they start, which way in degrees, and when they let go. */
const TO_THE_LINE = [
  [3, 1.5, 96, 0.8],
  [3, 1.5, 120, 0.9],
  [-2, 4, 0, 1.2],
  [-2, 4, 240, 1.1],
  [0, 9, 72, 1.1],
] as const;

/** Runs to the left, cuts up the court, sprints back down, stops, and stands. */
const ERRAND: Keys = (t) =>
  t < 0.9 ? { moveX: -1 } : t < 1.6 ? { moveZ: -1 } : t < 2.3 ? { moveZ: 1, sprint: true } : {};
const nothing: Keys = () => ({});
const runner = (): Game => liveGame({ offense: 1, me: [5, 8], foe: [-6, 1] });

describe.each([
  ['of the usual size', USUAL_BODY, USUAL_BODY],
  ['who are short, against somebody tall,', SHORT, TALL],
  ['who are tall, against somebody short,', TALL, SHORT],
])('figures %s', (_, first, second) => {
  beforeAll(() => {
    bodies = [first, second];
  });
  /** A light one is off sooner, and at the line sooner. */
  const sooner = first.start > 1 ? 0.92 : 1;

  it('leave a planted foot where it was put down', () => {
    const last: Vector3[] = [];
    let farthest = 0;
    let planted = 0;
    film(runner(), 3.5, [ERRAND, nothing], ([me]) => {
      for (const side of SIDES) {
        const toes = me.at(limbBone(side, 'toes'));
        const before = last[side];
        if (before && before.y < 0.004 && toes.y < 0.004) {
          planted++;
          farthest = Math.max(farthest, Math.hypot(toes.x - before.x, toes.z - before.z));
        }
        last[side] = toes;
      }
    });
    expect(planted).toBeGreaterThan(100);
    expect(farthest).toBeLessThan(0.01);
  });

  it('take a step for every stride, dig in to cut and to stop, and stand still when the player does', () => {
    const steps: { time: number; strain: number }[] = [];
    film(runner(), 3.5, [ERRAND, nothing], ([me], _, time) => {
      for (const fall of me.mover.falls) steps.push({ time, strain: fall.strain });
    });
    const between = (from: number, to: number) => steps.filter((s) => s.time >= from && s.time < to);
    const strain = (from: number, to: number) => Math.max(...between(from, to).map((s) => s.strain));
    expect(between(0, 2.3).length).toBeGreaterThanOrEqual(6);
    expect(between(0, 2.3).length).toBeLessThanOrEqual(12);
    expect(strain(0.4, 0.9)).toBeLessThan(0.05);
    expect(strain(0.9, 1.3)).toBeGreaterThan(0.2);
    expect(strain(2.3, 2.8)).toBeGreaterThan(0.3);
    expect(between(2.9, 3.5)).toEqual([]);
  });

  it('lean into a run, stand up in it, and lean back against a stop', () => {
    const lean = new Map<number, number>();
    const way: Keys = (t) => (t < 1.2 ? { moveX: -1 } : {});
    film(runner(), 2.6, [way, nothing], ([me], _, time) => lean.set(Math.round(time * FPS), -me.mover.moment.leanX));
    const at = (time: number): number => lean.get(Math.round(time * FPS))!;
    expect(at(0.12)).toBeGreaterThan(0.12);
    expect(Math.abs(at(1.1))).toBeLessThan(0.03);
    expect(at(1.32)).toBeLessThan(-0.12);
    expect(Math.abs(at(2.5))).toBeLessThan(0.02);
  });

  it('turn around and cross over without a foot or the shoulders snapping', () => {
    /** How far the middle one of three moves sticks out from both others. */
    const snap = (a: Vector3, b: Vector3, c: Vector3): number => {
      const before = b.clone().sub(a);
      const after = b.clone().sub(c);
      return before.dot(after) > 0 ? Math.min(before.length(), after.length()) : 0;
    };
    let drop = 0;
    let twitch = 0;
    for (const crossover of [false, true]) {
      for (let k = 0; k < 20; k++) {
        const turn = 0.7 + k * 0.035;
        const keys: Keys = (t) => ({ moveX: t < turn ? 1 : -1, crossover: crossover && t >= turn && t < turn + 0.1 });
        const game = liveGame({ offense: crossover ? 0 : 1, me: [-3, 7.5], foe: [6, 0.8] });
        const shoulders: Vector3[] = [];
        const feet: number[][] = [[], []];
        film(game, 2.2, [keys, nothing], ([me], _, time) => {
          shoulders.push(me.at(limbBone(0, 'upperArm')).sub(me.at(limbBone(1, 'upperArm'))));
          for (const side of SIDES) feet[side].push(me.at(limbBone(side, 'foot')).y);
          if (time < turn) return;
          const [a, b, c, d] = shoulders.slice(-4);
          // The move itself swings the shoulders. A turn of the run does not.
          if (!crossover) twitch = Math.max(twitch, snap(b.clone().sub(a), c.clone().sub(b), d.clone().sub(c)));
          for (const side of SIDES) {
            const [y0, y1, y2] = feet[side].slice(-3);
            // A foot that comes down anyway may do so. A snap comes out of nowhere.
            drop = Math.max(drop, y1 - y2 - Math.max(0, y0 - y1));
          }
        });
      }
    }
    expect(drop).toBeLessThan(0.08);
    expect(twitch).toBeLessThan(0.025);
  });

  it('put a hand on the ball they block', () => {
    let blocks = 0;
    for (let seed = 1; seed <= 12; seed++) {
      for (const gap of [0.9, 1.4]) {
        const game = liveGame({ seed, offense: 1, me: [0, 6.1 - gap], foe: [0, 6.1] });
        const shoots: Keys = (t) => ({ shoot: t > 0.4 && t < 0.9 });
        const jumps: Keys = (t) => ({ shoot: t > 0.62 && t < 0.8 });
        film(game, 1.3, [jumps, shoots], ([me], view, _, events) => {
          if (!events.some((e) => e.type === 'block')) return;
          blocks++;
          const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
          const near = Math.min(...SIDES.map((side) => me.palm(side).distanceTo(ball)));
          expect(near, `seed ${seed}, ${gap} m`).toBeLessThan(0.24);
        });
      }
    }
    // Over somebody this much taller there is nothing to block, not from in front.
    expect(blocks).toBeGreaterThan(first === SHORT ? -1 : 8);
  });

  it('reach past the head of a shooter, not through it', () => {
    let nearest = Infinity;
    for (const gap of [1.1, 1.3]) {
      const game = liveGame({ offense: 1, me: [0, 7 - gap], foe: [0, 7] });
      const keys: Keys = (t) => ({ shoot: t > 0.45 && t < 0.55, moveZ: t > 0.45 && t < 0.65 ? 0.5 : 0 });
      film(game, 1.3, [keys, (t) => ({ shoot: t > 0.3 && t < 0.8 })], ([me, foe], view) => {
        if (!view.players[0].airborne) return;
        const head = foe.at(BONE.head, -0.1);
        for (const side of SIDES) {
          for (const along of [0.05, 0.12, 0.2, LENGTH.forearm]) {
            nearest = Math.min(nearest, me.at(limbBone(side, 'forearm'), along).distanceTo(head));
          }
          nearest = Math.min(nearest, me.palm(side).distanceTo(head));
        }
      });
    }
    expect(nearest).toBeGreaterThan(0.2);
  });

  it('keep their feet inside when a dribbler stops at a line', () => {
    for (const stop of [0.72, 0.8, 0.81].map((t) => t * sooner)) {
      for (const next of [{}, { moveX: -1, sprint: true }, { moveZ: -1, sprint: true }]) {
        let farthest = 0;
        const game = liveGame({ me: [3, 6], foe: [-6, 1] });
        film(game, 1.8, [(t) => (t < stop ? { moveX: 1, sprint: true } : next), nothing], ([me], view) => {
          if (view.phase !== 'live') return;
          for (const side of SIDES) {
            const toes = me.at(limbBone(side, 'toes'));
            if (toes.y < 0.004) farthest = Math.max(farthest, toes.x);
          }
        });
        expect(farthest).toBeGreaterThan(6.9);
        expect(farthest).toBeLessThan(COURT.halfWidth - 0.05);
      }
    }
  });

  it('stand still where they have stopped, also with their toes at a line', () => {
    for (const [x, z, degrees, usual] of TO_THE_LINE) {
      const letGo = usual * sooner;
      const game = liveGame({ me: [x, z], foe: [-6, 9] });
      const turn = (degrees * Math.PI) / 180;
      const keys: Keys = (t) => (t < letGo ? { moveX: Math.sin(turn), moveZ: Math.cos(turn), sprint: true } : {});
      let steps = 0;
      let all = 0;
      let played = 0;
      let hand = 0;
      const up = [false, false];
      film(game, letGo + 5, [keys, nothing], ([me], view, time) => {
        // Only a ball that goes to the other hand needs the feet to move, apart for it or the other one ahead.
        const p = view.players[0];
        if (p.coming || p.flourish || p.ballHand !== hand) played = time;
        hand = p.ballHand;
        for (const side of SIDES) {
          const { y } = me.at(limbBone(side, 'toes'));
          if (up[side] && y < 0.01 && time > letGo + 2) {
            all++;
            if (time > played + 0.5) steps++;
          }
          up[side] = y >= 0.01;
        }
      });
      expect(game.phase).toBe('live');
      expect(steps).toBeLessThan(4);
      expect(all).toBeLessThan(9);
    }
  });

  it('do not put their heads together when one runs into the other', () => {
    let nearest = Infinity;
    for (const x of [0, 0.15, 0.3]) {
      const game = liveGame({ offense: 0, me: [x, 8], foe: [0, 5] });
      film(game, 1.6, [(t) => (t > 0.2 ? { moveZ: -1, sprint: true } : {}), nothing], ([me, foe]) => {
        nearest = Math.min(nearest, me.at(BONE.head).distanceTo(foe.at(BONE.head)));
      });
    }
    expect(nearest).toBeGreaterThan(0.24);
  });

  it('step apart for a ball that goes through their legs', () => {
    const start = 0.7;
    for (const [moveX, moveZ] of [[0, 0], [0.8, -0.6], [1, 0], [-1, 0]]) {
      const game = liveGame({ me: [0, 6], foe: [0, 4.9] });
      // On the side they push to: a cut toward the ball's own side keeps it in that hand.
      const [dribbler] = game.players;
      dribbler.ballHand = dribbler.handSide = moveX < 0 ? -1 : 1;
      let nearest = Infinity;
      let through = false;
      const keys = (t: number): Partial<PlayerInput> => ({
        moveX: t > start - 0.12 ? moveX * 0.4 : 0,
        moveZ: t > start - 0.12 ? moveZ * 0.4 : 0,
        crossover: t >= start && t < start + 0.02,
      });
      film(game, start + 0.3, [keys, () => ({})], ([me], view) => {
        const p = view.players[0];
        if (p.action !== 'crossover') return;
        expect(p.cross).toBe('between');
        if (Math.abs(p.handSide) < 0.3) through = true;
        const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
        for (const side of SIDES) {
          const [hip, knee, ankle] = (['thigh', 'shin', 'foot'] as const).map((part) => me.at(limbBone(side, part)));
          nearest = Math.min(nearest, fromLine(ball, hip, knee), fromLine(ball, knee, ankle));
        }
      });
      expect(through).toBe(true);
      // The ball's own radius, and a little for the leg.
      expect(nearest, `toward ${moveX}, ${moveZ}`).toBeGreaterThan(0.14);
    }
  });

  it('put one hand high and one in the way while Jump is held, and go up from there', () => {
    let lowest = Infinity;
    let highest = Infinity;
    let rising = Infinity;
    let nearest = Infinity;
    let blocks = 0;
    for (const gap of [0.9, 1.2, 1.5])
      for (const [way, until] of [[-1, 1.02], [0, 1.02], [1, 1.02], [0, 0.84]]) {
        const game = liveGame({ seed: 3, offense: 1, me: [0, 6.1 - gap], foe: [0, 6.1] });
        let since = 0;
        film(
          game,
          1.8,
          [(t) => ({ shoot: t > 0.2 && t < until, moveX: t < 0.7 ? way : 0 }), (t) => ({ shoot: t > 0.8 && t < 1.3 })],
          ([me, foe], view, _, events) => {
            const v = view.players[0];
            since = v.hands === 1 && v.action === 'free' ? since + 1 / FPS : 0;
            const palms = SIDES.map((side) => me.palm(side));
            const head = me.at(BONE.head, -0.1);
            const over = palms.map((palm) => palm.y - head.y);
            // Up a moment after the game counts them as up.
            if (since > 0.05) highest = Math.min(highest, Math.max(...over));
            if (since > 0.25) lowest = Math.min(lowest, ...over);
            // Not down again for a swing, as long as the other one still has the ball low.
            if (v.action === 'jump' && view.ball.owner === 1 && view.ball.y < 1.6) rising = Math.min(rising, Math.max(...over));
            if (v.hands > 0) for (const palm of palms) nearest = Math.min(nearest, palm.distanceTo(head), palm.distanceTo(foe.at(BONE.head, -0.1)));
            if (!events.some((e) => e.type === 'block')) return;
            blocks++;
            const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
            // Right on top of somebody much shorter the hand has a long way down, and gets there a frame late.
            expect(Math.min(...palms.map((palm) => palm.distanceTo(ball))), `${gap} m`).toBeLessThan(until < 1 ? 0.3 : 0.24);
          },
        );
      }
    expect(highest).toBeGreaterThan(0.25);
    expect(rising).toBeGreaterThan(0.25);
    expect(lowest).toBeGreaterThan(-0.2);
    expect(nearest).toBeGreaterThan(0.16);
    expect(blocks).toBeGreaterThan(first === SHORT ? -1 : 2);
  });

  it('spread the arms in the way of a dribbler, and change them over when the dribbler stops', () => {
    let narrow = Infinity;
    let late = Infinity;
    let nearest = Infinity;
    for (const way of [-1, 1])
      for (const gap of [1.1, 1.5]) {
        const game = liveGame({ seed: 4, offense: 1, me: [-way * 2, 6.2 - gap], foe: [-way * 2, 6.2] });
        let wide = 0;
        let high = 0;
        film(
          game,
          2.4,
          [(t) => ({ shoot: t > 0.2, moveX: t < 1 ? way : t > 1.6 ? -way : 0 }), (t) => ({ moveX: t < 1 ? way : t > 1.6 ? -way : 0, crossover: (t > 0.65 && t < 0.7) || (t > 1.9 && t < 1.95) })],
          ([me, foe], view) => {
            const v = view.players[0];
            const palms = SIDES.map((side) => me.palm(side));
            const up = v.hands === 1 && v.action === 'free';
            wide = up && v.high === 0 ? wide + 1 / FPS : 0;
            high = up && v.high === 1 ? high + 1 / FPS : 0;
            const apart = palms[0].distanceTo(palms[1]);
            if (wide > 0.1) narrow = Math.min(narrow, apart);
            if (high > 0.1) late = Math.min(late, Math.max(...palms.map((palm) => palm.y)) - me.at(BONE.head, -0.1).y);
            if (up) for (const palm of palms) nearest = Math.min(nearest, palm.distanceTo(foe.at(BONE.head, -0.1)));
          },
        );
      }
    expect(narrow).toBeGreaterThan(1);
    expect(late).toBeGreaterThan(0.25);
    expect(nearest).toBeGreaterThan(0.16);
  });

  it('show the ball in front of the head in a fake, also off a run', () => {
    let nearest = Infinity;
    for (const run of [0, 0.5, 1])
      for (const way of [-1, 1]) {
        const game = liveGame({ seed: 5, me: [0, 9], foe: [6, 1] });
        film(
          game,
          1.6,
          [(t) => ({ moveZ: t < 0.8 ? -run : 0, moveX: t < 0.8 ? way * run * 0.4 : 0, shoot: t > 0.7 && t < 0.78 }), nothing],
          ([me], view) => {
            const v = view.players[0];
            if (v.action !== 'fake') return;
            const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
            nearest = Math.min(nearest, me.at(BONE.head, -0.11).distanceTo(ball));
          },
        );
      }
    expect(nearest).toBeLessThan(1);
    // The radius of the ball, and of a head from the front.
    expect(nearest).toBeGreaterThan(0.2);
  });

  it('push a dribble with a wrist that can: never bent back flat, and bent over once the ball is gone', () => {
    const drives: [string, Keys, Keys, [number, number]][] = [
      ['standing', nothing, nothing, [0, 4]],
      ['guarded', nothing, nothing, [0, 6.9]],
      ['jogging', (t) => ({ moveX: Math.sin(t * 1.6) > 0 ? 0.5 : -0.5 }), nothing, [0, 3]],
      ['running', (t) => ({ moveX: Math.cos(t * 1.8), moveZ: Math.sin(t * 1.8) }), nothing, [-6, 1]],
      ['sprinting', (t) => ({ moveX: Math.cos(t * 1.4), moveZ: Math.sin(t * 1.4), sprint: true }), nothing, [-6, 1]],
    ];
    for (const look of ['you', 'tymko', 'vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap'] as const) {
      for (const [how, keys, foe, at] of drives) {
        const pushing: number[] = [];
        const all: number[] = [];
        let over = 90;
        const game = liveGame({ me: [0, 8], foe: at });
        film(game, 5, [keys, foe], ([me], view) => {
          const v = view.players[0];
          if (!v.dribbling || v.action !== 'free' || view.time < 1) return;
          const side = v.ballHand > 0 ? 1 : 0;
          const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
          const bend = me.bentBack(side);
          all.push(bend);
          if (me.palm(side).distanceTo(ball) < 0.17) pushing.push(bend);
          if (v.dribblePhase > 0.2 && v.dribblePhase < 0.45) over = Math.min(over, bend);
        }, STYLES[look]);
        const part = (list: number[], share: number): number => [...list].sort((a, b) => a - b)[Math.floor(share * (list.length - 1))];
        const what = `${look} ${how}`;
        // A wrist that is bent back all the way gets to about 70 degrees, and nobody can push with one like that.
        expect(pushing.length, what).toBeGreaterThan(5);
        expect(part(pushing, 0.5), what).toBeLessThan(55);
        expect(part(pushing, 0.95), what).toBeLessThan(70);
        expect(part(pushing, 1), what).toBeLessThan(80);
        expect(part(all, 0.5), what).toBeLessThan(45);
        expect(over, what).toBeLessThan(-10);
      }
    }
  });

  it.each([
    ['with nobody near', 5.2],
    ['with a defender close', 6.7],
  ])('play with the ball without losing it %s: the hand on it, feet apart for it, and no jerks', (_, far) => {
    const seen = new Set<string>();
    for (const look of ['you', 'tymko', 'vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap'] as const) {
      const handle = look === 'you' ? 'calm' : OPPONENT[look].handle;
      HANDLES[handle].routines.forEach((routine, i) => {
        for (const jog of [0, 0.5]) {
          const game = liveGame({ seed: i * 7 + 1, me: [0, 8], foe: [0, far] });
          const [p] = game.players;
          p.handle = handle;
          let frames = 0;
          let touches = 0;
          let plain = 0;
          let through = 0;
          let last: Vector3 | null = null;
          const keys: Keys = (t) => {
            // The same one all the time, with one plain bounce in between.
            if (p.routine.length === 0) p.plain = 9;
            if (p.coming === null && p.flourish === null && p.routine.length === 0 && t > 0.4) [p.routine, p.routineDone] = [routine, 0];
            return { moveX: Math.sin(t * 1.6) > 0 ? jog : -jog };
          };
          film(
            game,
            4,
            [keys, nothing],
            ([me], view) => {
              const v = view.players[0];
              const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
              const way = last ? ball.distanceTo(last) : 0;
              last = ball;
              if (v.action !== 'free' || !v.dribbling) return;
              const legs = SIDES.map((side) => {
                const [hip, knee, ankle] = (['thigh', 'shin', 'foot'] as const).map((part) => me.at(limbBone(side, part)));
                return Math.min(fromLine(ball, hip, knee), fromLine(ball, knee, ankle));
              });
              const touching = Math.min(...legs) < BALL.radius;
              if (!v.flourish) {
                // Not in the first moment, while they still get into their stance.
                if (view.time < 0.6) return;
                plain++;
                if (touching) through++;
                return;
              }
              const what = `${look} ${v.flourish} at ${v.flourishFor}`;
              seen.add(`${look} ${v.flourish}`);
              // No faster than a hard crossover, in m/s.
              expect(way * FPS, what).toBeLessThan(13);
              if (v.dribblePhase < 0.05) expect(Math.min(...SIDES.map((side) => me.palm(side).distanceTo(ball))), what).toBeLessThan(0.24);
              expect(me.at(BONE.head).distanceTo(ball), what).toBeGreaterThan(0.22);
              frames++;
              if (touching) touches++;
            },
            STYLES[look],
          );
          // It may brush a leg now and then, not go through one.
          expect(touches / Math.max(1, frames), `${look} ${routine.join(' ')} ${jog}`).toBeLessThan(0.12);
          expect(through / Math.max(1, plain), `${look} plain bounces around ${routine.join(' ')} ${jog}`).toBeLessThan(0.12);
        }
      });
    }
    for (const what of ['you between', 'you behind', 'you inOut', 'tymko high', 'tymko behind', 'lesia front', 'lesia between', 'ostap pound', 'ostap behind'])
      expect(seen).toContain(what);
  });

  it('pull the ball around tight in a spin, and bounce it ahead of their legs', () => {
    let spins = 0;
    for (const hand of [1, -1] as const) {
      for (const lean of [-0.45, 0, 0.45]) {
        for (const start of [0.42, 0.5, 0.55]) {
          const game = liveGame({ me: [0, 8], foe: [0, 5.2] });
          game.players[0].ballHand = hand;
          game.players[0].handSide = hand;
          const keys: Keys = (t) => ({ moveX: t > start - 0.05 ? lean : 0, moveZ: -0.89, crossover: t >= start && t < start + 0.02 });
          film(game, start + 0.5, [keys, nothing], ([me], view) => {
            const p = view.players[0];
            const share = p.actionTime / SPIN.time;
            if (p.action !== 'spin' || share < 0.45) return;
            spins++;
            const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
            const what = `${hand} ${lean} ${start} at ${share}`;
            if (share < SPIN.pullUntil) {
              expect(Math.min(...SIDES.map((side) => me.palm(side).distanceTo(ball))), what).toBeLessThan(0.3);
              expect(Math.hypot(ball.x - p.x, ball.z - p.z), what).toBeLessThan(0.45);
            }
            for (const side of SIDES) {
              const [hip, knee, ankle] = (['thigh', 'shin', 'foot'] as const).map((part) => me.at(limbBone(side, part)));
              expect(Math.min(fromLine(ball, hip, knee), fromLine(ball, knee, ankle)), what).toBeGreaterThan(0.11);
            }
          });
        }
      }
    }
    expect(spins).toBeGreaterThan(100);
  });

  it('have the hand on the ball once it is back from a bounce, in a step back and in a fake stop', () => {
    const seen = { stepBack: 0, hesitation: 0 };
    for (const look of ['you', 'marko', 'ostap'] as const)
      for (const move of ['stepBack', 'hesitation'] as const)
        for (const hand of [1, -1] as const)
          for (let start = 1.2; start < 1.65; start += 0.08) {
            const back = move === 'stepBack';
            const game = liveGame({ me: [0, back ? 8 : 11], foe: [0, 6.7] });
            game.players[0].ballHand = hand;
            game.players[0].handSide = hand;
            let frames = 0;
            let brushes = 0;
            const keys: Keys = (t) => {
              const crossover = t >= start && t < start + 0.02;
              if (t >= start - 0.05) return { moveZ: back ? 0.95 : 0, crossover };
              return !back && t > start - 0.6 ? { moveZ: -1, sprint: true } : { moveX: Math.sin(t * 5) * 0.3 };
            };
            film(game, start + 0.45, [keys, nothing], ([me], view) => {
              const p = view.players[0];
              if (p.action !== move) return;
              seen[move]++;
              frames++;
              const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
              if (p.dribblePhase < 0.02) expect(me.palm(p.ballHand > 0 ? 1 : 0).distanceTo(ball), `${look} ${move} ${start}`).toBeLessThan(0.32);
              for (const side of SIDES) {
                const [hip, knee, ankle] = (['thigh', 'shin', 'foot'] as const).map((part) => me.at(limbBone(side, part)));
                if (Math.min(fromLine(ball, hip, knee), fromLine(ball, knee, ankle)) < 0.09) brushes++;
              }
            }, STYLES[look]);
            expect(brushes / Math.max(1, frames), `${look} ${move} ${start}`).toBeLessThan(0.15);
          }
    expect(Math.min(seen.stepBack, seen.hesitation)).toBeGreaterThan(200);
  });

  it('drop the shoulder they step past somebody with, and the other one when they cross over out of it', () => {
    // How much lower the right shoulder is than the left one, in meters.
    const dips = (side: 1 | -1, crosses: boolean): number[] => {
      const seen: number[] = [];
      const step: Keys = (t) => ({ moveZ: t < 0.05 ? 0.4 : 0, moveX: t > 0.6 ? side : 0, crossover: crosses && t > 0.8 && t < 0.83 });
      film(liveGame({ me: [0, 7], foe: [0, 5.2] }), 1.2, [step, nothing], ([me]) => {
        seen.push(me.at(limbBone(0, 'upperArm')).y - me.at(limbBone(1, 'upperArm')).y);
      });
      return seen;
    };
    const at = (time: number): number => Math.round(time * FPS);
    for (const crosses of [false, true]) {
      const [right, left] = [dips(1, crosses), dips(-1, crosses)];
      // The two sides against each other, so that the way they hold themselves with a ball in one hand does not count.
      const apart = right.map((dip, i) => dip - left[i]);
      expect(Math.max(...apart.slice(at(0.7), at(0.82)))).toBeGreaterThan(0.12);
      if (crosses) expect(Math.min(...apart.slice(at(0.85), at(1.1)))).toBeLessThan(-0.05);
    }
    // Nobody can see which of the two it will be.
    expect(dips(1, true).slice(0, at(0.8))).toEqual(dips(1, false).slice(0, at(0.8)));
  });

  it('keep the leg on the side of the ball out of its way when they run across', () => {
    let clips = 0;
    let through = 0;
    for (const hand of [1, -1] as const) {
      for (const [moveX, moveZ] of [[-hand, 0], [-hand, -0.3], [-hand, -1], [0, -1]]) {
        for (const start of [1.2, 1.3, 1.4, 1.5]) {
          const game = liveGame({ me: [0, 8], foe: [0, 6.5] });
          game.players[0].ballHand = game.players[0].handSide = hand;
          // Cross to one side and right on, so that the ball is in the hand behind them.
          const cross = start + 0.22;
          const keys: Keys = (t) =>
            t < start ? {} : t < cross + 0.05 ? { moveX: -hand, moveZ: -0.3, crossover: t >= cross && t < cross + 0.02 } : { moveX, moveZ };
          let nearest = Infinity;
          film(game, cross + 0.8, [keys, nothing], ([me], view, time) => {
            const p = view.players[0];
            if (time < cross + 0.1 || !p.dribbling || p.action !== 'free') return;
            const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
            for (const side of SIDES) {
              const [hip, knee, ankle] = (['thigh', 'shin', 'foot'] as const).map((part) => me.at(limbBone(side, part)));
              nearest = Math.min(nearest, fromLine(ball, hip, knee), fromLine(ball, knee, ankle));
            }
          });
          clips++;
          if (nearest < 0.05) through++;
        }
      }
    }
    // It still happens when they turn right around, but no longer as a rule.
    expect(through / clips).toBeLessThan(0.45);
  });

  it('stand up tall while they hesitate', () => {
    for (const start of [0.5, 0.57, 0.64, 0.7, 0.77]) {
      const game = liveGame({ me: [0, 10], foe: [-5, 6] });
      let running = 0;
      let runs = 0;
      let tallest = 0;
      film(game, start + 0.3, [(t) => (t < start ? { moveZ: -1, sprint: true } : { crossover: t < start + 0.02 }), nothing], ([me], view, t) => {
        const head = me.at(BONE.head).y;
        if (view.players[0].action === 'hesitation') tallest = Math.max(tallest, head);
        else if (t > start - 0.2) {
          running += head;
          runs++;
        }
      });
      expect(tallest - running / runs, `${start}`).toBeGreaterThan(0.08);
    }
  });

  it('keep the ball out of their face when they stop a run away from the hoop to shoot', () => {
    const game = liveGame({ me: [0, 4], foe: [-6, 1] });
    let nearest = Infinity;
    film(game, 1.7, [(t) => (t < 0.9 ? { moveZ: 1 } : { shoot: true }), () => ({})], ([me], view) => {
      const p = view.players[0];
      if (p.shotKind !== 'jumper' || !p.hasBall) return;
      const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
      nearest = Math.min(nearest, me.at(BONE.head, -0.1).distanceTo(ball));
    });
    expect(nearest).toBeLessThan(1);
    expect(nearest).toBeGreaterThan(0.3);
  });

  it('shoot a jump shot with one hand: the other steadies the ball from the side and lets go first', () => {
    const handles = Object.keys(HANDLES) as (keyof typeof HANDLES)[];
    for (const who of [1, -1].map((hand) => handles.find((name) => HANDLES[name].shoots === hand)!)) {
      const game = liveGame({ me: [0, 6], foe: [-6, 1] });
      game.players[0].handle = who;
      const hand = HANDLES[who].shoots;
      const [shooting, helping] = hand > 0 ? ([1, 0] as const) : ([0, 1] as const);
      let steadied = Infinity;
      let held = 0;
      let apart = Infinity;
      let lower = Infinity;
      let after = Infinity;
      film(game, 1.4, [(t) => (t > 0.1 ? shootWith(0)(game, t) : {}), nothing], ([me], view) => {
        const p = view.players[0];
        if (p.shotKind !== 'jumper') return;
        expect(p.ballHand).toBe(hand);
        const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
        const [shoots, helps] = [me.palm(shooting), me.palm(helping)];
        if (p.released) after = Math.min(after, shoots.y - helps.y);
        else if (p.shotProgress > 0.5 && p.shotProgress < 0.74) steadied = Math.min(steadied, helps.distanceTo(ball));
        else if (p.shotProgress > 0.94) {
          held = Math.max(held, shoots.distanceTo(ball));
          apart = Math.min(apart, helps.distanceTo(ball));
          lower = Math.min(lower, shoots.y - helps.y);
        }
      });
      const scale = bodies[0].size;
      expect(steadied, who).toBeLessThan(0.17);
      expect(held, who).toBeLessThan(0.2);
      expect(apart, who).toBeGreaterThan(0.25 * scale);
      expect(lower, who).toBeGreaterThan(0.12 * scale);
      expect(after, who).toBeGreaterThan(0.1 * scale);
    }
  });

  it.runIf(first.dunks)('keep both the ball and their head whole in every dunk', () => {
    for (const [stick, both] of [[[0, 0], false], [[1, 0], false], [[-1, 0], false], [[0, 1], true]] as const) {
      const game = liveGame({ me: [0, 7], foe: [-6, 9] });
      let pressed = Infinity;
      let nearest = Infinity;
      let loose = 0;
      const keys: Keys = (t) => {
        if (pressed > t && game.shotAhead(0) === 'dunk') pressed = t;
        return pressed > t ? { moveZ: -1, sprint: true } : { moveX: stick[0], moveZ: stick[1], shoot: t < pressed + 0.1 };
      };
      film(game, 2, [keys, nothing], ([me], view) => {
        const p = view.players[0];
        if (p.shotKind !== 'dunk' || p.released) return;
        const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
        nearest = Math.min(nearest, me.at(BONE.head, -0.1).distanceTo(ball));
        if (p.shotProgress < 0.35) return;
        for (const side of SIDES) if (both || side === (p.ballHand > 0 ? 1 : 0)) loose = Math.max(loose, me.palm(side).distanceTo(ball));
      });
      expect(nearest).toBeGreaterThan(0.3);
      expect(nearest).toBeLessThan(1);
      expect(loose).toBeLessThan(0.17);
    }
  });

  it('bring the ball up in front of the body, also out of a run', () => {
    let nearest = Infinity;
    for (const [moveX, moveZ] of [[1, 0], [0, -1], [-0.7, 0.7]]) {
      const game = liveGame({ me: [0, 6], foe: [-6, 1] });
      const keys: Keys = (t) => (t < 0.6 ? { moveX, moveZ } : { shoot: t < 1.05 });
      film(game, 1.3, [keys, nothing], ([me], view) => {
        const { hasBall, shotKind } = view.players[0];
        if (!hasBall || !shotKind) return;
        const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
        for (const bone of [BONE.chest, BONE.neck, BONE.head]) nearest = Math.min(nearest, me.at(bone).distanceTo(ball));
      });
    }
    expect(nearest).toBeGreaterThan(0.2);
  });

  it.each(['vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap'] as const)('move like one body through a whole game on %s', (level) => {
    const game = new Game({ seed: 3, firstBall: 0, bodies: first === USUAL_BODY ? [BODIES.you, BODIES[level]] : [first, second] });
    const me = new ScriptedPlayer(0, 5);
    const foe = new Opponent(1, level, 6);
    const watched = [0, 1].map(() => ({ hand: -1, head: new Vector3(), speed: new Vector3(), pictures: 0 }));
    let pictures = 0;
    let jerks = 0;
    let swaps = 0;
    let shots = 0;
    let offBall = 0;
    let farthestBall = 0;
    film(game, 400, [() => me.update(game), () => foe.update(game)], (figures, view) => {
      figures.forEach((f, i) => {
        const p = view.players[i];
        const w = watched[i];
        // Whoever goes up with one hand comes down with the same one.
        const hand = p.airborne ? f.mover.moment.near : -1;
        if (hand >= 0 && w.hand >= 0 && hand !== w.hand) swaps++;
        w.hand = hand;

        if (p.action === 'shoot' && p.hasBall && p.shotProgress > 0.5) {
          shots++;
          const wrist = f.at(limbBone(p.ballHand > 0 ? 1 : 0, 'hand'));
          const far = wrist.distanceTo(new Vector3(view.ball.x, view.ball.y, view.ball.z));
          if (far > 0.25) offBall++;
          farthestBall = Math.max(farthestBall, far);
        }

        const head = f.at(BONE.head);
        const speed = head.clone().sub(w.head);
        pictures++;
        if (++w.pictures > 2 && speed.distanceTo(w.speed) > 0.05) jerks++;
        w.speed.copy(speed);
        w.head.copy(head);
      });
    });
    expect(swaps).toBe(0);
    expect(shots).toBeGreaterThan(100);
    // Only a ball that comes out from under the edge of the board is quicker than the hand, for a picture or two.
    expect(offBall / shots).toBeLessThan(0.01);
    expect(farthestBall).toBeLessThan(0.32);
    // Runs into each other and landings are the exception.
    expect(jerks / pictures).toBeLessThan(0.01);
  });
});

describe('a ponytail', () => {
  it('swings behind the head, and never through it', () => {
    const game = new Game({ seed: 1, firstBall: 1, bodies: [BODIES.you, BODIES.zlata] });
    const players = [new ScriptedPlayer(0, 8), new Opponent(1, 'zlata', 18)] as const;
    const views = new ViewBuffer(game);
    const hair = hairJoints(OUTFITS.zlata);
    const rig = new Rig(hair);
    const mover = new Mover(rig, hair, STYLES.zlata);
    let nearest = 9;
    let ahead = 0;
    const p = new Vector3();
    while (game.phase !== 'over' && game.time < 60) {
      const events: GameEvent[] = [];
      for (let k = 0; k < 2; k++) {
        game.step([players[0].update(game), players[1].update(game)]);
        views.capture(game);
        events.push(...game.events);
      }
      const view = views.sample(1);
      mover.update(view.players[1], view.players[0], view, events, 1 / FPS);
      const { bones } = rig.skeleton;
      for (let i = 1; i < HAIR_BONES; i++) {
        p.setFromMatrixPosition(bones[HAIR_BONE + i].matrixWorld).sub(new Vector3().setFromMatrixPosition(bones[BONE.head].matrixWorld));
        const { elements: e } = bones[BONE.head].matrixWorld;
        const [x, y, z] = [0, 4, 8].map((c) => (p.x * e[c] + p.y * e[c + 1] + p.z * e[c + 2]) / Math.hypot(e[c], e[c + 1], e[c + 2]));
        // From the middle of the skull. Its back is 0.11 m away, the hair on it a finger thicker, and lower down the neck begins.
        if (y > 1.75 - JOINT.head.y) nearest = Math.min(nearest, Math.hypot(x, y - (1.83 - JOINT.head.y), z + JOINT.head.z));
        ahead = Math.max(ahead, -(z + JOINT.head.z));
      }
    }
    expect(nearest).toBeGreaterThan(0.1);
    expect(ahead).toBeLessThan(0.05);
  });
});

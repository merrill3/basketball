import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BONE, Rig, SIDES, limbBone } from '../src/render/characters/bones.ts';
import { Mover } from '../src/render/characters/motion/mover.ts';
import { hairJoints } from '../src/render/characters/shape/hair.ts';
import { OUTFITS } from '../src/render/characters/shape/outfits.ts';
import type { GameView, PlayerView } from '../src/render/view.ts';
import { ViewBuffer } from '../src/render/view.ts';
import { Game } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import type { GameEvent, PlayerId, PlayerInput } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { ScriptedPlayer } from '../tools/scripted-player.ts';
import { liveGame } from './support/court.ts';

/** Pictures per second, and game steps in each of them. */
const FPS = 60;
const STEPS = 2;
const HAIR = hairJoints(OUTFITS.you);
const UP = new Vector3(0, 1, 0);

/** The moving bones of one player, without the skin. */
class Figure {
  private readonly rig = new Rig(HAIR);
  readonly mover = new Mover(this.rig, HAIR);
  private me!: PlayerView;

  update(view: GameView, id: PlayerId, events: readonly GameEvent[]): void {
    this.me = view.players[id];
    this.mover.update(this.me, view.players[id === 0 ? 1 : 0], view, events, 1 / FPS);
  }

  /** Where a joint is on the court. */
  at(bone: number): Vector3 {
    const joint = new Vector3().setFromMatrixPosition(this.rig.skeleton.bones[bone].matrixWorld);
    joint.applyAxisAngle(UP, this.mover.moment.yaw);
    return joint.add(new Vector3(this.me.x, this.me.y, this.me.z));
  }
}

type Keys = (time: number) => Partial<PlayerInput>;

/** Plays for a while and shows every picture of the two figures. */
function film(
  game: Game,
  seconds: number,
  keys: readonly [Keys, Keys],
  show: (figures: readonly [Figure, Figure], view: GameView, time: number) => void,
): void {
  const views = new ViewBuffer(game);
  const figures = [new Figure(), new Figure()] as const;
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
    show(figures, view, i / FPS);
  }
}

/** Runs to the left, cuts up the court, sprints back down, stops, and stands. */
const ERRAND: Keys = (t) =>
  t < 0.9 ? { moveX: -1 } : t < 1.6 ? { moveZ: -1 } : t < 2.3 ? { moveZ: 1, sprint: true } : {};
const nothing: Keys = () => ({});
const runner = (): Game => liveGame({ offense: 1, me: [5, 8], foe: [-6, 1] });

describe('figures', () => {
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

  it.each(['medium', 'hard'] as const)('move like one body through a whole game on %s', (level) => {
    const game = new Game({ seed: 3, firstBall: 0 });
    const me = new ScriptedPlayer(0, 5);
    const foe = new Opponent(1, level, 6);
    const watched = [0, 1].map(() => ({ hand: -1, head: new Vector3(), speed: new Vector3(), pictures: 0 }));
    let pictures = 0;
    let jerks = 0;
    let swaps = 0;
    let shots = 0;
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
          farthestBall = Math.max(farthestBall, wrist.distanceTo(new Vector3(view.ball.x, view.ball.y, view.ball.z)));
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
    expect(farthestBall).toBeLessThan(0.25);
    // Runs into each other and landings are the exception.
    expect(jerks / pictures).toBeLessThan(0.01);
  });
});

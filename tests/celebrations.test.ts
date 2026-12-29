import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Side } from '../src/render/characters/bones.ts';
import { BONE, LENGTH, Rig, SIDES, limbBone } from '../src/render/characters/bones.ts';
import { Mover } from '../src/render/characters/motion/mover.ts';
import { SHOWS } from '../src/render/characters/motion/shows.ts';
import type { Show } from '../src/render/characters/motion/shows.ts';
import { STYLES } from '../src/render/characters/motion/style.ts';
import type { Style } from '../src/render/characters/motion/style.ts';
import { hairJoints } from '../src/render/characters/shape/hair.ts';
import { OUTFITS } from '../src/render/characters/shape/outfits.ts';
import type { Look } from '../src/render/characters/shape/outfits.ts';
import type { GameView } from '../src/render/view.ts';
import { ViewBuffer } from '../src/render/view.ts';
import type { Game } from '../src/sim/game.ts';
import type { GameEvent, ShotFlight } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { liveGame } from './support/court.ts';

const FPS = 60;
const LOOKS = Object.keys(STYLES) as Look[];
const UP = new Vector3(0, 1, 0);

/** Two still players after the whistle, with the ball far away. */
function afterPlay(): Game {
  const game = liveGame({ seed: 3, offense: 0, me: [0.5, 5], foe: [-5, 8] });
  game.ball.owner = null;
  Object.assign(game.ball.pos, { x: 6, y: 0.12, z: 0 });
  Object.assign(game.ball.vel, { x: 0, y: 0, z: 0 });
  game.phase = 'dead';
  game.phaseTime = 0;
  Object.assign(game, { deadLength: 99, nextOffense: 1 });
  return game;
}

/** The first player's body on that court, one picture after the other. */
class Stage {
  readonly game = afterPlay();
  readonly mover: Mover;
  private readonly rig: Rig;
  private readonly views = new ViewBuffer(this.game);
  view!: GameView;

  constructor(look: Look, style: Style = STYLES[look]) {
    const hair = hairJoints(OUTFITS[look]);
    this.rig = new Rig(hair);
    this.mover = new Mover(this.rig, hair, style);
    // Long enough for both to have turned where they look after a play.
    this.run(1.5);
  }

  run(seconds: number, events: readonly GameEvent[] = [], each?: (time: number) => void): void {
    for (let i = 0; i < seconds * FPS; i++) {
      this.game.step([idleInput(), idleInput()]);
      this.views.capture(this.game);
      this.game.step([idleInput(), idleInput()]);
      this.views.capture(this.game);
      this.view = this.views.sample(1);
      const [me, foe] = this.view.players;
      this.mover.update(me, foe, this.view, i === 0 ? events : [], 1 / FPS);
      each?.(i / FPS);
    }
  }

  at(bone: number, along = 0): Vector3 {
    const { x, z } = this.view.players[0];
    const joint = new Vector3(0, -along, 0).applyMatrix4(this.rig.skeleton.bones[bone].matrixWorld);
    return joint.applyAxisAngle(UP, this.mover.moment.yaw).add(new Vector3(x, this.mover.mood.hop, z));
  }

  palm(side: Side): Vector3 {
    return this.at(limbBone(side, 'hand'), LENGTH.palm);
  }
}

const score = (kind: 'dunk' | 'layup' | 'jumper', player: 0 | 1 = 0, outside = false): GameEvent =>
  ({ type: 'score', player, points: outside ? 2 : 1, shot: { kind, outside, shooter: player } as ShotFlight }) as GameEvent;

/** A style in which every list holds shows that can be told apart. */
const marked: Style = {
  ...STYLES.you,
  pleased: [SHOWS.pump],
  thrilled: [SHOWS.roar, SHOWS.roof],
  stuffed: [SHOWS.wag],
  beaten: SHOWS.sigh,
  won: [SHOWS.cheer, SHOWS.wide, SHOWS.louder],
};
const showing = (stage: Stage): Show | null => (stage.mover.mood as unknown as { show: Show | null }).show;

describe('celebrations', () => {
  it('depend on the play, and the big ones take turns', () => {
    const stage = new Stage('you', marked);
    const after = (events: GameEvent[]): Show | null => {
      stage.run(0.6, events);
      expect(stage.mover.mood.share).toBeGreaterThan(0.9);
      return showing(stage);
    };
    expect(after([score('layup')])).toBe(SHOWS.pump);
    expect(after([score('jumper', 0, true)])).toBe(SHOWS.roof);
    expect(after([score('dunk')])).toBe(SHOWS.roar);
    expect(after([score('layup', 1)])).toBe(SHOWS.sigh);
    // A layup is a big one too once the defender has been shaken off.
    stage.run(0.1, [{ type: 'stumble', player: 1, cause: 'crossover', length: 0.5 }]);
    expect([SHOWS.roar, SHOWS.roof]).toContain(after([score('layup')]));
  });

  it('come after good defense that ended the play, and only then', () => {
    const stage = new Stage('you', marked);
    const out: GameEvent = { type: 'violation', player: 1, kind: 'outOfBounds' };
    stage.run(0.5, [out]);
    expect(showing(stage)).toBeNull();
    stage.run(0.5, [{ type: 'block', player: 0 } as GameEvent]);
    expect(showing(stage)).toBeNull();
    stage.run(0.5, [out]);
    expect(showing(stage)).toBe(SHOWS.wag);
    const late = new Stage('you', marked);
    late.run(0.5, [{ type: 'violation', player: 1, kind: 'shotClock' }]);
    expect(showing(late)).toBe(SHOWS.wag);
  });

  it('are over as soon as the ball is live or in their hands', () => {
    for (const end of ['live', 'ball'] as const) {
      const stage = new Stage('easy');
      stage.run(0.6, [score('dunk')]);
      expect(stage.mover.mood.share).toBeGreaterThan(0.9);
      if (end === 'live') stage.game.phase = 'live';
      else stage.game.ball.owner = 0;
      stage.run(1 / FPS);
      expect(stage.mover.mood.share).toBe(0);
      expect(stage.mover.mood.hop).toBe(0);
    }
  });

  it('go on after a win, one after the other', () => {
    const stage = new Stage('you', marked);
    stage.game.score[0] = 11;
    stage.game.winner = 0;
    Object.assign(stage.game, { deadLength: 0 });
    const seen = new Set<Show | null>();
    for (let i = 0; i < 40; i++) {
      stage.run(0.5, stage.game.phase === 'over' && i === 1 ? [{ type: 'over', winner: 0 }] : []);
      if (i > 1) seen.add(showing(stage));
    }
    expect([...seen].sort()).toEqual([...marked.won].sort());
    expect(seen.size).toBe(3);
  });

  it('keep hands off the floor and out of the head, and never jerk', () => {
    const last = [new Vector3(), new Vector3()];
    const bad: string[] = [];
    for (const look of LOOKS) {
      const { pleased, thrilled, stuffed, beaten, won } = STYLES[look];
      const own = new Set([...pleased, ...thrilled, ...stuffed, beaten, ...won]);
      for (const [name, show] of Object.entries(SHOWS) as [string, Show][]) {
        if (!own.has(show)) continue;
        const stage = new Stage(look, { ...STYLES[look], thrilled: [show] });
        let lowest = 9, closest = 9, fastest = 0;
        for (const side of SIDES) last[side].copy(stage.palm(side));
        stage.run(show.length + 0.6, [score('dunk')], () => {
          const head = stage.at(BONE.head, -0.1);
          for (const side of SIDES) {
            const palm = stage.palm(side);
            lowest = Math.min(lowest, palm.y);
            closest = Math.min(closest, palm.distanceTo(head));
            fastest = Math.max(fastest, palm.distanceTo(last[side]) * FPS);
            last[side].copy(palm);
          }
        });
        if (lowest < 0 || closest < 0.1 || fastest > 9) bad.push(`${look} ${name}: palm ${lowest.toFixed(3)} m high, ${closest.toFixed(2)} m from the head, ${fastest.toFixed(1)} m/s`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("slap the floor with Lesia's hands and not above it", () => {
    const stage = new Stage('medium', { ...STYLES.medium, thrilled: [SHOWS.slap] });
    const heights: number[] = [];
    stage.run(1.4, [score('dunk')], () => heights.push(stage.palm(1).y));
    expect(Math.min(...heights)).toBeGreaterThan(0.01);
    expect(Math.min(...heights)).toBeLessThan(0.1);
  });
});

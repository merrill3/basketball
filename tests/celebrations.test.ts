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
import { BODIES } from '../src/sim/body.ts';
import { Game } from '../src/sim/game.ts';
import type { PersonId } from '../src/config.ts';
import { PRIZES } from '../src/config.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { wrapAngle } from '../src/sim/vec.ts';
import type { GameEvent, PlayerId, ShotFlight } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { ScriptedPlayer } from '../tools/scripted-player.ts';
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
      const stage = new Stage('tymko');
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

  it.each(['lesia', 'zlata'] as const)("slap the floor with the hands and not above it: %s", (look) => {
    const stage = new Stage(look, { ...STYLES[look], thrilled: [SHOWS.slap] });
    const heights: number[] = [];
    stage.run(1.4, [score('dunk')], () => heights.push(stage.palm(1).y));
    expect(Math.min(...heights)).toBeGreaterThan(0.01);
    expect(Math.min(...heights)).toBeLessThan(0.1);
  });

  it('are done on longer legs under the same shoulders', () => {
    const { legs, ...usual } = STYLES.zlata;
    const [long, short] = [STYLES.zlata, usual].map((style) => new Stage('zlata', style));
    const thigh = (stage: Stage): number => stage.at(limbBone(1, 'thigh')).distanceTo(stage.at(limbBone(1, 'shin')));
    const shin = (stage: Stage): number => stage.at(limbBone(1, 'shin')).distanceTo(stage.at(limbBone(1, 'foot')));
    expect(thigh(long) + shin(long) - thigh(short) - shin(short)).toBeCloseTo(legs!, 3);
    for (const bone of [BONE.head, limbBone(0, 'girdle'), limbBone(1, 'girdle')]) {
      expect(Math.abs(long.at(bone).y - short.at(bone).y)).toBeLessThan(0.01);
    }
    expect(long.at(BONE.hips).y - short.at(BONE.hips).y).toBeGreaterThan(legs! - 0.01);
  });

  it('turn the short way and never snap, in whole endings of games', () => {
    const bad: string[] = [];
    let turns = 0;
    for (const level of ['tymko', 'vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap'] as const) for (let seed = 1; seed <= SEEDS; seed++) turns += ending(level, seed, bad);
    expect(turns).toBeGreaterThan(SEEDS);
    expect(bad).toEqual([]);
  });
});

const SEEDS = Number(process.env.SEEDS ?? 4);

/** Plays from 8 to 8 to the end and twelve seconds on. Notes jumps of a body and turns that go the long way. */
function ending(level: PersonId, seed: number, bad: string[]): number {
  const game = new Game({ seed, firstBall: (seed % 2) as PlayerId, bodies: [BODIES.you, BODIES[level]], prizes: [PRIZES.you, PRIZES[level]] });
  game.score[0] = game.score[1] = 8;
  const players = [new ScriptedPlayer(0, seed * 7 + 1), new Opponent(1, level, seed * 13 + 5)] as const;
  const views = new ViewBuffer(game);
  const bodies = (['you', level] as const).map((look) => {
    const hair = hairJoints(OUTFITS[look]);
    const rig = new Rig(hair);
    return { look, rig, mover: new Mover(rig, hair, STYLES[look]), path: [] as { at: Vector3[]; yaw: number; own: number; faces: boolean; acts: boolean; what: string }[] };
  });
  let left = 12 * FPS;
  while (left > 0) {
    const events: GameEvent[] = [];
    for (let k = 0; k < 2; k++) {
      game.step([players[0].update(game), players[1].update(game)]);
      views.capture(game);
      events.push(...game.events);
    }
    if (game.phase === 'over') left--;
    const view = views.sample(1);
    bodies.forEach(({ rig, mover, path }, id) => {
      const me = view.players[id];
      mover.update(me, view.players[1 - id], view, events, 1 / FPS);
      const at = [BONE.head, BONE.hips, limbBone(0, 'hand'), limbBone(1, 'hand')].map((bone) => {
        const p = new Vector3().applyMatrix4(rig.skeleton.bones[bone].matrixWorld).applyAxisAngle(UP, mover.moment.yaw);
        const { scale } = mover.moment.units;
        return p.multiplyScalar(scale).add(new Vector3(me.x, me.y + mover.mood.hop * scale, me.z));
      });
      const { mood } = mover;
      const name = Object.entries(SHOWS).find(([, show]) => show === (mood as unknown as { show: Show | null }).show)?.[0];
      path.push({ at, yaw: mover.moment.yaw - mood.spin, own: me.yaw, faces: mood.turned, acts: mood.share > 0, what: `${view.time.toFixed(2)} s ${view.phase} ${name ?? '-'}` });
    });
  }
  let turns = 0;
  for (const { look, path } of bodies) {
    const note = (i: number, what: string): void => void bad.push(`${level} ${seed} ${look} ${path[i].what}: ${what}`);
    for (let i = 2; i + 1 < path.length; i++) {
      // During an act and in the moments after it: jumps and catches are none of its business.
      if (!path.slice(Math.max(0, i - 6), i + 1).some((p) => p.acts)) continue;
      ['head', 'hips', 'left hand', 'right hand'].forEach((part, k) => {
        const step = (j: number): number => path[j].at[k].distanceTo(path[j - 1].at[k]);
        if (step(i) > 0.06 && step(i) > 2.5 * Math.max(step(i - 1), step(i + 1))) note(i, `${part} jumps ${step(i).toFixed(3)} m`);
      });
    }
    // First to the yard, and later back to where the player looks: neither is ever more than half a turn and a little,
    // unless the player walks around in a bow meanwhile: then it may follow, but not go farther than that.
    let from = -1;
    for (let i = 1; i < path.length; i++) {
      const away = Math.abs(wrapAngle(path[i].yaw - path[i].own)) > 0.03;
      if (away && from < 0 && !path[i].what.includes(' live ')) from = i - 1;
      if (from < 0 || (away && path[i].faces === path[i - 1].faces && !path[i].what.includes(' live '))) continue;
      turns++;
      let there = 0;
      let most = 0;
      let walked = 0;
      let bow = 0;
      for (let j = from + 1; j <= i; j++) {
        there += wrapAngle(path[j].yaw - path[j - 1].yaw);
        most = Math.max(most, Math.abs(there));
        walked += wrapAngle(path[j].own - path[j - 1].own);
        bow = Math.max(bow, Math.abs(walked));
      }
      if (most > Math.max(Math.PI * 1.25, bow)) note(i, `turned ${((there * 180) / Math.PI).toFixed(0)} degrees in ${((i - from) / FPS).toFixed(1)} s`);
      from = away && !path[i].what.includes(' live ') ? i - 1 : -1;
    }
  }
  return turns;
}

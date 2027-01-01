import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { BONE, Rig, limbBone } from '../src/render/characters/bones.ts';
import { Mover } from '../src/render/characters/motion/mover.ts';
import { STYLES } from '../src/render/characters/motion/style.ts';
import { hairJoints } from '../src/render/characters/shape/hair.ts';
import { OUTFITS } from '../src/render/characters/shape/outfits.ts';
import type { Look } from '../src/render/characters/shape/outfits.ts';
import { ViewBuffer } from '../src/render/view.ts';
import type { GameView } from '../src/render/view.ts';
import type { GameEvent, PlayerId } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { liveGame } from './support/court.ts';

const FPS = 60;

/** Where the hands and the head of a defender are who runs to one side and may be fooled on the way, picture by picture. */
function film(look: Look, options: { part?: string; fooled?: PlayerId; way?: 1 | -1 } = {}): Vector3[][] {
  const way = options.way ?? 1;
  const game = liveGame({ seed: 5, me: [0, 8], foe: [0, 6.2] });
  const hair = hairJoints(OUTFITS[look]);
  const rig = new Rig(hair);
  const mover = new Mover(rig, hair, STYLES[look]);
  const views = new ViewBuffer(game);
  const pictures: Vector3[][] = [];
  for (let i = 0; i < 1.8 * FPS; i++) {
    const runs = i < 25 ? way : 0;
    for (let k = 0; k < 2; k++) {
      game.step([idleInput(), { ...idleInput(), moveX: runs }]);
      views.capture(game);
    }
    const view = { ...views.sample(1), round: options.part ? { part: options.part, tries: [], total: 11, closing: null } : null } as unknown as GameView;
    const events = i === 18 && options.fooled !== undefined ? [{ type: 'fooled', player: options.fooled } as GameEvent] : [];
    mover.update(view.players[1], view.players[0], view, events, 1 / FPS);
    pictures.push([limbBone(0, 'hand'), limbBone(1, 'hand'), BONE.head].map((b) => new Vector3().setFromMatrixPosition(rig.skeleton.bones[b].matrixWorld)));
  }
  return pictures;
}

/** The farthest that any of these points is from where it is in the other film, for each picture. */
const apart = (a: Vector3[][], b: Vector3[][]): number[] => a.map((points, i) => Math.max(...points.map((p, k) => p.distanceTo(b[i][k]))));

describe('the mannequin that fell for a fake', () => {
  const round = { part: 'dribbling' };

  it('swings like a doll for a second, and then stands as if nothing had been', () => {
    const off = apart(film('bot', { ...round, fooled: 1 }), film('bot', round));
    expect(Math.max(...off.slice(0, 18))).toBe(0);
    expect(Math.max(...off)).toBeGreaterThan(0.3);
    expect(Math.max(...off.slice(18 + 1.2 * FPS))).toBeLessThan(0.02);
  });

  it('swings, and never jumps from one picture to the next', () => {
    for (const way of [1, -1] as const) {
      const pictures = film('bot', { ...round, fooled: 1, way });
      const speed = (i: number, k: number): number => pictures[i][k].distanceTo(pictures[i - 1][k]) * FPS;
      for (let i = 16; i < pictures.length - 1; i++) {
        for (const k of pictures[i].keys()) {
          // A loose hand may be fast, but not for one picture alone. In m/s.
          expect(speed(i, k)).toBeLessThan(12);
          expect(speed(i, k) - (speed(i - 1, k) + speed(i + 1, k)) / 2).toBeLessThan(3.3);
        }
      }
    }
  });

  it('does it in Dribbling practice alone, when it was fooled itself', () => {
    for (const part of [undefined, 'shooting', 'defense']) {
      expect(Math.max(...apart(film('bot', { part, fooled: 1 }), film('bot', { part })))).toBe(0);
    }
    expect(Math.max(...apart(film('bot', { ...round, fooled: 0 }), film('bot', round)))).toBe(0);
  });

  it('is the only one who does', () => {
    // Ostap, Zlata and Vasyl show it in another way, in every game: see fooled.test.ts.
    for (const look of ['you', 'tymko', 'marko', 'lesia', 'halyna', 'ihor'] as const) {
      expect(Math.max(...apart(film(look, { ...round, fooled: 1 }), film(look, round)))).toBe(0);
    }
  });
});

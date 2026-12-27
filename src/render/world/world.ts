import type { Vector3 } from 'three';
import { Group, Mesh } from 'three';
import type { Difficulty } from '../../config.ts';
import type { GameEvent } from '../../sim/types.ts';
import { OPPONENTS } from '../../ui/opponents.ts';
import { box, merge, solid } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import type { Shot } from '../stage.ts';
import type { GameView } from '../view.ts';

/** The two eleven-floor blocks: yours on the left (-x), the neighbor's on the right (+x). */
export const TOWER = {
  x: 37,
  z: -132,
  width: 17,
  depth: 12,
  floorHeight: 2.8,
  floors: 11,
  /** Height of the ground floor entrance level below floor 1. */
  base: 1.6,
};

/** The yard outside the fence: sky, ground, the two blocks that keep score, and all around them. */
export class World {
  readonly group = new Group();

  constructor() {
    const parts = [box(160, 0.1, 170, PALETTE.apron, { y: -0.06, z: -65 })];
    for (const side of [-1, 1]) {
      const h = TOWER.base + TOWER.floors * TOWER.floorHeight;
      parts.push(
        box(TOWER.width, h, TOWER.depth, PALETTE.concrete, { x: side * TOWER.x, y: h / 2, z: TOWER.z }),
      );
    }
    const mesh = new Mesh(merge(parts), solid);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  /** The middle of that neighbor's window, which the title screen labels. */
  windowOf(level: Difficulty, out: Vector3): Vector3 {
    const { floor } = OPPONENTS[level];
    return out.set(
      TOWER.x,
      TOWER.base + (floor - 0.5) * TOWER.floorHeight,
      TOWER.z + TOWER.depth / 2,
    );
  }

  /** Lights that neighbor's window on the title screen. */
  setOpponent(_level: Difficulty): void {}

  setShot(_shot: Shot): void {}

  /** `dt` is real time, so the yard stays alive while the game is paused. */
  update(_view: GameView, _events: readonly GameEvent[], _dt: number): void {}
}

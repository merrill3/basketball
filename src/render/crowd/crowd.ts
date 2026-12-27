import { Group, Mesh } from 'three';
import type { GameEvent } from '../../sim/types.ts';
import { box, lump, merge, solid } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import type { GameView } from '../view.ts';

/** The neighbors who came down to watch, outside the fence. */
export class Crowd {
  readonly group = new Group();

  constructor() {
    const parts = [];
    for (let i = 0; i < 12; i++) {
      const x = -8 + i * 1.45;
      parts.push(
        box(0.42, 1.2, 0.26, PALETTE.slate, { x, y: 0.7, z: -4.4 }),
        lump(0.13, 1, 0x9c7358, { x, y: 1.5, z: -4.4 }),
      );
    }
    this.group.add(new Mesh(merge(parts), solid));
  }

  /** `dt` is real time, so people keep breathing while the game is paused. */
  update(_view: GameView, _events: readonly GameEvent[], _dt: number): void {}
}

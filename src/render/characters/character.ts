import { Group, Mesh } from 'three';
import type { Difficulty } from '../../config.ts';
import type { GameEvent } from '../../sim/types.ts';
import { box, lump, merge, solid } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import type { GameView, PlayerView } from '../view.ts';

/** You, or the neighbor of that difficulty. */
export type Look = 'you' | Difficulty;

/** One player's body: how it looks and how it moves. */
export class Character {
  readonly group = new Group();

  constructor(look: Look) {
    const kit = look === 'you' ? PALETTE.you : PALETTE.foe;
    const skin = 0xb9805a;
    const mesh = new Mesh(
      merge([
        box(0.17, 0.86, 0.2, skin, { x: -0.13, y: 0.45 }),
        box(0.17, 0.86, 0.2, skin, { x: 0.13, y: 0.45 }),
        box(0.42, 0.3, 0.26, PALETTE.youDark, { y: 0.92 }),
        box(0.46, 0.56, 0.26, kit, { y: 1.32 }),
        box(0.1, 0.6, 0.12, skin, { x: -0.3, y: 1.25, z: -0.06, rx: 0.3 }),
        box(0.1, 0.6, 0.12, skin, { x: 0.3, y: 1.25, z: -0.06, rx: 0.3 }),
        lump(0.145, 1, skin, { y: 1.78 }),
      ]),
      solid,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  /** `dt` is game time: 0 while paused, slower in slow motion. */
  update(me: PlayerView, _foe: PlayerView, _view: GameView, _events: readonly GameEvent[], _dt: number): void {
    this.group.position.set(me.x, me.y, me.z);
    this.group.rotation.set(me.action === 'stumble' ? 0.4 : 0, me.yaw, 0, 'YXZ');
  }
}

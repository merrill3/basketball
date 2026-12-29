import { DetachedBindMode, Group, Matrix4, SkinnedMesh, Sphere, Vector3 } from 'three';
import type { BufferGeometry, Material, Skeleton } from 'three';
import type { GameEvent } from '../../sim/types.ts';
import type { Footfall, GameView, PlayerView } from '../view.ts';
import { Rig } from './bones.ts';
import { Mover } from './motion/mover.ts';
import { STYLES } from './motion/style.ts';
import { DRAW_ORDER, bodyMaterial, outlineMaterial } from '../see-through.ts';
import { bodyOf } from './shape/body.ts';
import { hairJoints } from './shape/hair.ts';
import { OUTFITS } from './shape/outfits.ts';
import type { Look } from './shape/outfits.ts';

export type { Look } from './shape/outfits.ts';

/** One player's body: how it looks and how it moves. */
export class Character {
  readonly group = new Group();
  private readonly mover: Mover;
  private readonly outline: SkinnedMesh;

  constructor(look: Look) {
    const outfit = OUTFITS[look];
    const team = look === 'you' ? 'you' : 'foe';
    const hair = hairJoints(outfit);
    const rig = new Rig(hair);
    this.mover = new Mover(rig, hair, STYLES[look]);

    const body = skinned(bodyOf(outfit), bodyMaterial(team, outfit.fine), rig.skeleton);
    body.castShadow = true;
    body.receiveShadow = true;
    body.renderOrder = DRAW_ORDER.body;
    this.outline = skinned(bodyOf(outfit, true), outlineMaterial(team), rig.skeleton);
    this.outline.renderOrder = DRAW_ORDER.outline;
    this.group.add(body, this.outline);
  }

  /** `dt` is game time: 0 while paused, slower in slow motion. Feet that come down are added to `steps`. */
  update(me: PlayerView, foe: PlayerView, view: GameView, events: readonly GameEvent[], dt: number, steps?: Footfall[]): void {
    this.mover.update(me, foe, view, events, dt);
    const { scale } = this.mover.moment.units;
    // The mover measures in the lengths of the figure: see motion/units.ts.
    for (const { x, z, vx, vz, strain } of this.mover.falls) steps?.push({ player: me.id, x: x * scale, z: z * scale, vx: vx * scale, vz: vz * scale, strain });
    this.group.scale.setScalar(scale);
    this.group.position.set(me.x, me.y + this.mover.mood.hop * scale, me.z);
    this.group.rotation.set(0, this.mover.moment.yaw, 0);
    // Only help during play: the picture of the winner stays clean.
    this.outline.visible = view.phase !== 'over';
  }
}

/** Everything a pose can reach, so the outline of the resting shape is never used to hide it. */
const REACH = new Sphere(new Vector3(0, 1, 0), 2);

function skinned(shape: BufferGeometry, material: Material, skeleton: Skeleton): SkinnedMesh {
  const mesh = new SkinnedMesh(shape, material);
  mesh.bindMode = DetachedBindMode;
  mesh.bind(skeleton, new Matrix4());
  mesh.boundingSphere = REACH;
  return mesh;
}

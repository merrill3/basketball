import { Group, Matrix4, Mesh, SkinnedMesh, Sphere, Vector3 } from 'three';
import { Rng } from '../../sim/rng.ts';
import type { GameEvent } from '../../sim/types.ts';
import { yawOf } from '../../sim/vec.ts';
import { solid } from '../lowpoly.ts';
import type { GameView } from '../view.ts';
import { CrowdSkeleton } from './bones.ts';
import { CAST } from './cast.ts';
import { Dog } from './dog.ts';
import { addDog, DOG_BONES } from './dog-shape.ts';
import type { ExtraSpot } from './extras.ts';
import { stranger } from './extras.ts';
import { addFigure } from './figure.ts';
import { BONES_PER_PERSON } from './frame.ts';
import { GROUND } from './furniture.ts';
import { GroundShade } from './ground-shade.ts';
import { Neighbor } from './neighbor.ts';
import type { Person } from './person.ts';
import { HABITUAL, SEATED } from './person.ts';
import { furnish, yawOfFace } from './places.ts';
import { Reactions } from './reactions.ts';
import { Rig } from './rig.ts';
import { Shape } from './shape.ts';

/** Calm people move this many times per second. Whoever feels something moves on every frame. */
const CALM_RATE = 31;
/** Where people look before the first ball: the middle of the court. */
const COURT = { x: 0, y: 1, z: 6 };

/**
 * The neighbors who came down to watch, outside the fence, and the yard dog.
 * Your half stands on the left, the opponent's on the right. All of them are
 * one skinned mesh: everybody has their own shape and clothes, and the whole
 * crowd still costs a single draw call.
 */
export class Crowd {
  readonly group = new Group();
  private readonly people: Neighbor[];
  /** People who move by themselves. The others sit on somebody's shoulders. */
  private readonly movers: Neighbor[];
  /** Seconds since each of the movers last moved. */
  private readonly waited: Float64Array;
  private readonly reactions: Reactions;
  private readonly dog: Dog;

  /** `extras` are places for more people, on the balconies around. */
  constructor(extras: readonly ExtraSpot[]) {
    const rng = new Rng(41);
    const everyone = [...CAST, ...extras.map((spot) => stranger(spot, rng))];
    const skeleton = new CrowdSkeleton(everyone.length * BONES_PER_PERSON + DOG_BONES);
    const shape = new Shape();
    const shade = new GroundShade();

    this.people = everyone.map((person, i) => {
      shape.firstBone = i * BONES_PER_PERSON;
      shape.coarse = i >= CAST.length;
      if (person.up === undefined && !person.carried) shade.add(person.x, person.z, 0.34, person.seat ? 0.6 : 1);
      return settle(person, new Rig(addFigure(shape, person), skeleton.matrices, i), i);
    });
    this.people.forEach((p, i) => {
      if (everyone[i]!.carried) this.people[i - 1]!.rider = p;
    });
    this.movers = this.people.filter((_, i) => !everyone[i]!.carried);
    // Spread over the frames, so they do not all move on the same one.
    this.waited = Float64Array.from(this.movers, (_, i) => (i % 3) / (CALM_RATE * 3));
    for (const p of this.movers) p.update(0, COURT);
    this.reactions = new Reactions(this.people);

    shape.firstBone = everyone.length * BONES_PER_PERSON;
    shape.coarse = false;
    addDog(shape);
    this.dog = new Dog(skeleton.matrices, shape.firstBone);

    // A material of its own: shared with things that have no bones, it would be set up again twice per frame.
    const crowd = new SkinnedMesh(shape.geometry(), solid.clone());
    crowd.bind(skeleton);
    // The skeleton has no bone objects to measure, and somebody is always in the picture.
    crowd.frustumCulled = false;
    crowd.boundingSphere = new Sphere(new Vector3(), 200);
    this.group.add(crowd, new Mesh(furnish(shade), solid), shade.mesh());
  }

  /** `dt` is real time, so people keep breathing while the game is paused. */
  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    const { movers, waited } = this;
    this.reactions.update(view, events, dt);
    this.dog.update(view, events, dt);
    for (let i = 0; i < movers.length; i++) {
      const p = movers[i]!;
      const time = waited[i]! + dt;
      const rests = p.mood.calm && time < 1 / CALM_RATE;
      if (!rests) p.update(time, view.ball);
      waited[i] = rests ? time : 0;
    }
  }
}

/** Puts a modeled person in their place. Everyone turns toward the court unless they have a reason not to. */
function settle(p: Person, rig: Rig, index: number): Neighbor {
  const facing = p.face === undefined ? yawOf(-0.6 * p.x, COURT.z - 2.5 - p.z) : yawOfFace(p.face);
  rig.root.copy(new Matrix4().makeRotationY(facing).setPosition(p.x, GROUND + (p.up ?? 0), p.z));
  return new Neighbor({
    rig,
    temper: { ...HABITUAL[p.build], ...(p.seat === undefined ? {} : SEATED), ...p },
    side: p.x < 0 ? 0 : 1,
    facing,
    seed: 100 + index,
  });
}

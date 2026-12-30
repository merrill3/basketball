import { Vector3 } from 'three';
import { clamp, clamp01, lerp, smooth } from '../../../sim/vec.ts';
import type { Rig } from '../bones.ts';
import { BONE, HAIR_BONE, HAIR_BONES, JOINT, SIDES, limbBone } from '../bones.ts';
import type { Body } from './body.ts';
import type { Moment } from './moment.ts';
import { Spring } from './spring.ts';

/** How fast cloth catches up with the body, and how far it may trail behind, in radians. */
const SHORTS = { rate: 17, most: 0.13 };
const SHIRT = { rate: 13, most: 0.12 };
/** Falling fills the shirt with air: it rises and widens by up to this much. */
const BILLOW = { rise: 0.045, widen: 0.1 };

/** The longest step of time the braid moves in, in seconds. */
const BRAID_STEP = 1 / 120;
/** A braid is heavy: it falls a little faster than it should, and does not float. */
const GRAVITY = 14;
/**
 * How fast the swing dies out, and how much the air holds it back, in 1/seconds. No part rises above the slope `highest`, however
 * hard the head stops: 0 is level, -1 straight down. A ponytail is short and light, so it would whip about without more of all that.
 */
const BRAID = { stiff: 4.5, drag: 0.4, highest: -0.2 };
const TAIL = { stiff: 11, drag: 7, highest: -0.5 };
/** Tied above this height, the hair hangs down over the skull: a ball around this spot of the resting figure, with half the thickness of the hair. */
const SKULL = { above: 1.85, y: 1.835, z: 0.0, radius: 0.142 };
/** The braid lies this far behind the spine: on the back, and closer in at the neck. On somebody bent over deeper than this the back is round, and the braid may slide off it. */
const BACK = { depth: 0.148, neck: 0.085, from: 0.24, to: 0.38, half: 0.1, round: 16, bent: 0.75 };

const up = new Vector3(0, 1, 0);
const x = new Vector3();
const y = new Vector3();
const z = new Vector3();
const at = new Vector3();
const across = new Vector3();
const spine = new Vector3();
const skull = new Vector3();
const nape = new Vector3();

/** Shorts, shirt and hair: everything that comes along a moment later than the body. */
export class Cloth {
  private readonly rig: Rig;
  private readonly braided: boolean;
  private readonly legs = [new Vector3(0, 1, 0), new Vector3(0, 1, 0)];
  private readonly shirt = new Vector3(0, 1, 0);
  private readonly billow = new Spring();
  private readonly curls = [new Spring(), new Spring(), new Spring()];
  /** Joints of the braid in the world, now and one step ago. */
  private readonly now = Array.from({ length: HAIR_BONES + 1 }, () => new Vector3());
  private readonly before = Array.from({ length: HAIR_BONES + 1 }, () => new Vector3());
  private readonly lengths: number[];
  private readonly root: Readonly<Vector3>;
  private readonly high: boolean;
  /** Direction of the spine in the world. */
  private readonly along = new Vector3();
  /** Length of the braid's last step of time: `now` and `before` are this far apart. */
  private lastStep = BRAID_STEP;
  private fresh = true;

  constructor(rig: Rig, hair: readonly Readonly<Vector3>[]) {
    this.rig = rig;
    this.braided = hair.length > 1;
    this.root = hair[0];
    this.high = this.root.y > SKULL.above;
    this.lengths = hair.slice(1).map((p, i) => p.distanceTo(hair[i]));
    this.lengths.push(0.09);
  }

  reset(): void {
    this.fresh = true;
  }

  update(body: Body, m: Moment): void {
    const { rig } = this;
    for (const side of SIDES) {
      const { upper, hinge, root } = body.legs[side];
      this.trail(this.legs[side], upper, SHORTS, m.dt, y);
      x.copy(hinge).addScaledVector(y, -hinge.dot(y)).normalize();
      z.crossVectors(x, y);
      rig.place(limbBone(side, 'shorts'), root, x, y, z);
    }

    const { hips, chest } = body;
    spine.copy(hips.y).lerp(chest.y, 0.35).normalize();
    this.trail(this.shirt, spine, SHIRT, m.dt, y);
    x.copy(hips.x).lerp(chest.x, 0.35).addScaledVector(y, -hips.x.dot(y)).normalize();
    z.crossVectors(x, y);
    const air = this.billow.update(m.me.airborne ? clamp(-m.me.vy / 3.5, -0.25, 1) : 0, 14, m.dt);
    hips.point(0, (JOINT.hem.y - JOINT.hips.y) * body.trunk, JOINT.hem.z, at).addScaledVector(up, air * BILLOW.rise);
    const wide = 1 + Math.max(0, air) * BILLOW.widen;
    rig.place(BONE.hem, at, x.multiplyScalar(wide), y, z.multiplyScalar(wide));

    if (this.braided) this.swingBraid(body, m);
    else this.shakeCurls(body, m);
    this.fresh = false;
  }

  /** Lets a direction lag behind the one it belongs to. */
  private trail(own: Vector3, lead: Vector3, how: { rate: number; most: number }, dt: number, out: Vector3): void {
    if (this.fresh) own.copy(lead);
    own.lerp(lead, 1 - Math.exp(-how.rate * dt));
    own.sub(lead).clampLength(0, how.most).add(lead);
    out.copy(own).normalize();
  }

  private shakeCurls(body: Body, m: Moment): void {
    const { head } = body;
    const targets = [-m.push.x * 0.0012, clamp(-m.me.vy * 0.004, -0.015, 0.02), -m.push.z * 0.0012];
    const [dx, dy, dz] = this.curls.map((c, i) => c.update(clamp(targets[i], -0.022, 0.022), 16, m.dt));
    head.point(this.root.x, this.root.y - JOINT.head.y, this.root.z - JOINT.head.z, at);
    at.x += dx;
    at.y += dy;
    at.z += dz;
    this.rig.place(HAIR_BONE, at, head.x, head.y, head.z);
  }

  /** A hanging chain, moved in the world so that every turn and stop swings it. */
  private swingBraid(body: Body, m: Moment): void {
    const { now, before, lengths, rig } = this;
    const { head, chest } = body;
    const cos = Math.cos(m.yaw);
    const sin = Math.sin(m.yaw);
    const toWorld = (p: Vector3): Vector3 => p.set(m.me.x + p.x * cos + p.z * sin, m.me.y + p.y, m.me.z - p.x * sin + p.z * cos);
    head.point(this.root.x, this.root.y - JOINT.head.y, this.root.z - JOINT.head.z, at);
    toWorld(at);
    if (this.fresh || now[0].distanceToSquared(at) > 1) {
      for (let i = 0; i < now.length; i++) {
        now[i].copy(at);
        for (let j = 0; j < i; j++) now[i].y -= lengths[j];
        before[i].copy(now[i]);
      }
    }
    const start = x.copy(now[0]);
    // Swing fades compared to the head, so the braid comes along instead of trailing like a kite.
    // The time of this picture in equal steps, so that it ends where the head is, at any frame rate and in slow motion.
    const time = Math.min(m.dt, 0.1);
    const steps = Math.ceil(time / BRAID_STEP - 0.1);
    const step = steps > 0 ? time / steps : BRAID_STEP;
    const alongX = m.me.vx * step;
    const alongY = m.me.vy * step;
    const alongZ = m.me.vz * step;
    let stretch = step / this.lastStep;
    if (steps > 0) this.lastStep = step;
    chest.point(0, 0, 0, spine);
    toWorld(spine);
    const back = z.set(chest.z.x * cos + chest.z.z * sin, chest.z.y, -chest.z.x * sin + chest.z.z * cos);
    const along = this.along.set(chest.y.x * cos + chest.y.z * sin, chest.y.y, -chest.y.x * sin + chest.y.z * cos);
    across.crossVectors(along, back);
    const level = smooth((back.y - BACK.bent) / 0.15);
    const how = this.high ? TAIL : BRAID;
    head.point(0, SKULL.y - JOINT.head.y, SKULL.z - JOINT.head.z, skull);
    toWorld(skull);
    nape.set(head.z.x * cos + head.z.z * sin, head.z.y, -head.z.x * sin + head.z.z * cos);
    for (let s = 1; s <= steps; s++) {
      now[0].lerpVectors(start, at, s / steps);
      for (let i = 1; i < now.length; i++) {
        const p = now[i];
        y.copy(p).sub(before[i]).multiplyScalar(stretch);
        const slow = how.stiff * step;
        y.x += (alongX - y.x) * slow;
        y.y += (alongY - y.y) * slow;
        y.z += (alongZ - y.z) * slow;
        y.multiplyScalar(1 - how.drag * step);
        before[i].copy(p);
        p.add(y);
        p.y -= GRAVITY * step * step;
      }
      stretch = 1;
      for (let i = 1; i < now.length; i++) {
        const p = now[i];
        y.copy(p).sub(spine);
        const aside = Math.max(0, Math.abs(across.dot(y)) - BACK.half);
        const depth = lerp(BACK.depth, BACK.neck, clamp01((y.dot(along) - BACK.from) / (BACK.to - BACK.from))) - aside * aside * BACK.round * level;
        const deep = depth - y.dot(back);
        if (deep > 0) {
          p.addScaledVector(back, deep);
          before[i].addScaledVector(back, deep);
        }
        // The head is in the way of a braid that swings forward over a level back.
        const ahead = y.copy(p).sub(now[0]).dot(along);
        if (ahead > 0) {
          p.addScaledVector(along, -ahead * level);
          before[i].addScaledVector(along, -ahead * level);
        }
        if (this.high) {
          // Around the skull, and never to the front of the head.
          y.copy(p).sub(skull);
          const inside = SKULL.radius - y.length();
          if (inside > 0) p.addScaledVector(y.normalize(), inside);
          const front = -y.copy(p).sub(now[i - 1]).dot(nape);
          if (front > 0) p.addScaledVector(nape, front);
        }
        y.copy(p).sub(now[i - 1]).normalize();
        y.y = Math.min(y.y, how.highest);
        p.copy(now[i - 1]).add(y.setLength(lengths[i - 1]));
      }
    }
    for (let i = 0; i < HAIR_BONES; i++) {
      y.copy(now[i]).sub(now[i + 1]).normalize();
      y.set(y.x * cos - y.z * sin, y.y, y.x * sin + y.z * cos);
      x.copy(head.x).addScaledVector(y, -head.x.dot(y)).normalize();
      z.crossVectors(x, y);
      const p = now[i];
      const dx = p.x - m.me.x;
      const dz = p.z - m.me.z;
      at.set(dx * cos - dz * sin, p.y - m.me.y, dx * sin + dz * cos);
      rig.place(HAIR_BONE + i, at, x, y, z);
    }
  }
}

import type { BufferGeometry } from 'three';
import {
  Color,
  DynamicDrawUsage,
  Euler,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { HOOP, SIM } from '../../config.ts';
import { Rng } from '../../sim/rng.ts';
import type { GameEvent } from '../../sim/types.ts';
import { clamp01 } from '../../sim/vec.ts';
import { lump } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import type { GameView, PlayerView } from '../view.ts';

/** Most pieces in the air at once. Older ones make room. */
const POOL = 52;
/** Seconds a puff lasts, its radius when it has spread, and how much it covers when it is thickest. */
const LIFE = 0.5;
const SIZE = 0.17;
const THICK = 0.6;
/** Share of its life until it is thickest. */
const OPEN = 0.16;
/** Share of its final size a puff starts with, and how flat it lies. */
const START = 0.5;
const FLAT = 0.6;
/** Chips of rust and paint are much flatter. */
const CHIP_FLAT = 0.25;
/** How quickly the air stops it. */
const DRAG = 7;

/** A run at least this fast that changes by at least this much at once scrapes up dust. */
const SCRAPE_SPEED = 3.3;
const SCRAPE_CHANGE = 1.45;
/** Seconds the legs' speed is compared over, and between two scrapes. */
const SCRAPE_TIME = 0.08;
const SCRAPE_REST = 0.3;

/** How far ahead of the body the braking foot is, and the share of the speed the dust takes along. */
const STRIDE = 0.3;
const CARRY = 0.45;

/** The ball raises dust when it lands faster than this. */
const HARD_BOUNCE = 4.6;

/** Dust in the light of the lamp. */
const DRY = [0, 0.35].map((pale) =>
  new Color(PALETTE.lineWear).lerp(new Color(PALETTE.lines), pale).multiply(new Color(PALETTE.floodlight)),
);
const CHIPS = [PALETTE.rust, PALETTE.lineWear, PALETTE.rim].map((c) => new Color(c).multiplyScalar(0.75));

interface Piece {
  at: Vector3;
  speed: Vector3;
  turn: Euler;
  age: number;
  life: number;
  size: number;
  /** Falls like a solid thing instead of hanging in the air. */
  solid: boolean;
}

/** Dry dust off the asphalt, and the bits a dunk shakes off the ring. */
export class Dust {
  readonly mesh = new InstancedMesh(puffShape(), puffMaterial(), POOL);
  /** How much each piece covers right now. */
  private readonly cover = new InstancedBufferAttribute(new Float32Array(POOL), 1);
  private readonly pieces: Piece[] = [];
  private next = 0;
  private alive = 0;
  private readonly rng = new Rng(23);
  /** Each player's speed a moment ago, and the time until the next scrape. */
  private readonly legs = [
    { x: 0, z: 0, rest: 0 },
    { x: 0, z: 0, rest: 0 },
  ];
  private readonly matrix = new Matrix4();
  private readonly rotation = new Quaternion();
  private readonly scale = new Vector3();

  constructor() {
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.cover.setUsage(DynamicDrawUsage);
    this.mesh.geometry.setAttribute('cover', this.cover);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    for (let i = 0; i < POOL; i++) {
      this.pieces.push({
        at: new Vector3(),
        speed: new Vector3(),
        turn: new Euler(this.rng.next() * 6, this.rng.next() * 6, 0),
        age: 1,
        life: 0,
        size: 0,
        solid: false,
      });
      this.mesh.setColorAt(i, DRY[0]);
      this.mesh.setMatrixAt(i, this.matrix.makeScale(0, 0, 0));
    }
  }

  /** `dt` is game time. */
  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    for (const e of events) {
      if (e.type === 'land') {
        const p = view.players[e.player];
        const hard = clamp01((e.speed - 2) / 3);
        this.puff(p.x, p.z, 5 + Math.round(hard * 6), 1.3 + hard * 2.2, 0.7 + hard * 0.6, 0, 0);
      } else if (e.type === 'crossover' || e.type === 'stumble') {
        this.skid(view.players[e.player], 5);
      } else if (e.type === 'bounce' && e.surface === 'floor' && e.speed > HARD_BOUNCE) {
        const hard = clamp01((e.speed - HARD_BOUNCE) / 3);
        this.puff(e.x, e.z, 4 + Math.round(hard * 2), 1.4 + hard, 0.55 + hard * 0.2, 0, 0);
      } else if (e.type === 'shot' && e.shot.kind === 'dunk' && !e.shot.blocked) {
        this.shake();
      }
    }
    for (const p of view.players) this.scrape(p, dt);
    if (this.alive > 0 && dt > 0) this.move(dt);
  }

  /** Notices when someone brakes or cuts hard. */
  private scrape(p: PlayerView, dt: number): void {
    const legs = this.legs[p.id];
    legs.rest = Math.max(0, legs.rest - dt);
    const change = Math.hypot(p.vx - legs.x, p.vz - legs.z);
    const fast = Math.hypot(legs.x, legs.z) > SCRAPE_SPEED;
    if (!p.airborne && p.action === 'free' && legs.rest === 0 && fast && change > SCRAPE_CHANGE) {
      legs.rest = SCRAPE_REST;
      this.skid(p, 6);
    }
    const blend = 1 - Math.exp(-dt / SCRAPE_TIME);
    legs.x += (p.vx - legs.x) * blend;
    legs.z += (p.vz - legs.z) * blend;
  }

  /** The foot that brakes is a stride ahead of the body, and the dust flies on the way the body was going. */
  private skid(p: PlayerView, count: number): void {
    const { x, z } = this.legs[p.id];
    const reach = STRIDE / Math.max(1, Math.hypot(x, z));
    this.puff(p.x + x * reach, p.z + z * reach, count, 0.75, 0.8, x * CARRY, z * CARRY);
  }

  /** A ring of dust around a spot on the ground. */
  private puff(x: number, z: number, count: number, speed: number, size: number, driftX: number, driftZ: number): void {
    const { rng } = this;
    const from = rng.next() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const a = from + ((i + rng.range(-0.3, 0.3)) / count) * Math.PI * 2;
      const v = speed * rng.range(0.6, 1.25);
      const piece = this.take(DRY[i % DRY.length]);
      piece.at.set(x + Math.cos(a) * 0.1, 0.02, z + Math.sin(a) * 0.1);
      piece.speed.set(Math.cos(a) * v + driftX, rng.range(0.2, 0.75), Math.sin(a) * v + driftZ);
      piece.size = SIZE * size * rng.range(0.7, 1.25);
      piece.life = LIFE * rng.range(0.7, 1);
      piece.solid = false;
    }
  }

  /** Rust, paint and old cord from the ring. */
  private shake(): void {
    const { rng } = this;
    for (let i = 0; i < 12; i++) {
      const a = rng.next() * Math.PI * 2;
      const piece = this.take(CHIPS[i % CHIPS.length]);
      piece.at.set(Math.cos(a) * HOOP.rimRadius, HOOP.rimHeight - 0.02, Math.sin(a) * HOOP.rimRadius);
      piece.speed.set(Math.cos(a) * rng.range(0.3, 1.3), rng.range(-0.4, 1.3), Math.sin(a) * rng.range(0.3, 1.3));
      piece.size = rng.range(0.012, 0.024);
      piece.life = rng.range(0.45, 0.62);
      piece.solid = true;
    }
  }

  private take(color: Color): Piece {
    const piece = this.pieces[this.next];
    if (piece.age >= piece.life) this.alive++;
    piece.age = 0;
    this.mesh.setColorAt(this.next, color);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.next = (this.next + 1) % POOL;
    return piece;
  }

  private move(dt: number): void {
    const slow = Math.exp(-DRAG * dt);
    for (let i = 0; i < POOL; i++) {
      const p = this.pieces[i];
      if (p.age >= p.life) continue;
      p.age += dt;
      const t = clamp01(p.age / p.life);
      if (t >= 1) this.alive--;
      let { size } = p;
      if (p.solid) {
        p.speed.y -= SIM.gravity * dt;
      } else {
        p.speed.multiplyScalar(slow);
        // It bursts open, then only spreads.
        size *= START + (1 - START) * (1 - (1 - t) ** 3);
      }
      p.at.addScaledVector(p.speed, dt);
      const tumble = p.solid ? 14 : 3;
      p.turn.x += p.speed.z * dt * tumble;
      p.turn.z -= p.speed.x * dt * tumble;
      this.scale.set(size, size * (p.solid ? CHIP_FLAT : FLAT), size);
      this.matrix.compose(p.at, this.rotation.setFromEuler(p.turn), this.scale);
      this.mesh.setMatrixAt(i, this.matrix);
      this.cover.setX(i, p.solid ? Math.min(1, (1 - t) * 5) : THICK * Math.min(1, 0.3 + t / OPEN) * (1 - t));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.cover.needsUpdate = true;
    this.mesh.visible = this.alive > 0;
  }
}

/** A round shape with flat faces. Its light is painted on and weak: with real shading it would look like a stone. */
function puffShape(): BufferGeometry {
  const g = lump(1, 1, 0xffffff, {}, 0.07);
  g.computeVertexNormals();
  const normal = g.getAttribute('normal');
  const color = g.getAttribute('color');
  for (let i = 0; i < color.count; i++) {
    const light = color.getX(i) * (0.84 + 0.2 * normal.getY(i));
    color.setXYZ(i, light, light, light);
  }
  return g;
}

function puffMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float cover;\nvarying float vCover;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        // Faces turned away are thinner, so a puff has no hard edge.
        mat4 toEye = modelViewMatrix * instanceMatrix;
        vec3 face = normalize(mat3(toEye) * normal);
        vCover = cover * smoothstep(0.0, 0.85, -dot(face, normalize((toEye * vec4(position, 1.0)).xyz)));
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCover;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vCover;');
  };
  return material;
}

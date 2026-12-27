import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { BALL } from '../../config.ts';
import type { ShotFlight } from '../../sim/types.ts';
import { PALETTE } from '../palette.ts';
import type { GameView } from '../view.ts';

/** How long the trail is, in seconds of flight, and how strong: after any shot and after a perfect release. */
interface Look {
  seconds: number;
  strength: number;
  color: number;
}
const PLAIN: Look = { seconds: 0.11, strength: 0.2, color: PALETTE.lineWear };
const PERFECT: Look = { seconds: 0.26, strength: 0.42, color: PALETTE.youLight };
/** Width at the ball, as a share of the ball, and how soon it narrows. */
const WIDTH = 0.72;
const TAPER = 0.9;

const SLICES = 14;
const SIDES = 6;
/** Remembered spots. Enough for the longest trail at 240 frames a second. */
const MEMORY = 96;

/** Air behind a shot on its way to the hoop. It ends as soon as the ball touches anything. */
export class Trail {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly ball = { value: new Vector3() };
  private readonly corners: BufferAttribute;
  /** Rolling memory of the flight: x, y, z and time. */
  private readonly past = new Float32Array(MEMORY * 4);
  private newest = -1;
  private count = 0;
  private clock = 0;
  private look = PLAIN;
  private shot: ShotFlight | null = null;
  private done = true;
  private readonly after = new Vector3();
  private readonly spot = new Vector3();
  private readonly ahead = new Vector3();
  private readonly along = new Vector3();
  private readonly side = new Vector3();
  private readonly up = new Vector3();

  constructor() {
    this.corners = new BufferAttribute(new Float32Array(SLICES * SIDES * 3), 3);
    this.corners.setUsage(DynamicDrawUsage);
    const color = new Float32Array(SLICES * SIDES * 4).fill(1);
    const faces: number[] = [];
    for (let i = 0; i < SLICES; i++) {
      for (let s = 0; s < SIDES; s++) {
        color[(i * SIDES + s) * 4 + 3] = (1 - i / (SLICES - 1)) ** 1.4;
        if (i === SLICES - 1) continue;
        const a = i * SIDES + s;
        const b = i * SIDES + ((s + 1) % SIDES);
        faces.push(a, b, b + SIDES, a, b + SIDES, a + SIDES);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', this.corners);
    g.setAttribute('color', new BufferAttribute(color, 4));
    g.setIndex(faces);
    this.mesh = new Mesh(g, airMaterial(this.ball));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** `dt` is game time. */
  update(view: GameView, dt: number): void {
    this.clock += dt;
    const { ball } = view;
    const { shot } = ball;
    if (shot && shot !== this.shot) this.begin(shot);
    this.shot = shot;
    if (!shot || ball.inNet || shot.touchedRim || shot.touchedBoard || shot.touchedFloor || shot.blocked) this.done = true;
    if (!this.done && dt > 0) this.remember(ball.x, ball.y, ball.z);
    // Once the ball has touched something, the end of the trail catches up with it.
    this.mesh.visible = this.count > 1 && this.clock - this.past[this.newest * 4 + 3] < this.look.seconds;
    this.ball.value.set(ball.x, ball.y, ball.z);
    if (this.mesh.visible && dt > 0) this.draw();
  }

  private begin(shot: ShotFlight): void {
    this.count = 0;
    this.done = shot.kind === 'dunk';
    this.look = shot.timing === 'perfect' ? PERFECT : PLAIN;
    this.mesh.material.color.set(this.look.color);
    this.mesh.material.opacity = this.look.strength;
  }

  private remember(x: number, y: number, z: number): void {
    this.newest = (this.newest + 1) % MEMORY;
    this.count = Math.min(MEMORY, this.count + 1);
    const i = this.newest * 4;
    this.past[i] = x;
    this.past[i + 1] = y;
    this.past[i + 2] = z;
    this.past[i + 3] = this.clock;
  }

  /** Where the ball was `ago` seconds before now. */
  private at(ago: number, out: Vector3): Vector3 {
    const { past, newest, count } = this;
    const time = this.clock - ago;
    let later = newest;
    for (let i = 1; i < count; i++) {
      const k = (newest - i + MEMORY) % MEMORY;
      const t0 = past[k * 4 + 3];
      const t1 = past[later * 4 + 3];
      if (t0 <= time) {
        const share = Math.min(1, (time - t0) / Math.max(1e-6, t1 - t0));
        return out.fromArray(past, k * 4).lerp(this.after.fromArray(past, later * 4), share);
      }
      later = k;
    }
    return out.fromArray(past, later * 4);
  }

  private draw(): void {
    // Right after the release it is still short, and it always ends in a point.
    const first = this.past[((this.newest - this.count + 1 + MEMORY) % MEMORY) * 4 + 3];
    const step = Math.min(this.look.seconds, this.clock - first) / (SLICES - 1);
    for (let i = 0; i < SLICES; i++) {
      this.at(i * step, this.spot);
      this.at(Math.max(0, i - 1) * step, this.ahead);
      this.at((i + 1) * step, this.along);
      this.along.subVectors(this.ahead, this.along);
      if (this.along.lengthSq() < 1e-8) this.along.set(0, 1, 0.001);
      this.along.normalize();
      this.side.set(this.along.z, 0, -this.along.x);
      if (this.side.lengthSq() < 1e-6) this.side.set(1, 0, 0);
      this.side.normalize();
      this.up.crossVectors(this.along, this.side);
      const r = BALL.radius * WIDTH * (1 - i / (SLICES - 1)) ** TAPER;
      for (let s = 0; s < SIDES; s++) {
        const a = (s / SIDES) * Math.PI * 2;
        const c = Math.cos(a) * r;
        const d = Math.sin(a) * r;
        this.corners.setXYZ(
          i * SIDES + s,
          this.spot.x + this.side.x * c + this.up.x * d,
          this.spot.y + this.side.y * c + this.up.y * d,
          this.spot.z + this.side.z * c + this.up.z * d,
        );
      }
    }
    this.corners.needsUpdate = true;
  }
}

/**
 * The camera stands behind the shooter, so the trail lies between it and the
 * ball. It leaves out every pixel where the ball is, to keep the ball's color pure.
 */
function airMaterial(ball: { value: Vector3 }): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ball = ball;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 ball;\nvarying vec3 vEye;\nvarying vec3 vBall;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvEye = mvPosition.xyz;\nvBall = (viewMatrix * vec4(ball, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEye;\nvarying vec3 vBall;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        vec3 sight = normalize(vEye);
        if (length(vBall - sight * dot(vBall, sight)) < ${(BALL.radius * 0.985).toFixed(4)}) discard;
        `,
      );
  };
  return material;
}

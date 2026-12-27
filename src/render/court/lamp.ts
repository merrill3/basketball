import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Sphere,
  Vector3,
} from 'three';
import { FLOODLIGHT } from '../light.ts';
import { box, place, tube } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import { rod } from './pipes.ts';

/** The head looks at the middle of the court: turned from straight left to right, and tipped down. */
const TURN = -0.13;
const TIP = 0.66;
/** The pole stands this far behind its lamp. */
const BEHIND = 0.55;

/** Half the width of the glow, and its strength in the middle. */
const GLOW_SIZE = 2.1;
const GLOW = 0.75;

const MOTHS = 6;

/** Turns a part of the lamp head from "looking up at the origin" to where the lamp looks. */
const aim = (part: BufferGeometry): BufferGeometry =>
  place(place(part, { sx: 0.7, sz: 1.25 }), { ...FLOODLIGHT, ry: TURN, rz: -Math.PI / 2 - TIP });

/** The pole, the arm and the housing of the lamp. */
export function lampPost(): BufferGeometry[] {
  const { x, y, z } = FLOODLIGHT;
  const px = x - BEHIND;
  return [
    tube(0.07, 0.13, y + 0.4, 8, PALETTE.metal, { x: px, y: (y + 0.4) / 2 - 0.1, z }, 0.05),
    tube(0.2, 0.24, 0.3, 8, PALETTE.concrete, { x: px, y: 0.02, z }, 0.06),
    box(0.26, 0.42, 0.2, PALETTE.metalDark, { x: px + 0.05, y: 1.5, z }, 0.05),
    rod([px, y + 0.2, z], [x - 0.2, y + 0.16, z], 0.045, 6, PALETTE.metal),
    // The housing gets wider toward the glass.
    aim(tube(0.3, 0.17, 0.3, 4, PALETTE.metalDark, { y: -0.15, ry: Math.PI / 4 }, 0.05)),
  ];
}

/** The bright glass, a soft glow around it, and the moths that cannot leave it alone. */
export class LampLight {
  readonly group = new Group();
  private readonly moths: InstancedMesh;
  private clock = 0;
  private readonly at = new Vector3();
  private readonly size = new Vector3();
  private readonly turn = new Quaternion();
  private readonly angles = new Euler();
  private readonly matrix = new Matrix4();

  constructor() {
    this.group.position.set(FLOODLIGHT.x, FLOODLIGHT.y, FLOODLIGHT.z);
    const glass = new Mesh(
      aim(tube(0.27, 0.27, 0.02, 4, PALETTE.floodlight, { ry: Math.PI / 4 })).translate(-FLOODLIGHT.x, -FLOODLIGHT.y, -FLOODLIGHT.z),
      new MeshBasicMaterial({ color: PALETTE.floodlight }),
    );
    const glow = new Mesh(new PlaneGeometry(GLOW_SIZE * 2, GLOW_SIZE * 2), glowMaterial());

    const wings = new BufferGeometry();
    const corners = [0, 0, -0.03, 0, 0, 0.03, 0.05, 0.012, -0.015, 0, 0, -0.03, 0, 0, 0.03, -0.05, 0.012, -0.015];
    wings.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
    this.moths = new InstancedMesh(wings, new MeshBasicMaterial({ color: PALETTE.floodlight, side: DoubleSide }), MOTHS);
    this.moths.boundingSphere = new Sphere(new Vector3(), 2);
    this.group.add(glass, glow, this.moths);
    this.update(0);
  }

  /** `dt` is real time: moths do not care that the game is paused. */
  update(dt: number): void {
    this.clock += dt;
    const t = this.clock;
    for (let i = 0; i < MOTHS; i++) {
      // Every moth has its own wobbly circle.
      const pace = 1.7 + i * 0.37;
      const a = (i % 2 ? 1 : -1) * t * pace + i * 2.4;
      const wide = 0.42 + 0.13 * i + 0.16 * Math.sin(t * 2.3 + i * 1.9);
      this.at.set(Math.cos(a) * wide + 0.25, 0.3 * Math.sin(t * (1.3 + i * 0.21) + i) - 0.1, Math.sin(a) * wide);
      this.turn.setFromEuler(this.angles.set(0.4 * Math.sin(t * 5 + i), -a, 0));
      // Seen from here, a beating wing is a wing that gets narrow.
      this.size.set(0.25 + 0.75 * Math.abs(Math.sin(t * 31 + i * 1.3)), 1, 1);
      this.moths.setMatrixAt(i, this.matrix.compose(this.at, this.turn, this.size));
    }
    this.moths.instanceMatrix.needsUpdate = true;
  }
}

/** Always faces the camera. Gone at the edge, and never strong enough to hide what is behind. */
function glowMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { light: { value: new Color(PALETTE.floodlight) } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vSpot;
      void main() {
        vSpot = uv * 2.0 - 1.0;
        vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        // A little toward the camera, so the housing does not cut the glow in half.
        middle.xyz *= 1.0 - 0.35 / length(middle.xyz);
        gl_Position = projectionMatrix * (middle + vec4(position.xy, 0.0, 0.0));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 light;
      varying vec2 vSpot;
      void main() {
        float fade = max(0.0, 1.0 - length(vSpot));
        gl_FragColor = vec4(light * ${GLOW.toFixed(2)} * fade * fade * fade, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

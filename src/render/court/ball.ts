import { Color, IcosahedronGeometry, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import type { Material } from 'three';
import { BALL, PRIZE } from '../../config.ts';
import { rightX, rightZ } from '../../sim/vec.ts';
import { turnsAt, wheelAt } from '../../sim/prize.ts';
import { PALETTE } from '../palette.ts';
import { BEHIND, DRAW_ORDER, ballOutlineMaterial } from '../see-through.ts';
import type { GameView, PlayerView } from '../view.ts';
import { PAINT_TOOLS } from './paint-shader.ts';

/** Half the width of a seam. */
const SEAM = 0.0048;
/** Share of its own color the ball keeps in the dark, so it never gets lost. */
const GLOW = 0.13;

/** Forward roll of a dribbled ball in radians per second, in the hand and near the floor. */
const DRIBBLE_ROLL = [1.2, 6.5];
/** Share of a true roll that running adds to it. */
const RUN_ROLL = 0.16;
/** Seconds until the hands have the ball turning, or lined up for a shot, the way they want. */
const HAND_TIME = 0.05;
const GRIP_TIME = 0.09;
/** The wrists lean the ball back this far on the way up to a shot, in radians. */
const COCK = 0.7;

const ACROSS = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);
const BACK = new Vector3(0, 0, 1);

/** The ball and how it turns: by its own spin while it is free, by the hands while someone has it. */
export class Ball {
  readonly mesh = new Mesh(new IcosahedronGeometry(BALL.radius, 3), ballMaterial());
  private readonly outline = new Mesh(this.mesh.geometry, withSeams(ballOutlineMaterial(), BEHIND.seams, BEHIND.wide));
  private readonly spin = new Vector3();
  private readonly wanted = new Vector3();
  private readonly axis = new Vector3();
  private readonly turn = new Quaternion();
  private readonly grip = new Quaternion();

  constructor() {
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.outline.renderOrder = DRAW_ORDER.ballOutline;
    this.mesh.add(this.outline);
  }

  /** `dt` is game time. */
  update(view: GameView, dt: number): void {
    const { ball } = view;
    this.mesh.position.set(ball.x, ball.y, ball.z);
    this.outline.visible = view.phase !== 'over';
    if (ball.owner === null) this.spin.set(ball.spinX, ball.spinY, ball.spinZ);
    else if (view.prize?.stage === 'show' && view.prize.kind === 'spin' && view.prize.time > PRIZE.spin.twists) this.spin.set(0, turnsAt(view.prize.time) * view.players[ball.owner].ballHand, 0);
    else this.handle(view.players[ball.owner], dt, view.prize?.stage === 'show' && view.prize.kind === 'wheel' ? wheelAt(view.prize.time) : 0);

    const speed = this.spin.length();
    if (speed * dt < 1e-5) return;
    this.axis.copy(this.spin).divideScalar(speed);
    this.mesh.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis, speed * dt)).normalize();
  }

  private handle(p: PlayerView, dt: number, steers: number): void {
    if (p.dribbling) {
      // It rolls forward, away from the hand and along with the run.
      const roll = DRIBBLE_ROLL[0] + (DRIBBLE_ROLL[1] - DRIBBLE_ROLL[0]) * p.ballDown;
      const run = RUN_ROLL / BALL.radius;
      this.wanted.set(-rightX(p.yaw) * roll + p.vz * run, 0, -rightZ(p.yaw) * roll - p.vx * run);
      this.spin.lerp(this.wanted, 1 - Math.exp(-dt / HAND_TIME));
      return;
    }
    // Two hands turn the seams level, so the backspin of a shot can be seen.
    this.spin.set(0, 0, 0);
    this.grip.setFromAxisAngle(UP, p.yaw);
    if (steers !== 0) this.grip.multiply(this.turn.setFromAxisAngle(BACK, steers));
    if (p.shotKind !== null) this.grip.multiply(this.turn.setFromAxisAngle(ACROSS, COCK * Math.min(1, p.shotProgress)));
    this.mesh.quaternion.slerp(this.grip, 1 - Math.exp(-dt / GRIP_TIME));
  }
}

/** Orange leather with the seams of a real ball: two circles around it, and an oval on each side. */
function ballMaterial(): MeshLambertMaterial {
  const material = withSeams(new MeshLambertMaterial({ color: PALETTE.ball, flatShading: true }), PALETTE.ballSeam, SEAM);
  const paint = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    paint.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${GLOW.toFixed(5)};`,
    );
  };
  return material;
}

/** Draws the seams on a ball of any material, `wide` is half their width in meters. */
function withSeams<M extends Material>(material: M, color: number, wide: number): M {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const seam = { value: new Color(color) };
  const n = (v: number): string => v.toFixed(5);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.seamColor = seam;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSkin;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSkin;\nuniform vec3 seamColor;\n${PAINT_TOOLS}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        vec3 step3 = fwidth(vSkin);
        float px = max(step3.x, max(step3.y, step3.z));
        vec3 skin = normalize(vSkin);
        vec2 stretched = skin.zy / vec2(0.88, 0.52);
        float oval = length(stretched);
        float slope = length(stretched / vec2(0.88, 0.52)) / oval;
        float toSeam = min(min(abs(skin.x), abs(skin.y)), abs(oval - 1.0) / slope) * ${n(BALL.radius)};
        diffuseColor.rgb = mix(diffuseColor.rgb, seamColor, stripe(toSeam, ${n(wide)}, px));
        `,
      );
  };
  material.customProgramCacheKey = () => `seams ${wide} ${key}`;
  return material;
}

import {
  EqualStencilFunc,
  GreaterDepth,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NotEqualStencilFunc,
  ReplaceStencilOp,
  ZeroStencilOp,
} from 'three';
import type { Material } from 'three';
import { PALETTE } from './palette.ts';

/**
 * The camera is behind the ball, so one player often covers the other, and the
 * dribbler covers the ball. The covered part shows through as a flat shape in a
 * dark shade of its own color, like a shadow on the shirt in front of it. The ball
 * keeps its color and its seams.
 *
 * Each body leaves its own mark in the stencil buffer. A flat shape is then
 * drawn only where a mark is on top and only behind it, and it wipes the mark
 * as it goes, so crossing arms and legs do not add up.
 */
type Team = 'you' | 'foe';
const MARK: Record<Team, number> = { you: 1, foe: 2 };

/** Strength of the flat shapes: 0 invisible, 1 solid. */
const BODY_OPACITY = 0.46;
const BALL_OPACITY = 0.65;
/** The covered ball and its seams, `wide` is half their width in meters. Without them it was taken for a stain on a yellow shirt. */
export const BEHIND = { ball: PALETTE.ball, seams: PALETTE.ballSeam, wide: 0.0085 };
/** The ball shows only through what is this far in front of it, so the hands that hold it stay solid. In meters. */
const BALL_CLEARANCE = 0.26;

/** Bodies come after everything else that is solid, so a ball in front of them wins. The ball shows over the hidden player. */
export const DRAW_ORDER = { body: 10, ballOutline: -11, outline: -10 };

/** Leaves everything where it is on screen, but counts it as closer to the camera by `meters`, a GLSL expression. */
function countAsCloser(material: Material, meters: string, inputs = ''): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      inputs +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        /* glsl */ `
        #include <project_vertex>
        vec3 closer = mvPosition.xyz * (1.0 - ${meters} / length(mvPosition.xyz));
        vec4 shifted = projectionMatrix * vec4(closer, 1.0);
        gl_Position.z = shifted.z / shifted.w * gl_Position.w;
        `,
      );
  };
  material.customProgramCacheKey = () => meters;
}

/** `fine` bodies bring their own rounded light, the others show their facets. */
export function bodyMaterial(team: Team, fine = false): MeshLambertMaterial {
  const material = new MeshLambertMaterial({
    vertexColors: true,
    flatShading: !fine,
    stencilWrite: true,
    stencilRef: MARK[team],
    stencilZPass: ReplaceStencilOp,
  });
  // The cloth says how far, see `over` in characters/shape/sculpt.ts.
  countAsCloser(material, 'over', 'attribute float over;\n');
  return material;
}

export const outlineMaterial = (team: Team): MeshBasicMaterial =>
  new MeshBasicMaterial({
    color: team === 'you' ? PALETTE.youDark : PALETTE.foeDark,
    transparent: true,
    opacity: BODY_OPACITY,
    depthWrite: false,
    depthFunc: GreaterDepth,
    stencilWrite: true,
    stencilRef: MARK[team === 'you' ? 'foe' : 'you'],
    stencilFunc: EqualStencilFunc,
    stencilZPass: ZeroStencilOp,
  });

export function ballOutlineMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    color: BEHIND.ball,
    transparent: true,
    opacity: BALL_OPACITY,
    depthWrite: false,
    depthFunc: GreaterDepth,
    stencilWrite: true,
    stencilRef: 0,
    stencilFunc: NotEqualStencilFunc,
    stencilZPass: ZeroStencilOp,
  });
  countAsCloser(material, BALL_CLEARANCE.toFixed(3));
  return material;
}

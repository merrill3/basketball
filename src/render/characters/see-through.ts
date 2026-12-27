import {
  EqualStencilFunc,
  GreaterDepth,
  MeshBasicMaterial,
  MeshLambertMaterial,
  ReplaceStencilOp,
  ZeroStencilOp,
} from 'three';
import { PALETTE } from '../palette.ts';

/**
 * The camera is behind the ball, so one player often covers the other. The
 * covered part shows through as a flat shape in the color of its team.
 *
 * Each body leaves its own mark in the stencil buffer. The outline is then
 * drawn only where the other player's mark is on top and only behind it, and
 * it wipes the mark as it goes, so crossing arms and legs do not add up.
 */
type Team = 'you' | 'foe';
const MARK: Record<Team, number> = { you: 1, foe: 2 };

/** Strength of the outline: 0 invisible, 1 solid. */
const OPACITY = 0.44;

/** Bodies come after everything else that is solid, so a ball in front of them wins. */
export const DRAW_ORDER = { body: 10, outline: -10 };

export const bodyMaterial = (team: Team): MeshLambertMaterial =>
  new MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    stencilWrite: true,
    stencilRef: MARK[team],
    stencilZPass: ReplaceStencilOp,
  });

export const outlineMaterial = (team: Team): MeshBasicMaterial =>
  new MeshBasicMaterial({
    color: PALETTE[team],
    transparent: true,
    opacity: OPACITY,
    depthWrite: false,
    depthFunc: GreaterDepth,
    stencilWrite: true,
    stencilRef: MARK[team === 'you' ? 'foe' : 'you'],
    stencilFunc: EqualStencilFunc,
    stencilZPass: ZeroStencilOp,
  });

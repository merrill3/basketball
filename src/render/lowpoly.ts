import type { BufferGeometry, ColorRepresentation } from 'three';
import {
  BoxGeometry,
  BufferAttribute,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  IcosahedronGeometry,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * The house style: flat faces with their color baked into the corners. Shapes
 * are painted, placed and merged, so a whole building costs one draw call.
 */
export const solid = new MeshLambertMaterial({ vertexColors: true, flatShading: true });

export interface Place {
  x?: number;
  y?: number;
  z?: number;
  /** Turns, in radians. */
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

const matrix = new Matrix4();
const position = new Vector3();
const rotation = new Quaternion();
const euler = new Euler();
const scale = new Vector3();
const color = new Color();

/** Moves, turns and scales a shape for good. */
export function place(shape: BufferGeometry, p: Place): BufferGeometry {
  position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
  rotation.setFromEuler(euler.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ'));
  scale.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1);
  return shape.applyMatrix4(matrix.compose(position, rotation, scale));
}

/**
 * Bakes one color into a shape. `vary` makes each face a little lighter or
 * darker, up to that share, which keeps big flat areas from looking like plastic.
 */
export function paint(shape: BufferGeometry, paintColor: ColorRepresentation, vary = 0): BufferGeometry {
  const g = shape.index ? shape.toNonIndexed() : shape;
  if (g !== shape) shape.dispose();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  }
  const count = g.getAttribute('position').count;
  const data = new Float32Array(count * 3);
  color.set(paintColor);
  for (let i = 0; i < count; i += 3) {
    // The same shape always gets the same shades.
    const noise = Math.abs((Math.sin(i * 12.9898 + count * 4.1414) * 43758.5453) % 1);
    const k = 1 + vary * (noise * 2 - 1);
    for (let c = 0; c < 3; c++) {
      data[(i + c) * 3] = color.r * k;
      data[(i + c) * 3 + 1] = color.g * k;
      data[(i + c) * 3 + 2] = color.b * k;
    }
  }
  g.setAttribute('color', new BufferAttribute(data, 3));
  return g;
}

/** Joins painted shapes into one. The parts are used up. */
export function merge(parts: BufferGeometry[]): BufferGeometry {
  const joined = mergeGeometries(parts, false);
  if (!joined) throw new Error('shapes with different attributes cannot be merged; paint them first');
  for (const p of parts) p.dispose();
  return joined;
}

export const box = (
  width: number,
  height: number,
  depth: number,
  paintColor: ColorRepresentation,
  at: Place = {},
  vary = 0,
): BufferGeometry => paint(place(new BoxGeometry(width, height, depth), at), paintColor, vary);

export const tube = (
  top: number,
  bottom: number,
  height: number,
  sides: number,
  paintColor: ColorRepresentation,
  at: Place = {},
  vary = 0,
): BufferGeometry =>
  paint(place(new CylinderGeometry(top, bottom, height, sides), at), paintColor, vary);

export const cone = (
  radius: number,
  height: number,
  sides: number,
  paintColor: ColorRepresentation,
  at: Place = {},
  vary = 0,
): BufferGeometry => paint(place(new ConeGeometry(radius, height, sides), at), paintColor, vary);

/** A faceted ball. Detail 0 has 20 faces, 1 has 80, 2 has 320. */
export const lump = (
  radius: number,
  detail: number,
  paintColor: ColorRepresentation,
  at: Place = {},
  vary = 0,
): BufferGeometry =>
  paint(place(new IcosahedronGeometry(radius, detail), at), paintColor, vary);

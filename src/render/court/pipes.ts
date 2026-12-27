import type { ColorRepresentation } from 'three';
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { paint } from '../lowpoly.ts';

/** A steel pipe along a path, closed at both ends. */
export function pipe(
  path: Vector3[],
  radius: number,
  sides: number,
  paintColor: ColorRepresentation,
  vary = 0,
): BufferGeometry {
  const rings: Vector3[][] = [];
  const along = new Vector3();
  const up = new Vector3();
  path.forEach((p, i) => {
    along.subVectors(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]).normalize();
    if (i === 0) up.set(1, 0, 0).addScaledVector(along, -along.x);
    if (i === 0 && up.lengthSq() < 0.01) up.set(0, 1, 0).addScaledVector(along, -along.y);
    // Carry the same side along the bend, so the pipe does not twist.
    up.addScaledVector(along, -up.dot(along)).normalize();
    const side = new Vector3().crossVectors(along, up);
    rings.push(
      Array.from({ length: sides }, (_, k) => {
        const a = ((k + 0.5) / sides) * Math.PI * 2;
        return new Vector3().copy(p).addScaledVector(up, Math.cos(a) * radius).addScaledVector(side, Math.sin(a) * radius);
      }),
    );
  });
  const corners: number[] = [];
  const face = (...points: Vector3[]): void => {
    for (const p of points) corners.push(p.x, p.y, p.z);
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      face(rings[i][k], rings[i][n], rings[i + 1][n]);
      face(rings[i][k], rings[i + 1][n], rings[i + 1][k]);
    }
  }
  const last = rings.length - 1;
  for (let k = 0; k < sides; k++) {
    const n = (k + 1) % sides;
    face(path[0], rings[0][n], rings[0][k]);
    face(path[last], rings[last][k], rings[last][n]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
  g.computeVertexNormals();
  return paint(g, paintColor, vary);
}

/** A straight rod between two points. */
export const rod = (
  from: [number, number, number],
  to: [number, number, number],
  radius: number,
  sides: number,
  paintColor: ColorRepresentation,
  vary = 0,
): BufferGeometry => pipe([new Vector3(...from), new Vector3(...to)], radius, sides, paintColor, vary);

/** Points on a quarter turn from the end of one straight part to the start of the next. */
export function bend(from: Vector3, corner: Vector3, to: Vector3, steps: number): Vector3[] {
  const middle = new Vector3().addVectors(from, to).sub(corner);
  const toStart = new Vector3().subVectors(from, middle);
  const toEnd = new Vector3().subVectors(to, middle);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * (Math.PI / 2);
    return middle.clone().addScaledVector(toStart, Math.cos(a)).addScaledVector(toEnd, Math.sin(a));
  });
}

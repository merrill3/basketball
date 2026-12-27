import { BufferAttribute, BufferGeometry, Color, Mesh, MeshDepthMaterial, MeshLambertMaterial } from 'three';
import { HOOP } from '../../config.ts';
import { Rng } from '../../sim/rng.ts';
import { PALETTE } from '../palette.ts';
import { cutShape, scatter, triangulate } from './facets.ts';
import { PAINT_TOOLS } from './paint-shader.ts';

/** Corners the years have knocked off: across and up, in meters, from the lower left around. */
const CHIPS: readonly [number, number][] = [
  [0.03, 0.02],
  [0.085, 0.05],
  [0.018, 0.03],
  [0.05, 0.075],
];

/** The painted square: outer size, its lower line just under the ring. */
const SQUARE = { width: 0.59, height: 0.45, low: -0.05 };

/** Size of the flat facets. */
const FACET = 0.34;

/** How far behind itself the board casts its shadow, in meters. */
const SHADOW_BEHIND = 0.1;

const n = (v: number): string => v.toFixed(4);

/**
 * The backboard: old plywood with thick chalk paint. Its spots are measured
 * from the middle of the ring's bracket: x to the right, y up.
 */
export function board(): Mesh {
  const w = HOOP.boardHalfWidth;
  const low = HOOP.boardBottom - HOOP.rimHeight;
  const high = HOOP.boardTop - HOOP.rimHeight;
  const [c0, c1, c2, c3] = CHIPS;
  const outline: [number, number][] = [
    [-w + c0[0], low],
    [w - c1[0], low],
    [w, low + c1[1]],
    [w, high - c2[1]],
    [w - c2[0], high],
    [-w + c3[0], high],
    [-w, high - c3[1]],
    [-w, low + c0[1]],
  ];

  const rng = new Rng(4);
  const face = cutShape(
    triangulate(scatter(rng, { x0: -w, x1: w, y0: low, y1: high }, FACET), () => ({ kept: false })),
    outline,
    (t) => (t.kept = true),
  ).filter((t) => t.tag.kept);

  const position: number[] = [];
  const shade: number[] = [];
  const front: number[] = [];
  const corner = (x: number, y: number, z: number, light: number, isFront: number): void => {
    position.push(x, y, z);
    shade.push(light, light, light);
    front.push(isFront);
  };
  const t = HOOP.boardThickness;
  for (const f of face) {
    const light = 1 + rng.range(-0.045, 0.03);
    corner(f.ax, f.ay, 0, light, 1);
    corner(f.bx, f.by, 0, light, 1);
    corner(f.cx, f.cy, 0, light, 1);
    corner(f.ax, f.ay, -t, 0.8, 0);
    corner(f.cx, f.cy, -t, 0.8, 0);
    corner(f.bx, f.by, -t, 0.8, 0);
  }
  outline.forEach(([x0, y0], i) => {
    const [x1, y1] = outline[(i + 1) % outline.length];
    corner(x0, y0, -t, 1, 0);
    corner(x1, y1, -t, 1, 0);
    corner(x1, y1, 0, 1, 0);
    corner(x0, y0, -t, 1, 0);
    corner(x1, y1, 0, 1, 0);
    corner(x0, y0, 0, 1, 0);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(shade), 3));
  g.setAttribute('front', new BufferAttribute(new Float32Array(front), 1));
  g.computeVertexNormals();
  const mesh = new Mesh(g, boardMaterial(w, low, high));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.customDepthMaterial = shadowFromBehind();
  return mesh;
}

/** The board is thin and the lamp only grazes it. A shadow from a little farther back keeps it from speckling itself. */
function shadowFromBehind(): MeshDepthMaterial {
  const material = new MeshDepthMaterial();
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\ntransformed.z -= ${n(SHADOW_BEHIND)};`,
    );
  };
  return material;
}

function boardMaterial(w: number, low: number, high: number): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const colors = {
    boardPaint: { value: new Color(PALETTE.board) },
    markPaint: { value: new Color(PALETTE.boardMark) },
    wood: { value: new Color(PALETTE.wood) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, colors);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float front;\nvarying float vFront;\nvarying vec2 vSpot;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFront = front;\nvSpot = position.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying float vFront;\nvarying vec2 vSpot;\nuniform vec3 boardPaint;\nuniform vec3 markPaint;\nuniform vec3 wood;\n${PAINT_TOOLS}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        vec3 skin = wood;
        if (vFront > 0.5) {
          vec2 steps = fwidth(vSpot);
          float px = max(steps.x, steps.y);
          float x = abs(vSpot.x);
          float toEdge = min(${n(w)} - x, min(vSpot.y - ${n(low)}, ${n(high)} - vSpot.y));
          float middle = ${n(SQUARE.low + SQUARE.height / 2)};
          float toSquare = max(x - ${n(SQUARE.width / 2)}, abs(vSpot.y - middle) - ${n(SQUARE.height / 2)});
          float marks = max(stripe(toEdge - 0.05, 0.02, px), stripe(toSquare + 0.025, 0.025, px));

          // Paint is thick in the middle and comes off from the edges in: here and there, most at the corners.
          Flakes f = flakesAt(vSpot + 7.0, 0.07, px);
          float corner = smoothstep(0.34, 0.08, ${n(w)} - x + min(vSpot.y - ${n(low)}, ${n(high)} - vSpot.y));
          float rough = max(corner, scramble(floor(vSpot / 0.21 + 0.37)).x);
          float gone = mix(0.85 * rough * rough, 0.012, smoothstep(0.0, 0.05 + 0.07 * corner, toEdge));
          float bare = mix(step(f.here.z, gone), step(f.next.z, gone), f.share);
          float thin = mix(step(f.here.z, 0.2), step(f.next.z, 0.2), f.share);
          skin = mix(boardPaint, markPaint, marks * mix(0.92, 0.3, thin));
          skin = mix(skin, wood, bare * smoothstep(0.075, 0.02, px));
        }
        diffuseColor.rgb *= skin;
        `,
      );
  };
  return material;
}

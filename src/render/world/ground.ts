import type { BufferGeometry } from 'three';
import { BufferAttribute, BufferGeometry as Geometry, Color } from 'three';
import { Rng } from '../../sim/rng.ts';
import { box, merge } from '../lowpoly.ts';
import type { Faces, Spot as WallSpot } from './faces.ts';
import { DIRT, GREENS, lawnAt, OWN_LAWN } from './lawn.ts';

/** Top of the bare ground. The court lies a little higher. */
export const GROUND = -0.05;

type Spot = readonly [x: number, z: number];

const ROAD = 0x7a7671;
/** The cross street is the town's, and so are its colors: asphalt, pavement, and the gravel and the grass of the old road. */
const STREET = 0x8b857e;
const PAVING = 0xcbbfa8;
const GRAVEL = 0xe0d2ab;
const TUFTS = 0xaeab78;
const LAWN = OWN_LAWN;
/** Where the lawn gives up and turns into dirt. */
const LAWN_EDGE = 0xb0a469;
const GARDEN = 0x5f7038;
const CURB = 0xcac2b2;
const TRODDEN = 0xd2ba90;
const SAND = 0xcdb285;
/** Earth between the beds of the gardens, and what grows in them. */
const BEDS = [0xa58d62, 0x7d9148, 0x93895a, 0x6f8a44];

/** Lines of the ground grid: close together near the court, wide apart in the distance. */
const DEPTHS = [44, 26, 14, 6, -1, -8, -14, -20, -27, -35, -44, -54, -66, -80, -98, -122, -155, -205, -280, -380, -520];
const WIDTHS = [-420, -260, -170, -115, -82, -60, -45, -34, -26, -18, -11, -4, 4, 11, 18, 26, 34, 45, 60, 82, 115, 170, 260, 420];

const c = new Color();

/** A flat shape on the ground, `lift` above it. Corners run around it, either way. */
function patch(corners: readonly Spot[], lift: number, color: number, rng: Rng, vary = 0.04): BufferGeometry {
  const position: number[] = [];
  const colors: number[] = [];
  let area = 0;
  corners.forEach(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % corners.length];
    area += x * nz - nx * z;
  });
  const loop = area < 0 ? corners : [...corners].reverse();
  const mx = loop.reduce((s, p) => s + p[0], 0) / loop.length;
  const mz = loop.reduce((s, p) => s + p[1], 0) / loop.length;
  loop.forEach((p, i) => {
    const q = loop[(i + 1) % loop.length];
    c.set(color).multiplyScalar(1 + rng.range(-vary, vary));
    for (const [x, z] of [[mx, mz], p, q]) {
      position.push(x, GROUND + lift, z);
      colors.push(c.r, c.g, c.b);
    }
  });
  const g = new Geometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.computeVertexNormals();
  g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  return g;
}

/** Bare earth and thin grass in broad triangles, out to the haze. */
function earth(rng: Rng): BufferGeometry {
  const rows = DEPTHS.map((z, j) =>
    WIDTHS.map((x, i) => {
      const inner = i > 0 && i < WIDTHS.length - 1 && j > 0 && j < DEPTHS.length - 1;
      const dx = inner ? (WIDTHS[i + 1] - WIDTHS[i - 1]) * 0.17 : 0;
      const dz = inner ? (DEPTHS[j - 1] - DEPTHS[j + 1]) * 0.17 : 0;
      return [x + rng.range(-dx, dx), z + rng.range(-dz, dz)] as Spot;
    }),
  );
  const position: number[] = [];
  const colors: number[] = [];
  const dirt = new Color(DIRT);
  const grass = new Color(LAWN);
  const greens = GREENS.map((g) => new Color(g));
  const face = (a: Spot, b: Spot, d: Spot): void => {
    // Past here the town brings its own land.
    if ([a, b, d].every(([px, pz]) => Math.hypot(px, pz - 14) > 90)) return;
    const x = (a[0] + b[0] + d[0]) / 3;
    const z = (a[1] + b[1] + d[1]) / 3;
    const share = lawnAt(x, z, rng.next());
    c.lerpColors(greens[Math.floor(rng.next() * greens.length)], grass, share.own).lerp(dirt, share.dirt).multiplyScalar(1 + rng.range(-0.1, 0.1) * (0.3 + 0.7 * share.own));
    for (const p of [a, b, d]) {
      position.push(p[0], GROUND, p[1]);
      colors.push(c.r, c.g, c.b);
    }
  };
  for (let j = 0; j + 1 < rows.length; j++) {
    for (let i = 0; i + 1 < WIDTHS.length; i++) {
      const [a, b, d, e] = [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]];
      if ((i + j) % 2) {
        face(a, b, d);
        face(a, d, e);
      } else {
        face(a, b, e);
        face(b, d, e);
      }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.computeVertexNormals();
  g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  return g;
}

/** A footpath from spot to spot. */
function footpath(rng: Rng, color: number, half: number, ...spots: Spot[]): BufferGeometry[] {
  const sides = spots.map(([x, z], i) => {
    const [a, b] = [spots[Math.max(0, i - 1)], spots[Math.min(spots.length - 1, i + 1)]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) / half;
    const [dx, dz] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
    return [[x + dx, z + dz], [x - dx, z - dz]] as const;
  });
  return sides.slice(1).map(([a, b], i) => patch([sides[i][0], a, b, sides[i][1]], 0.031, color, rng, 0.01));
}

/** A row of curbstones from one spot to another, some of them sunk or missing. */
function curb(rng: Rng, from: Spot, to: Spot): BufferGeometry[] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const turn = Math.atan2(-(to[1] - from[1]), to[0] - from[0]);
  const stone = 2.4;
  const parts: BufferGeometry[] = [];
  for (let s = stone / 2; s < length; s += stone) {
    if (rng.chance(0.06)) continue;
    const k = s / length;
    parts.push(
      box(stone - 0.12, 0.24, 0.24, CURB, {
        x: from[0] + (to[0] - from[0]) * k,
        y: GROUND + 0.02 + rng.range(-0.03, 0.02),
        z: from[1] + (to[1] - from[1]) * k,
        ry: turn + rng.range(-0.02, 0.02),
      }, 0.08),
    );
  }
  return parts;
}

/** The light that a door or a kiosk throws on the asphalt in front of its wall: strongest at `right`, gone at the edge. */
export function lightPool(f: Faces, lamp: number, right: number, wide: number, deep: number, share: number): void {
  const pieces = 7;
  const rim = (i: number): WallSpot => {
    const a = (i / pieces) * Math.PI;
    return [right + Math.cos(a) * wide, 0.02, 0.05 + Math.sin(a) * deep];
  };
  for (let i = 0; i < pieces; i++) f.tri([right, 0.02, 0.05], rim(i + 1), rim(i), ROAD, { lamp, share: [share, 0, 0] });
}

/** A puddle from last night. It holds a piece of the evening sky, which `lamp` stands for. */
export function puddle(f: Faces, lamp: number, rng: Rng, x: number, z: number, wide: number, deep: number): void {
  const corners = 9;
  f.wall(x, 0, z);
  const rim = Array.from({ length: corners }, (_, i): WallSpot => {
    const a = (i / corners) * Math.PI * 2;
    const r = rng.range(0.72, 1.12);
    return [Math.cos(a) * wide * r, 0.01, Math.sin(a) * deep * r];
  });
  rim.forEach((p, i) => f.tri([0, 0.01, 0], rim[(i + 1) % corners], p, ROAD, { lamp, share: [0.8, 0.5, 0.5] }));
}

/** The yard's floor: lawns, drives, paths and curbs. */
export function buildGround(): BufferGeometry {
  const rng = new Rng(17);
  const parts = [
    earth(rng),
    // The lawn behind the hoop. Dark and even, so the ring stands out.
    patch([[-15.5, -13], [-11, -9.4], [-6.2, -11.8], [-1, -9.9], [3.4, -12], [8.2, -9.6], [12.6, -13.2], [13.2, -24], [12.6, -38], [9.6, -45.6], [6.4, -52], [-13, -55], [-19.6, -48], [-19.4, -34], [-16.4, -21]], 0.012, LAWN_EDGE, rng, 0.05),
    patch([[-13, -14.6], [-9.6, -12.4], [-5, -14.4], [0.6, -12.4], [5.6, -14.8], [9.4, -12.6], [11.4, -17], [12, -25], [11.2, -37], [8, -44.4], [4.6, -49.6], [-12.4, -52.6], [-18, -46], [-17.6, -35], [-14.4, -23]], 0.024, LAWN, rng, 0.05),
    // Drive along the left block, then across in front of the two tall ones.
    patch([[-25.6, 38], [-20.6, 38], [-20.6, -58], [-25.6, -58]], 0.03, ROAD, rng),
    patch([[-120, -58], [75, -58], [75, -66], [-120, -66]], 0.036, STREET, rng, 0.012),
    // Its pavement is open where the two drives, the long street and the old road come in.
    ...([[-62, -26.2, -55], [-20, 23.6, -55], [28.6, 62, -55], [-62, -45, -69], [-24, 17.2, -69], [24.8, 62, -69]] as const).map(([from, to, edge]) => patch([[from, edge], [to, edge], [to, edge < -62 ? -65.9 : -58.1], [from, edge < -62 ? -65.9 : -58.1]], 0.033, PAVING, rng, 0.02)),
    // The old road: two tracks of pale gravel, and grass between them.
    patch([[17.7, -65], [24.3, -65], [24.5, -73], [18, -73]], 0.034, GRAVEL, rng, 0.01),
    patch([[20.4, -65.8], [21.6, -65.8], [21.8, -73], [20.7, -73]], 0.04, TUFTS, rng, 0.01),
    // The lane behind the left block.
    patch([[-55.2, -58], [-50.8, -58], [-50.8, 42], [-55.2, 42]], 0.03, 0x99928a, rng, 0.02),
    // Forecourt of the kiosk, and on to the garages. Behind the camera it turns into the next street, and the old road goes on from its edge.
    patch([[13.4, 24.4], [14.2, 26.4], [16, 27.2], [20, 27.2], [24, 27.2], [28, 27.2], [28, 16], [28, -36], [14.4, -36], [13.4, -18], [13.4, 17]], 0.03, ROAD, rng),
    patch([[14.4, -36], [28, -36], [28, -47], [8.2, -47], [9.4, -41]], 0.03, ROAD, rng),
    patch([[24.2, -47], [28, -47], [28, -58], [24.2, -58]], 0.03, ROAD, rng),
    // The doors of the left block open onto the drive.
    patch([[-28, -17.4], [-25.5, -17.4], [-25.5, -22.4], [-28, -22.4]], 0.03, ROAD, rng),
    patch([[-28, -32.9], [-25.5, -32.9], [-25.5, -37.9], [-28, -37.9]], 0.03, ROAD, rng),
    // Front gardens under the windows of the right block.
    patch([[22.4, -23.4], [28, -23.4], [28, -34.8], [23, -34.8], [22.2, -29]], 0.05, GARDEN, rng, 0.06),
    patch([[23.4, -41.4], [28, -41.4], [28, -50], [24.4, -50]], 0.05, GARDEN, rng, 0.06),
    // Shortcuts that people have walked into the grass.
    patch([[-20.8, -23.5], [-20.8, -25], [-9.5, -9], [-7.6, -7.4], [-9.8, -7.4]], 0.045, TRODDEN, rng),
    patch([[14.4, -26.5], [14.2, -28.2], [2, -40], [-6, -58], [-8, -58], [0.4, -39]], 0.045, 0xa38c64, rng),
    // Past the painted wall: the vegetable gardens begin, and a path leads there from behind the house.
    patch([[46, -31], [68, -29], [69, -14], [47, -13]], 0.02, BEDS[0], rng, 0.02),
    ...[0, 1, 2, 3, 4].map((i) => patch([[46.8 + i * 4.3, -30.2 + i * 0.4], [50.2 + i * 4.3, -29.9 + i * 0.4], [50.6 + i * 4.3, -14.6], [47.4 + i * 4.3, -14.3]], 0.034, BEDS[1 + (i % 3)], rng, 0.03)),
    patch([[40, -35.6], [40, -37], [70.4, -33.6], [70, -32.2]], 0.03, TRODDEN, rng),
    // Sand under the climbing frame.
    patch([[-20, -28.6], [-17, -26.4], [-13.6, -26.9], [-12.8, -30], [-14.6, -33], [-18.4, -33.2], [-20.2, -31.4]], 0.05, SAND, rng),
    ...curb(rng, [-20.4, 6], [-20.4, -57.6]),
    ...curb(rng, [-25.8, -23], [-25.8, -32.4]),
    ...curb(rng, [-25.8, 2], [-25.8, -16.9]),
    ...curb(rng, [13.2, 8], [13.2, -17.6]),
    ...curb(rng, [13.2, -17.6], [14.2, -35.6]),
    ...curb(rng, [22.3, -23.2], [22.1, -29]),
    ...curb(rng, [22.1, -29], [22.9, -35]),
    ...curb(rng, [22.4, -23.2], [28, -23.2]),
    // The path behind the gardens: from the town's street to our drive, with the same sand on it all the way.
    ...footpath(rng, 0xdccb9c, 0.9, [86, -11.5], [77, -7.5], [69, -5.3], [60, -5], [51.5, -3.6], [45.5, 0.5], [41, 8], [37.4, 15], [35.4, 20.6]),
  ];
  return merge(parts);
}

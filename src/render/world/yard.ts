import type { BufferGeometry } from 'three';
import { Rng } from '../../sim/rng.ts';
import { merge } from '../lowpoly.ts';
import type { ExtraSpot } from '../crowd/extras.ts';
import { buildBetween } from './between.ts';
import { hatchback } from './car.ts';
import type { Faces } from './faces.ts';
import { puddle } from './ground.ts';
import type { Homes } from './homes.ts';
import type { Lamps } from './lamps.ts';
import { buildOldBlock } from './old-block.ts';
import { buildPipe } from './pipe.ts';
import { bench, carpetFrame, climbingFrame, flowerBed, swings } from './playground.ts';
import type { GarageRow } from './small-buildings.ts';
import { buildBooth, buildGarages, buildKiosk } from './small-buildings.ts';
import { bush, poplar, roundTree } from './trees.ts';
import { washing } from './washing.ts';

/**
 * Where everything stands. Two sight lines rule the plan. From the court, the
 * tall blocks must stay free down to the first floor, so between them and the
 * camera nothing is higher than 3 m. And the middle, behind the ring, stays
 * dark and empty: whatever is worth looking at stands to the sides.
 */
const POPLARS: readonly [x: number, z: number, height: number, whitewash?: boolean][] = [
  // Beside the gap between the tall blocks.
  [-19.5, -96, 18], [-17, -104, 20.5], [-14.6, -98, 17], [-12.6, -108, 19], [13.6, -92, 16], [16, -99, 18.5],
  // Behind the ends of the old blocks.
  [-41, -76, 17], [-38, -84, 20], [-37.4, -93, 18], [35.8, -80, 18], [39.6, -87, 21], [38.6, -96, 19],
  // Out in the open, past the painted wall.
  [61, -33, 16], [66, -42, 19], [73, -39, 17],
  // Close by, at the edges of the picture.
  [-19.4, -26.6, 18.5, true], [25, -31, 20, true], [25.6, -45, 18, true],
];
/** The dark row that the ring and the ball are seen against, and two in the field on the right. */
const LINDENS: readonly [x: number, z: number, height: number][] = [
  [-10, -78, 7], [-4.5, -80, 7.6], [1.5, -77, 7], [7, -81, 7.8], [12, -78, 6.8],
  [54, -40, 7.4], [84, -50, 8.6],
];

/** Front gardens under the ground-floor windows. */
const BUSHES: readonly [x: number, z: number, size: number][] = [
  [26.6, -25.4, 0.9], [26.8, -28.6, 0.75], [26.4, -32.8, 1], [26.7, -42.6, 0.8], [26.4, -47.6, 1],
  [-26.9, -11.6, 0.8], [-26.8, -14.8, 0.95], [-26.9, -25, 0.75], [-26.8, -28.8, 0.95], [-26.9, -41, 0.9],
];
const PUDDLES: readonly [x: number, z: number, wide: number, deep: number][] = [
  [-23, -28.4, 1.5, 1.9], [-22.3, -41, 1.1, 2.2], [17.2, -26.6, 2, 1.2], [20.4, -40.6, 2.2, 1.3],
];

export interface Yard {
  /** Things that stand still. */
  props: BufferGeometry;
  /** Things the wind moves. */
  loose: BufferGeometry;
  homes: Homes[];
  /** Places on the balconies for people who watch from home. */
  viewpoints: ExtraSpot[];
  garages: GarageRow;
}

export function buildYard(f: Faces, lamps: Lamps): Yard {
  const rng = new Rng(5);
  const blocks = [
    buildOldBlock(f, lamps, new Rng(8), { x: -28, near: -9, bays: 12, wall: 0xc9bcab, trim: 0xb9ad98, balconies: [1, 2, 5, 6, 9, 10], stairs: [3, 8], roof: 'flat' }),
    buildOldBlock(f, lamps, new Rng(13), { x: 28, near: -24, bays: 12, wall: 0xe3cda9, trim: 0xc6b598, balconies: [2, 5, 7, 10], stairs: [4, 9], roof: 'pitched', painted: true }),
  ];
  buildKiosk(f, lamps, 17.4, -19, -0.62);
  const sky = lamps.add(0xffffff);
  lamps.set(sky, 0.72);
  lamps.puddles = sky;
  for (const [x, z, wide, deep] of PUDDLES) puddle(f, sky, rng, x, z, wide, deep);

  const carpet = carpetFrame(-15.2, -21, 0.35);
  const swing = swings(-10.6, -33);
  const garages = buildGarages(new Rng(3), 8.6, -47, 5);
  const props = [
    garages.shape,
    buildBooth(-16.6, -43),
    buildPipe(new Rng(9), -50.5, -40, 26, { from: -27.6, to: -20.2, height: 4.5 }),
    climbingFrame(-16.6, -30, 2),
    swing.frame,
    flowerBed(rng, -11.4, -19.6, 2.1, 1.3),
    carpet.frame,
    hatchback(19.6, -32, 2.55),
    bench(-13.6, -25.5, 0.3),
  ];
  const loose = [
    ...POPLARS.map(([x, z, height, whitewash]) => poplar(rng, { x, z, height, whitewash })),
    ...LINDENS.map(([x, z, height]) => roundTree(rng, { x, z, height })),
    roundTree(rng, { x: -18.9, z: -18.4, height: 8, whitewash: true }, 14),
    ...BUSHES.map(([x, z, size]) => bush(rng, x, z, size)),
    ...blocks.flatMap((block) => block.lines.map(([from, to]) => washing(rng, from, to))),
    ...buildBetween(f, lamps, new Rng(61)),
    carpet.carpet,
    swing.seats,
  ];
  return { props: merge(props), loose: merge(loose), homes: blocks.map((block) => block.homes), viewpoints: blocks.flatMap((block) => block.viewpoints), garages: garages.row };
}

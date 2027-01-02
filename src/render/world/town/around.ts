import { MathUtils } from 'three';
import type { At, House, Patch, Street, Thing, TownPlan, Tree } from './plan.ts';
import { along, inside, lineOf, nearness, rounded, seenAt, WIDE } from './plan.ts';
import { block, BLUE, cottage, CREAM, GRAY, lane, nursery, OCHRE, patch, path, ROSE, round, RUST, s, SAGE, SAND, shops, soft, street, thing } from './words.ts';
import { r } from './sides.ts';

/**
 * The rest of the town: behind the court, and far out on both sides. In play no camera looks there (`tests/town.test.ts` checks it), so it
 * is drawn only while the camera comes down from the sky (`src/render/arrival.ts`). It follows the same rules as the part up the hill.
 *
 * The old road is why the town is here. It comes from a bridge over the river, and our yard was built around it: the drive beside the
 * court is a piece of it. Later came the boulevard, drawn wide along the valley, and the quarters between the two.
 */

/** The boulevard: two roads, and between them grass and a path under two rows of trees. */
const BOULEVARD: At[] = [[-540, 30], [-400, 62], [-290, 98], [-180, 124], [-60, 136], [60, 134], [160, 146], [240, 172], [300, 212], [360, 268], [430, 340], [480, 400]];
const RIVER: At[] = [[-540, 190], [-420, 210], [-330, 244], [-240, 256], [-150, 238], [-60, 232], [20, 254], [100, 294], [200, 318], [300, 352], [420, 420]];
/** The old road from our drive down to the bridge, and out of the town. */
const ROAD: At[] = [[21, 22], [21, 38], [20, 62], [12, 90], [8, 116], [10, 136], [6, 160], [-9, 184], [-5, 208], [-10, 240], [-26, 264], [-62, 286], [-96, 322], [-120, 380]];

const middle = along(rounded(BOULEVARD), 9);
/** A line beside another one, `off` meters to its right. */
const beside = (off: number, step = 1): At[] => middle.filter((_, i) => i % step === 0).map(({ at, way }): At => [at[0] - way[1] * off, at[1] + way[0] * off]);
const strip = (line: readonly At[], wide: number): At[] => {
  const points = along(rounded(line), 8, 0);
  const side = (k: number): At[] => points.map(({ at, way }): At => [at[0] - way[1] * wide * k, at[1] + way[0] * wide * k]);
  return [...side(-0.5), ...side(0.5).reverse()];
};

/** Small houses along a line, one every `gap` meters, each turned a little. Every one has its garden behind it. */
const homes = (line: At[], gap: number, off: number, from = gap / 2): House[] => along(line, gap, from).map(({ at, way }, i) => {
  const k = off + ((i * 7) % 3) - 1;
  const on = (((i * 3) % 5) - 2) * gap * 0.06;
  const c: At = [at[0] - way[1] * k + way[0] * on, at[1] + way[0] * k + way[1] * on];
  const bow = (((i * 5) % 4) - 1.5) * 0.09;
  const d: At = [way[0] - way[1] * bow, way[1] + way[0] * bow];
  const half = 4.2 + ((i * 5) % 7) * 0.42;
  return { ...cottage([c[0] - d[0] * half, c[1] - d[1] * half], [c[0] + d[0] * half, c[1] + d[1] * half], i % 4 === 2 ? 2 : 1, i + Math.round(Math.abs(c[0]))), deep: [8.5, 7.2, 10][(i * 2) % 3] };
});

const SOUTH: At[] = [[-174, 190], [-120, 188], [-60, 186], [-9, 184], [50, 190], [110, 204], [170, 226], [232, 246], [287, 217.5]];

const STREETS: Street[] = [
  street(beside(-12), { wide: 8.5, lamps: 30, trees: 20, cars: 24 }),
  street(beside(12), { wide: 8.5, lamps: 30, trees: 20, cars: 24 }),
  path(...beside(0, 2)),
  // From one of its roads to the other.
  ...[1, 12, 33, 66, 78, 89].map((i): Street => street([beside(-12)[i], beside(12)[i]], { wide: 7 })),
  street(SOUTH, { trees: 17, lamps: 32, cars: 28 }),
  { kind: 'path', line: ROAD, bends: true, wide: 6.5, over: true },
  // The two diagonal streets on the right go on as far as the boulevard and beyond.
  street([r(170, 150), r(250, 150), r(297, 150)], { trees: 15, cars: 18 }),
  street([r(330, 246), r(440, 246), r(560, 246)], { trees: 17 }),
  street([r(200, 150), r(200, 246), r(206, 330), r(190, 430)], { trees: 17, lamps: 32 }),
  // Our own yard: a lane past the doors of the house that closes it, and out to both sides.
  lane([21, 40], [-23, 40], [-52, 39]),
  lane([-52, 39], [-60, 70], [-62, 120]),
  lane([21, 74], [58, 76], [124, 74], [160, 72], r(160, 150)),
  lane([23, 24], [33, 25], [42, 36], [44, 75]),
  lane([44, 75], [46, 118]),
  // Lanes in the yards on the left.
  lane([-168, 66], [-128, 64], [-92, 66], [-60, 70]),
  // Between the boulevard and the river.
  lane([-300, 112], [-296, 150], [-262, 190], [-214, 204], [-178, 206]),
  lane([-120, 188], [-116, 214], [-60, 210], [-5, 208]),
  lane([50, 190], [57, 214], [40, 228], [14, 226], [-7, 221]),
  lane([110, 204], [96, 236], [108, 262], [138, 266]),
  // On the other bank.
  lane([-26, 264], [40, 282], [90, 322], [120, 380]),
  lane([-62, 286], [-130, 272], [-187, 276], [-262, 286], [-340, 276], [-440, 246], [-540, 226]),
  lane([-196, 330], [-280, 322], [-380, 312], [-480, 290]),
  // Past the park.
  lane([-338, 20], [-380, 24], [-430, 16], [-500, 22]),
  lane([-344, -40], [-390, -44], [-440, -40], [-500, -46]),
  lane(s(-190, 440), s(-200, 490), s(-170, 530), s(-110, 540)),
  // Far out on the right.
  lane([330, -426], [340, -470], [330, -540]),
  // Short cuts that people take.
  path([-60, 66], [-62, 48], [-54, 30]), path([6, 62], [-14, 74], [-26, 92], [-27, 104]), path([-80, 70], [-86, 40]),
  path([-60, 149], [-66, 168], [-60, 186]), path([60, 148], [78, 170], [110, 204]), path([-150, 224], [-132, 210], [-120, 188]), path([-222, 203], [-208, 224], [-180, 227], [-150, 224], [-60, 217], [-30, 221], [-7.5, 226]),
];

const HOUSES: House[] = [
  // It closes our own yard. Its doors look at the court.
  block(5, CREAM, [-44, 53], [6, 53]),
  // Left of it, below the yard with the kindergarten.
  block(5, BLUE, [-146, 26], [-146, 50], [-106, 50]),
  block(9, GRAY, [-78, 36], [-76, 58]),
  // Along the boulevard, shops below.
  shops(9, CREAM, [-150, 102], [-104, 109], [-76, 111]),
  shops(5, OCHRE, [-41, 84], [-41, 111], [-6, 111]),
  shops(5, SAND, [25, 107], [35, 107]),
  // The covered market, with its own square.
  { line: [[62, 100], [110, 102]], floors: 2, wall: SAGE, deep: 30 },
  // Right of our yard: a house on three sides of its garden.
  block(5, RUST, [58, 8], [58, 58], [116, 58], [116, 34]),
  block(9, BLUE, [134, 88], [156, 92]), block(9, BLUE, [132, 112], [154, 116]),
  block(5, SAGE, [78, 30], [98, 30]),
  // The quarter between the two diagonal streets goes on.
  block(5, CREAM, r(112, 168), r(112, 228), r(146, 228)), block(5, ROSE, r(184, 196), r(184, 168), r(138, 168)),
  ...nursery(r(150, 198), 58, SAND),
  block(5, SAND, r(216, 168), r(216, 226), r(266, 226)), block(9, GRAY, r(250, 170), r(250, 192)), block(9, GRAY, r(286, 170), r(286, 192)), block(5, SAGE, r(302, 226), r(330, 226)),
  // And on both sides of them.
  block(5, BLUE, r(92, 128), r(126, 128)), block(5, CREAM, r(188, 128), r(222, 128)),
  block(5, ROSE, r(124, 266), r(124, 320), r(176, 320)), block(5, SAND, r(186, 266), r(150, 266)), block(5, CREAM, r(224, 268), r(224, 318)), block(9, BLUE, r(262, 270), r(262, 294)), block(9, BLUE, r(296, 290), r(296, 314)),
  block(5, ROSE, r(128, 348), r(176, 348), r(176, 400)),
  // The quarter below the boulevard.
  shops(5, ROSE, [-286, 130], [-238, 142], [-236, 168]), block(5, BLUE, [-206, 148], [-198, 184], [-232, 190]), block(9, CREAM, [-158, 156], [-128, 160]), block(5, SAND, [-100, 158], [-76, 160]), block(5, SAGE, [-150, 204], [-136, 204]),
  shops(5, CREAM, [84, 160], [136, 168]), block(5, OCHRE, [64, 168], [64, 184]), block(5, BLUE, [128, 192], [160, 204], [174, 180]), shops(5, SAND, [196, 184], [238, 200], [228, 226]),
  // The boiler house and its halls.
  { line: [[146, 252], [186, 262]], floors: 2, wall: RUST, deep: 20 }, { line: [[206, 262], [246, 274]], floors: 2, wall: GRAY, deep: 24 }, { line: [[156, 283], [186, 289]], floors: 1, wall: GRAY, deep: 11 },
  // Small houses at the river: along the old road before the bridge and behind it.
  cottage([-26, 166], [-15, 169], 1, 3), cottage([-38, 198], [-27, 197], 1, 1), cottage([20, 166], [31, 168], 2, 2), cottage([8, 198], [19, 199], 1, 5), cottage([34, 204], [44, 207], 1, 6), cottage([60, 240], [68, 247], 1, 9), cottage([76, 222], [84, 230], 1, 7), cottage([78, 246], [84, 256], 2, 2),
  // Where the boulevard comes in.
  block(5, ROSE, [-376, 118], [-338, 128], [-332, 158]), block(5, CREAM, [-386, 168], [-350, 184]), ...nursery([-262, 216], -12, SAND),
  // Up the hill on the right.
  block(5, OCHRE, [222, -362], [222, -330], [196, -322]),
];

/** Rows of small houses, each settled where a road, a river or an older house left room. */
const DOWN_BY_THE_RIVER = rounded([[-26, 264], [40, 282], [90, 322], [120, 380]]);
const BANK = rounded([[-62, 286], [-130, 272], [-187, 276], [-262, 286], [-340, 276], [-440, 246]]);
const PAST_THE_PARK: At[][] = [[[-338, 20], [-380, 24], [-430, 16]], [[-344, -40], [-390, -44], [-440, -40]]];
const ROWS: House[] = [
  ...homes(DOWN_BY_THE_RIVER, 23, 14, 18), ...homes(DOWN_BY_THE_RIVER, 21, -13), ...homes(BANK, 22, 14, 14),
  ...homes(rounded([[-196, 330], [-280, 322], [-380, 312], [-480, 290]]), 22, -14, 20), ...homes(rounded([[-196, 330], [-280, 322], [-380, 312]]), 24, 14, 16),
  // Past the park.
  ...PAST_THE_PARK.flatMap((line) => [...homes(line, 21, -14, 26), ...homes(line, 22, 14, 24)]),
  // Up on the left, and up on the right.
  ...homes([s(-190, 440), s(-200, 490), s(-170, 530), s(-110, 540)], 21, 14, 22), ...homes([s(-190, 440), s(-200, 490), s(-170, 530)], 22, -14, 24), ...homes([s(-205, 441), s(-290, 457), s(-360, 474)], 22, -15, 16),
  ...homes([[262, -430], [268, -396]], 21, 14, 18), ...homes([[262, -430], [268, -400]], 23, -14, 22), ...homes([[278, -428], [330, -426], [400, -412]], 21, -15, 12), ...homes([[262, -430], [330, -426], [400, -412]], 22, 15, 34),
];

const PATCHES: Patch[] = [
  patch('grass', ...strip(BOULEVARD, 15)),
  patch('water', ...strip(RIVER, 17)),
  patch('paving', [34, 78], [126, 80], [126, 122], [38, 120]),
  patch('paving', [136, 238], [258, 252], [252, 292], [142, 296]),
  // Gardens: behind the small houses, and some far from any house, each with its shed.
  patch('plots', [-44, 172], [-14, 176], [-16, 196], [-46, 194]), patch('plots', [16, 174], [44, 176], [44, 196], [14, 192]),
  patch('plots', [-20, 284], [40, 300], [70, 330], [40, 380], [-60, 380], [-80, 320]), patch('plots', [110, 322], [200, 340], [200, 400], [140, 400]),
  patch('plots', [-420, 30], [-350, 40], [-342, 76], [-420, 50]), patch('plots', [-430, -32], [-352, -32], [-350, 2], [-430, 2]), patch('plots', [-460, -90], [-352, -62], [-354, -56], [-460, -60]),
  patch('plots', [-420, 262], [-340, 288], [-340, 302], [-430, 288]), patch('plots', [-320, 292], [-204, 290], [-204, 318], [-320, 312]),
  patch('plots', [-346, 192], [-300, 198], [-300, 222], [-346, 214]),
  patch('plots', s(-210, 462), s(-290, 474), s(-290, 530), s(-216, 520)),
  patch('wood', ...soft([-490, -390], [-410, -400], [-390, -440], [-400, -540], [-490, -540])),
  patch('wood', ...soft([240, 300], [300, 290], [360, 320], [400, 400], [240, 400])),
  patch('meadow', ...soft([-170, 250], [-70, 244], [-34, 262], [-70, 276], [-140, 262])), patch('meadow', ...soft([320, 120], [380, 170], [430, 230], [470, 160], [400, 60])),
  patch('grass', ...soft([-20, 62], [10, 62], [10, 80], [-16, 100], [-30, 96], [-32, 70])),
];

const THINGS: Thing[] = [
  // In our own yard, behind the camera.
  { ...thing('playground', [-4, 28.5], 0), flat: true },
  thing('parking', [-38, 30], 90, { long: 12, flat: true }),
  thing('garages', [-141, 82], 4, { long: 22 }), thing('garages', [-84, 84], 90, { long: 20 }),
  { ...thing('playground', [-96, 34], 0), flat: true }, { ...thing('playground', [86, 46], 0), flat: true }, thing('parking', [98, 14], 0, { long: 24, flat: true }),
  thing('court', [-109, 80], 4, { color: 0x4f7f78, flat: true }),
  thing('parking', [94, 76], 0, { long: 52, flat: true }),
  { ...thing('playground', r(156, 222), 58), flat: true }, { ...thing('playground', r(244, 206), 58), flat: true }, { ...thing('playground', r(150, 296), 58), flat: true },
  thing('court', r(276, 210), 148, { color: 0x6f5f86, flat: true }),
  { ...thing('playground', [-218, 168], 10), flat: true }, { ...thing('playground', [150, 184], 20), flat: true },
  thing('garages', r(236, 348), 58, { long: 40 }), thing('garages', r(236, 360), 58, { long: 40 }),
  thing('chimney', [197, 276], 0, { long: 38 }),
];

/** Trees under which people walk along the boulevard, and along the water. */
const TREES: Tree[] = [
  // An orchard on the slope right of our right block: two rows, by eye.
  round(45, 3, 2.6), round(54, 0.5, 2.9), round(63, -1.5, 2.4), round(72.5, -5, 2.8), round(81, -7, 2.5), round(48, 11, 2.7), round(57, 6.5, 2.5), round(66, 4.5, 2.9), round(84, 1, 2.7),

  ...[-4.6, 4.6].flatMap((off) => beside(off).map(([x, z], i) => round(x, z, 2.5 + ((i * 7) % 4) * 0.3))).filter((_, i) => i % 11 !== 5),
  ...[-12.5, 12.5].flatMap((off) => along(rounded(RIVER), 15, off > 0 ? 4 : 10).map(({ at, way }, i) => round(at[0] - way[1] * off, at[1] + way[0] * off, 2.6 + ((i * 5) % 4) * 0.5))).filter((_, i) => i % 5 !== 2),
  // In our own yard: lindens behind the camera, and poplars along the drive.
  round(-14, 22, 2.6), round(-17, 30, 3), round(6, 23, 2.8), round(8, 33, 2.5), round(-32, 22, 3.2), round(-46, 26, 3), round(-50, 2, 3.2), round(-47, -28, 3),
  ...([[-46, -15, 2.6], [-44, -24, 2.2], [-47, -39, 2.8], [-43, -47, 2.3], [-44, 3, 2.5], [-40, 11, 2.9], [46.5, 20, 2.2], [78, -14, 2.5], [88, 8, 2.8], [96, 2, 2.3], [70, 13, 2.2]] as const).map(([x, z, size]): Tree => ({ at: [x, z], size, flat: true })),
  ...[[31.6, 3], [31.6, 10], [31.6, 17], [-34, 2], [-34, 12]].map(([x, z]): Tree => ({ at: [x, z], size: 15, poplar: true })),
];

const half = (q: Street): number => (q.wide ?? WIDE[q.kind]) / 2;
const apart = (a: At, b: At): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const middleOf = (h: House): At => [(h.line[0][0] + h.line[h.line.length - 1][0]) / 2, (h.line[0][1] + h.line[h.line.length - 1][1]) / 2];

/** The whole town around the court. It begins with everything in `seen`, in the same order. */
export const wholeTown = (seen: TownPlan): TownPlan => {
  const streets = [...seen.streets, ...STREETS];
  const ways = streets.map((q) => ({ off: half(q), row: along(lineOf(q), 3, 0) }));
  const water = PATCHES.filter((q) => q.what === 'water');
  const open = (q: At, room: number): boolean => !ways.some(({ off, row }) => nearness(row, q, 3, off + room) < off + room) && !water.some(({ ring }) => inside(ring, q) || ring.some((p) => apart(p, q) < room));
  const houses = [...seen.houses, ...HOUSES];
  const walls = houses.map((h) => along(h.line, 3, 0));
  for (const h of ROWS) {
    const at = middleOf(h);
    if (walls.some((row) => nearness(row, at, 3, 18) < 18) || !open(at, 8.5)) continue;
    houses.push(h);
    walls.push(along(h.line, 3, 0));
  }
  return {
    ...seen,
    // The hill is only in front of the camera. It runs out at both sides, and the valley with the river lies level.
    hill: (x, z) => { const { turn } = seenAt(x, z); return Math.abs(turn) > 96 ? 0 : seen.hill(x, z) * (1 - MathUtils.smoothstep(Math.abs(turn), 82, 96)); },
    streets,
    houses,
    patches: [...PATCHES, ...seen.patches],
    things: [...seen.things, ...THINGS],
    trees: [...seen.trees, ...TREES.filter(({ at, poplar }) => poplar || open(at, 1.2))],
  };
};

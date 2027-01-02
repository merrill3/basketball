import type { Shapes } from './build.ts';
import { KIND } from './build.ts';
import { cinema } from './cinema.ts';
import type { At, TownPlan, Tree } from './plan.ts';
import { along, frame, rounded, seenAt, slope } from './plan.ts';
import { BLUE, block, cottage, CREAM, GRAY, lane, low, OCHRE, old, OLD_TILE, oval, patch, path, ROSE, round, RUST, s, SAGE, SAND, shops, soft, street, thing, TILE, TURN } from './words.ts';

/**
 * Two ways up. Both leave our cross street and both end at the cinema. The long street was drawn with a ruler. The old road was
 * there before it: it goes out between the two towers, around the school, winds up over the meadow, and runs along the crest.
 */

/** Right of the short street behind the red tower, and up along it. */
const u = frame([0, 14], 22.5);

/** A shallow valley for the long street, and a fuller hill behind the hoop for the village and the meadow. */
const rising = slope((turn) => 0.081 + 0.019 * Math.exp(-((turn / 14) ** 2)) - 0.016 * Math.exp(-(((turn + 20) / 8) ** 2)));
/** Past its crest the hill falls away again, so that the sky begins low over the meadow. Where the court does not see it any more, it gets gentle. */
const CREST = 436;
const HIDDEN = 109;
const fall = (past: number): number => (past < HIDDEN ? 0.0026 * Math.max(0, past) ** 2 : 0.0026 * HIDDEN * (HIDDEN + 140 * (1 - Math.exp((HIDDEN - past) / 70))));
const hill = (x: number, z: number): number => rising(x, z) - fall(seenAt(x, z).away - CREST);

/** The old road, from our cross street to the place before the cinema. Its two bends on the meadow are what the court sees of it. */
const OLD: At[] = [
  [21, -60], [21.3, -92], [18, -124], [20, -150], [34, -169], [48, -188], [57, -212], [60, -238], [57, -266], [51, -288],
  [44, -305], [27, -320], [6, -331], [-1, -345], [8, -358], [26, -366], [34, -378], [27, -392], [7, -402], [-14, -411], [-36, -420], [-56, -421],
  [-76, -415], [-97, -416], [-124, -407], s(0, 434),
];
/** And the way from it through the upper half of the village, back to it. */
const ABOVE: At[] = [[0, -339], [-21, -351], [-45, -362], [-60, -379], [-61, -398], [-76, -415]];
/** The little lane through the lower half of the village. */
const DOWN: At[] = [[-34, -279], [-40, -299], [-34, -319], [-40, -341], [-46, -361]];
/** Meters between two lamps on the old road. Over the meadow, right behind the hoop, there are none. */
const LAMPS = 15;
const DARK = 3;

/**
 * The village. Nobody measured anything here; every house looks at the road or the lane it stands on. None stands straight behind
 * another as the court sees them, or their roofs would pile up.
 */
const COTTAGES: [from: At, to: At, floors: number][] = [
  // Along the little lane.
  [[-57, -299], [-46, -301], 1], [[-27, -300], [-17, -303], 1], [[-64, -321], [-52, -322], 2], [[-17.5, -322], [-6.5, -324], 1], [[-60, -343], [-49, -346], 1], [[-33, -338], [-22, -336], 1],
  // On the old road, above and below.
  [[-25.5, -366], [-14.5, -363], 1], [[-47, -383], [-40, -374], 1], [[-80, -357], [-69, -353], 1], [[-87, -390], [-76, -387], 2],
  [[-15.5, -385], [-4.5, -386], 1], [[-53.5, -400], [-42.5, -402], 1], [[-36, -406], [-25, -408], 1], [[-103, -403], [-92, -405], 1],
  // Where it comes up on the right.
  [[46, -327], [55, -319], 1], [[19, -345], [30, -340], 1],
];
const cottages = COTTAGES.map(([from, to, floors], i) => cottage(from, to, floors, i));

/** The school, and its running track behind it. */
const c = frame([10, -208], -3);
const TRACK: At = [9, -260];

/**
 * Hedges where the old road winds over the meadow, always on the side away from the court. A road that lies across our view is thinner
 * than a line; the dark hedge behind it is what makes it show.
 */
const HEDGES: At[][] = [[[41, -311], [26, -324.5], [6, -336]], [[-5.5, -347], [3, -361], [14, -367.5], [25, -371]], [[22, -399], [6, -406.5], [-8, -412.5]]];
function hedges(x: Shapes): void {
  for (const line of HEDGES) {
    const points = along(rounded(line), 6, 0).map(({ at }) => at);
    // Low at both ends, and nowhere cut with a ruler.
    const tall = points.map((_, i) => (i === 0 || i === points.length - 1 ? 0.5 : 1.3 + 0.25 * ((i * 5) % 3)));
    points.slice(1).forEach((end, i) => {
      const [j, k] = end[0] > points[i][0] ? [i, i + 1] : [i + 1, i];
      const [p, q] = [points[j], points[k]];
      const [f0, f1] = [hill(...p), hill(...q)];
      x.quad([p[0], f0 - 0.3, p[1]], [q[0], f1 - 0.3, q[1]], [q[0], f1 + tall[k], q[1]], [p[0], f0 + tall[j], p[1]], 0x72904a);
    });
  }
}

/** The old road's lamps hang lower than others, and there is no post one could see from the court. */
function lamps(x: Shapes): void {
  [OLD, ABOVE].flatMap((line) => along(rounded(line), LAMPS)).forEach(({ at, way }, i) => {
    const { turn, away } = seenAt(...at);
    if (Math.abs(turn) < DARK || away < 180) return;
    const off = i % 2 ? 4.4 : -4.4;
    const [px, pz] = [at[0] - way[1] * off, at[1] + way[0] * off + 0.3];
    const y = hill(px, pz) + 4.5;
    const k = 0.2 + 0.0019 * away;
    x.quad([px - k, y, pz], [px + k, y, pz], [px + k * 0.7, y + k * 1.3, pz], [px - k * 0.7, y + k * 1.3, pz], 0xb9b4a6, 1, 0, 0, 0, 0, KIND.glow);
  });
}

export const twoWays: TownPlan = {
  hill,
  streets: [
    // Our own cross street goes on: to the left out of the town, to the right as far as the next street.
    street([[-50, -62], [-112, -62], [-170, -68], [-240, -86], [-330, -98]], { trees: 19, lamps: 34 }),
    street([[50, -62], [90, -62], [129, -62]], { trees: 19, lamps: 34, cars: 26 }),
    street([[-50, -62], [50, -62]]),
    // The long street in three parts: poplars below, the market halfway, low round trees above.
    { kind: 'avenue', line: [s(0, 84), s(0, 290)], lamps: 24, trees: 15, poplars: true, cars: 19 },
    { kind: 'avenue', line: [s(0, 290), s(0, 342)], lamps: 13 },
    { kind: 'avenue', line: [s(0, 342), s(0, 434)], lamps: 24, trees: 14, cars: 19 },
    // The lower street: out of the long one at a right angle, then it gives in to the hill.
    street([s(0, 190), [-38, -175], [8, -184], [56, -184], [104, -190], [150, -209.7]], { lamps: 32, cars: 26, trees: 17 }),
    street([s(0, 190), s(-45, 192), s(-98, 206), s(-150, 236), [-330, -140]], { lamps: 32, trees: 18 }),
    // The middle street: straight for as long as the ruler was long.
    street([s(0, 285), s(36, 285), s(75, 285)], { lamps: 34, trees: 17 }),
    // No trees where one looks over it at the old road.
    street([s(75, 285), s(140, 287), [72, -303], u(0, 304)], { lamps: 34, cars: 30 }),
    street([s(0, 285), s(-50, 285), s(-112, 302), s(-190, 330)], { lamps: 34, trees: 18 }),
    // The upper street ends where the old road was before it.
    street([s(0, 385), s(30, 386), s(58, 389), [-62.8, -376.8]], { lamps: 34, trees: 17 }),
    street([s(0, 385), s(-56, 390), s(-122, 418), s(-190, 440)], { lamps: 34, trees: 18 }),
    // In front of the cinema.
    street([s(0, 438), s(-66, 434), s(-122, 418)], { wide: 7 }),
    // The short street behind the red tower, and out of the town over the hill.
    { kind: 'street', line: [[90, -124.8], [84, -152], u(0, 214), u(0, 260), u(0, 304)], lamps: 22, cars: 15, trees: 15 },
    street([u(0, 304), [124, -300], [119, -340], [126, -384], [150, -412], [196, -424], [262, -430]], { wide: 7, trees: 20 }),

    // Past what the court can see they only go on, so that no street ends in the grass.
    street([[-330, -98], [-480, -112]]), street([[-330, -140], [-480, -170]]), street([s(-190, 330), s(-360, 372)]), street([s(-190, 440), s(-360, 474)]), { ...street([[262, -430], [330, -426], [480, -396]]), wide: 7 },

    // The old road lies over everything that came later.
    { kind: 'path', line: OLD, bends: true, wide: 6.5, over: true },
    { kind: 'path', line: ABOVE, bends: true, wide: 4.5, over: true },
    { ...lane(...DOWN), wide: 4 },

    // Behind the towers: to their doors, and to the cars between them.
    lane([20, -147], [0, -147], [-37, -150], [-38, -175]),
    lane([-6, -147], [-6, -158]),
    path([19, -131], [29, -131]),
    path([-37, -149], [-37, -137]),
    // Lanes to the doors.
    lane([-104, -62], s(-68, 118), s(-71, 160), s(-66, 196)),
    lane(s(-69, 147), s(-40, 147)),
    lane(s(-98, 206), s(-122, 250), s(-124, 306), s(-108, 360), s(-122, 418)),
    { ...lane(s(75, 285), [-33, -262], [-32, -235], [-37, -205], [-38, -175]), trees: 14 },
    lane([-32, -228], s(40, 238), s(37, 214), s(34, 190)),
    lane(s(-66, 196), s(-70, 232), s(-65, 262), s(-65, 289)),
    lane(s(-58, 286), s(-60, 332), s(-58, 362), s(-52, 389)),
    lane(s(-60, 332), s(-76, 340)),
    lane(s(40, 387), s(44, 412), s(47, 437)),
    // Into the yard with the gardens, and into the one with the old tree.
    lane([67, -303], [71, -314], [71, -323]),
    path([71, -323], [69, -340], [68, -370]),
    lane([121, -284], [136, -279], [148, -268]),
    lane([126, -384], [146, -368], [164, -340]),
    path([-52, -421], [-54, -434]),
    path(s(-26, 458), s(26, 458)),
    path([112, -62], [113, -44], [106, -30], [92, -14], [70, -5], [50, -4.5], [42, 6], [34, 25]),
    // Over the grass in front of the two towers, and around the little pitch there.
    path([-15, -67], [-24, -102], [-25.5, -128], [-28, -147]),
    path([19.5, -94], [2, -103], [-14, -115], [-25.5, -128]),
    path([20, -113], [36, -117], [58, -111], [68.5, -103]),
    path([50, -67], [61, -84], [63, -98], [58, -111]),
    path([8, -184], [10, -197]),
    // Footpaths: from the school up to the old road, and from its last bend over the crest and from yard to yard.
    path([28, -229], [36, -241], [57, -248]),
    path([12, -275], [14, -302], [12, -328]),
    path([30, -388], [44, -400], [52, -420], [46, -450], [30, -500]),
    path([44, -400], [62, -401], [90, -398], [126, -384]),
    path([148, -268], [140, -288], [146, -306], [160, -300], [158, -280], [148, -268]),
  ],
  houses: [
    // Where the long street begins: around one yard.
    shops(5, CREAM, s(-20, 108), s(-20, 166), s(-58, 166)),
    block(5, SAGE, s(-93, 128), s(-98, 148), s(-88, 174)),
    // Across from the school: a long house around its yard, its shops on the long street.
    shops(5, SAND, s(20, 206), s(20, 267), s(54, 267)),
    { line: [c(-26, 0), c(26, 0)], floors: 1, wall: SAGE, deep: 13 },
    low(SAGE, 12, c(-20, 6), c(-20, 21)),
    low(SAGE, 14, c(16, 6), c(16, 19)),
    block(5, ROSE, [71, -206], [86, -241], [82, -270]),
    // Left of the long street.
    shops(5, ROSE, s(-20, 206), s(-20, 267), s(-52, 267)),
    block(5, CREAM, s(-98, 226), s(-102, 252), s(-92, 272)),
    // Around the market.
    shops(5, ROSE, s(42, 300), s(42, 344), s(19, 344), s(19, 372)),
    shops(5, CREAM, s(-42, 300), s(-42, 346), s(-19, 346), s(-19, 372)),
    block(9, GRAY, s(-94, 318), s(-90, 362), s(-72, 365)),
    ...cottages,
    // The long house on the crest winds with its lane, and leaves the sky open behind the hoop.
    { line: [[-82, -437], [-62, -442], [-42, -441], [-25, -435]], floors: 5, wall: CREAM },
    // A house like an open book around its gardens.
    { line: [[42, -350], [68, -381], [102, -351]], floors: 5, wall: RUST, end: CREAM },
    // A horseshoe around the oldest tree in town.
    { line: [[132, -332], [156, -326], [173, -306], [177, -276], [168, -246]], floors: 5, wall: OCHRE, end: RUST },
    // Up by the cinema, all low.
    old(3, ROSE, TILE, s(18, 400), s(18, 424)),
    old(3, SAND, OLD_TILE, s(-18, 400), s(-18, 424)),
    old(3, CREAM, TILE, s(-60, 411), s(-82, 415)),
    // Farther out.
    block(5, BLUE, [120, -222], [143, -231]),
    block(9, SAGE, [176, -352], [180, -380], [204, -388]),
    block(9, GRAY, [-106, -452], [-88, -466], [-66, -464]),
  ],
  patches: [
    // The market, and the place before the cinema.
    patch('paving', s(-36, 293), s(36, 293), s(36, 338), s(-36, 338)),
    patch('paving', s(-26, 440), s(26, 440), s(26, 452), s(-26, 452)),
    patch('grass', ...oval(s(-24, 316), TURN + 90, 15, 7)),
    // The open meadow right behind the hoop, up to the sky.
    patch('meadow', ...soft([-10, -288], [14, -299], [36, -314], [40, -332], [30, -350], [44, -372], [60, -388], [64, -412], [56, -440], [34, -466], [4, -476], [-22, -462], [-34, -440], [-22, -424], [-4, -412], [0, -386], [-5, -356], [0, -322])),
    // The running track: sand around grass.
    patch('sand', ...oval(TRACK, -10, 33, 15)),
    patch('grass', ...oval(TRACK, -10, 28.5, 10.5)),
    patch('paving', c(-28, -12), c(30, -12), c(30, -7), c(-28, -7)),
    // Gardens: between the cottages, and in the arms of the open book.
    patch('plots', [-66, -304], [-48, -306], [-47, -338], [-68, -338]),
    patch('plots', [-30, -305], [-13, -308], [-11, -333], [-30, -335]),
    patch('plots', [-53, -384], [-13, -368], [-12, -403], [-53, -411]),
    patch('plots', [48, -342], [97, -342], [95, -348], [68, -371], [48, -349]),
    // Past the painted wall.
    patch('plots', [70, -44], [104, -46], [106, -16], [72, -14]),
    patch('wood', s(-100, 470), s(-34, 474), s(36, 474), [-112, -474], [-60, -478], s(40, 540), s(-90, 528)),
  ],
  things: [
    thing('stalls', s(21, 316), TURN + 90, { long: 38 }),
    thing('stop', s(-9.5, 226), TURN),
    thing('playground', s(46, 250), TURN, { flat: true }),
    thing('court', s(-46, 236), TURN, { color: 0x6f5f86, flat: true }),
    thing('playground', s(-82, 250), TURN, { flat: true }),
    thing('parking', s(-52, 139), TURN + 180, { long: 20, flat: true }),
    thing('playground', s(-74, 350), TURN, { flat: true }),
    thing('parking', [-6, -164], 0, { long: 34 }),
    thing('garages', [85, -323], -18, { long: 20 }),
    thing('playground', [147, -309], 30, { flat: true }),
    thing('parking', [150, -258], 70, { long: 18, flat: true }),
    thing('watertower', [140, -356], 0, { long: 27 }),
    thing('parking', [166.5, -336], 147, { long: 11, flat: true }),
    thing('playground', [51, -102], 12, { flat: true, sort: 1 }),
  ],
  trees: [
    // Around the market.
    ...[-32, 33].flatMap((r) => [300, 314, 328].map((a) => ({ at: s(r, a), size: 2.6 }))),
    // In the yards.
    round(-41, -240, 3.2), round(-45, -200, 3), { at: [148, -289], size: 6.5, tall: 16 },
    // Beside the cinema.
    ...[-40, -31, 30, 38, 47].map((r, i): Tree => ({ at: s(r, 464 + (i % 2) * 7), size: 4 + (i % 3) * 0.5 })),
    // Old ones in the village.
    round(-52, -310, 3), round(-29, -311, 2.8), round(-50, -332, 3), round(-68, -350, 3.2), round(-32, -377, 3), round(-46, -391, 2.8), round(-34, -393, 3.2), round(-67, -384, 2.8), round(-66, -428, 3.4), round(-17, -401, 3.2), round(-10, -334, 2.6),
    // Single ones on the meadow, and a few against the sky.
    round(25, -372, 3.8), round(31, -378, 3),
    // Two groves on the crest, and between them the sky comes down to the grass.
    ...([[24, -423, 3.4], [35, -424, 5.2], [46, -423, 3.6], [-13, -426, 3], [-24, -426, 3.6]] as const).map(([x, z, size]): Tree => ({ at: [x, z], size, tall: size * 1.75 })),
    ...([[28.5, -427, 13], [41, -428, 10.5], [-18, -428, 12]] as const).map(([x, z, size]): Tree => ({ at: [x, z], size, poplar: true })),
    round(104, -430, 4.4), round(80, -424, 4),
    // Where the old road comes up.
    // In front of the towers, where the garages hide their stems.
    ...([[-20, -118, 2.6], [-6, -121, 3.1], [4, -113, 2.3], [11, -121, 2.8], [9, -101, 2], [29, -93, 2.6], [31, -106, 3.2], [41, -111, 2.4], [56, -89, 2.2], [35, -83, 2.9], [44, -79, 2.2], [66, -73, 3], [72, -84, 2.5], [51, -123, 3], [63, -125, 2.4], [26, -127, 2.2], [-46, -92, 2.4], [-30, -84, 2.7]] as const).map(([x, z, size]): Tree => ({ at: [x, z], size, flat: true })),
    round(41, -334, 3), round(59, -331, 2.8), round(67, -243, 3.4), round(68, -256, 3), round(50, -276, 3),
  ],
  woods: [
    { ring: [[-30, -153], [12, -153], [16, -175], [-26, -173]], gap: 14, size: 3.2 },
  ],
  extra: (x) => { cinema(x, hill); lamps(x); hedges(x); },
};

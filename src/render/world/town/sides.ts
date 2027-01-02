import type { House, Patch, Street, Thing, Tree } from './plan.ts';
import { frame } from './plan.ts';
import { block, BLUE, cottage, CREAM, GRAY, lane, nursery, OCHRE, oval, patch, path, ROSE, round, s, SAGE, SAND, soft, street, thing } from './words.ts';

/**
 * What stands left and right of our two old blocks. When the ball is at one side line, the camera looks past the block on the other side.
 * Plain quarters, as the whole town has them: long houses around yards, and on the left a park behind them.
 */

/** The streets on the right run aslant: right of this line, and along it. */
export const r = frame([0, 14], 58);

export const SIDE_STREETS: Street[] = [
  { kind: 'street', line: [r(-70, 150), r(170, 150)], trees: 15, cars: 16, lamps: 30 },
  { kind: 'street', line: [r(10, 150), r(10, 330)], trees: 16, cars: 18, lamps: 30 },
  { kind: 'street', line: [r(-110, 246), r(110, 246)], trees: 17, lamps: 32 },
  { kind: 'street', line: [r(10, 330), r(10, 540)] },
  { kind: 'street', line: [r(110, 246), r(330, 246)] },
  street([r(110, 246), r(104, 330), r(120, 430), r(110, 540)]),
  lane(r(10, 430), r(-60, 420), r(-110, 380), r(-112, 300), r(-110, 246)),
  lane([262, -430], [270, -380], [256, -330], r(-110, 380)),
  // On the left: two streets down to the boulevard, with the park between them, and the lane behind our block.
  street([[-158, -66], [-160, -20], [-166, 40], [-172, 125], [-176, 160], [-178, 246], [-196, 330], [-204, 400]], { trees: 18, lamps: 32, cars: 30 }),
  street([[-338, -99], [-344, -40], [-338, 20], [-332.5, 71]], { trees: 18, lamps: 32 }),
  lane([-53, -62], [-53, 39]),
  lane([-163, 12], [-128, 12], [-96, 21], [-53, 20]),
  lane(s(-190, 330), s(-196, 290), s(-180, 246)),
  lane(s(-190, 330), s(-200, 390), s(-190, 440)),
  lane(s(-290, 355), s(-300, 410), s(-290, 457)),
  // Through the park: ways from every gate to its round place, and one around the pond.
  path([-160, -30], [-200, -22], [-236, -2]), path([-172, 104], [-206, 60], [-236, -2]), path([-341, -70], [-290, -40], [-236, -2]), path([-334, 52], [-290, 30], [-236, -2]), path([-240, -86], [-238, -44], [-236, -2]), path([-270, 104], [-262, 56], [-236, -2]),
  path(...[...oval([-292, -8], 20, 30, 20), ...oval([-292, -8], 20, 30, 20).slice(0, 2)]),
  path([-68, -62], [-67, -30], [-68, 6], [-80, 20]),
];

export const SIDE_HOUSES: House[] = [
  { line: [r(-62, 126), r(-27, 126)], floors: 3, wall: SAND, roof: 0xa9593f },
  { line: [r(30, 124), r(66, 124)], floors: 2, wall: ROSE, roof: 0x8d4f3c },
  block(5, CREAM, r(24, 166), r(24, 228), r(66, 228)),
  block(5, BLUE, r(-8, 166), r(-8, 228), r(-44, 228)),
  block(5, 0xbb8a6c, r(-80, 168), r(-80, 226)),
  block(9, GRAY, r(26, 264), r(26, 318), r(70, 318)),
  block(9, CREAM, r(-10, 264), r(-10, 320)),
  block(9, SAGE, r(-50, 270), r(-96, 270)),
  block(5, SAND, r(92, 168), r(92, 224)),
  block(5, GRAY, r(88, 268), r(88, 318)),
  block(5, BLUE, r(26, 340), r(26, 392), r(72, 392)),
  block(5, CREAM, r(-10, 342), r(-10, 400)),
  block(9, GRAY, r(60, 424), r(84, 424)),
  block(5, OCHRE, r(-90, 296), r(-90, 344)),
  block(5, SAGE, [204, -300], [206, -272]),
  // Behind our left block: a yard that is open toward us, with a kindergarten in front. Nothing tall stands close here, where the camera
  // would see how plain the town's walls are.
  block(5, SAND, [-74, -40], [-142, -40], [-144, 2]),
  ...nursery([-87, -8], 6, SAGE),
  // Between our cross street and the one above it, and up the hill.
  block(5, SAND, [-272, -119], [-222, -110]),
  block(5, BLUE, [-196, -116], [-196, -88], [-160, -84]),
  block(5, SAGE, s(-150, 262), s(-150, 300)),
  block(5, BLUE, s(-222, 262), s(-222, 318), s(-250, 324)),
  block(9, CREAM, s(-264, 290), s(-284, 296)),
  block(5, SAND, s(-150, 346), s(-154, 408)),
  block(5, GRAY, s(-218, 352), s(-218, 412), s(-266, 420)),
  block(5, CREAM, s(-240, 380), s(-274, 388)),
  // Small houses where the lane comes over the crest on the right.
  cottage([282, -393], [284, -380], 1, 2), cottage([332, -233], [323, -242], 1, 3), cottage([298, -258], [290, -263], 1, 4), cottage([272, -270], [261, -266], 1, 5), cottage([371, -227], [365, -233], 1, 6), cottage([356, -248], [347, -257], 1, 7), cottage([241, -323], [242, -312], 2, 8), cottage([248, -296], [249, -286], 1, 9),
  // The last one on the left that a wide screen still shows.
  cottage([-398.5, -307.6], [-409.5, -306.3], 2, 3),
  // Behind the crest, but nine floors high: its top shows.
  block(9, BLUE, s(-318, 384), s(-322, 410)),
];

export const SIDE_THINGS: Thing[] = [
  thing('playground', r(-30, 196), 58),
  thing('garages', r(-44, 176), 58, { long: 24 }),
  thing('garages', r(-40, 300), 58, { long: 24 }),
  thing('playground', r(50, 366), 58, { flat: true }),
  thing('garages', [-57, -48], 90, { long: 18 }),
  thing('garages', [-312, -118], 8, { long: 34 }),
  thing('garages', [-310, -128], 8, { long: 34 }),
  thing('playground', s(-238, 290), -20, { flat: true }),
  thing('playground', s(-244, 396), -20, { flat: true }),
];

/** The park: woods, a pond, and a round place where its ways meet. And what is green on the right. */
export const SIDE_PATCHES: Patch[] = [
  patch('wood', ...soft([-300, -74], [-252, -78], [-246, -40], [-262, -34], [-322, -40], [-330, -70])),
  patch('wood', ...soft([-232, -76], [-176, -58], [-176, -38], [-208, -32], [-230, -46])),
  patch('wood', ...soft([-322, 34], [-290, 40], [-274, 66], [-284, 84], [-322, 72])),
  patch('wood', ...soft([-180, 0], [-180, 78], [-204, 50], [-226, 14], [-214, -8])),
  patch('water', ...oval([-292, -8], 20, 26, 15)),
  patch('paving', ...oval([-236, -2], 0, 11, 11)),
  patch('grass', ...oval([-236, -2], 0, 6, 6)),
  // Gardens and a wood above the small houses on the right.
  patch('plots', [280, -410], [400, -400], [400, -330], [290, -340]),
  patch('wood', ...soft([300, -320], [330, -300], [420, -290], [460, -220], [480, -340], [360, -350])),
];

export const SIDE_TREES: Tree[] = [round(-60, -24, 3), round(-60, -7, 3.3), round(-61, 9, 2.8), round(-87, 2, 2.6), round(-112, -25, 3.4), round(-118, -9, 3.1), round(-127, -22, 3), round(-109, 7, 2.9)];

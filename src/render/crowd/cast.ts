import { CLOTH as C, HAIR, SKIN, wear } from './closet.ts';
import { SEAT } from './furniture.ts';
import type { Person } from './person.ts';
import { at, PLACES } from './places.ts';

const onBench = { seat: SEAT.bench };
const onWall = { seat: SEAT.wall, dangling: true, hop: 0.1 };

/** The left half: your neighbors. */
const YOURS: readonly Person[] = [
  // Stopped on the way home, one foot on the ground.
  {
    ...PLACES.bicycle, build: 'teen', tall: 1.05, skin: SKIN.fair, hair: ['fringe', HAIR.brown],
    wear: wear('hoodie', C.slate, 'trousers', C.soot, C.linen),
    stance: 'handlebar', cheer: 'leftFist', hop: 0, slump: 'openPalms',
  },
  // Kids on what is left of a wall. One of them has to stand on it.
  {
    ...at('wall', -0.82), ...onWall, build: 'kid', skin: SKIN.rosy, hair: ['ponytail', HAIR.light],
    wear: wear('tee', C.rust, 'shorts', C.slate, C.chalk), stance: 'wallEdge',
  },
  {
    ...at('wall', -0.32), ...onWall, build: 'kid', tall: 0.94, skin: SKIN.tan, hair: ['crop', HAIR.dark],
    hat: ['cap', C.moss], wear: wear('sweater', C.sand, 'trousers', C.umber, C.linen), stance: 'knees',
  },
  {
    ...at('wall', 0.75), up: SEAT.wall, build: 'kid', tall: 1.05, skin: SKIN.fair, hair: ['curls', HAIR.red],
    wear: wear('tee', C.sage, 'shorts', C.umber, C.steel), stance: 'onHips', hop: 0.2,
  },
  // Dad carries the little one.
  {
    x: -5.95, z: -5.55, build: 'tallMan', skin: SKIN.olive, hair: ['side', HAIR.dark], beard: true,
    wear: wear('shirt', C.linen, 'trousers', C.ink), stance: 'shoulderedKid', busy: 'both', hop: 0.05,
  },
  {
    x: -5.95, z: -5.55, carried: true, seat: 0.05, dangling: true, build: 'toddler', skin: SKIN.rosy, hair: ['crop', HAIR.straw],
    wear: wear('sweater', C.clay, 'trousers', C.slate), stance: 'hang',
  },
  {
    x: -6.62, z: -5.75, build: 'woman', skin: SKIN.fair, hair: ['long', HAIR.brown],
    wear: wear('cardigan', C.wine, 'trousers', C.ink, C.bark, C.chalk), stance: 'crossed', cheer: 'clapHigh',
  },
  // The bench by the entrance, carried closer for the occasion.
  {
    ...at('oldBench', -0.62), ...onBench, build: 'oldWoman', skin: SKIN.rosy, hair: ['none', HAIR.white],
    hat: ['scarf', C.chalk], wear: wear('cardigan', C.umber, 'longSkirt', C.moss, C.soot, C.taupe), stance: 'lap',
  },
  {
    ...at('oldBench', 0.0), ...onBench, build: 'broadWoman', skin: SKIN.fair, hair: ['bun', HAIR.gray],
    glasses: C.soot, wear: wear('dress', C.sage, 'longSkirt', C.sage, C.umber), stance: 'lap',
  },
  {
    ...at('oldBench', 0.62), ...onBench, build: 'oldMan', skin: SKIN.tan, hair: ['bald', HAIR.white],
    hat: ['flatCap', C.umber], moustache: true, holds: ['cane', C.bark],
    wear: wear('jacket', C.taupe, 'trousers', C.bark, C.soot, C.chalk), stance: 'caneSeated',
  },
  // Came down in slippers for a minute, an hour ago.
  {
    x: -3.2, z: -5.85, build: 'broadMan', tall: 1.03, skin: SKIN.rosy, hair: ['bald', HAIR.brown], moustache: true,
    wear: wear('singlet', C.cotton, 'trousers', C.slate, C.clay), stance: 'crossedWide',
  },
  {
    x: -4.55, z: -6.0, build: 'teen', tall: 1.09, skin: SKIN.fair, hair: ['fringe', HAIR.black],
    hat: ['headphones', C.soot], wear: wear('hoodie', C.ochre, 'trousers', C.ink, C.chalk), stance: 'pockets',
  },
  {
    x: -2.3, z: -4.0, face: 0, build: 'kid', tall: 1.12, skin: SKIN.tan, hair: ['crop', HAIR.dark],
    wear: wear('tee', C.steel, 'shorts', C.bark, C.linen), stance: 'fence',
  },
  {
    x: -2.05, z: -5.65, build: 'woman', tall: 0.97, skin: SKIN.tan, hair: ['bob', HAIR.dark],
    wear: wear('dress', C.clay, 'skirt', C.clay, C.bark), holds: ['seeds', C.chalk],
    stance: 'seeds', busy: 'left', habit: 'snack', cheer: 'rightFist',
  },
  {
    x: -8.75, z: -6.25, build: 'man', skin: SKIN.tan, hair: ['crop', HAIR.brown],
    wear: wear('jacket', C.moss, 'trousers', C.umber, C.soot, C.linen), stance: 'aroundFriend',
  },
  {
    x: -8.22, z: -6.2, build: 'woman', skin: SKIN.fair, hair: ['bob', HAIR.red],
    wear: wear('sweater', C.taupe, 'skirt', C.ink, C.bark), stance: 'crossed',
  },
  {
    x: -9.7, z: -6.3, build: 'broadMan', skin: SKIN.olive, hair: ['crop', HAIR.black], beard: true,
    wear: wear('tee', C.olive, 'trousers', C.ink, C.linen), holds: ['cup', C.chalk],
    stance: 'cup', busy: 'right', habit: 'sip', cheer: 'leftFist',
  },
  // Along the left side
  {
    x: -10.05, z: -1.7, face: 82, build: 'man', skin: SKIN.fair, hair: ['side', HAIR.light],
    wear: wear('shirt', C.slate, 'trousers', C.bark), stance: 'crossed',
  },
  {
    ...at('leftBench', -0.45), ...onBench, rises: true, build: 'woman', skin: SKIN.olive, hair: ['bun', HAIR.dark],
    wear: wear('sweater', C.ochre, 'trousers', C.slate, C.umber), stance: 'knees',
  },
  {
    ...at('leftBench', 0.4), ...onBench, rises: true, build: 'man', tall: 0.98, skin: SKIN.tan, hair: ['crop', HAIR.black],
    wear: wear('tee', C.umber, 'trousers', C.moss, C.linen), stance: 'benchBack',
  },
  {
    x: -9.9, z: 3.4, face: 100, build: 'kid', skin: SKIN.rosy, hair: ['bob', HAIR.straw],
    wear: wear('overalls', C.slate, 'trousers', C.slate, C.bark, C.sand), stance: 'behindBack',
  },
];

/** The right half: the neighbors of whoever you play against. */
const THEIRS: readonly Person[] = [
  {
    x: 2.24, z: -4.1, face: 0, build: 'teen', skin: SKIN.fair, hair: ['ponytail', HAIR.brown],
    wear: wear('overalls', C.slate, 'trousers', C.ink, C.linen, C.chalk), stance: 'fenceLow',
  },
  // Back from the market.
  {
    x: 2.9, z: -5.0, build: 'oldMan', skin: SKIN.rosy, hair: ['bald', HAIR.gray], hat: ['flatCap', C.taupe],
    glasses: C.soot, wear: wear('vest', C.umber, 'trousers', C.bark, C.soot, C.linen), stance: 'behindBack',
  },
  {
    x: 3.42, z: -4.9, build: 'oldWoman', tall: 1.03, skin: SKIN.fair, hair: ['bun', HAIR.white],
    wear: wear('jacket', C.plum, 'longSkirt', C.bark, C.soot, C.linen), holds: ['groceries', C.sand],
    stance: 'bag', busy: 'left', cheer: 'rightFist',
  },
  {
    x: 3.92, z: -4.45, build: 'woman', skin: SKIN.tan, hair: ['long', HAIR.black],
    wear: wear('sweater', C.sage, 'trousers', C.ink, C.linen), holds: ['phone', C.soot],
    stance: 'filming', busy: 'both', hop: 0.07,
  },
  // Far enough right that the title still shows the window on floor 2.
  {
    x: 5.45, z: -5.1, build: 'broadMan', skin: SKIN.tan, hair: ['crop', HAIR.dark], beard: true,
    wear: wear('sweater', C.rust, 'trousers', C.ink, C.bark), stance: 'crossedWide',
  },
  {
    x: 6.12, z: -5.25, build: 'man', skin: SKIN.fair, hair: ['side', HAIR.gray],
    wear: wear('shirt', C.steel, 'trousers', C.umber, C.soot), stance: 'pockets', slump: 'openPalms',
  },
  {
    x: 6.3, z: -3.92, face: 0, build: 'kid', tall: 0.9, skin: SKIN.brown, hair: ['curls', HAIR.black],
    wear: wear('tee', C.ochre, 'shorts', C.slate, C.chalk), stance: 'fence',
  },
  // The domino game has been waiting for an hour.
  {
    ...PLACES.leftStool, seat: SEAT.stool, build: 'man', tall: 0.96, skin: SKIN.rosy, hair: ['bald', HAIR.gray],
    wear: wear('singlet', C.cotton, 'trousers', C.umber, C.clay), stance: 'elbowsOnKnees', rises: true, hop: 0.05,
  },
  {
    ...PLACES.rightStool, seat: SEAT.stool, build: 'oldMan', skin: SKIN.olive, hair: ['bald', HAIR.white],
    hat: ['sunHat', C.linen], moustache: true, wear: wear('shirt', C.taupe, 'trousers', C.slate, C.soot), stance: 'crossed',
  },
  {
    x: 9.3, z: -4.65, build: 'teen', skin: SKIN.brown, hair: ['crop', HAIR.black],
    wear: wear('tee', C.taupe, 'shorts', C.ink, C.chalk), holds: ['football', C.linen],
    stance: 'underArm', busy: 'right', cheer: 'leftFist', hop: 0.18,
  },
  {
    x: 9.98, z: -4.95, build: 'teen', tall: 0.97, skin: SKIN.rosy, hair: ['long', HAIR.straw], hat: ['beanie', C.rust],
    wear: wear('jacket', C.ink, 'trousers', C.taupe, C.linen, C.clay), stance: 'hang',
  },
  // The best seats: standing on the other bench.
  {
    ...at('farBench', -0.68), up: SEAT.bench, build: 'man', skin: SKIN.tan, hair: ['crop', HAIR.brown],
    hat: ['capBack', C.umber], wear: wear('tee', C.steel, 'trousers', C.bark, C.linen), stance: 'onHips',
  },
  {
    ...at('farBench', -0.05), up: SEAT.bench, build: 'woman', tall: 1.04, skin: SKIN.fair, hair: ['bob', HAIR.brown],
    wear: wear('hoodie', C.moss, 'trousers', C.bark, C.chalk), holds: ['backpack', C.umber], stance: 'hang',
  },
  {
    ...at('farBench', 0.62), up: SEAT.bench, build: 'teen', tall: 1.06, skin: SKIN.olive, hair: ['curls', HAIR.dark],
    wear: wear('sweater', C.chalk, 'trousers', C.ink, C.umber), stance: 'crossed',
  },
  // Sweeping can wait too.
  {
    x: 7.0, z: -6.35, build: 'man', skin: SKIN.tan, hair: ['crop', HAIR.gray], hat: ['cap', C.slate], moustache: true,
    wear: wear('vest', C.clay, 'trousers', C.moss, C.soot, C.slate), holds: ['broom', C.sand],
    stance: 'broom', busy: 'right', cheer: 'leftFist', hop: 0.04,
  },
  {
    x: 8.75, z: -6.2, build: 'broadWoman', skin: SKIN.rosy, hair: ['none', HAIR.red], hat: ['towel', C.cotton],
    wear: wear('robe', C.plum, 'skirt', C.plum, C.clay), stance: 'crossedWide',
  },
  {
    x: 1.85, z: -6.1, build: 'tallMan', skin: SKIN.fair, hair: ['crop', HAIR.light], glasses: C.soot,
    wear: wear('jacket', C.slate, 'trousers', C.bark, C.soot, C.linen), stance: 'pockets',
  },
  {
    x: 10.5, z: -6.35, build: 'man', tall: 1.03, skin: SKIN.olive, hair: ['crop', HAIR.dark], beard: true,
    wear: wear('hoodie', C.olive, 'trousers', C.ink, C.linen), stance: 'pockets',
  },
  // Along the right side
  {
    x: 10.35, z: -1.6, face: -78, build: 'woman', skin: SKIN.olive, hair: ['ponytail', HAIR.black],
    wear: wear('tee', C.linen, 'longSkirt', C.umber, C.bark), stance: 'crossed', cheer: 'clapHigh',
  },
  {
    x: 10.6, z: 0.5, face: -96, build: 'man', skin: SKIN.fair, hair: ['crop', HAIR.light],
    wear: wear('overalls', C.steel, 'trousers', C.steel, C.soot, C.umber), stance: 'onHips',
  },
  {
    ...at('rightBench', -0.45), ...onBench, build: 'broadMan', skin: SKIN.rosy, hair: ['side', HAIR.brown],
    wear: wear('cardigan', C.umber, 'trousers', C.taupe, C.bark, C.chalk), stance: 'knees',
  },
  {
    ...at('rightBench', 0.42), ...onBench, rises: true, build: 'woman', skin: SKIN.tan, hair: ['curls', HAIR.brown],
    wear: wear('shirt', C.clay, 'trousers', C.ink, C.linen), stance: 'lap',
  },
  {
    x: 10.0, z: 5.2, face: -84, build: 'teen', skin: SKIN.tan, hair: ['fringe', HAIR.black],
    wear: wear('tee', C.moss, 'trousers', C.soot, C.chalk), stance: 'pockets',
  },
];

export const CAST: readonly Person[] = [...YOURS, ...THEIRS];

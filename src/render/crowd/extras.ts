import type { Rng } from '../../sim/rng.ts';
import { wrapAngle } from '../../sim/vec.ts';
import type { Bottom, Top } from './body.ts';
import { CLOTH, HAIR, SKIN, wear } from './closet.ts';
import type { BuildName } from './frame.ts';
import { GROUND } from './furniture.ts';
import type { Hair } from './hair.ts';
import type { Person } from './person.ts';

/** A place for one more person, for example on a balcony. */
export interface ExtraSpot {
  x: number;
  /** Height of the floor they stand on. */
  y: number;
  z: number;
  /** Yaw as everywhere in the game: 0 looks toward -z, half a turn looks at the camera. */
  facing: number;
  /** Leaning needs a rail about a meter high, 0.4 m in front of them. */
  pose: 'standing' | 'leaning';
}

interface Kind {
  build: BuildName;
  hair: readonly Hair[];
  colors: readonly number[];
  tops: readonly Top[];
  bottoms: readonly Bottom[];
}
const YOUNG = [HAIR.black, HAIR.dark, HAIR.brown, HAIR.light, HAIR.straw, HAIR.red];
const OLD = [HAIR.gray, HAIR.white];
const KINDS: readonly Kind[] = [
  { build: 'man', hair: ['crop', 'side', 'bald'], colors: YOUNG, tops: ['tee', 'shirt', 'singlet', 'sweater'], bottoms: ['trousers'] },
  { build: 'woman', hair: ['bob', 'long', 'bun', 'ponytail'], colors: YOUNG, tops: ['tee', 'cardigan', 'sweater'], bottoms: ['trousers', 'skirt'] },
  { build: 'teen', hair: ['fringe', 'crop', 'curls', 'ponytail'], colors: YOUNG, tops: ['hoodie', 'tee'], bottoms: ['trousers', 'shorts'] },
  { build: 'oldMan', hair: ['bald', 'crop'], colors: OLD, tops: ['singlet', 'shirt', 'vest'], bottoms: ['trousers'] },
  { build: 'oldWoman', hair: ['bun', 'bob'], colors: OLD, tops: ['cardigan', 'robe', 'dress'], bottoms: ['longSkirt'] },
  { build: 'broadMan', hair: ['crop', 'bald'], colors: YOUNG, tops: ['singlet', 'tee', 'sweater'], bottoms: ['trousers'] },
  { build: 'broadWoman', hair: ['bun', 'bob'], colors: YOUNG, tops: ['robe', 'dress', 'cardigan'], bottoms: ['skirt'] },
];
const FABRICS = Object.values(CLOTH);
const DARK = [CLOTH.ink, CLOTH.bark, CLOTH.slate, CLOTH.umber, CLOTH.moss];

const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng.next() * list.length)]!;

/** Somebody else from the house, dressed at random. */
export function stranger(spot: ExtraSpot, rng: Rng): Person {
  const kind = pick(rng, KINDS);
  return {
    x: spot.x,
    z: spot.z,
    up: spot.y - GROUND,
    face: (wrapAngle(spot.facing - Math.PI) * 180) / Math.PI,
    build: kind.build,
    tall: rng.range(0.96, 1.05),
    skin: pick(rng, Object.values(SKIN)),
    hair: [pick(rng, kind.hair), pick(rng, kind.colors)],
    wear: wear(pick(rng, kind.tops), pick(rng, FABRICS), pick(rng, kind.bottoms), pick(rng, DARK)),
    stance: spot.pose === 'leaning' ? 'rail' : pick(rng, ['hang', 'crossed', 'onHips', 'pockets']),
    hop: spot.pose === 'leaning' ? 0 : 0.1,
  };
}

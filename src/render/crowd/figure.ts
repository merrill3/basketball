import { addBody } from './body.ts';
import type { Frame } from './frame.ts';
import { BUILDS, frameOf } from './frame.ts';
import { addHair, addHat } from './hair.ts';
import { addHead } from './head.ts';
import type { Person } from './person.ts';
import { addProp } from './props.ts';
import type { Shape } from './shape.ts';

/** Models one person from the shoes to the hat. Returns where the joints are. */
export function addFigure(shape: Shape, p: Person): Frame {
  const build = BUILDS[p.build];
  const f = frameOf({ ...build, height: build.height * (p.tall ?? 1) });
  const [hair, hairColor] = p.hair;
  const covered = p.hat !== undefined || (hair !== 'bald' && hair !== 'none');
  addBody(shape, f, { ...p.wear, skin: p.skin });
  addHead(shape, f, { ...p, hair: hairColor }, covered);
  if (hair !== 'none') addHair(shape, f, hair, hairColor);
  if (p.hat) addHat(shape, f, ...p.hat);
  if (p.holds) addProp(shape, f, ...p.holds, p.stance);
  return f;
}

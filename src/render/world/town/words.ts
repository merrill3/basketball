import type { At, House, Patch, Street, Thing, Tree } from './plan.ts';
import { frame } from './plan.ts';

/** The words the plan of the town is written in. */

/** Plaster, as it is mixed here. */
export const CREAM = 0xe6dac2;
export const BLUE = 0xa9bac2;
export const SAND = 0xdcb985;
export const GRAY = 0xcbcdc0;
export const ROSE = 0xd49d86;
export const SAGE = 0xa2b49e;
export const OCHRE = 0xdda763;
export const RUST = 0xb0694a;
export const TILE = 0xa9593f;
export const OLD_TILE = 0x8d4f3c;
const ROOFS = [0xb0533a, 0xa34a36, 0xb9603f, 0x9c5140];
const PLASTER = [0xe9dfc8, 0xd9c08f, 0xdfd6c4, 0xc9d0c4, 0xe3c7a6];

/** Degrees of the long street: it points back at the left half of the court, and its far end stands clear of our own poplar. */
export const TURN = -20;
/** Right of the long street, and up along it. */
export const s = frame([-4.9, 14], TURN);

export const block = (floors: number, wall: number, ...line: At[]): House => ({ line, floors, wall });
export const shops = (floors: number, wall: number, ...line: At[]): House => ({ line, floors, wall, shops: true });
export const old = (floors: number, wall: number, roof: number, ...line: At[]): House => ({ line, floors, wall, roof, deep: 11 });
export const low = (wall: number, deep: number, ...line: At[]): House => ({ line, floors: 1, wall, deep, joins: true });
/** A small house under red tiles. `i` picks its plaster and its tiles. */
export const cottage = (from: At, to: At, floors: number, i: number): House => ({ line: [from, to], deep: 8.5, floors, wall: PLASTER[i % PLASTER.length], roof: ROOFS[(i * 3) % ROOFS.length] });
/** A kindergarten: two low wings, and a hall between them. */
export const nursery = (at: At, turn: number, wall: number): House[] => {
  const f = frame(at, turn);
  return [low(wall, 11, f(-13, -11), f(-13, 11)), low(wall, 11, f(13, -11), f(13, 11)), low(wall, 9, f(-7.5, 0), f(7.5, 0))];
};
export const thing = (what: Thing['what'], at: At, turn: number, extra: Partial<Thing> = {}): Thing => ({ what, at, turn: -turn, ...extra });
export const street = (line: At[], more: Partial<Street> = {}): Street => ({ kind: 'street', line, bends: true, ...more });
export const lane = (...line: At[]): Street => ({ kind: 'lane', line, bends: line.length > 3 });
export const path = (...line: At[]): Street => ({ kind: 'path', line, bends: line.length > 2 });
export const patch = (what: Patch['what'], ...ring: At[]): Patch => ({ what, ring });
export const round = (x: number, z: number, size: number): Tree => ({ at: [x, z], size });

/** `half` long to both sides, with round ends of the radius `r`. */
export const oval = (at: At, turn: number, half: number, r: number): At[] => {
  const f = frame(at, turn);
  return Array.from({ length: 20 }, (_, i): At => {
    const a = (i / 20) * Math.PI * 2 + 0.01;
    return f(Math.cos(a) * r + Math.sign(Math.cos(a)) * (half - r), Math.sin(a) * r);
  });
};
/** Grass and woods end nowhere at a corner. */
export const soft = (...ring: At[]): At[] => {
  let out = ring;
  for (let again = 0; again < 3; again++) out = out.flatMap((a, i): At[] => { const b = out[(i + 1) % out.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]]; });
  return out;
};

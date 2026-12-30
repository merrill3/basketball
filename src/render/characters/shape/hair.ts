import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { Rng } from '../../../sim/rng.ts';
import { BONE, HAIR_BONE, HAIR_BONES } from '../bones.ts';
import { beardStrands, clumps, curls, locks, strands } from './anatomy.ts';
import { AROUND, CROWN, darker, onHead } from './head.ts';
import type { Outfit } from './outfits.ts';
import type { Corner, Ring, Sculpt, Skin } from './sculpt.ts';
import { round } from './sculpt.ts';

const SKULL: Skin = [[BONE.head, 1]];

/** Where a braid is pinned, and its joints down the back. */
const BRAID_TOP = new Vector3(0, 1.79, 0.118);
const BRAID_STEP = 0.098;
/** The same for a ponytail, which starts higher and ends between the shoulders. */
const TAIL_TOP = new Vector3(0, 1.9, 0.098);
const TAIL_STEP = 0.062;

/** Resting joints of the loose hair, from the root to the tip. */
export function hairJoints(outfit: Outfit): Vector3[] {
  if (outfit.hairstyle === 'braid') {
    return Array.from({ length: HAIR_BONES }, (_, i) =>
      new Vector3(0, BRAID_TOP.y - i * BRAID_STEP, BRAID_TOP.z + Math.min(i, 2) * 0.012),
    );
  }
  if (outfit.hairstyle === 'tail') {
    return Array.from({ length: HAIR_BONES }, (_, i) => new Vector3(0, TAIL_TOP.y - i * TAIL_STEP, TAIL_TOP.z + Math.min(i, 2) * 0.012));
  }
  return [new Vector3(0, 1.85, 0.01)];
}

export function hair(sculpt: Sculpt, outfit: Outfit): void {
  if (outfit.headband !== undefined) headband(sculpt, outfit.headband);
  if (outfit.mustache) mustache(sculpt, outfit);
  switch (outfit.hairstyle) {
    case 'crop':
      cap(sculpt, outfit.hair, [1.872, 1.873, 1.862, 1.79, 1.79, 1.748, 1.738], 0.013, 0.012);
      break;
    case 'braid':
      cap(sculpt, outfit.hair, [1.884, 1.878, 1.858, 1.812, 1.786, 1.752, 1.746], 0.011, 0);
      braid(sculpt, outfit);
      break;
    case 'tail':
      cap(sculpt, outfit.hair, [1.88, 1.872, 1.846, 1.806, 1.788, 1.758, 1.75], 0.014, 0.004);
      tail(sculpt, outfit);
      break;
    case 'knot':
      cap(sculpt, outfit.hair, [1.882, 1.876, 1.852, 1.806, 1.788, 1.756, 1.748], 0.011, 0.002);
      knot(sculpt, outfit);
      break;
    case 'flat':
      flat(sculpt, outfit.hair);
      break;
    case 'mop':
      mop(sculpt, outfit.hair);
      break;
    case 'ring':
      ringed(sculpt, outfit.hair);
      break;
    case 'bob':
      bob(sculpt, outfit);
      break;
    case 'none':
      break;
    case 'shaved':
      beard(sculpt, outfit);
      break;
  }
}

/** Hair that lies on the head. `line` is the hairline from the forehead to the nape. */
function cap(sculpt: Sculpt, paint: number, line: number[], thick: number, quiff: number): void {
  const edge = AROUND.map((_, i) => line[Math.min(i, 12 - i)]);
  const row = (t: number, off: number): Corner[] =>
    edge.map((y, i) => {
      const front = Math.max(0, Math.cos((AROUND[i] * Math.PI) / 180));
      const p = onHead(i, y + (CROWN - y) * t, off + quiff * front * t);
      return { ...p, y: p.y + (t > 0.5 ? thick * t + quiff * front * 0.8 : 0) };
    });
  if (sculpt.fine) {
    // Follows the roundness of the skull, and is thickest where the quiff is.
    const fine = (t: number): Corner[] =>
      edge.map((y, i) => {
        const front = Math.max(0, Math.cos((AROUND[i] * Math.PI) / 180));
        const p = onHead(i, y + (CROWN - y) * t, (thick + quiff * front * t) * (1 - t ** 4 * 0.7));
        return { ...p, y: p.y + (thick + quiff * front) * t ** 2.5 };
      });
    const steps = [0.04, 0.2, 0.4, 0.58, 0.74, 0.87, 0.96];
    sculpt.skin([row(0, 0.001), ...steps.map(fine)], [...steps, 1].map(() => paint), { end: true, every: 0.014, relief: clumps, soft: 0.6 });
    return;
  }
  const rows = [row(0, 0.001), row(0.04, thick * 0.8), row(0.4, thick), row(0.78, thick), row(0.97, thick * 0.6)];
  sculpt.skin(rows, [paint, paint, paint, paint, paint], { end: true, relief: clumps, soft: 0.6 });
}

/** Twisted up and tied on top of the head, a little to the back. */
export function knot(sculpt: Sculpt, outfit: Outfit): void {
  const place = new Matrix4();
  const turn = new Quaternion();
  const lump = (x: number, y: number, z: number, lean: number, size: readonly [number, number, number], paint: number, detail = 2): void => {
    turn.setFromEuler(new Euler(-0.45, lean, 0));
    place.compose(new Vector3(x, y, z), turn, new Vector3(...size));
    sculpt.lump(place, sculpt.fine ? detail : 1, paint, SKULL);
  };
  const [y, z] = [CROWN + 0.012, 0.055];
  lump(0, y, z, 0, [0.026, 0.012, 0.026], outfit.trim, 1);
  lump(0, y + 0.03, z + 0.014, 0.3, [0.041, 0.031, 0.038], outfit.hair);
  lump(0.012, y + 0.036, z + 0.01, 0.9, [0.034, 0.021, 0.027], darker(outfit.hair, 0.86));
}

/** Short at the sides, and level on top a good hand's width above the skull. */
function flat(sculpt: Sculpt, paint: number): void {
  const line = [1.876, 1.874, 1.86, 1.79, 1.79, 1.75, 1.74];
  const edge = AROUND.map((_, i) => line[Math.min(i, 12 - i)]);
  const top = CROWN + 0.052;
  const side = (t: number, off: number): Corner[] => edge.map((y, i) => onHead(i, y + (CROWN - 0.05 - y) * t, off));
  /** From the widest place of the head straight up, a little wider at the top. */
  const box = (y: number, wide: number): Corner[] => edge.map((from, i) => ({ ...onHead(i, Math.max(from, CROWN - 0.07), 0.013 * wide), y }));
  const lid = (share: number): Corner[] => {
    const rim = box(top, 1);
    const middle = rim.reduce((sum, c) => ({ x: sum.x + c.x / rim.length, z: sum.z + c.z / rim.length }), { x: 0, z: 0 });
    return rim.map((c) => ({ ...c, x: middle.x + (c.x - middle.x) * share, z: middle.z + (c.z - middle.z) * share, y: top + 0.004 * (1 - share) }));
  };
  const rows = [side(0, 0.001), side(0.05, 0.007), side(0.55, 0.01), side(1, 0.013), box(top - 0.045, 1), box(top - 0.008, 1.1), lid(0.9), lid(0.5)];
  sculpt.skin(rows, rows.map(() => paint), { end: true, every: 0.014, relief: (at) => curls(at) * 0.35, soft: 0.4 });
}

/** Bare on top: what is left goes from ear to ear around the back. */
function ringed(sculpt: Sculpt, paint: number): void {
  const low = [1.84, 1.84, 1.835, 1.79, 1.786, 1.752, 1.742];
  const high = [1.85, 1.85, 1.85, 1.868, 1.888, 1.892, 1.892];
  // In front the strip runs on inside the head.
  const row = (t: number, off: number): Corner[] =>
    AROUND.map((_, i) => {
      const step = Math.min(i, 12 - i);
      return onHead(i, low[step] + (high[step] - low[step]) * t, step < 3 ? -0.02 : off);
    });
  const rows = [row(0, 0.001), row(0.08, 0.012), row(0.5, 0.017), row(0.85, 0.012), row(1, 0.001)];
  sculpt.skin(rows, rows.map(() => paint), { every: 0.014, relief: clumps, soft: 0.6 });
}

/** Two thick halves that hang down past the corners of the mouth. */
function mustache(sculpt: Sculpt, outfit: Outfit): void {
  const place = new Matrix4();
  const turn = new Quaternion();
  for (const s of [-1, 1]) {
    const part = (x: number, y: number, z: number, lean: number, size: readonly [number, number, number], paint: number): void => {
      turn.setFromEuler(new Euler(0, -s * 0.45, -s * lean));
      place.compose(new Vector3(s * x, y, z), turn, new Vector3(...size));
      sculpt.lump(place, 1, paint, SKULL);
    };
    part(0.013, 1.7415, -0.124, 0.28, [0.019, 0.0095, 0.009], outfit.hair);
    part(0.031, 1.732, -0.112, 0.75, [0.015, 0.008, 0.009], darker(outfit.hair, 0.93));
  }
}

/** Sits level above the ears and a little lower at the back. */
function headband(sculpt: Sculpt, paint: number): void {
  const row = (y: number, off: number): Corner[] =>
    AROUND.map((a, i) => onHead(i, y + 0.012 * Math.cos((a * Math.PI) / 180), off));
  const rows = [row(1.826, 0.004), row(1.828, 0.019), row(1.854, 0.02), row(1.858, 0.004)];
  // Terry cloth: faintly ribbed.
  sculpt.skin(rows, [paint, paint, paint, paint], { across: 4, tone: (_, turn) => 1 - 0.05 * Math.abs(Math.sin(turn * 75)) });
}

/** Two strands that cross over and over, thinner toward the end, tied off with a loose tuft. */
export function braid(sculpt: Sculpt, outfit: Outfit): void {
  const joints = hairJoints(outfit);
  const place = new Matrix4();
  const turn = new Quaternion();
  const leaf = (x: number, y: number, z: number, size: number, lean: number, paint: number, skin: Skin): void => {
    turn.setFromEuler(new Euler(0, 0, lean));
    place.compose(new Vector3(x, y, z), turn, new Vector3(0.024 * size, 0.044 * size, 0.026 * size));
    sculpt.lump(place, 0, paint, skin);
  };
  const dark = darker(outfit.hair, 0.82);
  leaf(0, joints[0].y + 0.002, joints[0].z - 0.006, 1.25, 0, outfit.hair, [[HAIR_BONE, 0.5], [BONE.head, 0.5]]);
  const strands = 10;
  for (let i = 0; i < strands; i++) {
    const down = (i + 0.7) * 0.5;
    const joint = Math.min(HAIR_BONES - 1, Math.floor(down));
    const s = i % 2 === 0 ? 1 : -1;
    const size = 1.05 - i * 0.035;
    leaf(
      s * 0.012 * size,
      joints[0].y - down * BRAID_STEP,
      joints[joint].z,
      size,
      s * 0.5,
      i % 2 === 0 ? outfit.hair : dark,
      [[HAIR_BONE + joint, 1]],
    );
  }
  const end = joints[HAIR_BONES - 1];
  const tip: Skin = [[HAIR_BONE + HAIR_BONES - 1, 1]];
  leaf(0, end.y - 0.03, end.z, 0.55, 0, outfit.trim, tip);
  leaf(0, end.y - 0.075, end.z, 0.8, 0, outfit.hair, tip);
}

/** A ponytail: tied high, full below the tie, and pointed at the end. */
function tail(sculpt: Sculpt, outfit: Outfit): void {
  const joints = hairJoints(outfit);
  const { hair: paint } = outfit;
  const at = (joint: number, y: number, z: number, size: number, own: number, shade = paint): Ring => ({
    y,
    z,
    width: size,
    front: size * 0.8,
    skin: own < 1 ? [[HAIR_BONE + joint, own], [BONE.head, 1 - own]] : [[HAIR_BONE + joint, 1]],
    paint: shade,
  });
  const [top] = joints;
  // The tie, half in the hair of the head.
  sculpt.loft(round(8), [
    at(0, top.y + 0.026, top.z - 0.022, 0.012, 0.3, outfit.trim),
    at(0, top.y + 0.02, top.z - 0.006, 0.025, 0.4, outfit.trim),
    at(0, top.y - 0.004, top.z + 0.006, 0.027, 0.6, outfit.trim),
    at(0, top.y - 0.016, top.z + 0.004, 0.02, 0.7, outfit.trim),
  ], { start: true, end: true });
  const thick = [0.03, 0.041, 0.043, 0.038, 0.029, 0.016];
  sculpt.loft(
    round(8),
    [
      at(0, top.y + 0.004, top.z + 0.006, 0.02, 0.7),
      ...joints.map((j, i) => at(i, j.y - TAIL_STEP / 2, j.z + 0.008, thick[i], 1)),
      at(HAIR_BONES - 1, joints[HAIR_BONES - 1].y - TAIL_STEP * 1.1, joints[HAIR_BONES - 1].z + 0.008, 0.004, 1),
    ],
    { start: true, end: true, across: 2, every: 0.02, relief: strands, soft: 0.6 },
  );
}

/** Lower edge of the bob, from the forehead round by the right side: a fringe, jaw length, and tucked behind the left ear. */
const BOB = [1.848, 1.843, 1.8, 1.704, 1.69, 1.686, 1.684, 1.686, 1.757, 1.832, 1.862, 1.857];
/** Below the widest place of the head the hair falls straight down. */
const FALLS = 1.8;

/** To the chin and cut level, fuller at the back, pushed behind one ear so that it stays out of the way. */
function bob(sculpt: Sculpt, outfit: Outfit): void {
  const { hair: paint } = outfit;
  const at = (i: number, y: number, off: number, up = 0): Corner => ({ ...onHead(i, Math.max(y, Math.min(FALLS, BOB[i])), off), y: y + up });
  /** `t` runs from the edge to the crown, 0..1. */
  const row = (t: number, thick: number): Corner[] =>
    BOB.map((edge, i) => {
      const back = Math.max(0, -Math.cos((AROUND[i] * Math.PI) / 180));
      // Hanging hair stands off more than what is combed over the forehead.
      const hangs = Math.min(1, Math.max(0, (1.84 - edge) / 0.1));
      const off = thick * (0.011 + 0.017 * hangs + 0.009 * back * Math.sin(Math.PI * Math.min(1, t * 1.1)));
      return at(i, edge + (CROWN - edge) * t, off, 0.017 * t ** 3);
    });
  const inside = (up: number, off: number): Corner[] => BOB.map((edge, i) => at(i, edge + up * Math.min(1, Math.max(0, (1.84 - edge) / 0.1)), off));
  const steps = [[0.015, 0.95], [0.1, 1.08], [0.26, 1.1], [0.42, 1.02], [0.58, 1], [0.73, 1], [0.86, 0.75], [0.95, 0.2], [1, -0.7]];
  // The top is round, although the skull ends flat.
  const rows = [inside(0.06, -0.004), inside(0.002, 0.002), ...steps.map(([t, thick]) => row(t, thick))];
  sculpt.skin(rows, rows.map((_, i) => (i === 0 ? darker(paint, 0.55) : paint)), {
    end: true,
    every: 0.02,
    relief: locks,
    // Gray and fair strands side by side.
    tone: (p, turn) => 1 + 0.09 * Math.sin(turn * 95 + p.y * 22) * Math.sin(turn * 31),
    soft: 0.6,
  });
  if (outfit.glasses !== undefined && !sculpt.rough) glasses(sculpt, outfit.glasses);
}

/** Pushed up above the forehead: two rims that lie on the hair, a bridge, and the arms back to the ears. */
function glasses(sculpt: Sculpt, paint: number): void {
  const [y, z] = [1.908, -0.089];
  // They lean back with the forehead.
  const lean = 0.75;
  const on = (x: number, up: number, out: number): Corner => ({
    x,
    y: y + up * Math.cos(lean) + out * Math.sin(lean),
    z: z + up * Math.sin(lean) - out * Math.cos(lean) + x * x * 7,
    skin: SKULL,
  });
  const toward = new Vector3(0, Math.sin(lean), -Math.cos(lean));
  const rim = (s: number, size: number, out: number): Corner[] =>
    round(10).map(([u, v]) => on(s * 0.033 + u * 0.025 * size, -v * 0.0185 * size, out));
  for (const s of [-1, 1]) {
    sculpt.patch(rim(s, 0.86, 0.003), LENS, toward);
    const [outer, inner] = [rim(s, 1.06, 0.004), rim(s, 0.82, 0.005)];
    outer.forEach((p, i) => {
      const j = (i + 1) % outer.length;
      sculpt.patch([p, outer[j], inner[j], inner[i]], paint, toward);
    });
    // Around the bulge of the hair, down to the free ear on the left and in under the hair on the right.
    const [mid, end] = s < 0 ? [-0.09, -0.103] : [0.092, 0.07];
    const arm: Corner[][] = [0.006, 0.001].map((up) => [on(s * 0.057, up, 0.003), { x: mid, y: 1.868 + up, z: -0.045, skin: SKULL }, { x: end, y: 1.834 + up, z: 0.008, skin: SKULL }]);
    for (const i of [0, 1]) sculpt.patch([arm[0][i], arm[0][i + 1], arm[1][i + 1], arm[1][i]], paint, new Vector3(s, 0.4, -0.4));
  }
  sculpt.patch([on(-0.01, 0.004, 0.005), on(0.01, 0.004, 0.005), on(0.01, -0.002, 0.005), on(-0.01, -0.002, 0.005)], paint, toward);
}
const LENS = 0xc9cdc4;

/** A heap of curls. Each curl is a lump, big on top and small at the neck. */
function mop(sculpt: Sculpt, paint: number): void {
  if (sculpt.fine) {
    curlyMop(sculpt, paint);
    return;
  }
  const rng = new Rng(7);
  const place = new Matrix4();
  const turn = new Quaternion();
  const curl = (degrees: number, y: number, size: number, off: number): void => {
    const a = (degrees * Math.PI) / 180;
    const near = AROUND.reduce((best, d, i) => (Math.abs(d - degrees) < Math.abs(AROUND[best] - degrees) ? i : best), 0);
    const p = onHead(near, Math.min(y, CROWN), off);
    const reach = Math.hypot(p.x, p.z);
    turn.setFromEuler(new Euler(rng.range(0, 6), rng.range(0, 6), rng.range(0, 6)));
    place.compose(
      new Vector3(Math.sin(a) * reach, y, -Math.cos(a) * reach),
      turn,
      new Vector3(size, size * rng.range(0.82, 1), size * rng.range(0.85, 1.05)),
    );
    const loose = y > 1.87 ? 0.6 : 0.25;
    sculpt.lump(place, 0, rng.chance(0.4) ? darker(paint, 0.85) : paint, [[BONE.head, 1 - loose], [HAIR_BONE, loose]]);
  };
  for (const a of [18, 342]) curl(a, 1.878, 0.044, 0.006);
  for (const a of [58, 100, 142, 180, 218, 260, 302]) curl(a, 1.868, 0.05, 0.004);
  for (const a of [92, 126, 160, 200, 234, 268]) curl(a, 1.806, 0.043, 0.002);
  for (const a of [0, 72, 144, 216, 288]) curl(a, 1.915, 0.05, 0.012);
  curl(0, 1.935, 0.056, -0.03);
}

/** One mass of curls that stands off the head, with a few loose ones around the edge. */
function curlyMop(sculpt: Sculpt, paint: number): void {
  const line = [1.862, 1.86, 1.846, 1.815, 1.79, 1.768, 1.76];
  const edge = AROUND.map((_, i) => line[Math.min(i, 12 - i)]);
  const loose: Skin = [[BONE.head, 0.6], [HAIR_BONE, 0.4]];
  const row = (t: number, off: number, up: number, skin: Skin): Corner[] =>
    edge.map((y, i) => {
      const p = onHead(i, y + (CROWN - y) * t, off);
      return { ...p, y: p.y + up, skin };
    });
  sculpt.skin(
    [
      row(0.02, 0.001, 0, SKULL),
      row(0, 0.02, 0, SKULL),
      row(0.2, 0.036, 0.004, SKULL),
      row(0.45, 0.041, 0.012, loose),
      row(0.7, 0.04, 0.024, loose),
      row(0.88, 0.033, 0.036, loose),
      row(0.98, 0.016, 0.047, loose),
    ],
    [darker(paint, 0.6), darker(paint, 0.85), paint, paint, paint, paint, paint],
    { end: true, across: 4, every: 0.013, relief: curls, hollows: 1.6, soft: 0.6 },
  );
  const rng = new Rng(7);
  const place = new Matrix4();
  const turn = new Quaternion();
  for (let i = 0; i < 8; i++) {
    const at = (i * 5) % 12;
    const p = onHead(at, edge[at] + rng.range(0.0, 0.055), 0.03);
    turn.setFromEuler(new Euler(rng.range(0, 6), rng.range(0, 6), rng.range(0, 6)));
    const size = rng.range(0.014, 0.021);
    place.compose(new Vector3(p.x, p.y, p.z), turn, new Vector3(size, size * 1.5, size));
    sculpt.lump(place, 0, rng.chance(0.5) ? darker(paint, 0.88) : paint, SKULL);
  }
}

/** Full and square, from ear to ear and well below the chin. */
function beard(sculpt: Sculpt, { hair: paint, jaw }: Outfit): void {
  // Highest at the sideburns, dipping under the cheekbones, up again for the mustache.
  const upper = [1.758, 1.756, 1.748, 1.79, 1.74, 1.73, 1.73];
  const row = (rise: number, off: number): Corner[] =>
    AROUND.map((_, i) => {
      const step = Math.min(i, 12 - i);
      const back = step >= 4;
      const p = onHead(i, upper[step] + rise, back ? -0.02 : off, jaw);
      return { ...p, z: back ? 0.01 : p.z };
    });
  const low = (y: number, width: number, front: number): Corner[] =>
    AROUND.map((a, i) => {
      const r = (a * Math.PI) / 180;
      const back = Math.min(i, 12 - i) >= 4;
      return { x: Math.sin(r) * width, y, z: back ? 0.0 : -Math.cos(r) * front - 0.012, skin: SKULL };
    });
  sculpt.skin(
    [row(0, 0.001), row(-0.008, 0.014), low(1.706, 0.076, 0.112), low(1.668, 0.066, 0.112), low(1.636, 0.045, 0.094), low(1.622, 0.02, 0.07)],
    [paint, paint, paint, darker(paint, 0.9), darker(paint, 0.8), darker(paint, 0.7)],
    { end: true, relief: beardStrands, soft: 0.5 },
  );
  sculpt.patch(
    [
      { x: -0.02, y: 1.728, z: -0.127, skin: SKULL },
      { x: 0.02, y: 1.728, z: -0.127, skin: SKULL },
      { x: 0.013, y: 1.72, z: -0.128, skin: SKULL },
      { x: -0.013, y: 1.72, z: -0.128, skin: SKULL },
    ],
    0x6b3d2f,
    new Vector3(0, 0, -1),
  );
}

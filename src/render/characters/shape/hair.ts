import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { Rng } from '../../../sim/rng.ts';
import { BONE, HAIR_BONE, HAIR_BONES } from '../bones.ts';
import { clumps } from './anatomy.ts';
import { AROUND, CROWN, darker, onHead } from './head.ts';
import type { Outfit } from './outfits.ts';
import type { Corner, Sculpt, Skin } from './sculpt.ts';

const SKULL: Skin = [[BONE.head, 1]];

/** Where a braid is pinned, and its joints down the back. */
const BRAID_TOP = new Vector3(0, 1.79, 0.118);
const BRAID_STEP = 0.098;

/** Resting joints of the loose hair, from the root to the tip. */
export function hairJoints(outfit: Outfit): Vector3[] {
  if (outfit.hairstyle === 'braid') {
    return Array.from({ length: HAIR_BONES }, (_, i) =>
      new Vector3(0, BRAID_TOP.y - i * BRAID_STEP, BRAID_TOP.z + Math.min(i, 2) * 0.012),
    );
  }
  return [new Vector3(0, 1.85, 0.01)];
}

export function hair(sculpt: Sculpt, outfit: Outfit): void {
  if (outfit.headband !== undefined) headband(sculpt, outfit.headband);
  switch (outfit.hairstyle) {
    case 'crop':
      cap(sculpt, outfit.hair, [1.872, 1.873, 1.862, 1.79, 1.79, 1.748, 1.738], 0.013, 0.012);
      break;
    case 'braid':
      cap(sculpt, outfit.hair, [1.884, 1.878, 1.858, 1.812, 1.786, 1.752, 1.746], 0.011, 0);
      braid(sculpt, outfit);
      break;
    case 'mop':
      mop(sculpt, outfit.hair);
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
  const rows = [row(0, 0.001), row(0.04, thick * 0.8), row(0.4, thick), row(0.78, thick), row(0.97, thick * 0.6)];
  sculpt.skin(rows, [paint, paint, paint, paint, paint], { end: true, relief: clumps, soft: 0.6 });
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
function braid(sculpt: Sculpt, outfit: Outfit): void {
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

/** A heap of curls. Each curl is a lump, big on top and small at the neck. */
function mop(sculpt: Sculpt, paint: number): void {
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
    { end: true },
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

import type { Vector3 } from 'three';
import type { Rng } from '../../sim/rng.ts';
import { FLOORS } from '../../sim/rules.ts';
import { lump, tube } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import type { Bay } from './facade.ts';
import { balconyBay, HEAD, LAYER, REVEAL, SILL, windowBay } from './facade.ts';
import type { Faces, Shine } from './faces.ts';
import { shade, shine } from './faces.ts';
import type { Lamps } from './lamps.ts';
import { NO_LAMP } from './lamps.ts';
import type { Lookout } from './lookouts.ts';

/** The two eleven-floor blocks: yours on the left (-x), the neighbor's on the right (+x). */
export const TOWER = {
  x: 37,
  z: -132,
  width: 17,
  depth: 12,
  floorHeight: 2.8,
  floors: FLOORS,
  /** Height of the ground floor entrance level below floor 1. */
  base: 1.6,
};

/** Along the front, from the edge next to the gap: the painted stripe, then window and balcony bays in turn. */
const STRIPE = 2;
const BAYS = [2.7, 3.45, 2.7, 3.45, 2.7];
/** Lamps on the roof: one for every floor that the points are worth past the eleventh. */
const ROOF_LAMPS = 9;
/** Paint of the insulation that some people put around their own flat. */
const PATCHES = [0xa5906c, 0x7d8471, 0x9a7a62, 0x808387, 0xb3a68f];

const half = TOWER.width / 2;
const front = TOWER.z + TOWER.depth / 2;
const eaves = TOWER.base + TOWER.floors * TOWER.floorHeight;
const brow = eaves + 0.95;

interface Team {
  light: number;
  /** The stripe and the top floor. */
  paint: number;
  numeral: number;
}

/** The lamps of one block. */
export interface Tower {
  /** Behind each opening: first by floor from the bottom, then along the front from the gap outward. */
  readonly windows: number[][];
  /** On the roof, from the gap outward. */
  readonly roof: number[];
}

/** Middle of a bay, from the middle of the front toward the outer edge. */
const bayMiddle = (bay: number): number => {
  let at = -half + STRIPE;
  for (let i = 0; i < bay; i++) at += BAYS[i];
  return at + BAYS[bay] / 2;
};

/** Middle of the glass of a window of the right block. */
export const windowSpot = (at: Lookout, out: Vector3): Vector3 =>
  out.set(
    TOWER.x + bayMiddle(at.bay),
    TOWER.base + (at.floor - 1) * TOWER.floorHeight + (SILL + HEAD) / 2,
    front - REVEAL,
  );

/** On the outer edge of a block's front, at the top of its highest lit floor. `side` is -1 for yours. */
export const scoreSpot = (side: 1 | -1, floors: number, out: Vector3): Vector3 =>
  out.set(side * (TOWER.x + half), TOWER.base + Math.min(floors, TOWER.floors) * TOWER.floorHeight, front);

/** Digits cut from straight strips, as if painted through a stencil. Each strip is left, bottom, right, top. */
const DIGITS: Record<string, { wide: number; strips: [number, number, number, number][] }> = {
  '1': { wide: 0.38, strips: [[0.14, 0, 0.38, 1], [0, 0.72, 0.14, 0.9]] },
  '5': {
    wide: 0.6,
    strips: [[0, 0.82, 0.6, 1], [0, 0.44, 0.2, 0.82], [0.2, 0.44, 0.6, 0.62], [0.4, 0.18, 0.6, 0.44], [0, 0, 0.6, 0.18]],
  },
};

function numeral(f: Faces, text: string, middle: number, foot: number, height: number, color: number, side: number, light: Shine): void {
  const gap = 0.16;
  const total = [...text].reduce((sum, digit) => sum + DIGITS[digit].wide, (text.length - 1) * gap);
  let at = -total / 2;
  for (const digit of text) {
    for (const [l, b, r, t] of DIGITS[digit].strips) {
      // The left block is built as a mirror image. Its numerals must not be.
      const edges = [(at + l) * side, (at + r) * side].sort((p, q) => p - q);
      f.rect(middle + edges[0] * height, foot + b * height, middle + edges[1] * height, foot + t * height, LAYER * 3, color, light);
    }
    at += DIGITS[digit].wide + gap;
  }
}

/** The painted measure on the edge next to the gap: a mark for every floor, five in the middle and eleven at the top. */
function stripe(f: Faces, team: Team, windows: number[][], side: number): void {
  const l = -half;
  const r = l + STRIPE;
  for (let k = 0; k < TOWER.floors; k++) {
    const floor = TOWER.base + k * TOWER.floorHeight;
    const light: Shine = { lamp: windows[k][0], share: [0.02, 0.18, 0.18, 0.02] };
    f.rect(l, floor, r, floor + TOWER.floorHeight, 0, shade(PALETTE.concrete, 0.96 + (k % 3) * 0.03), light);
    f.rect(l + 0.18, floor, r - 0.18, floor + TOWER.floorHeight, LAYER, shade(team.paint, 1 + (k % 2) * 0.06), light);
    if (k > 0) f.rect(l + 0.18, floor - 0.06, l + (k === 5 ? 1.82 : 0.75), floor + 0.06, LAYER * 2, team.numeral, light);
  }
  for (const [floor, text] of [[5, '5'], [11, '11']] as const) {
    const foot = TOWER.base + (floor - 1) * TOWER.floorHeight + 0.6;
    numeral(f, text, (l + r) / 2, foot, 1.55, team.numeral, side, shine(windows[floor - 1][0], 0.14));
  }
}

/** The brow above the top floor carries the lamps for points past eleven. */
function crown(f: Faces, lamps: Lamps, team: Team, side: number): number[] {
  const list: number[] = [];
  const step = TOWER.width / ROOF_LAMPS;
  for (let i = 0; i < ROOF_LAMPS; i++) {
    const lamp = lamps.add(team.light);
    list.push(lamp);
    const r = -half + (i + 0.5) * step;
    f.rect(r - step / 2, eaves - LAYER, r + step / 2, brow, LAYER, shade(team.paint, 0.8 + (i % 2) * 0.05), shine(lamp, 0.05, 0.34));
    f.block(r - 0.06, brow, -0.36, r + 0.06, brow + 0.34, -0.24, PALETTE.metalDark);
  }
  f.block(-half - 0.08, brow, -0.5, half + 0.08, brow + 0.12, 0.16, PALETTE.metal);
  for (let i = 0; i < ROOF_LAMPS; i++) {
    const x = side * (TOWER.x - half + (i + 0.5) * step);
    f.add(lump(0.36, 1, 0x5f574f, { x, y: brow + 0.62, z: front - 0.3 }), shine(list[i], 1.12));
    f.add(tube(0.12, 0.3, 0.14, 6, PALETTE.metalDark, { x, y: brow + 0.98, z: front - 0.3 }));
  }
  return list;
}

/** Machine room, vents and aerials. Different on the two blocks, so their outlines differ too. */
function rooftop(f: Faces, side: number): void {
  const top = eaves + 0.6;
  const back = front - 3.5;
  const mast = (r: number, height: number, bars: number): void => {
    const x = side * TOWER.x + r;
    f.add(tube(0.045, 0.07, height, 4, PALETTE.metalDark, { x, y: top + height / 2, z: back }));
    for (let i = 0; i < bars; i++) {
      f.add(tube(0.035, 0.035, 1.7 - i * 0.28, 3, PALETTE.metalDark, { x, y: top + height - 0.25 - i * 0.42, z: back, rz: Math.PI / 2 }));
    }
  };
  const room = (r: number, w: number, h: number): void => {
    f.wall(side * TOWER.x + r, top, back).block(-w / 2, 0, -3, w / 2, h, 0, shade(PALETTE.concreteDark, 0.95));
    f.block(-w / 2 - 0.2, h, -3.2, w / 2 + 0.2, h + 0.18, 0.2, PALETTE.metal);
    f.rect(-w * 0.28, h * 0.35, w * 0.05, h * 0.7, LAYER, PALETTE.windowDark);
  };
  if (side < 0) {
    room(2.2, 5.4, 2.9);
    room(-3.4, 2.4, 1.7);
    mast(1.2, 7.4, 4);
    mast(-6.2, 3.6, 3);
    mast(6.9, 2.8, 2);
  } else {
    room(-1.6, 4.4, 2.6);
    room(4.6, 3, 3.4);
    mast(-6.4, 4.4, 3);
    mast(4.1, 7.8, 4);
    mast(7.2, 2.6, 2);
  }
}

/** Plinth, steps, door and canopy at the foot of the stripe. */
function entrance(f: Faces): void {
  const m = -half + STRIPE / 2;
  f.rect(-half, 0, half, TOWER.base, LAYER, shade(PALETTE.concreteDark, 0.8));
  for (let i = 0; i < 5; i++) f.rect(-4.8 + i * 2.7, 0.7, -4 + i * 2.7, 1.1, LAYER * 2, PALETTE.windowDark);
  f.block(m - 1.5, 0, 0, m + 1.7, 0.3, 2.6, PALETTE.concreteDark);
  f.rect(m - 0.75, 0.3, m + 0.75, 2.5, LAYER * 3, shade(PALETTE.metalDark, 1.1));
  f.rect(m - 0.03, 0.3, m + 0.03, 2.5, LAYER * 4, PALETTE.concrete);
  f.block(m - 1.7, 2.65, 0, m + 1.9, 2.9, 2.4, shade(PALETTE.concrete, 1.1));
  f.block(m + 1.5, 0.3, 0.2, m + 1.75, 2.65, 2.2, PALETTE.concreteDark);
}

/** Bare end walls: big panels, tar in the joints, and a patch where someone was cold. */
function endWall(f: Faces, rng: Rng, team: Team): void {
  const w = TOWER.depth;
  for (let k = 0; k < TOWER.floors; k++) {
    const floor = TOWER.base + k * TOWER.floorHeight;
    for (let i = 0; i < 4; i++) {
      const a = -w / 2 + (i * w) / 4;
      const patch = rng.chance(0.07) ? PATCHES[Math.floor(rng.next() * PATCHES.length)] : PALETTE.concrete;
      f.rect(a, floor, a + w / 4, floor + TOWER.floorHeight, 0, shade(patch, rng.range(0.92, 1.04)));
    }
    f.rect(-w / 2, floor - 0.06, w / 2, floor + 0.06, LAYER, PALETTE.seam);
  }
  for (let i = 1; i < 4; i++) {
    const a = -w / 2 + (i * w) / 4;
    f.rect(a - 0.05, TOWER.base, a + 0.05, eaves, LAYER, PALETTE.seam);
  }
  f.rect(-w / 2, 0, w / 2, TOWER.base, 0, shade(PALETTE.concreteDark, 0.8));
  f.rect(-w / 2, eaves, w / 2, brow + 0.12, 0, shade(team.paint, 0.75));
}

/**
 * One eleven-floor block. `side` -1 stands on the left and is the mirror image
 * of the right one. `lookouts` are the windows where neighbors appear.
 */
export function buildTower(f: Faces, lamps: Lamps, rng: Rng, side: 1 | -1, team: Team, lookouts: readonly Lookout[] = []): Tower {
  const windows: number[][] = [];
  for (let k = 0; k < TOWER.floors; k++) windows.push(BAYS.map(() => lamps.add(team.light)));

  const x = side * TOWER.x;
  f.wall(x, 0, front, 0, side);
  for (let k = 0; k < TOWER.floors; k++) {
    const goal = k === TOWER.floors - 1;
    const floor = TOWER.base + k * TOWER.floorHeight;
    BAYS.forEach((width, i) => {
      const m = bayMiddle(i);
      const own = rng.chance(0.13) ? PATCHES[Math.floor(rng.next() * PATCHES.length)] : PALETTE.concrete;
      const bay: Bay = {
        left: m - width / 2,
        right: m + width / 2,
        floor,
        top: floor + TOWER.floorHeight,
        lamp: windows[k][i],
        below: k > 0 ? windows[k - 1][i] : NO_LAMP,
        wall: shade(goal ? team.paint : own, rng.range(0.95, 1.05)),
        clad: goal ? shade(team.paint, 0.9) : undefined,
        stand: lookouts.find((at) => at.floor === k + 1 && at.bay === i)?.stand,
      };
      if (i % 2) balconyBay(f, rng, bay);
      else windowBay(f, rng, bay);
    });
    // The line under the top floor is the finish line.
    f.rect(-half + STRIPE, floor - (goal ? 0.1 : 0.05), half, floor + (goal ? 0.1 : 0.05), LAYER, goal ? team.numeral : PALETTE.seam);
  }
  stripe(f, team, windows, side);
  entrance(f);
  const roof = crown(f, lamps, team, side);
  f.wall(x - half, 0, TOWER.z, -Math.PI / 2);
  endWall(f, rng, team);
  f.wall(x + half, 0, TOWER.z, Math.PI / 2);
  endWall(f, rng, team);
  rooftop(f, side);
  return { windows, roof };
}

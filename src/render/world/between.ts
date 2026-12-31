import type { BufferGeometry } from 'three';
import type { Rng } from '../../sim/rng.ts';
import { PALETTE } from '../palette.ts';
import type { Faces } from './faces.ts';
import { shade, shine } from './faces.ts';
import type { Lamps } from './lamps.ts';
import { roundTree } from './trees.ts';

/**
 * What stands between the houses of the yard and the two towers: old houses, a bus depot, a sports hall. All of it
 * keeps clear of the towers as seen from anywhere on the court, and is low enough to stay behind the poplars.
 */

function dusk(lamps: Lamps, color: number, bright: number): number {
  const lamp = lamps.add(color);
  lamps.atDusk(lamp, bright);
  return lamp;
}

/** Four walls of a house around x, z. `front` draws what is on the side that looks at the yard, `end` on the right and the left one. */
function house(f: Faces, x: number, z: number, turn: number, wide: number, deep: number, tall: number, wall: number, front: () => void, end: () => void): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (r: number, o: number, t: number): Faces => f.wall(x + r * c + o * s, 0, z - r * s + o * c, turn + t);
  at(0, deep / 2, 0).rect(-wide / 2, -0.3, wide / 2, tall, 0, wall);
  front();
  for (const side of [-1, 1]) {
    at((side * wide) / 2, 0, (side * Math.PI) / 2).rect(-deep / 2, -0.3, deep / 2, tall, 0, shade(wall, 0.95));
    end();
  }
  at(0, 0, 0);
}

/** The depot: a saw-tooth roof, gates, and the buses that have come home. */
export function depot(f: Faces, lamps: Lamps, x: number, z: number, turn: number): void {
  const [W, D, H] = [36, 18, 7.4];
  const inside = dusk(lamps, 0xffc98a, 0.8);
  const wall = 0xb98f72;
  const gates = 6;
  const bay = W / gates;
  house(f, x, z, turn, W, D, H, wall, () => {
    f.rect(-W / 2, H - 0.7, W / 2, H, 0.08, 0xd9ccb0);
    for (let i = 0; i < gates; i++) {
      const m = -W / 2 + (i + 0.5) * bay;
      f.rect(m - 2.1, 0, m + 2.1, 4.2, 0.06, 0xd9ccb0);
      if (i % 3 === 1) f.rect(m - 1.8, 0, m + 1.8, 3.9, 0.1, 0x3b3a3c, shine(inside, 0.9, 0.7));
      else {
        f.rect(m - 1.8, 0, m + 1.8, 3.9, 0.1, i % 2 ? 0x6f9a97 : 0x638b8a);
        f.rect(m - 1.5, 2.5, m + 1.5, 3.4, 0.14, PALETTE.windowDark, shine(inside, 0.85));
        f.rect(m - 0.05, 0, m + 0.05, 3.9, 0.16, 0x4d6c6c);
      }
    }
  }, () => {
    for (const r of [-5, 0, 5]) f.rect(r - 1.4, 1.8, r + 1.4, 4, 0.06, PALETTE.windowDark, shine(inside, 0.85));
  });
  // Each tooth of the roof looks at us with a slope, and lets the light in from the other side.
  const teeth = 6;
  for (let i = 0; i < teeth; i++) {
    const [a, b] = [-W / 2 + (i / teeth) * W, -W / 2 + ((i + 1) / teeth) * W];
    const [front, back, top] = [D / 2, -D / 2, H + 2.6];
    f.tri([a, H, front], [b, H, front], [a, top, front], shade(wall, 1.04));
    f.quad([a, H, back], [a, H, front], [a, top, front], [a, top, back], PALETTE.windowDark, shine(inside, 0.85));
    f.quad([a, top, front], [b, H, front], [b, H, back], [a, top, back], i % 2 ? 0x8b827a : 0x7f776f);
  }
  // Three buses outside.
  for (const [r, o, yaw, color] of [[-11, 15, 0.12, 0x6f9a97], [-3.4, 16.5, 0.05, 0xc07a52], [13.5, 15.5, -0.1, 0x6f9a97]] as const) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    house(f, x + r * c + o * s, z - r * s + o * c, turn + yaw, 2.6, 10, 3, color, () => {
      f.rect(-1.3, 1.4, 1.3, 3, 0.03, 0xe2d6bc);
      f.rect(-1.1, 1.5, 1.1, 2.5, 0.06, PALETTE.windowDark);
      f.rect(-0.7, 2.6, 0.7, 2.9, 0.06, 0x33302c, shine(inside, 0.7));
    }, () => {
      f.rect(-5, 1.4, 5, 3, 0.03, 0xe2d6bc);
      f.rect(-4.7, 1.55, 4.7, 2.5, 0.06, PALETTE.windowDark);
    });
    f.quad([-1.3, 3, 5], [1.3, 3, 5], [1.3, 3, -5], [-1.3, 3, -5], 0xcfc5b0);
  }
}

/** The sports hall: a round roof and tall windows, lit while somebody trains. */
export function sportsHall(f: Faces, lamps: Lamps, x: number, z: number, turn: number): void {
  const [W, D, H, rise] = [30, 20, 7, 4];
  const inside = dusk(lamps, 0xffe0ac, 0.95);
  const wall = 0xb9a184;
  const steps = 8;
  const arch = (i: number): [number, number] => {
    const a = Math.PI * (1 - i / steps);
    return [(Math.cos(a) * W) / 2, H + Math.sin(a) * rise];
  };
  house(f, x, z, turn, W, D, H, wall, () => {
    for (let i = 0; i < steps; i++) f.quad([arch(i)[0], H, 0], [arch(i + 1)[0], H, 0], [...arch(i + 1), 0], [...arch(i), 0], shade(wall, 1.02));
    // One wide window under the arch, in panes.
    for (let i = 0; i < 9; i++) {
      const r = -10.8 + i * 2.4;
      const top = H - 0.4 + rise * Math.sqrt(Math.max(0, 1 - (Math.abs(r + 1.2) / 13.5) ** 2)) * 0.8;
      f.rect(r + 0.12, 3.5, r + 2.28, top, 0.06, PALETTE.windowDark, shine(inside, 0.86, 0.95));
    }
    f.rect(-4, 0, 4, 2.7, 0.06, 0x7f95a6);
    f.rect(-3.4, 0.2, 3.4, 2.4, 0.1, PALETTE.windowDark, shine(inside, 0.9));
    f.block(-4.6, 2.7, 0, 4.6, 3, 2.4, 0xb4a890);
    for (const s of [-1, 1]) f.rect(s * 9.5 - 3.6, 0.4, s * 9.5 + 3.6, 2.5, 0.06, 0xb97a5a);
  }, () => {
    for (let i = 0; i < 4; i++) f.rect(-8.6 + i * 4.6, 2.4, -5.2 + i * 4.6, 4.9, 0.06, PALETTE.windowDark, shine(inside, 0.86));
  });
  for (let i = 0; i < steps; i++) {
    const [a, b] = [arch(i), arch(i + 1)];
    f.quad([a[0] * 1.02, a[1] + 0.12, D / 2 + 0.4], [b[0] * 1.02, b[1] + 0.12, D / 2 + 0.4], [b[0] * 1.02, b[1] + 0.12, -D / 2], [a[0] * 1.02, a[1] + 0.12, -D / 2], i % 2 ? 0x7c8f92 : 0x84979a);
  }
}

/** A house with rows of windows under a pitched roof: the school, and the older two-floor houses beside the gardens. */
export function lowHouse(f: Faces, lamps: Lamps, rng: Rng, x: number, z: number, turn: number, wide: number, floors: number, wall: number, roof: number): void {
  const deep = floors > 2 ? 13 : 10;
  const H = floors * 3 + 0.8;
  const homes = [dusk(lamps, 0xf0bd77, 0.55), dusk(lamps, 0xe2a35f, 0.45)];
  const window = (r: number, k: number): void => {
    const light = rng.chance(0.4) ? shine(homes[Math.floor(rng.next() * 2)], 0.9) : undefined;
    f.rect(r - 0.95, 1.4 + k * 3, r + 0.95, 3.2 + k * 3, 0.05, 0xe6dcc8);
    f.rect(r - 0.78, 1.55 + k * 3, r + 0.78, 3.05 + k * 3, 0.1, PALETTE.windowDark, light);
  };
  const count = Math.round(wide / 3.4);
  house(f, x, z, turn, wide, deep, H, wall, () => {
    f.rect(-wide / 2, -0.3, wide / 2, 0.8, 0.05, shade(wall, 0.72));
    for (let k = 0; k < floors; k++) for (let i = 0; i < count; i++) {
      if (k === 0 && i % 5 === 2) f.rect(((i + 0.5) / count - 0.5) * wide - 0.8, 0, ((i + 0.5) / count - 0.5) * wide + 0.8, 2.5, 0.12, 0x7a5a44);
      else window(((i + 0.5) / count - 0.5) * wide, k);
    }
  }, () => {
    for (let k = 0; k < floors; k++) for (const r of [-deep / 4, deep / 4]) window(r, k);
  });
  const [w, d, top] = [wide / 2 + 0.4, deep / 2 + 0.5, H + 2.9];
  f.quad([-w, H - 0.1, d], [w, H - 0.1, d], [w - 3, top, 0], [-w + 3, top, 0], roof);
  f.quad([w, H - 0.1, -d], [-w, H - 0.1, -d], [-w + 3, top, 0], [w - 3, top, 0], shade(roof, 0.9));
  f.tri([w, H - 0.1, d], [w, H - 0.1, -d], [w - 3, top, 0], shade(roof, 1.06));
  f.tri([-w, H - 0.1, -d], [-w, H - 0.1, d], [-w + 3, top, 0], shade(roof, 0.95));
  for (let i = 0; i < Math.max(1, Math.round(wide / 13)); i++) f.block(-w + 5 + i * 11, H + 1.4, 0.4, -w + 6.1 + i * 11, top + 0.9, 1.5, PALETTE.brick);
}

/** Everything between, and the trees around it. */
export function buildBetween(f: Faces, lamps: Lamps, rng: Rng): BufferGeometry[] {
  depot(f, lamps, -57, -101, 0.3);
  sportsHall(f, lamps, 59, -99, -0.32);
  // The school on the right, past the painted wall, where the road ends, and older houses on both sides beside the gardens.
  lowHouse(f, lamps, rng, 98, -56, -0.85, 44, 3, 0xdcc08e, 0x8c5a45);
  lowHouse(f, lamps, rng, 92, -4, -1.35, 24, 2, 0xc99a7c, 0x6f6a66);
  lowHouse(f, lamps, rng, 101, 24, -1.6, 26, 2, 0xb9c0a4, 0x84523f);
  lowHouse(f, lamps, rng, -92, -32, 1.05, 26, 2, 0xd3b48a, 0x84523f);
  lowHouse(f, lamps, rng, -98, 0, 1.35, 24, 2, 0xa9b8b6, 0x6f6a66);
  lowHouse(f, lamps, rng, -96, -80, 0.75, 28, 2, 0xc99a7c, 0x77706a);
  // As far away as the towers, so wherever you stand they are beside them and never in front.
  lowHouse(f, lamps, rng, -74, -150, 0.34, 30, 5, 0xd9b27e, 0x84523f);
  lowHouse(f, lamps, rng, -106, -121, 0.6, 32, 4, 0xa9b8b6, 0x6f6a66);
  lowHouse(f, lamps, rng, 76, -150, -0.34, 32, 5, 0xc98f74, 0x6f6a66);
  lowHouse(f, lamps, rng, 109, -120, -0.65, 34, 4, 0xd3c49a, 0x84523f);
  // The old street between the two.
  lowHouse(f, lamps, rng, -21.5, -160, 0.1, 19, 3, 0xcfa07c, 0x84523f);
  lowHouse(f, lamps, rng, -3.5, -166, 0.02, 14, 2, 0xb3bba0, 0x77706a);
  lowHouse(f, lamps, rng, 17.5, -161, -0.08, 24, 3, 0xd6c090, 0x8c5a45);
  return ([[-74, -78, 7], [-66, -68, 6], [-80, -14, 6.5], [-78, -50, 7.4], [-85, 14, 6], [76, -72, 7.4], [72, -78, 6.4], [79, -30, 6.8], [80, 8, 6.2], [74, -14, 5.6], [47, -78, 6], [-30.5, -148, 7], [-11, -150, 6.4], [3.6, -152, 6], [30, -149, 7.2], [-57, -129, 8], [57.5, -129, 8]] as const).map(([x, z, height]) => roundTree(rng, { x, z, height }, 5));
}

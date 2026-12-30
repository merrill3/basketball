import { smooth } from '../../../sim/vec.ts';
import { curls } from './anatomy.ts';
import type { Coiffure } from './coiffure.ts';
import { band, heightAt, strandOf } from './coiffure.ts';
import type { Face } from './face.ts';
import { headOf } from './face.ts';
import { knot } from './hair.ts';
import type { Outfit } from './outfits.ts';
import type { Corner, Sculpt } from './sculpt.ts';

const RAD = Math.PI / 180;

/** Men's hair on a head with a face of its own: short, level on top, or twisted into a knot. Angles in degrees from the nose, lengths in meters. */
export interface Crop {
  /** The hairline from the forehead to the nape: angle and height. */
  line: Coiffure['line'];
  /** How far it stands off the skull at the sides and on top, and how much more over the forehead. */
  side: number;
  top: number;
  quiff: number;
  /** Combed to this side: how far a strand leans, 0 is straight back. */
  lean?: number;
  /** Level on top, this far above the skull, in small curls. */
  level?: number;
  /** Shaved finer toward the edge, over this height. */
  fade?: number;
  /** Twisted up into a knot. */
  knot?: boolean;
  locks?: Coiffure['locks'];
}

/** Height of the widest place of the skull, from which level hair goes straight up. */
const WIDEST = 1.862;

export function crop(sculpt: Sculpt, outfit: Outfit, face: Face, own: Crop): void {
  const head = headOf(face);
  const crown = face.head[face.head.length - 1].y;
  const n = sculpt.rough ? 12 : own.knot ? 42 : 48;
  const turns = Array.from({ length: n }, (_, i) => ((i / n) * 360 + 180) % 360 - 180);
  const edge = turns.map((d) => heightAt(own.line, Math.abs(d)) + (sculpt.fine ? 0.0016 * Math.sin(d * 0.31) + 0.0012 * Math.sin(d * 0.83 + 1) : 0));
  const strand = (x: number, z: number): number => x + (own.lean ?? 0) * z;
  const ridge = (c: Readonly<Corner>, t: number): number => {
    if (!sculpt.fine) return 0;
    if (own.level) return curls(c) * 0.3 * smooth(t / 0.4);
    return 0.0042 * (Math.abs(Math.sin(strand(c.x, c.z) * 105 + Math.sin(c.z * 40) * 0.4)) - 0.6) * smooth(t / 0.3);
  };
  const pushed = (c: Corner, by: number, up: number): Corner => {
    const size = Math.hypot(c.x, c.z) || 1;
    return { ...c, x: c.x * (1 + by / size), y: c.y + up, z: c.z * (1 + by / size) };
  };
  const round = (t: number): Corner[] =>
    turns.map((d, i) => {
      const front = Math.max(0, Math.cos(d * RAD)) ** 1.5;
      const thick = (own.side + (own.top - own.side) * smooth(t * 1.2) + own.quiff * front * smooth(t * 2.2)) * Math.min(1, t / (0.1 + 0.14 * front)) ** 0.7 + 0.0008;
      const c = head.at(d * RAD, edge[i] + (crown - edge[i]) * t, t < 1 ? thick * (1 - 0.75 * t ** 5) : 0);
      const r = ridge(c, t);
      return pushed(c, r, (own.top + own.quiff * front) * t ** 1.8 + r * 0.7);
    });
  const side = (t: number): Corner[] =>
    turns.map((d, i) => {
      const c = head.at(d * RAD, edge[i] + (Math.max(WIDEST, edge[i] + 0.004) - edge[i]) * t, 0.0008 + own.side * smooth(t * 1.3));
      const r = ridge(c, t);
      return pushed(c, r, 0);
    });
  const top = crown + (own.level ?? 0);
  const box = (k: number, share: number): Corner[] =>
    turns.map((d) => {
      const c = head.at(d * RAD, WIDEST, own.side + 0.004 * k);
      const at = { ...c, x: c.x * share, y: WIDEST + 0.006 + (top - WIDEST - 0.006) * k + 0.004 * (1 - share), z: 0.004 + (c.z - 0.004) * share };
      const r = ridge(at, 1);
      return pushed(at, r * share, r * 0.4);
    });
  const steps = sculpt.rough ? [0, 0.15, 0.4, 0.68, 0.9, 0.99] : [0, 0.06, 0.15, 0.27, 0.4, 0.54, 0.68, 0.8, 0.9, 0.96, 0.99];
  const rows = own.level
    ? [...(sculpt.rough ? [0, 0.42, 1] : [0, 0.1, 0.25, 0.42, 0.6, 0.8, 1]).map(side), box(0.3, 1), box(0.62, 1), box(0.92, 1), box(1, 0.93), box(1, 0.62), box(1, 0.25)]
    : steps.map(round);
  sculpt.skin(rows, rows.map(() => outfit.hair), {
    end: true, across: 1, every: 1, soft: own.level ? 0.4 : 0.55, hollows: 0.8,
    dye: own.fade === undefined ? undefined : {
      color: outfit.skin,
      share: ({ x, y, z }) => {
        const turn = Math.abs(Math.atan2(x, -z)) / RAD;
        return 0.7 * smooth((turn - 38) / 25) * (1 - smooth((y - heightAt(own.line, turn)) / own.fade!));
      },
    },
    tone: (c) => (own.level ? 0.9 + 14 * curls(c) : 0.76 + 0.4 * Math.abs(Math.sin(strand(c.x, c.z) * 105 + Math.sin(c.z * 40) * 0.4))),
  });
  if (outfit.headband !== undefined && !sculpt.rough) {
    band(sculpt, outfit.headband, (turn, y, off) => head.at(turn, y, own.side + 0.003 + off), 1.848);
  }
  if (sculpt.rough) return;
  for (const lock of own.locks ?? []) strandOf(sculpt, head, lock, outfit.hair);
  if (own.knot) knot(sculpt, outfit);
}

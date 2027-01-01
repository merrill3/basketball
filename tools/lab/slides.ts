// Plays whole games with the drawn body and measures two things about being fooled: how far the shoes slide over the court while
// it shows, in cm for each reaction (and in the same pictures without it), and how often a game shows it, small and large.
// Run: npx tsx tools/lab/slides.ts <person> [games] [beat or plain: crosses over on every beat, or every 1.3 s whenever it is] [first seed]
import { Vector3 } from 'three';
import type { PersonId } from '../../src/config.ts';
import { JOINT, Rig, SIDES, limbBone } from '../../src/render/characters/bones.ts';
import { Mover } from '../../src/render/characters/motion/mover.ts';
import { HEEL } from '../../src/render/characters/motion/stride.ts';
import { STYLES } from '../../src/render/characters/motion/style.ts';
import { hairJoints } from '../../src/render/characters/shape/hair.ts';
import { OUTFITS } from '../../src/render/characters/shape/outfits.ts';
import { ViewBuffer } from '../../src/render/view.ts';
import { BODIES } from '../../src/sim/body.ts';
import { Game } from '../../src/sim/game.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import type { GameEvent } from '../../src/sim/types.ts';
import { ScriptedPlayer } from '../scripted-player.ts';

const who = process.argv[2] as PersonId;
const games = Number(process.argv[3] ?? 6);
const plainly = process.argv[4] === 'plain';
const first = Number(process.argv[5] ?? 1);
const UP = new Vector3(0, 1, 0);
/** What is this close to the court touches it, in meters. */
const DOWN = 0.015;
/** The ball of the foot and the heel, seen from the ankle. */
const SOLE = [new Vector3(0, -JOINT.ankle.y, JOINT.toes.z - JOINT.ankle.z), new Vector3(0, -JOINT.ankle.y, HEEL + JOINT.toes.z - JOINT.ankle.z)];

const hair = hairJoints(OUTFITS[who]);
const { fooled, ...rest } = STYLES[who];
const slid = { shown: [] as number[], plain: [] as number[] };
const sizes: number[] = [];
const caught: number[] = [];
let trips = 0;
let larges = 0;
let minutes = 0;

for (let seed = first; seed < first + games; seed++) {
  const game = new Game({ seed, firstBall: (seed % 2) as 0 | 1, bodies: [BODIES.you, BODIES[who]] });
  const you = new ScriptedPlayer(0, seed * 7 + 1);
  const them = new Opponent(1, who, seed * 13 + 5);
  const views = new ViewBuffer(game);
  const figures = (['shown', 'plain'] as const).map((name) => {
    const rig = new Rig(hair);
    return { name, rig, mover: new Mover(rig, hair, name === 'shown' ? { ...rest, fooled } : rest), last: SIDES.map(() => SOLE.map(() => new Vector3())), sum: 0 };
  });
  let was = false;
  let wasLarge = false;
  let next = 0;
  while (game.phase !== 'over' && game.time < 400) {
    const events: GameEvent[] = [];
    for (let k = 0; k < 2; k++) {
      const input = you.update(game);
      if (plainly) {
        if (game.ball.owner === 0 && game.time > next) {
          input.crossover = true;
          if (game.time > next + 0.1) next = game.time + 1.3;
        }
      } else if (game.beatOf(0) === 1) input.crossover = true;
      game.step([input, them.update(game)]);
      views.capture(game);
      events.push(...game.events);
    }
    for (const e of events) {
      if (e.type === 'crossover' && e.player === 0 && e.caught > 0) caught.push(e.caught);
      if (e.type === 'stumble' && e.player === 1 && e.cause === 'crossover') trips++;
    }
    const view = views.sample(1);
    const me = view.players[1];
    for (const f of figures) f.mover.update(me, view.players[0], view, events, 1 / 60);
    const shows = (figures[0].mover as unknown as { fooled: { on: boolean; trips?: boolean; strength: number } }).fooled;
    for (const f of figures) {
      for (const side of SIDES) {
        const { units, yaw } = f.mover.moment;
        // A shoe slides when everything of it that touches the court moves.
        let least = Infinity;
        SOLE.forEach((part, i) => {
          const p = part.clone().applyMatrix4(f.rig.skeleton.bones[limbBone(side, 'foot')].matrixWorld).applyAxisAngle(UP, yaw).multiplyScalar(units.scale).add(new Vector3(me.x, me.y, me.z));
          const last = f.last[side][i];
          if (p.y < DOWN && last.y < DOWN) least = Math.min(least, Math.hypot(p.x - last.x, p.z - last.z));
          last.copy(p);
        });
        if (shows.on && was && !me.airborne && least < Infinity) f.sum += least;
      }
      if (was && !shows.on) {
        slid[f.name].push(f.sum * 100);
        f.sum = 0;
      }
    }
    const large = shows.on && (shows.trips ?? shows.strength > 0);
    if (shows.on && !was) sizes.push(shows.strength);
    if (large && !wasLarge) larges++;
    wasLarge = large;
    was = shows.on;
  }
  minutes += game.time / 60;
}
const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
const at = (l: number[], share: number): string => ([...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * share)] ?? 0).toFixed(0);
const row = (l: number[]): string => `mean ${mean(l).toFixed(0)}, half below ${at(l, 0.5)}, nine of ten below ${at(l, 0.9)}, most ${at(l, 1)}`;
const bins = (l: number[]): string => [0, 0.3, 0.5, 0.7, 0.9].map((from, i, all) => `${from}+ ${l.filter((v) => v >= from && v < (all[i + 1] ?? 9)).length}`).join('  ');
process.stdout.write(
  `${who}, ${games} games, ${(minutes / games).toFixed(1)} min each, crosses over ${plainly ? 'every 1.3 s' : 'on the beat'}\n` +
    `  shoes slide, cm a reaction: ${row(slid.shown)}  |  without it: ${row(slid.plain)}\n` +
    `  a game: ${(caught.length / games).toFixed(1)} crossovers catch, ${(trips / games).toFixed(1)} trips, ${(sizes.length / games).toFixed(1)} reactions show, ${(larges / games).toFixed(1)} of them large\n` +
    `  how much they catch: ${bins(caught)}\n  how large it shows:  ${bins(sizes)}\n`,
);

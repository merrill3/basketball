// How often a neighbor falls for shot fakes, and how far they are from somebody who spun, stepped back or hesitated. The one with the ball is another
// neighbor in the player's seat, on Medium, because they do all of it on purpose: Vasyl fakes most, Ostap spins most.
// Run: npx tsx tools/lab/fakes.ts <games> <who has the ball> [who guards] [levels]. BEFORE=1: not wise to crossovers.
// "Jumped" is any jump within 0.6 s after a fake from nearby, so a few of them were not meant for the fake.
import type { Level, PersonId } from '../../src/config.ts';
import { HOOP, LEVELS, TACTICS } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { NEIGHBORS } from '../../src/people.ts';
import { BODIES } from '../../src/sim/body.ts';
import type { Game } from '../../src/sim/game.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import { playMatch } from '../match.ts';

const AFTER = 0.6;
const NEAR = 2.5;
const [games = '200', ball = 'vasyl', guards = NEIGHBORS.join(','), levels = LEVELS.join(',')] = process.argv.slice(2);
const n = +games;
const att = ball as PersonId;
const t0 = tuningOf(att, 'medium');
const before = process.env.BEFORE !== undefined;
if (before) Object.assign(TACTICS.cross, { learns: 0, careful: 0 });
const apart = ({ players: [a, b] }: Game) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);

for (const who of guards.split(',') as PersonId[]) for (const level of levels.split(',') as Level[]) {
  if (who === att) continue;
  const t1 = before ? { ...tuningOf(who, level), crossBite: 1 } : tuningOf(who, level);
  const moves = { spin: { times: 0, gap: 0 }, stepBack: { times: 0, gap: 0 }, hesitation: { times: 0, gap: 0 } };
  let fakes = 0;
  let near = 0;
  let jumped = 0;
  let shots = 0;
  let behind = 0;
  for (let seed = 1; seed <= n; seed++) {
    let faked = -Infinity;
    const due: { move: 'spin' | 'stepBack' | 'hesitation'; at: number }[] = [];
    const first = new Opponent(0, t0, seed * 7 + 1);
    const watched = {
      update(game: Game) {
        while (due.length > 0 && game.time >= due[0].at) moves[due.shift()!.move].gap += apart(game);
        return first.update(game);
      },
    };
    playMatch(seed, [watched, new Opponent(1, t1, seed * 13 + 5)], (seed % 2) as 0 | 1, (e, game) => {
      const foe = game.players[1];
      if (e.type === 'fake' && e.player === 0) {
        fakes++;
        if (apart(game) < NEAR && foe.pos.y < 0.05) {
          near++;
          faked = game.time;
        }
      } else if (e.type === 'jump' && e.player === 1 && game.time - faked < AFTER) {
        jumped++;
        faked = -Infinity;
      } else if (e.type === 'move' && e.player === 0) {
        moves[e.move].times++;
        due.push({ move: e.move, at: game.time + AFTER });
      } else if (e.type === 'shot' && e.player === 1) {
        shots++;
        if (foe.pos.z < HOOP.boardFaceZ) behind++;
      }
    }, undefined, [t0.handle, t1.handle], [BODIES[att], BODIES[who]]);
  }
  const { spin, stepBack, hesitation } = moves;
  const gap = (m: typeof spin) => `${(m.times / n).toFixed(2)} a game, ${(m.gap / Math.max(1, m.times)).toFixed(2)} m apart after`;
  console.log(`${who.padEnd(6)} ${level.padEnd(6)} fakes ${(fakes / n).toFixed(2)} a game, ${near} near, jumped at ${Math.round((100 * jumped) / Math.max(1, near))}% | spins ${gap(spin)} | step backs ${gap(stepBack)} | hesitations ${gap(hesitation)} | own shots ${shots}, from behind the board ${behind}`);
}

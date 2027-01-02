// What one crossover and then a straight drive brings, every attack, against only driving. Neighbors who were just crossed push to the side
// less hard (`TACTICS.cross.careful`), and this is the price of it. Run: npx tsx tools/lab/cross-drive.ts <games> [people] [levels].
// BEFORE=1 takes away what they learned about crossovers. An attack lasts from getting the ball to losing it or scoring.
import type { Level, PersonId } from '../../src/config.ts';
import { LEVELS, TACTICS } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { NEIGHBORS } from '../../src/people.ts';
import { BODIES } from '../../src/sim/body.ts';
import type { Game } from '../../src/sim/game.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import { playMatch } from '../match.ts';
import { ScriptedPlayer } from '../scripted-player.ts';

const [games = '200', people = NEIGHBORS.join(','), levels = LEVELS.join(',')] = process.argv.slice(2);
const n = +games;
const before = process.env.BEFORE !== undefined;
if (before) Object.assign(TACTICS.cross, { learns: 0, careful: 0 });

function plays(id: PersonId, level: Level, play: 'crossover' | 'drive') {
  const own = tuningOf(id, level);
  const tuning = before ? { ...own, crossBite: 1 } : own;
  const c = { attacks: 0, points: 0, crosses: 0, wins: 0 };
  for (let seed = 1; seed <= n; seed++) {
    const mate = new ScriptedPlayer(0, seed * 7 + 1);
    const told = mate as unknown as { play: string };
    let mine = false;
    const first = {
      update(game: Game) {
        if (game.ball.owner === 1) mine = false;
        const starts = game.phase === 'live' && game.ball.owner === 0 && !mine;
        if (starts) {
          mine = true;
          c.attacks++;
        }
        const out = mate.update(game);
        // It rolls for a play of its own when the attack begins. After the crossover it goes over to driving by itself.
        if (starts || game.needsClear || told.play === 'outside' || told.play === 'pullUp') told.play = play;
        return out;
      },
    };
    const r = playMatch(seed, [first, new Opponent(1, tuning, seed * 13 + 5)], (seed % 2) as 0 | 1, (e) => {
      if (e.type === 'score') mine = false;
      else if (e.type === 'crossover' && e.player === 0) c.crosses++;
    }, undefined, ['calm', tuning.handle], [BODIES.you, BODIES[id]]);
    c.points += r.score[0];
    if (r.winner === 0) c.wins++;
  }
  return `${play === 'drive' ? 'only drives' : 'crosses once, drives'} ${(c.points / c.attacks).toFixed(3)} points an attack, wins ${Math.round((100 * c.wins) / n)}% (${(c.crosses / c.attacks).toFixed(2)} crossovers)`;
}

for (const id of people.split(',') as PersonId[]) for (const level of levels.split(',') as Level[]) {
  console.log(`${id.padEnd(6)} ${level.padEnd(6)} ${before ? 'BEFORE ' : ''}${plays(id, level, 'crossover')} | ${plays(id, level, 'drive')}`);
}

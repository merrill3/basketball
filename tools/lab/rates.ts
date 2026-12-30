// How often the scripted player wins, scores and gets blocked when opponents put their hands up this often. Run: npx tsx tools/lab/rates.ts 0.5 200 ostap,zlata
import type { PersonId } from '../../src/config.ts';
import { HANDS_UP, LEVELS, TACTICS } from '../../src/config.ts';
import { BODIES } from '../../src/sim/body.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import { tuningOf } from '../../src/levels.ts';
import { playMatch } from '../match.ts';
import { ScriptedPlayer } from '../scripted-player.ts';

const [chance = '0.5', games = '200', people = 'tymko,vasyl,marko,lesia,zlata,ostap'] = process.argv.slice(2);
TACTICS.handsUp.chance = Number(chance);
if (process.env.REACH) (HANDS_UP.lane as any).reach = +process.env.REACH;
if (process.env.LANE) HANDS_UP.lane.slow = Number(process.env.LANE);
const n = Number(games);
for (const who of people.split(',') as PersonId[]) {
  const row = LEVELS.map((level) => {
    let wins = 0;
    let blocks = 0;
    let steals = 0;
    for (let seed = 1; seed <= n; seed++) {
      const tuning = tuningOf(who, level);
      const r = playMatch(seed, [new ScriptedPlayer(0, seed * 7 + 1), new Opponent(1, tuning, seed * 13 + 5)], (seed % 2) as 0 | 1, undefined, undefined, ['calm', tuning.handle], [BODIES.you, BODIES[who]]);
      if (r.winner === 0) wins++;
      blocks += r.stats[1].blocks;
      steals += r.stats[1].steals;
    }
    return `${level} win ${((100 * wins) / n).toFixed(0)}% blk ${(blocks / n).toFixed(2)} stl ${(steals / n).toFixed(2)}`;
  });
  console.log(`hands ${chance} ${who.padEnd(6)} ${row.join(' | ')}`);
}

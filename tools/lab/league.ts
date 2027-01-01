// The eight against each other, everybody in the player's seat as often as in the other. Shows who beats whom, and whether that is a
// ladder or a circle. Only to look at: nobody is tuned to win it, since a neighbor is not a thumb.
// Run: npx tsx tools/lab/league.ts [games per pair] [level] [part] [of parts]. Prints one line a pair: wins of the first.
import type { Level, PersonId } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { NEIGHBORS } from '../../src/people.ts';
import { BODIES } from '../../src/sim/body.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import { playMatch } from '../match.ts';

const [games = '200', level = 'medium', part = '0', parts = '1'] = process.argv.slice(2);

function winsOfFirst(a: PersonId, b: PersonId): number {
  let wins = 0;
  for (let i = 0; i < +games; i++) {
    // Every seed twice, with the seats changed. The first ball changes every two games.
    const seed = (i >> 1) + 1;
    const seats: [PersonId, PersonId] = i % 2 === 0 ? [a, b] : [b, a];
    const [t0, t1] = seats.map((id) => tuningOf(id, level as Level));
    const r = playMatch(seed, [new Opponent(0, t0, seed * 7 + 1), new Opponent(1, t1, seed * 13 + 5)], (seed % 2) as 0 | 1, undefined, undefined, [t0.handle, t1.handle], [BODIES[seats[0]], BODIES[seats[1]]]);
    if (r.winner !== null && seats[r.winner] === a) wins++;
  }
  return (wins / +games) * 100;
}

const pairs = NEIGHBORS.flatMap((a, i) => NEIGHBORS.slice(i + 1).map((b) => [a, b] as const));
pairs.forEach(([a, b], i) => {
  if (i % +parts === +part) console.log(`${a} ${b} ${winsOfFirst(a, b).toFixed(0)}`);
});

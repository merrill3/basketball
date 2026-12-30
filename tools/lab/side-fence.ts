// What changes when the fences at the sides stand farther out, and what a loose ball does out there.
// Run: npx tsx tools/lab/side-fence.ts <games> <meters from the middle> <people>, for example: npx tsx tools/lab/side-fence.ts 200 9.4,15.9 lesia,ihor
import type { PersonId } from '../../src/config.ts';
import { BUILDS } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { bodyOf, BODIES } from '../../src/sim/body.ts';
import { FEET_X, FENCE } from '../../src/sim/court.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import { playMatch } from '../match.ts';
import { ScriptedPlayer } from '../scripted-player.ts';

const [games = '200', places = String(FENCE.x), people = 'lesia,ihor'] = process.argv.slice(2);
const n = Number(games);
/** Head height of somebody who sits, in meters. */
const SITS = 1.3;
const middle = (a: number[]): string => (a.sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0).toFixed(1);

console.log(`Medium, ${n} games each. Feet stop at ${FEET_X.toFixed(1)} m; "past" is a loose ball beyond that, before the end of the game.`);
for (const who of people.split(',') as PersonId[]) {
  for (const place of places.split(',').map(Number)) {
    FENCE.x = place;
    const tuning = tuningOf(who, 'medium');
    let wins = 0;
    let outs = 0;
    let saved = 0;
    let minutes = 0;
    let live = 0;
    const height: number[] = [];
    const farthest: number[] = [];
    for (let seed = 1; seed <= n; seed++) {
      const me = new ScriptedPlayer(0, seed * 7 + 1);
      let past = false;
      const watched = {
        update(game: Parameters<ScriptedPlayer['update']>[0]) {
          const { ball } = game;
          const x = Math.abs(ball.pos.x);
          const now = ball.owner === null && game.phase !== 'over' && x > FEET_X;
          if (now && !past) {
            height.push(ball.pos.y);
            farthest.push(x);
            if (game.phase === 'live') live++;
          } else if (now) farthest[farthest.length - 1] = Math.max(farthest[farthest.length - 1], x);
          past = now;
          return me.update(game);
        },
      };
      const result = playMatch(
        seed, [watched, new Opponent(1, tuning, seed * 13 + 5)], seed % 2 === 0 ? 0 : 1,
        (e) => {
          if (e.type === 'violation' && e.kind === 'outOfBounds') outs++;
          else if (e.type === 'rebound') saved++;
        },
        undefined, ['calm', tuning.handle], [BODIES.you, bodyOf(BUILDS[who])],
      );
      if (result.winner === 0) wins++;
      minutes += result.minutes;
    }
    const per = (count: number): string => (count / n).toFixed(2);
    console.log(
      `${who.padEnd(6)} fence ${place.toFixed(1)}: scripted player wins ${((100 * wins) / n).toFixed(1)}% | per game: out ${per(outs)}, rebounds ${per(saved)}, ${per(minutes)} min |`,
      `past ${per(height.length)} (in play ${per(live)}), ${height.filter((y) => y > SITS).length} of ${height.length} above ${SITS} m, middle one gets ${middle(farthest)} m out`,
    );
  }
}

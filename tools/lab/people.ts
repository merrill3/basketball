// What everybody does in whole games against the scripted player: for the steps about traits and difficulties.
// Run: npx tsx tools/lab/people.ts <games> [people] [levels], for example: npx tsx tools/lab/people.ts 200 zlata,ihor medium,hard
import type { Level, PersonId } from '../../src/config.ts';
import { BUILDS, LEVELS } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { NEIGHBORS } from '../../src/people.ts';
import { scriptedMatch } from '../match.ts';

const [games = '60', people = NEIGHBORS.join(','), levels = LEVELS.join(',')] = process.argv.slice(2);
const n = Number(games);
/** A move worked if its victim is off balance this many seconds later at the latest. */
const FOLLOWS = 0.6;

console.log(`Per game, over ${n} games each. wins: the scripted player's. Everything else is what the neighbor does.`);
for (const who of people.split(',') as PersonId[]) {
  for (const level of levels.split(',') as Level[]) {
    const c: Record<string, number> = {};
    const add = (what: string, by = 1): void => void (c[what] = (c[what] ?? 0) + by);
    for (let seed = 1; seed <= n; seed++) {
      let crossed = -Infinity;
      const { winner, stats, score, minutes } = scriptedMatch(seed, tuningOf(who, level), undefined, BUILDS[who], (e, game) => {
        if (e.type === 'stumble') {
          if (e.player === 0 && e.cause === 'crossover' && game.time - crossed < FOLLOWS) add('trips');
        } else if ('player' in e && e.player === 1) {
          if (e.type === 'crossover') {
            crossed = game.time;
            add(e.fake ? 'shoulder fakes' : 'crossovers');
          } else if (e.type === 'fake') add('shot fakes');
          else if (e.type === 'reach' || e.type === 'miss') add(e.type);
          else if (e.type === 'shot') {
            add('shots');
            const { kind, form, outside } = e.shot;
            add(kind === 'jumper' ? (outside ? 'outside' : 'mid') : form === 'floater' || form === 'euro' || form === 'reverse' ? form : kind);
          }
        }
      });
      const s = stats[1];
      add('wins', winner === 0 ? 100 : 0);
      add('points', score[1]);
      add('blocks', s.blocks);
      add('steals', s.steals);
      add('made', s.insideMade + s.outsideMade);
      add('minutes', minutes);
    }
    const per = (what: string, digits = 1): string => ((c[what] ?? 0) / n).toFixed(digits);
    const share = (what: string): string => {
      const percent = (100 * (c[what] ?? 0)) / Math.max(1, c.shots ?? 0);
      return `${percent.toFixed(percent > 0 && percent < 10 ? 1 : 0)}%`;
    };
    console.log(
      `${who.padEnd(6)} ${level.padEnd(6)} wins ${per('wins', 0)}% | points ${per('points')} blocks ${per('blocks', 2)} steals ${per('steals', 2)}, reaches ${per('reach')}, ${per('miss')} miss`,
      `| shots ${per('shots')}, in ${share('made')}: layup ${share('layup')} dunk ${share('dunk')} floater ${share('floater')} euro step ${share('euro')} reverse ${share('reverse')} mid ${share('mid')} outside ${share('outside')}`,
      `| shot fakes ${per('shot fakes')} shoulder fakes ${per('shoulder fakes')} crossovers ${per('crossovers')}, ${per('trips')} trip | ${per('minutes')} min`,
    );
  }
}

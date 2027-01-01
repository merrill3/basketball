// @ts-nocheck
// What an attack against Ihor is worth, by how far your baskets have drawn them out as it begins, and by how you play it. The way
// of playing is drawn by lot for every attack. This shows whether changing between the two can pay at all.
// Run: npx tsx tools/lab/payoff.ts <games> [level] [first seed]. TRY replaces values of TACTICS as in tells.ts, GAME=30 counts 2 and 3.
import { TACTICS } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { Rng } from '../../src/sim/rng.ts';
import { rulesOf } from '../../src/sim/rules.ts';
import { run, SLOW } from './thumb.ts';

const [games = '100', level = 'medium', first = '1'] = process.argv.slice(2);
Object.assign(TACTICS, JSON.parse(process.env.TRY ?? '{}'));
/** Counts like a game to 11 (1 and 2), but longer, for more attacks with Ihor drawn out. */
const rules = { ...rulesOf(process.env.GAME ?? '11'), target: 40, seconds: null };
const cell = {};
for (let seed = +first; seed < +first + +games; seed++) {
  const lot = new Rng(seed * 101 + 3);
  const opt = { hold: 0.72, guard: true, rules, play: 'drive' };
  let foe, had = false, key = null;
  run(seed, { id: 'ihor', tuning: tuningOf('ihor', level) }, SLOW, opt, {
    start(o) { foe = o; },
    step(game) {
      const has = game.phase === 'live' && game.ball.owner === 0;
      if (has && !had && key === null) {
        opt.play = ['drive', 'outside', 'pullUp'][Math.floor(lot.next() * 3)];
        key = `${foe.drawn < 0.25 ? 'at home' : foe.drawn < 0.75 ? 'half   ' : 'out    '} ${opt.play}`;
        (cell[key] ??= { n: 0, points: 0 }).n++;
      }
      had = has;
      if (game.ball.owner === 1 || game.phase === 'check') key = null;
    },
    event(e) { if (e.type === 'score' && e.player === 0 && key) cell[key].points += (e.shot.outside ? rules.outside : rules.inside) / rules.inside; },
  });
}
for (const k of Object.keys(cell).sort()) console.log(`${level} ${k.padEnd(18)} ${(cell[k].points / cell[k].n).toFixed(2)} baskets' worth an attack, ${cell[k].n} attacks`);

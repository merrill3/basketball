// @ts-nocheck
// What a tell is worth: how often it shows, and what a stand-in gains that knows it. Both steer slowly and hold Guard (thumb.ts).
// Run: npx tsx tools/lab/tells.ts <games> [people] [levels] [first seed]. Numbers are per game, the gain is reader minus guard.
// Against Ihor also somebody who always drives, and one who always shoots from outside: the scripted offense mixes its plays, so it half does what a reader would.
import { LEVELS, TACTICS } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { hoopDistance } from '../../src/sim/court.ts';
import { rulesOf } from '../../src/sim/rules.ts';
import { run, SLOW } from './thumb.ts';

const [games = '60', people = 'marko,lesia,ihor', levels = LEVELS.join(','), first = '1'] = process.argv.slice(2);
const n = +games;
/** TRY='{"comesOut":3}' replaces values of TACTICS for this run only. */
for (const [key, value] of Object.entries(JSON.parse(process.env.TRY ?? '{}'))) TACTICS[key] = typeof value === 'object' && !Array.isArray(value) ? { ...TACTICS[key], ...value } : value;
/** GAME=4:00 plays another kind of game than the usual one to 11. */
const rules = rulesOf(process.env.GAME ?? '11');
/** OFF=1 switches the habits off, for what the same reader would gain without them. */
const off = process.env.OFF ? { runUp: 0, stops: 0, drawnOut: 0, home: { x: 0, pull: 0 } } : {};

for (const id of people.split(',')) for (const level of levels.split(',')) {
  const sides = {};
  for (const reads of id === 'ihor' ? (process.env.ONLY ? [false, true] : [false, true, 'drives', 'shoots']) : [false, true]) {
    const c = {};
    const add = (k, by = 1) => (c[k] = (c[k] ?? 0) + by);
    for (let seed = +first; seed < +first + n; seed++) {
      let foe, was = null, wasStop = null, halted = -9, fromStop = -9, backed = -9, went = -9, stepped = -9, drawn = 0;
      const g = run(seed, { id, tuning: { ...tuningOf(id, level), ...off } }, SLOW, { hold: 0.72, guard: true, rules, reads: reads === true, play: { drives: 'drive', shoots: 'outside' }[reads] }, {
        start(o) { foe = o; },
        step(game, rig, t) {
          if (foe.runUp === 'goes' && was !== 'goes') { add('run-ups'); went = t; }
          was = foe.runUp;
          if (foe.stop === 'stands' && wasStop !== 'stands') { add('stops'); halted = t; }
          wasStop = foe.stop;
          if (game.players[1].shot && halted > 0) { if (t - halted < 1.4) { add('stop shots'); fromStop = t; add('stop time', t - halted); if (backed > halted) add('stop back shots'); } halted = -9; }
          if (game.phase === 'live' && game.ball.owner === 0) { add('guards', hoopDistance(game.players[1].pos)); add('guardSteps'); }
          if (foe.drawn > 0.95 && drawn <= 0.95) add('drawn out');
          drawn = foe.drawn;
        },
        event(e, game, t) {
          if (e.type === 'score' && e.player === 1 && t - fromStop < 2.5) { add('stop made'); fromStop = -9; }
          if (e.type === 'block' && e.player === 0 && t - fromStop < 1) add('stop blocked');
          if (e.type === 'move' && e.player === 1 && e.move === 'stepBack') { add('step backs'); stepped = backed = t; }
          if (e.type === 'shot' && e.player === 1) {
            add('shots');
            const far = e.shot.outside;
            if (far) add('outside');
            if (e.shot.kind === 'dunk') add('dunks');
            if (t - went < 2.2) { add('after run-up'); add(`run-up ${e.shot.kind}`); went = -9; }
            if (t - stepped < 1) { add('step back shots'); if (far) add('step back outside'); stepped = -9; }
            if (far && game.players[1].pos.x < -2) add('outside left');
          }
        },
      });
      add('win', g.winner === 0 ? 100 : 0);
      add('for', g.score[0]); add('against', g.score[1]);
      add('made', g.stats[1].insideMade + g.stats[1].outsideMade); add('made outside', g.stats[1].outsideMade);
      add('steals', g.stats[1].steals); add('blocks', g.stats[1].blocks); add('fta', g.time / 60);
    }
    sides[String(reads)] = c;
  }
  const v = (c, k) => (c[k] ?? 0) / n;
  const pc = (c, a, b) => `${Math.round((100 * (c[a] ?? 0)) / Math.max(1, c[b] ?? 0))}%`;
  for (const [name, c] of [['guard ', sides.false], ['reader', sides.true], ['drives', sides.drives], ['shoots', sides.shoots]]) {
    if (!c) continue;
    console.log(`${id.padEnd(5)} ${level.padEnd(6)} ${name} wins ${v(c, 'win').toFixed(0)}% | ${v(c, 'for').toFixed(1)}:${v(c, 'against').toFixed(1)} | shots ${v(c, 'shots').toFixed(1)} in ${pc(c, 'made', 'shots')}, outside ${pc(c, 'outside', 'shots')} (in ${pc(c, 'made outside', 'outside')}, from the left ${pc(c, 'outside left', 'outside')}), dunks ${pc(c, 'dunks', 'shots')}`
      + ` | run-ups ${v(c, 'run-ups').toFixed(1)}: shots ${v(c, 'after run-up').toFixed(1)}, dunks ${v(c, 'run-up dunk').toFixed(1)}, layups ${v(c, 'run-up layup').toFixed(1)} | step backs ${v(c, 'step backs').toFixed(1)}, shots ${v(c, 'step back shots').toFixed(1)}, outside ${v(c, 'step back outside').toFixed(1)}`
      + ` | stops ${v(c, 'stops').toFixed(1)}: shots ${v(c, 'stop shots').toFixed(1)}, of them after a step back ${v(c, 'stop back shots').toFixed(1)}, ${((c['stop time'] ?? 0) / Math.max(1, c['stop shots'] ?? 0)).toFixed(2)} s after it, made ${pc(c, 'stop made', 'stop shots')}, blocked ${pc(c, 'stop blocked', 'stop shots')}`
      + ` | guards at ${((c.guards ?? 0) / Math.max(1, c.guardSteps)).toFixed(1)} m, drawn out ${v(c, 'drawn out').toFixed(1)} | steals ${v(c, 'steals').toFixed(2)} blocks ${v(c, 'blocks').toFixed(2)}`);
  }
}

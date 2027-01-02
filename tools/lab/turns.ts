// Plain hard turns against somebody who is wise to crossovers, which a thumb makes without meaning to. The dribbler runs from side to side
// four times near them, the first turn with a crossover and the rest without, and then drives. Shows how far apart the two are to the side half a second after each plain turn,
// and what the attack brings. Run: npx tsx tools/lab/turns.ts <games> [people] [levels]. BEFORE=1: not wise to crossovers.
import type { Level, PersonId } from '../../src/config.ts';
import { LEVELS, TACTICS } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { NEIGHBORS } from '../../src/people.ts';
import { BODIES } from '../../src/sim/body.ts';
import type { Game } from '../../src/sim/game.ts';
import { STEP } from '../../src/sim/game.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import type { PlayerInput } from '../../src/sim/types.ts';
import { playMatch } from '../match.ts';
import { ScriptedPlayer } from '../scripted-player.ts';

const LEG = 0.6;
const TURNS = 4;
const AFTER = 0.5;
const [games = '200', people = NEIGHBORS.join(','), levels = LEVELS.join(',')] = process.argv.slice(2);
const n = +games;
const before = process.env.BEFORE !== undefined;
if (before) Object.assign(TACTICS.cross, { learns: 0, careful: 0 });

for (const id of people.split(',') as PersonId[]) for (const level of levels.split(',') as Level[]) {
  const own = tuningOf(id, level);
  const tuning = before ? { ...own, crossBite: 1 } : own;
  const c = { attacks: 0, points: 0, turns: 0, off: 0, wins: 0 };
  for (let seed = 1; seed <= n; seed++) {
    const mate = new ScriptedPlayer(0, seed * 7 + 1);
    const told = mate as unknown as { play: string };
    let mine = false;
    let leg = 0;
    let turned = 0;
    let side = 1;
    let look = Infinity;
    const first = {
      update(game: Game): PlayerInput {
        const [me, foe] = game.players;
        const has = game.phase === 'live' && game.ball.owner === 0;
        if (game.ball.owner === 1) mine = false;
        if (has && !mine) {
          mine = true;
          c.attacks++;
          turned = 0;
          leg = 0;
          side = me.pos.x > 0 ? -1 : 1;
        }
        const out = mate.update(game);
        told.play = 'drive';
        if (game.time >= look) {
          look = Infinity;
          const d = Math.max(0.3, Math.hypot(me.pos.x, me.pos.z));
          c.turns++;
          c.off += Math.abs((foe.pos.x * me.pos.z - foe.pos.z * me.pos.x) / d);
        }
        if (!has || game.needsClear || me.shot || game.shotClock < 4 || turned > TURNS) return out;
        leg += STEP;
        out.crossover = false;
        out.shoot = false;
        const edge = Math.abs(me.pos.x) > 5 && Math.sign(me.pos.x) === side;
        if ((leg > LEG || edge) && Math.hypot(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z) < 2.5) {
          leg = 0;
          side = -side;
          turned++;
          if (turned === 1) out.crossover = true;
          else look = game.time + AFTER;
        }
        out.moveX = side;
        out.moveZ = me.pos.z > 6 ? -0.25 : 0;
        out.sprint = false;
        return out;
      },
    };
    const r = playMatch(seed, [first, new Opponent(1, tuning, seed * 13 + 5)], (seed % 2) as 0 | 1, (e) => {
      if (e.type === 'score') mine = false;
    }, undefined, ['calm', tuning.handle], [BODIES.you, BODIES[id]]);
    c.points += r.score[0];
    if (r.winner === 0) c.wins++;
  }
  console.log(`${id.padEnd(6)} ${level.padEnd(6)} ${before ? 'BEFORE ' : 'now    '}${(c.turns / n).toFixed(1)} plain turns a game, ${(c.off / Math.max(1, c.turns)).toFixed(2)} m to the side after, ${(c.points / c.attacks).toFixed(3)} points an attack, wins ${Math.round((100 * c.wins) / n)}%`);
}

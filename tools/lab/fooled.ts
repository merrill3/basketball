// How often a crossover of the player catches a neighbor, per person and level. Only measures.
// Run: npx tsx tools/lab/fooled.ts <games> [people] [levels]. TUNE='{"biteChance":0}' replaces values of everybody for this run only. plain: one crossover an attack when they are close. always: one whenever the
// hand is free and they are near. shown: caught at least this much, which is where the picture of being fooled begins (COUNTS in
// src/render/characters/motion/fooled.ts). trips: they lose their feet, which can
// happen more than once after the same crossover. In the shares each crossover counts once.
import { pathToFileURL } from 'node:url';
import type { Level, OpponentTuning, PersonId } from '../../src/config.ts';
import { LEVELS } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { NEIGHBORS } from '../../src/people.ts';
import { BODIES } from '../../src/sim/body.ts';
import type { Game } from '../../src/sim/game.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import { playMatch } from '../match.ts';
import { ScriptedPlayer } from '../scripted-player.ts';

const SHOWN = 0.3;
/** A crossover is a repeat this many seconds after the last one. */
const SOON = 8;

class Crosser extends ScriptedPlayer {
  private readonly always: boolean;
  constructor(seed: number, always: boolean) {
    super(0, seed);
    this.always = always;
  }
  override update(game: Game) {
    if (game.phase === 'live' && game.ball.owner === 0) {
      if (!this.always) (this as unknown as { play: string }).play = (this as unknown as { play: string }).play === 'drive' ? 'drive' : 'crossover';
    }
    const input = super.update(game);
    const [me, foe] = game.players;
    const near = Math.hypot(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z) < 2.5;
    if (this.always && game.phase === 'live' && game.ball.owner === 0 && me.action === 'free' && me.crossoverCooldown <= 0 && near && !input.shoot) input.crossover = true;
    return input;
  }
}

/** What a player who crosses over, once an attack or all the time, does to somebody over so many games. All of it added up. */
export function crossing(id: PersonId, tuning: OpponentTuning, games: number, always: boolean) {
  const c = { crosses: 0, shown: 0, trips: 0, fresh: 0, freshTrips: 0, again: 0, againTrips: 0, wins: 0 };
  for (let seed = 1; seed <= games; seed++) {
    let last = -Infinity;
    let fresh = true;
    let tripped = true;
    const r = playMatch(seed, [new Crosser(seed * 7 + 1, always), new Opponent(1, tuning, seed * 13 + 5)], (seed % 2) as 0 | 1, (e, game) => {
      if (e.type === 'crossover' && e.player === 0) {
        c.crosses++;
        fresh = game.time - last > SOON;
        last = game.time;
        tripped = false;
        c[fresh ? 'fresh' : 'again']++;
        if (e.caught >= SHOWN) c.shown++;
      } else if (e.type === 'stumble' && e.player === 1 && e.cause === 'crossover') {
        c.trips++;
        if (!tripped) c[fresh ? 'freshTrips' : 'againTrips']++;
        tripped = true;
      }
    }, undefined, ['calm', tuning.handle], [BODIES.you, BODIES[id]]);
    if (r.winner === 0) c.wins++;
  }
  return c;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [games = '100', people = NEIGHBORS.join(','), levels = LEVELS.join(',')] = process.argv.slice(2);
  const n = +games;
  for (const id of people.split(',') as PersonId[]) for (const level of levels.split(',') as Level[]) {
    const line = [false, true].map((always) => {
      const c = crossing(id, { ...tuningOf(id, level), ...JSON.parse(process.env.TUNE ?? '{}') }, n, always);
      const a = (x: number) => (x / n).toFixed(1);
      const share = (x: number, of: number) => `${Math.round((100 * x) / Math.max(1, of))}%`;
      return `${always ? 'always' : 'plain '} crosses ${a(c.crosses)}: shown ${a(c.shown)}, trips ${a(c.trips)}; first ones trip ${share(c.freshTrips, c.fresh)} of ${a(c.fresh)}, repeats ${share(c.againTrips, c.again)} of ${a(c.again)}, wins ${share(c.wins, n)}`;
    });
    console.log(`${id.padEnd(6)} ${level.padEnd(6)} ${line.join(' | ')}`);
  }
}

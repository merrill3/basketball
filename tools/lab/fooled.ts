// How often a crossover of the player catches a neighbor, per person and level. Only measures.
// Run: npx tsx tools/lab/fooled.ts <games> [people] [levels]. TUNE='{"biteChance":0}' replaces values of everybody for this run only. plain: one crossover an attack when they are close. always: one whenever the
// hand is free and they are near. shown: caught at least this much, which is where the picture of being fooled begins (COUNTS in
// src/render/characters/motion/fooled.ts). trips: they lose their feet, which can
// happen more than once after the same crossover.
import type { Level, PersonId } from '../../src/config.ts';
import { LEVELS } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { NEIGHBORS } from '../../src/people.ts';
import { BODIES } from '../../src/sim/body.ts';
import type { Game } from '../../src/sim/game.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import { playMatch } from '../match.ts';
import { ScriptedPlayer } from '../scripted-player.ts';

const [games = '100', people = NEIGHBORS.join(','), levels = LEVELS.join(',')] = process.argv.slice(2);
const n = +games;
const SHOWN = 0.3;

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

for (const id of people.split(',') as PersonId[]) for (const level of levels.split(',') as Level[]) {
  const line = [];
  for (const always of [false, true]) {
    const c = { crosses: 0, any: 0, shown: 0, trips: 0, wins: 0 };
    const t = { ...tuningOf(id, level), ...JSON.parse(process.env.TUNE ?? '{}') };
    for (let seed = 1; seed <= n; seed++) {
      const r = playMatch(seed, [new Crosser(seed * 7 + 1, always), new Opponent(1, t, seed * 13 + 5)], (seed % 2) as 0 | 1, (e) => {
        if (e.type === 'crossover' && e.player === 0) {
          c.crosses++;
          if (e.caught > 0) c.any++;
          if (e.caught >= SHOWN) c.shown++;
        } else if (e.type === 'stumble' && e.player === 1 && e.cause === 'crossover') c.trips++;
      }, undefined, ['calm', t.handle], [BODIES.you, BODIES[id]]);
      if (r.winner === 0) c.wins++;
    }
    const a = (x: number) => (x / n).toFixed(1);
    line.push(`${always ? 'always' : 'plain '} crosses ${a(c.crosses)}: a little ${a(c.any - c.shown)}, shown ${a(c.shown)} (${Math.round((100 * c.shown) / Math.max(1, c.crosses))}%), trips ${a(c.trips)} (${Math.round((100 * c.trips) / Math.max(1, c.crosses))}%), wins ${Math.round((100 * c.wins) / n)}%`);
  }
  console.log(`${id.padEnd(6)} ${level.padEnd(6)} ${line.join(' | ')}`);
}

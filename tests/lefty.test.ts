import { describe, expect, it } from 'vitest';
import { HANDLES, OPPONENT } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { NEIGHBORS } from '../src/people.ts';
import { BODIES } from '../src/sim/body.ts';
import { Game } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { ScriptedPlayer } from '../tools/scripted-player.ts';

/** How somebody goes about it over a few games: hands, sides and fakes. */
function habits(person: 'vasyl' | 'lesia', games: number) {
  const tuning = tuningOf(person, 'medium');
  const seen = { checks: 0, leftChecks: 0, jumpers: 0, leftJumpers: 0, passes: 0, leftPasses: 0, fakes: 0 };
  for (let seed = 1; seed <= games; seed++) {
    const game = new Game({ seed, firstBall: (seed % 2) as 0 | 1, bodies: [BODIES.you, BODIES[person]], handles: ['calm', tuning.handle] });
    const players = [new ScriptedPlayer(0, seed * 7 + 1), new Opponent(1, tuning, seed * 13 + 5)] as const;
    const [you, them] = game.players;
    let ahead = -1;
    for (let i = 0; i < 120 * 700 && game.phase !== 'over'; i++) {
      game.step([players[0].update(game), players[1].update(game)]);
      for (const e of game.events) {
        if (e.type === 'check' && e.offense === 1) {
          seen.checks++;
          if (them.ballHand < 0) seen.leftChecks++;
        } else if (e.type === 'shot' && e.player === 1 && e.shot.kind === 'jumper') {
          seen.jumpers++;
          if (them.ballHand < 0) seen.leftJumpers++;
        } else if (e.type === 'fake' && e.player === 1) seen.fakes += 1 / games;
      }
      if (game.phase !== 'live' || game.ball.owner !== 1 || game.needsClear) {
        ahead = -1;
        continue;
      }
      // Level with the defender on the way to the hoop: which shoulder was it?
      const d = Math.hypot(them.pos.x, them.pos.z);
      const [ux, uz] = [-them.pos.x / d, -them.pos.z / d];
      const [dx, dz] = [you.pos.x - them.pos.x, you.pos.z - them.pos.z];
      const now = dx * ux + dz * uz;
      if (ahead > 0 && now <= 0 && Math.hypot(dx, dz) < 1.8) {
        seen.passes++;
        if (dz * ux - dx * uz > 0) seen.leftPasses++;
      }
      ahead = now;
    }
  }
  return seen;
}

describe('a left-handed player', () => {
  it('is Vasyl, and nobody else', () => {
    expect(NEIGHBORS.filter((id) => HANDLES[OPPONENT[id].handle].shoots < 0)).toEqual(['vasyl']);
  });

  it('has the ball in the left hand from the very first play on', () => {
    for (const firstBall of [0, 1] as const) {
      const game = new Game({ seed: 3, firstBall, handles: ['calm', OPPONENT.vasyl.handle] });
      expect(game.players[firstBall].ballHand).toBe(firstBall === 1 ? -1 : 1);
    }
  });

  it('starts and shoots with the left, would rather go left, and fakes', { timeout: 60_000 }, () => {
    const vasyl = habits('vasyl', 24);
    const lesia = habits('lesia', 24);
    expect(vasyl.leftChecks).toBe(vasyl.checks);
    expect(vasyl.leftJumpers).toBe(vasyl.jumpers);
    expect(lesia.leftChecks + lesia.leftJumpers).toBe(0);
    expect(vasyl.leftPasses / vasyl.passes).toBeGreaterThan(0.6);
    expect(Math.abs(lesia.leftPasses / lesia.passes - 0.5)).toBeLessThan(0.12);
    expect(vasyl.fakes).toBeGreaterThan(1.5);
    expect(vasyl.fakes).toBeGreaterThan(lesia.fakes * 4);
  });
});

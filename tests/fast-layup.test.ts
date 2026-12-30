import { describe, expect, it } from 'vitest';
import { FINISH } from '../src/config.ts';
import { hoopDistance } from '../src/sim/court.ts';
import { STEP } from '../src/sim/game.ts';
import { has, liveGame, play } from './support/court.ts';

describe('a layup at full speed', () => {
  it('is let go in front of the ring, not under it, also a little late', () => {
    let shots = 0;
    let scored = 0;
    let nearest = 9;
    for (let seed = 1; seed <= 60; seed++) {
      const game = liveGame({ seed, me: [0, 7.5], foe: [-6, 9], who: ['lesia', 'you'] });
      let pressed = -1;
      const seen = play(
        game,
        4,
        (g, i) => {
          const p = g.players[0];
          if (pressed < 0 && p.pos.z < 2.2 + (seed % 9) * 0.1) pressed = i;
          // The ball stays in the hand until a moment after the top.
          const late = p.shot !== null && p.action === 'shoot' && p.actionTime > p.shot.apexTime + 0.05;
          if (p.shot?.kind === 'layup' && p.action === 'shoot') nearest = Math.min(nearest, hoopDistance(p.pos));
          return { moveZ: -1, sprint: pressed < 0, shoot: pressed >= 0 && !late && (i - pressed) * STEP < 1.2 };
        },
        undefined,
        (_, s) => has(s, 'score') || has(s, 'rebound') || has(s, 'pickup'),
      );
      if (!seen.some((e) => e.type === 'shot' && e.shot.kind === 'layup')) continue;
      shots++;
      if (has(seen, 'score')) scored++;
    }
    expect(shots).toBeGreaterThan(40);
    expect(nearest).toBeGreaterThan(FINISH.layupLeast.gap - 0.05);
    expect(scored / shots).toBeGreaterThan(0.8);
  });
});

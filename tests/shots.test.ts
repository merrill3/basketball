import { describe, expect, it } from 'vitest';
import { COURT } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { Game } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { rulesOf } from '../src/sim/rules.ts';
import type { Taken } from '../src/ui/shots.ts';
import { SHOWN, ShotBook, spread } from '../src/ui/shots.ts';

const shot = (x: number, z: number, outside = false): Taken => ({ player: 0, x, z, outside, made: true });

function play(seed: number): { game: Game; book: ShotBook } {
  const game = new Game({ seed, rules: rulesOf('30') });
  const players = [new Opponent(0, tuningOf('marko', 'medium'), seed), new Opponent(1, tuningOf('lesia', 'medium'), seed + 1)];
  const book = new ShotBook();
  for (let i = 0; i < 120 * 900 && game.winner === null; i++) {
    game.step([players[0].update(game), players[1].update(game)]);
    for (const e of game.events) book.see(e, game.players);
  }
  return { game, book };
}

describe('the court with every shot on it', () => {
  it('has as many marks as the game counted, and as many filled ones', () => {
    for (const seed of [3, 8]) {
      const { game, book } = play(seed);
      expect(game.winner).not.toBeNull();
      for (const player of [0, 1] as const) {
        const mine = book.all.filter((each) => each.player === player);
        const s = game.stats[player];
        expect(mine.length).toBe(s.insideTaken + s.outsideTaken);
        expect(mine.filter(({ made }) => made).length).toBe(s.insideMade + s.outsideMade);
        expect(mine.filter(({ outside }) => outside).length).toBe(s.outsideTaken);
      }
    }
  });

  it('puts no mark on top of another, none off the page and none on the wrong side of the arc', () => {
    const { book } = play(5);
    const pile = Array.from({ length: 40 }, () => shot(0, 0.4));
    const radius = 0.24;
    for (const shots of [book.all, pile, [shot(0, 6.7), shot(0, 6.8, true), shot(6.5, 0), shot(6.7, 0, true)]]) {
      const at = spread(shots, radius);
      at.forEach((p, i) => {
        expect(Math.abs(p.x)).toBeLessThanOrEqual(SHOWN.side - radius);
        expect(p.z).toBeGreaterThanOrEqual(SHOWN.near + radius);
        expect(p.z).toBeLessThanOrEqual(SHOWN.far);
        const past = Math.hypot(p.x, p.z) > COURT.arcRadius || Math.abs(p.x) > COURT.cornerX;
        expect(past).toBe(shots[i].outside);
        for (let k = 0; k < i; k++) expect(Math.hypot(p.x - at[k].x, p.z - at[k].z)).toBeGreaterThan(radius * 1.8);
      });
    }
  });

  it('leaves a lonely shot where it was taken', () => {
    expect(spread([shot(2, 3), shot(-3, 2)], 0.34)).toEqual([{ x: 2, z: 3 }, { x: -3, z: 2 }]);
  });
});

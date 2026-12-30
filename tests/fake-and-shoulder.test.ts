import { describe, expect, it } from 'vitest';
import type { PersonId } from '../src/config.ts';
import { OPPONENT, SHOT, SHOULDER } from '../src/config.ts';
import { STEP } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { flatDistance } from '../src/sim/vec.ts';
import { find, has, liveGame, play } from './support/court.ts';

describe('a fake', () => {
  const tapFor = (seconds: number) => {
    const game = liveGame({ me: [0, 5], foe: [-5, 9] });
    let highest = 0;
    let feet = 0;
    const seen = play(game, 1, (_, i) => ({ shoot: i * STEP < seconds }), undefined, () => {
      highest = Math.max(highest, game.ball.pos.y);
      feet = Math.max(feet, game.players[0].pos.y);
      return false;
    });
    return { game, seen, highest, feet };
  };

  it('is a press that ends before the feet leave the ground', () => {
    const { game, seen, highest, feet } = tapFor(SHOT.windUp * 0.6);
    expect(has(seen, 'fake')).toBe(true);
    expect(has(seen, 'jump') || has(seen, 'shot')).toBe(false);
    expect(feet).toBe(0);
    expect(highest).toBeGreaterThan(1.6);
    // And then the dribble goes on.
    expect(game.ball.owner).toBe(0);
    expect(game.players[0].action).toBe('free');
  });

  it('is a shot when the button is held a little longer', () => {
    const { seen } = tapFor(SHOT.windUp + 0.1);
    expect(has(seen, 'fake')).toBe(false);
    expect(has(seen, 'shot')).toBe(true);
  });

  it('sends an opponent up now and then, and less often the more you do it', () => {
    // Over many seeds the share drops by about .076. With 240 of them luck alone moved it by half of that.
    const seeds = 1200;
    const bites = (before: number): number => {
      let jumps = 0;
      for (let seed = 1; seed <= seeds; seed++) {
        const game = liveGame({ me: [0, 5], foe: [0, 3.9] });
        const foe = new Opponent(1, { ...OPPONENT.lesia, stealRate: 0, chanceRead: 0 }, seed);
        for (let i = 0; i < before; i++) {
          game.events.length = 0;
          game.events.push({ type: 'fake', player: 0 });
          foe.update(game);
        }
        game.events.length = 0;
        const seen = play(game, 1.1, (_, i) => ({ shoot: i * STEP > 0.3 && i * STEP < 0.4 }), (g) => ({ ...foe.update(g) }));
        if (find(seen, 'jump')?.player === 1) jumps++;
      }
      return jumps / seeds;
    };
    const fresh = bites(0);
    expect(fresh).toBeGreaterThan(0.15);
    expect(fresh).toBeLessThan(0.7);
    expect(bites(5)).toBeLessThan(fresh - 0.04);
  });

  it('stops in front of a line, also right after a crossover toward it', () => {
    for (let x = 4; x < 6.6; x += 0.2) {
      const game = liveGame({ me: [x, 5], foe: [-5, 9] });
      const seen = play(game, 1.2, (_, i) => ({ moveX: i < 20 ? 1 : 0, crossover: i === 20, shoot: i > 26 && i < 34 }));
      expect(has(seen, 'fake')).toBe(true);
      expect(has(seen, 'violation')).toBe(false);
    }
  });

  it('never comes out of a tap for which the button said Lay up', () => {
    let promised = 0;
    for (let z = 2; z < 4; z += 0.1) {
      const game = liveGame({ me: [0.4, z + 1.5], foe: [-6, 10] });
      let said = '';
      const seen = play(
        game,
        1,
        (_, i) => ({ moveZ: -1, crossover: i === 40, shoot: i > 46 && i < 54 }),
        undefined,
        (_, e) => {
          if (has(e, 'crossover') && said === '' && game.players[0].actionTime >= 6 * STEP) said = game.shotAhead(0);
          return false;
        },
      );
      if (said !== 'layup') continue;
      promised++;
      expect(has(seen, 'fake')).toBe(false);
      expect(find(seen, 'shot')?.shot.kind).toBe('layup');
    }
    expect(promised).toBeGreaterThan(3);
  });

  it('beats a blocker: a shot right after it is blocked less often than a plain one', () => {
    const blocked = (level: PersonId, fakes: boolean): number => {
      let count = 0;
      for (let seed = 1; seed <= 80; seed++) {
        const game = liveGame({ seed, me: [0, 5], foe: [0, 3.8] });
        const foe = new Opponent(1, level, seed);
        const seen = play(
          game,
          2,
          (_, i) => {
            const t = i * STEP - 0.4;
            return { shoot: (fakes && t > 0 && t < 0.1) || (t > 0.42 && t < 0.42 + SHOT.windUp + 0.36 + (seed % 5) * 0.04) };
          },
          () => ({ ...foe.update(game) }),
        );
        if (find(seen, 'block')?.player === 1) count++;
      }
      return count;
    };
    let [plain, after] = [0, 0];
    for (const level of ['tymko', 'vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap'] as const) {
      plain += blocked(level, false);
      after += blocked(level, true);
    }
    expect(plain).toBeGreaterThan(15);
    expect(after).toBeLessThan(plain * 0.8);
  });

  it('binds you as well: a jump at a fake cannot block the shot after it', () => {
    const block = (fakes: boolean): boolean => {
      const game = liveGame({ offense: 1, me: [0, 3.9], foe: [0, 5] });
      const seen = play(
        game,
        1.6,
        (_, i) => ({ shoot: i * STEP > 0.26 && i * STEP < 0.4 }),
        (_, i) => ({ shoot: (fakes && i * STEP < 0.1) || (i * STEP > 0.31 && i * STEP < 0.31 + SHOT.windUp + 0.3) }),
      );
      expect(has(seen, 'shot')).toBe(true);
      return has(seen, 'block');
    };
    expect(block(false)).toBe(true);
    expect(block(true)).toBe(false);
  });
});

describe('a shoulder', () => {
  /** Leans on a defender for a moment and presses the small button. */
  const lean = (defender: (i: number) => object, push = -1) => {
    const game = liveGame({ me: [0, 5], foe: [0, 4.25] });
    const at = Math.round(0.4 / STEP);
    let ahead = false;
    let gap = 0;
    const seen = play(
      game,
      1,
      (_, i) => ({ moveZ: i <= at + 1 ? push : 0, crossover: i === at }),
      (_, i) => defender(i),
      () => {
        ahead ||= game.shoulderAhead(0);
        gap = Math.max(gap, flatDistance(game.players[0].pos, game.players[1].pos));
        return false;
      },
    );
    return { seen, gap, ahead };
  };

  it('makes room against a defender who is on the move', () => {
    const { seen, gap, ahead } = lean(() => ({ moveZ: 0.6 }));
    expect(ahead).toBe(true);
    expect(find(seen, 'shoulder')).toMatchObject({ player: 0, held: false });
    expect(find(seen, 'stumble')).toMatchObject({ player: 1, cause: 'shoulder' });
    expect(has(seen, 'crossover')).toBe(false);
    expect(gap).toBeGreaterThan(1.3);
  });

  it('gets nowhere against set feet, and costs the stride', () => {
    const { seen, gap } = lean(() => ({}));
    expect(find(seen, 'shoulder')).toMatchObject({ player: 0, held: true });
    expect(has(seen, 'stumble')).toBe(false);
    expect(gap).toBeLessThan(1.3);
  });

  it('stays a crossover unless the stick pushes into them', () => {
    const { seen, ahead } = lean(() => ({}), 0);
    expect(ahead).toBe(false);
    expect(has(seen, 'shoulder')).toBe(false);
    expect(has(seen, 'crossover')).toBe(true);
  });

  it('cannot be used again at once', () => {
    const game = liveGame({ me: [0, 7], foe: [0, 6.25] });
    let count = 0;
    play(game, SHOULDER.cooldown - 0.05, (_, i) => ({ moveZ: -1, crossover: i % 10 < 5 }), () => ({ moveZ: 1 }), (_, seen) => {
      count = seen.filter((e) => e.type === 'shoulder').length;
      return false;
    });
    expect(count).toBe(1);
  });

  it('never lands once the ball is gone', () => {
    const game = liveGame({ me: [0, 5], foe: [0, 4.25] });
    let gone = false;
    const seen = play(game, 1, (_, i) => ({ moveZ: -1, crossover: i === 48 }), () => ({ moveZ: 0.6 }), () => {
      if (!gone && game.players[0].action === 'shoulder') {
        gone = true;
        game.ball.owner = 1;
      }
      return false;
    });
    expect(gone).toBe(true);
    expect(has(seen, 'shoulder')).toBe(false);
  });

  it('does not help somebody who is already off balance back on their feet', () => {
    const game = liveGame({ me: [0, 5], foe: [0, 4.25] });
    const foe = game.players[1];
    foe.action = 'stumble';
    foe.actionTime = 0;
    foe.actionLength = 0.9;
    play(game, 0.88, (_, i) => ({ moveZ: -1, crossover: i === 24 }));
    expect(foe.action).toBe('stumble');
  });

  it('is held now and then by the opponents, the hard one most', () => {
    const held = (level: 'lesia' | 'ostap'): number => {
      let count = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const game = liveGame({ seed, me: [0, 7.7], foe: [0, 5] });
        const foe = new Opponent(1, level, seed);
        let since = -1;
        const seen = play(
          game,
          3,
          (_, i) => {
            if (since < 0 && game.shoulderAhead(0)) since = i;
            const [me, they] = game.players;
            const gap = flatDistance(me.pos, they.pos);
            const x = (they.pos.x - me.pos.x) / gap;
            const z = (they.pos.z - me.pos.z) / gap;
            return { moveX: x, moveZ: z, crossover: since >= 0 && i === since + Math.round(0.15 / STEP) };
          },
          () => ({ ...foe.update(game) }),
          (_, e) => has(e, 'shoulder'),
        );
        if (find(seen, 'shoulder')?.held) count++;
      }
      return count / 200;
    };
    const [medium, hard] = [held('lesia'), held('ostap')];
    expect(medium).toBeGreaterThan(0.08);
    expect(hard).toBeGreaterThan(medium);
    expect(hard).toBeLessThan(0.6);
  });
});

import { describe, expect, it } from 'vitest';
import { BLOCK, MOVE, SIM } from '../src/config.ts';
import { isInBounds } from '../src/sim/court.ts';
import type { Game } from '../src/sim/game.ts';
import { STEP } from '../src/sim/game.ts';
import { blockingHand } from '../src/sim/hands.ts';
import type { GameEvent, PlayerId } from '../src/sim/types.ts';
import { copy, flatDistance, set, vec } from '../src/sim/vec.ts';
import { find, flight, has, liveGame, looseBall, play, shootWith } from './support/court.ts';

type Spot = [number, number];

/** Player 0 shoots a perfect jump shot. Player 1 stands in front and jumps `late` seconds after it began. */
function contested(seed: number, late: number, from: Spot = [0, 5], gap = 0.95): { game: Game; seen: GameEvent[] } {
  const far = Math.hypot(...from);
  const foe: Spot = [from[0] * (1 - gap / far), from[1] * (1 - gap / far)];
  const game = liveGame({ seed, me: from, foe });
  // Time to turn toward each other.
  play(game, 0.3);
  let start = -1;
  const shoot = shootWith(0);
  const seen = play(
    game,
    3,
    shoot,
    (g, i) => {
      if (start < 0 && g.players[0].action !== 'free') start = i;
      const since = (i - start) * STEP;
      return { shoot: start >= 0 && since >= late && since < late + 0.3 };
    },
    (_, s) => has(s, 'block') || has(s, 'score') || has(s, 'violation'),
  );
  return { game, seen };
}

/** Player 0 shoots half a second in, and player 1 taps Jump `late` seconds after that, or before it. */
function jumpedAt(seed: number, late: number): GameEvent[] {
  const game = liveGame({ seed, me: [0, 5], foe: [0, 4.05] });
  const shoot = shootWith(0);
  return play(
    game,
    2,
    (g, i) => (i * STEP >= 0.5 ? shoot(g, i) : {}),
    (_, i) => ({ shoot: i * STEP >= 0.5 + late && i * STEP < 0.52 + late }),
    (_, s) => has(s, 'block') || has(s, 'shot'),
  );
}

/** A shot in the air at the hand of a defender who has jumped. */
function shotAtHand(rising: boolean): GameEvent[] {
  const game = liveGame({ offense: 0, me: [6, 9], foe: [1, 1.5] });
  play(game, 0.3);
  const foe = game.players[1];
  foe.airborne = true;
  foe.action = 'jump';
  foe.pos.y = 0.6;
  foe.vel.y = 0.5;
  looseBall(game, [0, 0, 0], [0, rising ? 2 : -2, 0], 0);
  foe.actionTime = 0.2;
  const ahead = { x: foe.pos.x + Math.sin(foe.facing) * 0.4, y: foe.pos.y + 2.4, z: foe.pos.z + Math.cos(foe.facing) * 0.4 };
  copy(game.ball.pos, blockingHand(foe, ahead, vec()));
  game.ball.shot = flight(0);
  return play(game, 0.05);
}

describe('a block', () => {
  it('stops the shot when the defender in front jumps with the shooter, and not when they jump late', () => {
    let inTime = 0;
    let late = 0;
    let baskets = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const { game, seen } = contested(seed, 0.05);
      if (has(seen, 'block')) {
        inTime++;
        expect(find(seen, 'block')!.player).toBe(1);
        expect(game.stats[1].blocks).toBe(1);
        expect(game.stats[0].insideTaken).toBe(1);
        expect(game.ball.owner).toBe(null);
      }
      const again = contested(seed, 0.4);
      if (has(again.seen, 'block')) late++;
      if (has(again.seen, 'score')) baskets++;
    }
    expect(inTime).toBe(30);
    expect(late).toBe(0);
    // Late, but still a hand in the face.
    expect(baskets).toBeGreaterThan(5);
    expect(baskets).toBeLessThan(28);
  });

  it('needs a jump with the shooter or right after them, not before', () => {
    const blocks = (late: number): number => {
      let n = 0;
      for (let seed = 1; seed <= 6; seed++) n += has(jumpedAt(seed, late), 'block') ? 1 : 0;
      return n;
    };
    for (const early of [-0.3, -0.15]) expect(blocks(early), `${early}`).toBe(0);
    for (const along of [0, 0.12, 0.25]) expect(blocks(along), `${along}`).toBe(6);
  });

  it('knocks the ball loose instead of sending it on to the hoop', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { game } = contested(seed, 0.05);
      const seen = play(game, 1.2);
      expect(has(seen, 'score')).toBe(false);
      expect(has(seen, 'net')).toBe(false);
    }
  });

  it('lets the ball fly free, then the defender go for it, and the shooter a moment later', () => {
    const wait = (id: PlayerId): number => {
      const { game } = contested(3, 0.05);
      const p = game.players[id];
      let time = 0;
      play(game, 2, undefined, undefined, () => {
        time += STEP;
        // Within reach of one player only.
        const away = game.players[id === 0 ? 1 : 0];
        set(away.pos, 6, 0, 9);
        set(game.ball.pos, p.pos.x, 1.4 + p.pos.y, p.pos.z);
        set(game.ball.vel, 0, 0, 0);
        return game.ball.owner !== null;
      });
      expect(game.ball.owner).toBe(id);
      return time;
    };
    // A block is no catch: the ball flies free for a moment first.
    expect(wait(1)).toBeGreaterThan(BLOCK.follow - 0.05);
    expect(wait(1)).toBeLessThan(BLOCK.recover - 0.05);
    expect(wait(0)).toBeGreaterThan(BLOCK.recover - 0.05);
  });

  it('counts as the last touch, so a ball that goes out stays with the shooter', () => {
    const { game, seen } = contested(5, 0.05);
    expect(has(seen, 'block')).toBe(true);
    set(game.ball.pos, 7.4, 1, 5);
    set(game.ball.vel, 3, 0, 0);
    const after = play(game, 5, undefined, undefined, (_, s) => has(s, 'live'));
    expect(find(after, 'violation')).toMatchObject({ player: 1, kind: 'outOfBounds' });
    expect(find(after, 'live')?.offense).toBe(0);
  });

  it('mostly stays on the court even next to a line', () => {
    let blocks = 0;
    let out = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const { game, seen } = contested(seed, 0.05, [seed % 2 ? 6.9 : -6.9, 2.5]);
      if (!has(seen, 'block')) continue;
      blocks++;
      const { pos, vel } = game.ball;
      const fall = (vel.y + Math.sqrt(vel.y ** 2 + 2 * SIM.gravity * pos.y)) / SIM.gravity;
      if (!isInBounds(pos.x + vel.x * fall, pos.z + vel.z * fall)) out++;
    }
    expect(blocks).toBeGreaterThan(80);
    expect(out / blocks).toBeLessThan(0.25);
  });

  it('does not send the ball through the shooter', () => {
    let blocks = 0;
    let through = 0;
    for (let seed = 1; seed <= 120; seed++) {
      // A late jump, close in: the ball is right above the shooter's head.
      const { game, seen } = contested(seed, 0.15, [0, 5], 0.75);
      if (!has(seen, 'block')) continue;
      blocks++;
      const [shooter] = game.players;
      let hit = false;
      play(game, 0.6, undefined, undefined, ({ ball }) => {
        const height = ball.pos.y - shooter.pos.y;
        hit ||= flatDistance(ball.pos, shooter.pos) < 0.2 && height > 0 && height < MOVE.bodyHeight;
        return hit || ball.owner !== null;
      });
      if (hit) through++;
    }
    expect(blocks).toBeGreaterThan(100);
    expect(through).toBeLessThan(2);
  });

  it('does not send the ball through the blocker, who may be flying sideways', () => {
    let blocks = 0;
    let through = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const game = liveGame({ seed, me: [-1.5, 5.8], foe: [-1.5, 4.5] });
      const shoot = shootWith(0);
      const seen = play(
        game,
        2,
        (g, i) => (i * STEP < 0.8 ? { moveX: 1 } : shoot(g, i)),
        (_, i) => ({ moveX: i * STEP < 0.8 ? 1 : 0, shoot: i * STEP > 0.3 && i * STEP < 0.82 }),
        (_, s) => has(s, 'block'),
      );
      if (!has(seen, 'block')) continue;
      blocks++;
      const blocker = game.players[1];
      let hit = false;
      play(game, 0.6, undefined, undefined, ({ ball, players }) => {
        const height = ball.pos.y - blocker.pos.y;
        if (ball.pos.y > 0.2 && players[1].airborne) hit ||= flatDistance(ball.pos, blocker.pos) < 0.2 && height > 0.5 && height < MOVE.bodyHeight;
        return hit || ball.owner !== null;
      });
      if (hit) through++;
    }
    expect(blocks).toBeGreaterThan(60);
    expect(through).toBeLessThan(3);
  });

  it('is only possible while the ball is on its way up', () => {
    expect(has(shotAtHand(true), 'block')).toBe(true);
    expect(has(shotAtHand(false), 'block')).toBe(false);
  });
});

describe('a shot on its way in', () => {
  it('can only be caught above the ring after it has touched something', () => {
    const catchAt = (touched: boolean): number => {
      const game = liveGame({ offense: 0, me: [6, 9], foe: [0.5, 0.3] });
      const foe = game.players[1];
      foe.airborne = true;
      foe.action = 'jump';
      foe.pos.y = 0.7;
      foe.vel.y = 0.6;
      let height = 3.12;
      looseBall(game, [0.6, height, 0.4], [0, -0.5, 0], 0);
      game.ball.shot = flight(0, { touchedRim: touched });
      play(game, 1, undefined, undefined, () => {
        if (game.ball.owner !== null) return true;
        height = game.ball.pos.y;
        return false;
      });
      expect(game.ball.owner).toBe(1);
      return height;
    };
    expect(catchAt(true)).toBeGreaterThan(2.95);
    expect(catchAt(false)).toBeLessThan(2.75);
  });
});

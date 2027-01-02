import { describe, expect, it } from 'vitest';
import type { PersonId } from '../src/config.ts';
import { BALL, COURT, CROSSOVER, HOOP, JUMP, MOVE, RULES } from '../src/config.ts';
import { stepLooseBall, createBall } from '../src/sim/ball.ts';
import { BODIES } from '../src/sim/body.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { speedOf } from '../src/sim/movement.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { Rng } from '../src/sim/rng.ts';
import type { PlayerInput } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import type { Vec3 } from '../src/sim/vec.ts';
import { distance, flatDistance, set } from '../src/sim/vec.ts';
import { ScriptedPlayer } from '../tools/scripted-player.ts';
import {
  find,
  has,
  liveGame,
  looseBall,
  play,
  put,
  reachFromBallSide,
  shootWith,
} from './support/court.ts';

const NEIGHBORS: PersonId[] = ['tymko', 'vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap'];

/** Inside the outline of the backboard, seen from the front. */
const atBoard = (p: Vec3): boolean =>
  Math.abs(p.x) < HOOP.boardHalfWidth && p.y > HOOP.boardBottom && p.y < HOOP.boardTop;

/** Both run to the right side by side for half a second, then the dribbler cuts back. */
function cutBack(defender: (since: number) => number): ReturnType<typeof play> {
  const game = liveGame({ me: [-2, 7.4], foe: [-2, 6.2] });
  const cut = Math.round(0.5 / STEP);
  return play(
    game,
    1.4,
    (_, i) => (i < cut ? { moveX: 1 } : { moveX: -1, crossover: i === cut }),
    (_, i) => ({ moveX: i < cut ? 1 : defender((i - cut) * STEP) }),
  );
}

describe('crossover', () => {
  it('trips a defender who keeps running the wrong way', () => {
    const seen = cutBack(() => 1);
    expect(find(seen, 'stumble')).toMatchObject({ player: 1, cause: 'crossover' });
  });

  it('makes them slide on the wrong way instead of stopping them', () => {
    let from = 0;
    let slid = 0;
    const game = liveGame({ me: [-2, 7.4], foe: [-2, 6.2] });
    const foe = game.players[1];
    play(
      game,
      1.6,
      (_, i) => (i < 60 ? { moveX: 1 } : { moveX: -1, crossover: i === 60 }),
      () => ({ moveX: foe.action === 'stumble' ? -1 : 1 }),
      (_, seen) => {
        if (!has(seen, 'stumble')) from = foe.pos.x;
        else slid = Math.max(slid, foe.pos.x - from);
        return false;
      },
    );
    expect(slid).toBeGreaterThan(0.8);
  });

  it('leaves the balance of one who stops or turns in time', () => {
    const inTime = CROSSOVER.readTime - 0.03;
    expect(has(cutBack((since) => (since < inTime ? 1 : 0)), 'stumble')).toBe(false);
    expect(has(cutBack((since) => (since < inTime ? 1 : -1)), 'stumble')).toBe(false);
    expect(has(cutBack((since) => (since < CROSSOVER.readTime + 0.03 ? 1 : -1)), 'stumble')).toBe(true);
  });

  /** In how many of 400 tries the opponent trips, after it was fooled this often a moment ago. */
  const fooled = (level: PersonId, before = 0): number => {
    let trips = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const game = new Game({ seed, firstBall: 0, bodies: [BODIES.you, BODIES[level]] });
      const foe = new Opponent(1, level, seed);
      const side = seed % 2 ? 1 : -1;
      while (game.phase !== 'live') game.step([idleInput(), foe.update(game)]);
      for (let i = 0; i < before; i++) {
        game.events.length = 0;
        game.events.push({ type: 'stumble', player: 1, cause: 'crossover', length: 0.5 });
        foe.update(game);
      }
      const seen = play(
        game,
        1.4,
        (_, i) => ({ moveX: i < 60 ? side : -side, crossover: i === 60 }),
        (g) => foe.update(g),
      );
      if (find(seen, 'stumble')?.cause === 'crossover') trips++;
    }
    return trips;
  };

  it('fools Tymko by far the most, then Marko, and now and then even the others', { timeout: 60_000 }, () => {
    const [tymko, marko] = [fooled('tymko'), fooled('marko')];
    // Ihor stays back, and nobody trips over a move three meters away.
    for (const calm of ['lesia', 'halyna', 'zlata', 'ostap'] as const) {
      const n = fooled(calm);
      expect(tymko, `tymko and ${calm}`).toBeGreaterThan(n + 60);
      expect(marko, `marko and ${calm}`).toBeGreaterThan(n);
      expect(n, calm).toBeGreaterThan(20);
      expect(n, calm).toBeLessThan(100);
    }
  });

  it('works less than half as often on someone who has just been fooled three times', { timeout: 60_000 }, () => {
    expect(fooled('lesia', 3)).toBeLessThan(fooled('lesia') * 0.5);
  });
});

describe('protecting the ball', () => {
  it('keeps it safe in both hands until the first step, but not for long', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const game = liveGame({ seed, me: [0, 7.7], foe: [0, 6.8] });
      expect(game.players[0].holding).toBe(true);
      const seen = play(game, RULES.checkHold - 0.1, undefined, (_, i) => ({ steal: i % 12 < 6 }));
      // There is nothing to reach for yet, so pressing the key costs nothing either.
      expect(has(seen, 'reach')).toBe(false);
      expect(has(seen, 'stumble')).toBe(false);
    }
    const waiting = liveGame({ me: [0, 7.7], foe: [6, 2] });
    play(waiting, RULES.checkHold + 0.1);
    expect(waiting.players[0].holding).toBe(false);
    const moving = liveGame({ me: [0, 7.7], foe: [6, 2] });
    play(moving, STEP * 2, () => ({ moveX: 1 }));
    expect(moving.players[0].holding).toBe(false);
  });

  it('beats a defender who only runs up and mashes the key', () => {
    const rng = new Rng(12);
    let reaches = 0;
    let steals = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const me: [number, number] = [rng.range(-3, 3), rng.range(6, 8)];
      const game = liveGame({ seed, me, foe: [rng.range(-1, 1), rng.range(4, 5.6)] });
      const late = Math.floor(rng.range(0, 20));
      const seen = play(
        game,
        5,
        // One small step, then dribbling on the spot.
        (_, i) => ({ moveZ: i < 6 ? 0.5 : 0 }),
        (g, i) => {
          const [a, b] = g.players;
          return { moveX: a.pos.x - b.pos.x, moveZ: a.pos.z - b.pos.z, steal: (i + late) % 20 < 10 };
        },
        (_, s) => has(s, 'steal'),
      );
      reaches += seen.filter((e) => e.type === 'reach').length;
      steals += has(seen, 'steal') ? 1 : 0;
    }
    expect(reaches).toBeGreaterThan(200);
    expect(steals / reaches).toBeLessThan(0.09);
  });

  it('saves a low ball from a hand on the same side about half of the time, never by itself', () => {
    let touches = 0;
    let steals = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { seen } = reachFromBallSide(seed);
      steals += has(seen, 'steal') ? 1 : 0;
      touches += has(seen, 'touch') ? 1 : 0;
    }
    expect(steals + touches).toBeGreaterThanOrEqual(36);
    expect(steals).toBeGreaterThan(10);
    expect(touches).toBeGreaterThan(10);
  });

  it('costs less balance to reach the ball at the wrong moment than to reach at nothing', () => {
    const lost = (gap: number): number => {
      const game = liveGame({ me: [0, 7.4], foe: [0, 7.4 - gap] });
      play(game, 0.3, (_, i) => ({ moveZ: i < 4 ? 0.3 : 0 }));
      put(game, 0, 0, 7.4);
      put(game, 1, 0, 7.4 - gap);
      // Right in front of a ball that the dribbler's hand still has.
      play(game, 1, undefined, undefined, (g) => g.players[0].dribblePhase < 0.1);
      const seen = play(game, 0.6, undefined, (_, i) => ({ steal: i === 0 }), (_, s) => has(s, 'stumble'));
      const stumble = find(seen, 'stumble');
      expect(stumble).toMatchObject({ player: 1, cause: 'reach' });
      return stumble!.length;
    };
    expect(lost(1)).toBeLessThan(lost(2.2) - 0.1);
  });

  it('leaves whoever missed off balance long enough to be passed', () => {
    const game = liveGame({ me: [0, 7.4], foe: [0, 6.4] });
    const seen = play(
      game,
      1.2,
      (_, i) => ({ moveX: i < 30 ? 0 : 0.6, moveZ: i < 30 ? 0 : -1 }),
      (_, i) => ({ steal: i === 20 }),
    );
    expect(find(seen, 'stumble')).toMatchObject({ player: 1, cause: 'reach' });
    expect(game.players[0].pos.z).toBeLessThan(game.players[1].pos.z);
  });
});

describe('whole games', () => {
  it.each(NEIGHBORS)('move the ball and the bodies like real ones on %s', (level) => {
    let fastestHold = 0;
    let longestStep = 0;
    let overlap = 0;
    let throughBoard = 0;
    let held = 0;
    let inChest = 0;
    let nearestDead = Infinity;
    let hardestChange = 0;
    let dunks = 0;
    let nearestDunk = Infinity;
    for (let seed = 1; seed <= 6; seed++) {
      const game = new Game({ seed, firstBall: (seed % 2) as 0 | 1 });
      const me = new ScriptedPlayer(0, seed * 7 + 1);
      const foe = new Opponent(1, level, seed * 13 + 5);
      const before = { x: 0, y: 0, z: 0 };
      const feet = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
      const speed = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
      while (game.phase !== 'over' && game.time < 900) {
        Object.assign(before, game.ball.pos);
        game.players.forEach((p, i) => {
          Object.assign(feet[i], p.pos);
          Object.assign(speed[i], p.vel);
        });
        const owner = game.ball.owner;
        const alone = game.players.map((p) => p.touched === 0);
        game.step([me.update(game), foe.update(game)]);
        const { ball, players } = game;
        for (const e of game.events) {
          if (e.type !== 'shot' || e.shot.kind !== 'dunk' || e.shot.blocked) continue;
          dunks++;
          nearestDunk = Math.min(nearestDunk, e.shot.distance);
        }
        if (owner !== null && ball.owner === owner) {
          fastestHold = Math.max(fastestHold, distance(ball.pos, before) / STEP);
        }
        players.forEach((p, i) => {
          longestStep = Math.max(longestStep, flatDistance(p.pos, feet[i]));
          const caughtInTheAir = p.airborne && ball.owner === p.id;
          if (alone[i] && p.touched === 0 && !caughtInTheAir) {
            hardestChange = Math.max(hardestChange, flatDistance(p.vel, speed[i]));
          }
          const height = ball.pos.y - p.pos.y;
          if (ball.owner === p.id && !p.shot && height > 0.95 && height < 1.55) {
            held++;
            if (flatDistance(ball.pos, p.pos) < 0.2) inChest++;
          }
          if (ball.owner === null && game.phase !== 'live' && !ball.inNet && height > 0.3 && height < 1.7) {
            nearestDead = Math.min(nearestDead, flatDistance(ball.pos, p.pos));
          }
        });
        const [a, b] = players;
        if (Math.abs(a.pos.y - b.pos.y) < 1) {
          overlap = Math.max(overlap, MOVE.bodyRadius * 2 - flatDistance(a.pos, b.pos));
        }
        const face = HOOP.boardFaceZ;
        if (atBoard(ball.pos) && (before.z - face) * (ball.pos.z - face) < 0) throughBoard++;
      }
      expect(game.phase).toBe('over');
    }
    expect(fastestHold).toBeLessThan(15.01);
    // A sprint is 5 cm per step. A shove can add to it.
    expect(longestStep).toBeLessThan(0.09);
    expect(overlap).toBeLessThan(0.1);
    expect(throughBoard).toBe(0);
    // A ball that is handed around the body may brush it. It is never carried through.
    expect(inChest / held).toBeLessThan(0.002);
    expect(nearestDead).toBeGreaterThan(0.29);
    // Whoever hangs on to them on the way, a dunker ends in front of the ring, not under it.
    expect(dunks).toBeGreaterThan(10);
    expect(nearestDunk).toBeGreaterThan(0.4);
    // Without someone to run into, every change of speed takes more than one step.
    expect(hardestChange).toBeLessThan(1.2);
  });
});

describe('between plays', () => {
  it('lets two players who swap places walk around each other', () => {
    const spots: [[number, number], [number, number]][] = [
      [[0, 5.9], [0, 7.7]],
      [[0, 1.5], [0, 3]],
      [[0.05, 6.6], [-0.05, 7.7]],
      [[-6, 9], [6, 1]],
      [[1.5, -2.9], [-1.5, -2.9]],
    ];
    for (const [me, foe] of spots) {
      const game = liveGame({ offense: 1, me, foe });
      // A basket for the one with the ball, so the other one has to go to the top.
      game.ball.pos.y = 2;
      looseBall(game, [COURT.halfWidth + 1, 0.4, 3], [1, -1, 0], 1);
      let last = game.players.map((p) => ({ ...p.pos }));
      let checking = 0;
      const seen = play(game, 8, undefined, undefined, (g, s) => {
        g.players.forEach((p, i) => {
          expect(flatDistance(p.pos, last[i])).toBeLessThan(MOVE.sprintSpeed * STEP + 0.01);
        });
        last = g.players.map((p) => ({ ...p.pos }));
        expect(flatDistance(g.players[0].pos, g.players[1].pos)).toBeGreaterThan(MOVE.bodyRadius * 2 - 0.03);
        if (g.phase === 'check') checking += STEP;
        return has(s, 'live');
      });
      expect(find(seen, 'live')?.offense, `${me} and ${foe}`).toBe(0);
      expect(checking).toBeLessThan(3);
    }
  });

  it('lets the ball drop through the net before anyone gets it', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const game = liveGame({ seed, me: [0, 4.5] });
      let height = 0;
      const seen = play(game, 6, shootWith(0), undefined, (g, s) => {
        if (g.ball.owner === null) height = g.ball.pos.y;
        return has(s, 'check');
      });
      if (!has(seen, 'score')) continue;
      expect(height).toBeLessThan(2.4);
    }
  });

  it('waits for a ball that is still high in the air after going out', () => {
    const game = liveGame({ offense: 0, me: [0, 7], foe: [0, 5] });
    looseBall(game, [COURT.halfWidth + 0.6, 0.4, 5], [0, -13, 0], 0);
    let height = 0;
    let highest = 0;
    const seen = play(game, 6, undefined, undefined, (g, s) => {
      if (g.ball.owner === null) height = g.ball.pos.y;
      highest = Math.max(highest, height);
      return has(s, 'check');
    });
    expect(find(seen, 'violation')?.kind).toBe('outOfBounds');
    expect(highest).toBeGreaterThan(4);
    expect(height).toBeLessThan(2.5);
  });
});

describe('lines', () => {
  it('let a sprinter run on after the whistle, without a hard stop or a crash into the fence', () => {
    for (const [x, z, moveX, moveZ] of [[4, 5, 1, 0], [5, 2.5, 0, -1], [3, 8, 0, 1], [5, 2, 0.7, -0.7]]) {
      const game = liveGame({ offense: 0, me: [x, z], foe: [-6, 4] });
      const me = game.players[0];
      const before = { x: 0, z: 0 };
      let whistle: { x: number; z: number } | null = null;
      let hardest = 0;
      let farthest = 0;
      play(game, 5, () => ({ moveX, moveZ, sprint: true }), undefined, (g) => {
        if (whistle && g.phase === 'dead') {
          hardest = Math.max(hardest, Math.hypot(me.vel.x - before.x, me.vel.z - before.z) / STEP);
          farthest = Math.max(farthest, Math.hypot(me.pos.x - whistle.x, me.pos.z - whistle.z));
        }
        if (has(g.events, 'violation')) whistle = { x: me.pos.x, z: me.pos.z };
        before.x = me.vel.x;
        before.z = me.vel.z;
        return whistle !== null && g.phase !== 'dead';
      });
      expect(whistle).not.toBeNull();
      expect(hardest).toBeLessThan(18);
      expect(farthest).toBeGreaterThan(0.8);
      expect(farthest).toBeLessThan(2.4);
    }
  });

  it('let a dribbler run out next to a defender who leans on them', () => {
    const game = liveGame({ offense: 0, me: [3, 5], foe: [3, 5.75] });
    const me = game.players[0];
    let touched = 0;
    let out = 0;
    const run = { moveX: 1, sprint: true };
    const seen = play(game, 2.5, (g) => (g.phase === 'live' ? run : {}), () => ({ ...run, moveZ: -0.2 }), (g) => {
      if (g.phase !== 'dead') return false;
      if (me.touched > 0) touched++;
      out = Math.max(out, me.pos.x - COURT.halfWidth);
      return false;
    });
    expect(has(seen, 'violation')).toBe(true);
    expect(touched).toBeGreaterThan(5);
    expect(out).toBeGreaterThan(0.6);
  });

  it('stop a ball that rolls out, not only one that bounces', () => {
    const game = liveGame({ offense: 0, me: [-6, 9], foe: [-6, 2] });
    looseBall(game, [COURT.halfWidth - 0.3, BALL.radius, 5], [1.6, 0, 0], 1);
    const seen = play(game, 1, undefined, undefined, (_, s) => has(s, 'violation'));
    expect(find(seen, 'violation')).toMatchObject({ player: 1, kind: 'outOfBounds' });
    expect(game.ball.pos.x).toBeLessThan(COURT.halfWidth + 0.1);
  });

  it('stop a crossover, unless the stick pushes over them', () => {
    const cross = (x: number, z: number, vel: [number, number], first: Partial<PlayerInput>, then: Partial<PlayerInput>) => {
      const game = liveGame({ offense: 0, me: [x, z], foe: [x - 1.8 * Math.sign(x), z + 1] });
      put(game, 0, x, z);
      [game.players[0].vel.x, game.players[0].vel.z] = vel;
      return play(game, 0.9, (_, i) => (i === 0 ? { ...first, crossover: true } : then), undefined, (_, s) => has(s, 'violation'));
    };
    const side = COURT.halfWidth - 0.4;
    expect(has(cross(side, 2, [-6, 0], { moveX: -1 }, { moveX: -1 }), 'violation')).toBe(false);
    expect(has(cross(side, 5, [-4, 0], { moveX: -1 }, { moveX: 1 }), 'violation')).toBe(true);
    // Along the baseline, out of a corner.
    for (const way of [-1, 1]) {
      const along = { moveX: -way };
      expect(has(cross(5 * way, COURT.baselineZ + 0.6, [-5.5 * way, 1.6], along, along), 'violation')).toBe(false);
    }
  });

  it('protect a dribbler who is shoved toward them, but not one who walks out', () => {
    const shove = (stick: number) => {
      const game = liveGame({ me: [COURT.halfWidth - 0.5, 5], foe: [COURT.halfWidth - 1.6, 5] });
      return play(
        game,
        3,
        () => ({ moveX: stick }),
        () => ({ moveX: 1, sprint: true }),
        (_, s) => has(s, 'violation'),
      );
    };
    expect(has(shove(0), 'violation')).toBe(false);
    expect(has(shove(-1), 'violation')).toBe(false);
    expect(find(shove(1), 'violation')).toMatchObject({ player: 0, kind: 'outOfBounds' });
  });

  it('stop the slide of a dribbler who lets go of the keys, but not one who keeps running', () => {
    const sprintAt = (me: [number, number], way: Partial<PlayerInput>, letGo: number) => {
      const game = liveGame({ me, foe: [-6, 9] });
      const { pos } = game.players[0];
      return play(
        game,
        2,
        () => {
          const room = Math.min(COURT.halfWidth - pos.x, pos.z - COURT.baselineZ);
          return room > letGo ? { ...way, sprint: true } : {};
        },
        undefined,
        (_, s) => has(s, 'violation'),
      );
    };
    expect(has(sprintAt([3, 4], { moveX: 1 }, 0.4), 'violation')).toBe(false);
    expect(has(sprintAt([2, 3], { moveZ: -1 }, 0.4), 'violation')).toBe(false);
    expect(has(sprintAt([3, 4], { moveX: 1 }, -1), 'violation')).toBe(true);
    expect(has(sprintAt([2, 3], { moveZ: -1 }, -1), 'violation')).toBe(true);
  });

  it('hold back a dribbler a step in front of them, whose feet need the room', () => {
    for (const letGo of [84, 87, 90]) {
      const game = liveGame({ me: [3, 4], foe: [-6, 9] });
      const seen = play(game, 2.5, (_, i) => (i < letGo ? { moveX: 1, sprint: true } : {}));
      const room = COURT.halfWidth - game.players[0].pos.x;
      expect(has(seen, 'violation')).toBe(false);
      expect(room).toBeGreaterThan(0.3);
      expect(room).toBeLessThan(0.45);
    }
  });

  it('stop the slide into a jump shot next to them', () => {
    const shootAt = (sprint: boolean, holds: boolean, room: number): boolean => {
      const game = liveGame({ me: [3, 1.2], foe: [-6, 9] });
      const seen = play(
        game,
        1.6,
        (g) => {
          const { shot, pos } = g.players[0];
          const near = shot !== null || COURT.halfWidth - pos.x <= room;
          return { moveX: near && !holds ? 0 : 1, sprint, shoot: near };
        },
        undefined,
        (g, s) => has(s, 'violation') || g.players[0].airborne,
      );
      expect(has(seen, 'violation') || has(seen, 'jump')).toBe(true);
      return has(seen, 'violation');
    };
    for (const holds of [false, true]) {
      expect(shootAt(false, holds, 0.25)).toBe(false);
      expect(shootAt(true, holds, 0.35)).toBe(false);
    }
  });

  it('stop whoever has just caught the ball, even while they still hold the key', () => {
    const catchAt = (holdFor: number) => {
      const game = liveGame({ offense: 0, me: [3, 5], foe: [-6, 9] });
      looseBall(game, [COURT.halfWidth - 0.9, 0.5, 5], [0, 0, 0], 1);
      let caught = -1;
      return play(
        game,
        2,
        (g, i) => {
          if (caught < 0 && g.ball.owner === 0) caught = i;
          return caught < 0 || (i - caught) * STEP < holdFor ? { moveX: 1 } : {};
        },
        undefined,
        (_, s) => has(s, 'violation'),
      );
    };
    expect(has(catchAt(0.3), 'pickup')).toBe(true);
    expect(has(catchAt(0.3), 'violation')).toBe(false);
    expect(has(catchAt(1), 'violation')).toBe(true);
  });
});

describe('at the hoop', () => {
  it('keeps every ball from behind on its own side of the board', () => {
    const rng = new Rng(3);
    const back = HOOP.boardFaceZ - HOOP.boardThickness;
    for (let shot = 0; shot < 200; shot++) {
      const ball = createBall();
      set(ball.pos, rng.range(-0.7, 0.7), rng.range(3.1, 3.9), back - rng.range(0.3, 1.2));
      set(ball.vel, 0, rng.range(-1, 2.5), rng.range(2, 9));
      let scored = false;
      for (let i = 0; i < 120; i++) {
        stepLooseBall(ball, STEP, { onContact: () => {}, onThrough: () => (scored = true) });
        const { x, y, z } = ball.pos;
        const behindBoard =
          Math.abs(x) < HOOP.boardHalfWidth && y > HOOP.boardBottom && y < HOOP.boardTop;
        if (behindBoard) expect(z).toBeLessThan(HOOP.boardFaceZ);
        else break;
      }
      expect(scored).toBe(false);
    }
  });

  it('never lets hands bring the ball through the board, from any spot around it', () => {
    for (let x = -1.4; x <= 1.41; x += 0.1) {
      for (let z = -1.4; z <= 0.5; z += 0.1) {
        for (const stick of [{}, { moveX: 1 }, { moveX: -1 }, { moveZ: 1 }]) {
          const game = liveGame({ me: [x, z], foe: [6, 9] });
          play(game, 0.3);
          const last = { ...game.ball.pos };
          play(game, 1.2, () => ({ ...stick, shoot: true }), undefined, ({ ball }) => {
            if (ball.owner === null) return true;
            const { boardFaceZ: face, boardThickness } = HOOP;
            if (atBoard(ball.pos)) {
              expect((last.z - face) * (ball.pos.z - face)).toBeGreaterThan(0);
              const inFront = ball.pos.z > face + BALL.radius - 0.01;
              const behind = ball.pos.z < face - boardThickness - BALL.radius + 0.01;
              const around = Math.abs(ball.pos.x) > HOOP.boardHalfWidth - 0.01;
              expect(inFront || behind || around).toBe(true);
            }
            Object.assign(last, ball.pos);
            return false;
          });
        }
      }
    }
  });

  it('gives a ball in front of the board only to hands in front of the board', () => {
    const taken = (z: number): boolean => {
      const game = liveGame({ offense: 1, me: [0.3, z], foe: [6, 9] });
      const me = game.players[0];
      me.airborne = true;
      me.action = 'jump';
      me.pos.y = 0.7;
      looseBall(game, [0.3, 3, HOOP.boardFaceZ + 0.2], [0, 0, 0], 1);
      play(game, STEP);
      return game.ball.owner === 0;
    };
    expect(taken(HOOP.boardFaceZ - 0.4)).toBe(false);
    expect(taken(HOOP.boardFaceZ + 0.8)).toBe(true);
  });

  it('allows a layup only where the ball has a way around or under the board', () => {
    const kindFrom = (x: number, z: number): string | undefined => {
      const game = liveGame({ me: [x, z], foe: [6, 9] });
      const seen = play(game, 1.2, () => ({ shoot: true }), undefined, (_, s) => has(s, 'shot'));
      return find(seen, 'shot')?.shot.kind;
    };
    expect(kindFrom(0, 1)).toBe('layup');
    expect(kindFrom(0, -1.1)).toBe('jumper');
  });

  it('never lets a ball come to rest on the arm behind the board', () => {
    const rng = new Rng(8);
    for (let drop = 0; drop < 60; drop++) {
      const ball = createBall();
      set(ball.pos, rng.range(-0.12, 0.12), 3.7, rng.range(-1.9, HOOP.boardFaceZ - 0.25));
      let time = 0;
      while (ball.pos.y > 1.5 && time < 6) {
        stepLooseBall(ball, STEP, { onContact: () => {}, onThrough: () => {} });
        time += STEP;
      }
      expect(time).toBeLessThan(6);
    }
  });

  it('does not let a chaser push a shooter who is in the air', () => {
    const land = (chased: boolean): { x: number; z: number } => {
      const game = liveGame({ me: [0.3, 4.6], foe: chased ? [0.3, 5.5] : [6, 9] });
      const seen = play(
        game,
        2,
        (g) => ({ moveZ: -1, sprint: true, shoot: g.players[0].pos.z < 3 && g.players[0].pos.z > -1 }),
        () => (chased ? { moveZ: -1, sprint: true } : {}),
        (_, s) => has(s, 'shot'),
      );
      expect(has(seen, 'shot')).toBe(true);
      return { x: game.players[0].pos.x, z: game.players[0].pos.z };
    };
    const alone = land(false);
    const followed = land(true);
    expect(followed.z).toBeCloseTo(alone.z, 1);
    expect(followed.x).toBeCloseTo(alone.x, 1);
  });

  it('leaves the shooter a step behind the defender after a jump shot', () => {
    const firstSteps = (shot: boolean): number => {
      const game = liveGame({ offense: shot ? 0 : 1, me: [0, 6], foe: [6, 9] });
      const me = game.players[0];
      const shoot = shootWith(0);
      let landed = false;
      play(game, 2, shot ? shoot : (_, i) => ({ shoot: i < 5 }), undefined, () => {
        landed ||= me.airborne;
        return landed && !me.airborne;
      });
      const from = me.pos.z;
      play(game, 0.4, () => ({ moveZ: -1 }));
      return from - me.pos.z;
    };
    expect(firstSteps(true)).toBeLessThan(firstSteps(false) * 0.6);
  });

  it('brings a rebound down to the chest in one smooth move', () => {
    const game = liveGame({ offense: 1, me: [2.5, 2], foe: [-6, 9] });
    const me = game.players[0];
    me.airborne = true;
    me.action = 'jump';
    me.pos.y = 0.5;
    looseBall(game, [2.5, 2.4, 2.1], [0, 0, 0], 1);
    let fastest = 0;
    const last = { ...game.ball.pos };
    play(game, 1.2, undefined, undefined, ({ ball }) => {
      if (!me.airborne && ball.owner === 0) fastest = Math.max(fastest, distance(ball.pos, last) / STEP);
      Object.assign(last, ball.pos);
      return false;
    });
    expect(game.ball.owner).toBe(0);
    expect(fastest).toBeGreaterThan(1);
    expect(fastest).toBeLessThan(9);
  });

  it('lets nobody shove a rebounder in the air over the baseline', () => {
    for (const from of [[-0.3, 0.6], [0.4, 0.8], [1.2, 0.2]] as [number, number][]) {
      const game = liveGame({ me: [0.4, -1], foe: from });
      const [me, foe] = game.players;
      me.airborne = true;
      me.action = 'jump';
      me.vel.y = JUMP.speed;
      me.vel.z = 0.3;
      const shove = (): Partial<PlayerInput> => ({
        moveX: me.pos.x - foe.pos.x,
        moveZ: me.pos.z - foe.pos.z,
        sprint: true,
      });
      const seen = play(game, 1, undefined, shove);
      expect(has(seen, 'land')).toBe(true);
      expect(has(seen, 'violation')).toBe(false);
      expect(Math.hypot(me.pos.x - 0.4, me.pos.z + 1)).toBeLessThan(0.45);
    }
  });

  it('brings a player who catches the ball in the air down near the catch, and on the court', () => {
    for (const z of [0.4, -1]) {
      const game = liveGame({ offense: 1, me: [2.5, z], foe: [-6, 9] });
      const me = game.players[0];
      me.airborne = true;
      me.action = 'jump';
      me.pos.y = 0.6;
      me.vel.y = 1;
      me.vel.z = -4;
      looseBall(game, [2.5, 2.4, z - 0.2], [0, 0, 0], 1);
      const seen = play(game, 1.2, () => idleInput(), undefined, () => !me.airborne);
      expect(has(seen, 'pickup')).toBe(true);
      expect(me.pos.z).toBeGreaterThan(COURT.baselineZ);
      expect(speedOf(me)).toBeLessThan(2.5);
    }
  });
});

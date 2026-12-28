import { describe, expect, it } from 'vitest';
import { DRIBBLE, FINISH } from '../src/config.ts';
import type { Form, PlayerId } from '../src/sim/types.ts';
import { find, liveGame, play, shootWith } from './support/court.ts';

type Start = { from: [number, number]; foe: [number, number]; sprint?: boolean; pressAt?: number; before?: number };

/** One player runs at the hoop from `from` and goes up `pressAt` meters away from it. */
function finish(id: PlayerId, start: Start): { form: Form | null; highest: number; hang: number; made: boolean } {
  const at = id === 0 ? { me: start.from, foe: start.foe } : { me: start.foe, foe: start.from };
  const game = liveGame({ offense: id, ...at });
  const p = game.players[id];
  p.finishes = start.before ?? 0;
  const shoot = shootWith(id);
  let form: Form | null = null;
  let highest = 0;
  let hang = 0;
  const run = (g: typeof game, i: number): object => {
    const d = Math.hypot(p.pos.x, p.pos.z);
    const press = p.shot !== null || d < (start.pressAt ?? 2.3);
    return { moveX: -p.pos.x / d, moveZ: -p.pos.z / d, sprint: start.sprint ?? false, ...(press ? shoot(g, i) : {}) };
  };
  const still = (): object => ({});
  const seen = play(game, 3.5, id === 0 ? run : still, id === 1 ? run : still, () => {
    form ??= p.shot?.form ?? null;
    highest = Math.max(highest, p.pos.y);
    if (p.airborne && p.pos.y === FINISH.hangHeight) hang++;
    return false;
  });
  return { form, highest, hang, made: find(seen, 'score') !== undefined };
}

const AWAY: [number, number] = [-6, 9];

describe('finishes', () => {
  it('fit the way there, and are the same for both players', () => {
    for (const id of [0, 1] as const) {
      expect(finish(id, { from: [0, 7], foe: AWAY, sprint: true }).form).toBe('one');
      expect(finish(id, { from: [0, 7], foe: AWAY, sprint: true, before: 1 }).form).toBe('mill');
      expect(finish(id, { from: [0, 6], foe: AWAY }).form).toBe('lay');
      expect(finish(id, { from: [0, 0.95], foe: AWAY }).form).toBe('power');
      expect(finish(id, { from: [0, 6], foe: [0.8, 2.3] }).form).toBe('roll');
    }
  });

  it('hangs on the ring after a dunk that counts, not after a layup, and jumps no higher for it', () => {
    const dunk = finish(0, { from: [0, 7], foe: AWAY, sprint: true });
    const layup = finish(0, { from: [0, 6], foe: AWAY });
    expect(dunk.made).toBe(true);
    expect(dunk.hang / 120).toBeGreaterThan(FINISH.hangTime[0] - 0.02);
    expect(dunk.hang / 120).toBeLessThan(FINISH.hangTime[1] + 0.02);
    expect(dunk.highest).toBeLessThan(1.15);
    expect(layup.hang).toBe(0);
  });
});

describe('dribble', () => {
  /** Stands with the ball for a while. Returns the seconds between bounces and the highest the ball gets. */
  function stand(foe: [number, number]): { gaps: number[]; top: number } {
    const game = liveGame({ me: [0, 7], foe });
    play(game, 1.5, (_, i) => ({ moveZ: i < 4 ? 0.5 : 0 }));
    const gaps: number[] = [];
    let last = 0;
    let top = 0;
    play(game, 6, undefined, undefined, (g) => {
      top = Math.max(top, g.ball.pos.y);
      if (!g.events.some((e) => e.type === 'dribble')) return false;
      if (last > 0) gaps.push(g.time - last);
      last = g.time;
      return false;
    });
    return { gaps, top };
  }

  it('is high and uneven with nobody near, and low and quick with a defender there', () => {
    const free = stand(AWAY);
    const guarded = stand([0, 5.9]);
    const mean = (n: number[]): number => n.reduce((a, b) => a + b, 0) / n.length;
    expect(free.top).toBeGreaterThan(guarded.top + 0.1);
    expect(mean(free.gaps)).toBeGreaterThan(mean(guarded.gaps) + 0.05);
    expect(Math.max(...free.gaps) - Math.min(...free.gaps)).toBeGreaterThan(0.04);
  });

  it('brings the ball to the other hand through the floor', () => {
    const game = liveGame({ me: [-4, 7], foe: AWAY });
    const p = game.players[0];
    let hand = 0;
    let low = Infinity;
    let changes = 0;
    play(game, 6, (_, i) => ({ moveX: Math.floor(i / 160) % 2 === 0 ? 1 : -1 }), undefined, () => {
      if (p.handSide !== p.ballHand) low = Math.min(low, game.ball.pos.y);
      else {
        if (hand !== 0 && hand !== p.ballHand) {
          expect(low).toBeLessThan(0.2);
          changes++;
        }
        hand = p.ballHand;
        low = Infinity;
      }
      return false;
    });
    expect(changes).toBeGreaterThan(1);
  });

  it('bounces the ball on a long way to the mark, and starts play with it in both hands', () => {
    const game = liveGame({ offense: 1, me: AWAY, foe: [0, 1] });
    play(game, 1, undefined, shootWith(1), (_, s) => s.some((e) => e.type === 'score'));
    let bounced = 0;
    const seen = play(game, 6, undefined, undefined, (g) => {
      if (g.phase === 'check') bounced += g.events.filter((e) => e.type === 'dribble').length;
      if (g.phase === 'live' && bounced > 0) expect(g.players[g.offense].holding).toBe(true);
      return g.phase === 'live' && bounced > 0;
    });
    expect(seen.length).toBeGreaterThan(0);
    expect(DRIBBLE.walkTo).toBeLessThan(DRIBBLE.walkFrom);
  });
});

import { describe, expect, it } from 'vitest';
import { BALL, HOOP } from '../src/config.ts';
import { STEP, type Game } from '../src/sim/game.ts';
import { netBetween } from '../src/sim/hands.ts';
import type { Finish, PlayerId, ShotFlight } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { vec } from '../src/sim/vec.ts';
import { liveGame } from './support/court.ts';

type Move = 'floater' | 'euro' | 'reverse' | 'straight';

interface Staged {
  /** What the button said when it was pressed, and what came of it. */
  said: Finish;
  form: string | null;
  flight: ShotFlight | null;
  made: boolean;
  blocked: boolean;
  /** Seconds from the press until the ball left the hand. */
  took: number;
  /** Where the body was when it did. */
  x: number;
  /** The ball touched the net from outside or the glass while it was still held. */
  through: boolean;
}

/** One player runs at the hoop, meets a defender on the way and finishes with this move. */
function stage(move: Move, o: { who?: PlayerId; side?: 1 | -1; seed?: number; jumpsAfter?: number; watch?: (g: Game) => void } = {}): Staged {
  const { who = 0, side = 1, jumpsAfter } = o;
  const other = (1 - who) as PlayerId;
  const from: [number, number] = move === 'reverse' ? [5.6 * side, 0.7] : [0.6 * side, 7.4];
  const at: [number, number] = move === 'reverse' ? [1.6 * side, 1.7] : [0.25 * side, move === 'floater' ? 1.2 : 1.7];
  const game = liveGame({ seed: o.seed ?? 1, offense: who, me: who ? at : from, foe: who ? from : at });
  const p = game.players[who];
  const q = game.players[other];
  const out: Staged = { said: 'layup', form: null, flight: null, made: false, blocked: false, took: 0, x: 0, through: false };
  let pressed = 0;
  let shotFor = 0;
  let near = 0;
  for (let t = STEP; t < 5; t += STEP) {
    const inputs = [idleInput(), idleInput()] as [ReturnType<typeof idleInput>, ReturnType<typeof idleInput>];
    const mine = inputs[who];
    const d = Math.hypot(p.pos.x, p.pos.z) || 1;
    const ux = -p.pos.x / d;
    const uz = -p.pos.z / d;
    if (p.shot) {
      mine.shoot = p.action !== 'shoot' || p.actionTime < p.shot.apexTime - STEP;
      shotFor += STEP;
      if (jumpsAfter !== undefined && shotFor > jumpsAfter) {
        const theirs = inputs[other];
        const gap = Math.hypot(p.pos.x - q.pos.x, p.pos.z - q.pos.z) || 1;
        theirs.moveX = (p.pos.x - q.pos.x) / gap;
        theirs.moveZ = (p.pos.z - q.pos.z) / gap;
        theirs.shoot = true;
      }
    } else if (!pressed) {
      mine.moveX = ux;
      mine.moveZ = uz;
      if (d < (move === 'floater' ? 3.3 : move === 'reverse' ? 3.1 : move === 'euro' ? 4.3 : 3.5)) {
        near += STEP;
        if (move === 'floater') mine.moveX = mine.moveZ = 0;
        if (move === 'euro') {
          mine.moveX = ux * 0.5 - uz * 0.86 * side;
          mine.moveZ = uz * 0.5 + ux * 0.86 * side;
        }
        const wanted = move === 'straight' ? 'layup' : move;
        if (game.finishGives(who) === wanted || near > 0.3) {
          mine.shoot = true;
          pressed = t;
          out.said = game.finishGives(who);
        }
      }
    } else mine.shoot = !out.flight && t - pressed < 0.1;
    game.step(inputs);
    o.watch?.(game);
    out.form ??= p.shot?.form ?? null;
    const { ball } = game;
    if (p.shot && ball.owner === who && ball.pos.y > HOOP.rimHeight - HOOP.netLength && ball.pos.y < HOOP.rimHeight) {
      out.through ||= Math.hypot(ball.pos.x, ball.pos.z) < BALL.radius;
      out.through ||= ball.pos.z < HOOP.boardFaceZ + BALL.radius - 0.02 && ball.pos.y > HOOP.boardBottom && Math.abs(ball.pos.x) < HOOP.boardHalfWidth;
    }
    let over = false;
    for (const e of game.events) {
      if (e.type === 'shot' && e.player === who) {
        out.flight = e.shot;
        out.took = t - pressed;
        out.x = p.pos.x;
      }
      if (e.type === 'score') out.made = over = true;
      if (e.type === 'block') out.blocked = over = true;
      if (e.type === 'rebound') over = true;
    }
    if (over) break;
  }
  return out;
}

const SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);
const count = (move: Move, pick: (s: Staged) => boolean, o: Parameters<typeof stage>[1] = {}): number =>
  SEEDS.filter((seed) => pick(stage(move, { ...o, seed }))).length;

describe('finishes picked with the stick', () => {
  it('are what the button says, for both players and on both sides', () => {
    for (const who of [0, 1] as const)
      for (const side of [1, -1] as const) {
        for (const move of ['floater', 'euro', 'reverse'] as const) {
          const s = stage(move, { who, side });
          expect([s.said, s.form, s.flight?.form, s.flight?.kind], `${move} ${who} ${side}`).toEqual([move, move, move, 'layup']);
        }
        const s = stage('straight', { who, side });
        expect(s.said).toBe('layup');
        expect(['floater', 'euro', 'reverse']).not.toContain(s.form);
      }
  });

  it('do not come up with nobody in the way', () => {
    for (const [x, z] of [[0, 3], [2, 2.5]] as const) {
      const game = liveGame({ me: [x * 2, z * 2], foe: [-6, 9] });
      const p = game.players[0];
      for (let i = 0; i < 200 && Math.hypot(p.pos.x, p.pos.z) > 1.4; i++) {
        const d = Math.hypot(p.pos.x, p.pos.z);
        const near = d < 3.5;
        game.step([{ ...idleInput(), moveX: near ? 0 : -p.pos.x / d, moveZ: near ? 0 : -p.pos.z / d }, idleInput()]);
        expect(game.finishGives(0)).toBe('layup');
      }
    }
  });

  it('floater: gone before they get up there, and higher than a layup', () => {
    let top = 0;
    const s = stage('floater', { watch: (g) => { if (g.ball.shot?.shooter === 0) top = Math.max(top, g.ball.pos.y); } });
    expect(s.took).toBeLessThan(0.6);
    expect(top).toBeGreaterThan(HOOP.rimHeight + 0.9);
    // Against somebody who goes up with it.
    expect(count('floater', (x) => x.blocked, { jumpsAfter: 0.22 })).toBeLessThanOrEqual(3);
    expect(count('floater', (x) => x.made, { jumpsAfter: 0.22 })).toBeGreaterThanOrEqual(12);
  });

  it('euro step: ends on the side it went to, past a defender who stood in the way', () => {
    for (const side of [1, -1] as const) {
      let turned = 0;
      stage('euro', { side, watch: (g) => { const p = g.players[0]; if (p.shot?.form === 'euro') turned ||= Math.sign(p.shot.sideX); } });
      const s = stage('euro', { side });
      expect(turned).not.toBe(0);
      expect(s.x * turned).toBeGreaterThan(0.4);
      expect(s.blocked).toBe(false);
    }
    expect(count('euro', (x) => x.made, { jumpsAfter: 0.22 })).toBeGreaterThan(count('straight', (x) => x.made, { jumpsAfter: 0.22 }) - 3);
  });

  it('reverse: laid up on the far side, never through the net or the glass', () => {
    for (const side of [1, -1] as const) {
      const s = stage('reverse', { side });
      expect(s.x * side).toBeLessThan(-0.4);
      expect(s.through).toBe(false);
    }
    expect(count('reverse', (x) => x.made)).toBeGreaterThanOrEqual(20);
  });

  it('nobody reaches through the net', () => {
    const game = liveGame({ me: [6, 6], foe: [0.6, 0] });
    const q = game.players[1];
    q.pos.y = 0.72;
    expect(netBetween(q, vec(-0.45, 2.95, 0))).toBe(true);
    // In front of it, on their own side, and above the ring they do.
    expect(netBetween(q, vec(-0.45, 2.95, 1.2))).toBe(false);
    expect(netBetween(q, vec(0.4, 2.95, 0))).toBe(false);
    expect(netBetween(q, vec(-0.45, 4.6, 0))).toBe(false);
  });

  it('do not leave the hand after the whistle', () => {
    for (const move of ['floater', 'euro', 'reverse'] as const) {
      let ended = false;
      let late = 0;
      stage(move, {
        watch: (g) => {
          if (g.players[0].shot && !ended) {
            g.shotClock = Math.min(g.shotClock, STEP / 2);
          }
          if (ended) late += g.events.filter((e) => e.type === 'shot').length;
          ended ||= g.phase !== 'live';
        },
      });
      expect(ended).toBe(true);
      expect(late).toBe(0);
    }
  });

  /** On the way in from the top, with somebody in the way: the stick as told until this far out, then something else. */
  const drive = (from: [number, number], foe: [number, number], at: number, then: (g: Game, ux: number, uz: number, since: number) => Partial<ReturnType<typeof idleInput>>, seconds = 0.6): Game => {
    const game = liveGame({ me: from, foe });
    const p = game.players[0];
    let since = -1;
    for (let t = 0; t < 4 && since < seconds; t += STEP) {
      const d = Math.hypot(p.pos.x, p.pos.z);
      const ux = -p.pos.x / d;
      const uz = -p.pos.z / d;
      if (d < at || since >= 0) since = since < 0 ? 0 : since + STEP;
      game.step([{ ...idleInput(), moveX: ux, moveZ: uz, ...(since >= 0 ? then(game, ux, uz, since) : {}) }, idleInput()]);
      if (p.shot || p.action === 'fake') break;
    }
    return game;
  };

  it('a pull-up from farther out stays a jump shot', () => {
    for (const wait of [0.1, 0.2, 0.3, 0.4]) {
      const game = drive([0.6, 7.4], [0.3, 1.7], 4.4, (_, _x, _z, since) => ({ moveX: 0, moveZ: 0, shoot: since > wait }));
      expect(game.players[0].shot?.kind, `after ${wait} s`).toBe('jumper');
    }
  });

  it('a tap on Floater is a fake', () => {
    const game = drive([0.6, 7.4], [0.2, 1], 3.1, (_, _x, _z, since) => ({ moveX: 0, moveZ: 0, shoot: since > 0.12 }));
    expect(game.players[0].shot?.form).toBe('floater');
    for (let i = 0; i < 20; i++) game.step([idleInput(), idleInput()]);
    expect(game.players[0].action).toBe('fake');
    expect(game.ball.owner).toBe(0);
  });

  it('a stick a little to the side is still a layup, and no euro step starts right in front of the hoop', () => {
    const push = (at: number, turn: number): Set<Finish> => {
      const seen = new Set<Finish>();
      drive([0.6, 7.4], [0.3, 1.7], at, (g, ux, uz) => {
        seen.add(g.finishGives(0));
        return { moveX: ux * Math.cos(turn) - uz * Math.sin(turn), moveZ: uz * Math.cos(turn) + ux * Math.sin(turn) };
      }, 0.15);
      return seen;
    };
    expect(push(4.3, 1.05)).toContain('euro');
    expect(push(4.3, 0.6)).not.toContain('euro');
    expect(push(2.8, 1.05)).not.toContain('euro');
  });

  it('a euro step goes to the side the stick was on, even if the thumb has just left it', () => {
    for (const side of [1, -1]) {
      let sideX = 0;
      const game = drive([0.6, 7.4], [0.3, 1.7], 4.3, (g, ux, uz, since) => {
        if (since > 0.1 && g.finishGives(0) === 'euro') sideX = 1;
        const held = since < 0.1;
        return { moveX: held ? ux * 0.5 - uz * 0.86 * side : 0, moveZ: held ? uz * 0.5 + ux * 0.86 * side : 0, shoot: since > 0.12 };
      });
      expect(sideX).toBe(1);
      expect(game.players[0].shot?.form).toBe('euro');
      expect(Math.sign(game.players[0].shot?.sideX ?? 0)).toBe(side);
    }
  });

  it('beside the hoop no euro step leads behind the board', () => {
    for (const x of [1, -1]) {
      let toBaseline = 0;
      let toMiddle = 0;
      for (const side of [1, -1]) {
        drive([7 * x, 1.6], [2 * x, 0.6], 4.3, (g, ux, uz) => {
          const moveZ = uz * 0.5 + ux * 0.86 * side;
          if (g.finishGives(0) === 'euro') moveZ < 0 ? toBaseline++ : toMiddle++;
          return { moveX: ux * 0.5 - uz * 0.86 * side, moveZ };
        }, 0.2);
      }
      expect(toBaseline).toBe(0);
      expect(toMiddle).toBeGreaterThan(0);
    }
  });

  it('Floater still counts for whoever presses just after the word is gone', () => {
    let gone = -1;
    const game = drive([0.6, 7.4], [0.2, 1], 3.1, (g, _x, _z, since) => {
      if (gone < 0 && since > 0.2 && g.players[0].finish !== 'floater') gone = since;
      return { moveX: 0, moveZ: 0, shoot: gone > 0 && since > gone + 0.1 };
    }, 1.2);
    expect(gone).toBeGreaterThan(0.25);
    expect(game.players[0].shot?.form).toBe('floater');
  });
});

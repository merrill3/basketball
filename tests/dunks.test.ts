import { describe, expect, it } from 'vitest';
import { HOOP } from '../src/config.ts';
import { BODIES } from '../src/sim/body.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import type { PlayerId, ShotFlight } from '../src/sim/types.ts';
import { wrapAngle, yawOf } from '../src/sim/vec.ts';
import { ScriptedPlayer } from '../tools/scripted-player.ts';
import { find, liveGame, play } from './support/court.ts';

type Way = 'on' | 'off' | 'left' | 'right' | 'back';
interface Dunk {
  shot: ShotFlight | undefined;
  made: boolean;
  /** How far the body has turned in all when the ball goes down, and how far it looks away from the hoop then. */
  turned: number;
  away: number;
  /** The fastest the ball went before that. */
  fastest: number;
}

/** A sprint at the hoop, a tap on Dunk, and the stick somewhere `delay` seconds later, for `long` seconds. */
function dunk(id: PlayerId, way: Way, { delay = 0, long = 9, from = [0.5, 7] as [number, number], seed = 1, again = 0, aim = 0, cuts = false } = {}): Dunk {
  const away: [number, number] = [-6, 9];
  const game = liveGame({ seed, offense: id, me: id === 0 ? from : away, foe: id === 0 ? away : from });
  const p = game.players[id];
  let pressed = -1;
  let turned = 0;
  let last = 0;
  let fastest = 0;
  let end = 0;
  const run = (_: typeof game, i: number): object => {
    const d = Math.hypot(p.pos.x, p.pos.z);
    const x = -p.pos.x / d;
    const z = -p.pos.z / d;
    if (cuts && pressed >= 0 && !p.shot) {
      // Somebody slides into the way, 1.2 m ahead.
      const foe = game.players[id === 0 ? 1 : 0];
      foe.pos.x = p.pos.x + x * 1.2;
      foe.pos.z = p.pos.z + z * 1.2;
    }
    if (pressed < 0 && game.shotAhead(id) === 'dunk') pressed = i;
    const c = Math.cos(aim);
    const s = Math.sin(aim);
    const on = { moveX: x * c - z * s, moveZ: z * c + x * s, sprint: true };
    if (pressed < 0) return on;
    const since = (i - pressed) * STEP;
    const shoot = since < 0.09 || (again > 0 && since >= again && since < again + 0.08);
    if (since < delay || since >= delay + long) return { ...on, shoot };
    const [moveX, moveZ] = { on: [x, z], off: [0, 0], left: [z, -x], right: [-z, x], back: [-x, -z] }[way];
    return { moveX, moveZ, shoot };
  };
  const still = (): object => ({});
  const seen = play(game, 3, id === 0 ? run : still, id === 1 ? run : still, () => {
    if (p.shot) {
      turned += pressed < 0 || p.shot.turnBy === 0 ? 0 : wrapAngle(p.facing - last);
      fastest = Math.max(fastest, Math.hypot(game.ball.vel.x, game.ball.vel.y, game.ball.vel.z));
      end = Math.abs(wrapAngle(p.facing - yawOf(-p.pos.x, -p.pos.z)));
    }
    last = p.facing;
    return false;
  });
  return { shot: find(seen, 'shot')?.shot, made: find(seen, 'score') !== undefined, turned, away: end, fastest };
}

describe('dunks', () => {
  it('are picked with the stick after the press, for both players', () => {
    for (const id of [0, 1] as const) {
      expect(dunk(id, 'off').shot?.form).toBe('tomahawk');
      expect(dunk(id, 'left').shot?.form).toBe('around');
      expect(dunk(id, 'right').shot?.form).toBe('around');
      expect(dunk(id, 'back').shot?.form).toBe('behind');
      expect(['one', 'two']).toContain(dunk(id, 'on').shot?.form);
    }
  });

  it('all go in when nobody is there, from in front and from the side', () => {
    for (const from of [[0.5, 7], [5, 5], [-6, 3]] as [number, number][]) {
      for (const way of ['on', 'off', 'left', 'right', 'back'] as const) {
        for (const delay of [0, 0.1, 0.2]) {
          const d = dunk(0, way, { from, delay });
          expect(d.shot?.kind).toBe('dunk');
          expect(d.made).toBe(true);
          expect(d.fastest).toBeLessThanOrEqual(15.01);
        }
      }
    }
  });

  it('turn once around to the side of the push, or half around to end with the back to the ring', () => {
    const left = dunk(0, 'left');
    const right = dunk(0, 'right');
    const back = dunk(0, 'back');
    expect(left.turned).toBeGreaterThan(5.9);
    expect(right.turned).toBeLessThan(-5.9);
    expect(left.away).toBeLessThan(0.25);
    expect(right.away).toBeLessThan(0.25);
    expect(Math.abs(back.turned)).toBeGreaterThan(2.8);
    expect(back.away).toBeGreaterThan(2.8);
  });

  it('take a short flick of the thumb', () => {
    expect(dunk(0, 'back', { delay: 0.12, long: 0.08 }).shot?.form).toBe('behind');
    expect(dunk(0, 'right', { delay: 0.12, long: 0.08 }).shot?.form).toBe('around');
  });

  it('stay the one that was picked when the button is tapped twice', () => {
    for (const again of [0.15, 0.2, 0.25]) {
      expect(dunk(0, 'back', { delay: 0.03, long: 0.08, again }).shot?.form).toBe('behind');
      expect(dunk(0, 'right', { delay: 0.03, long: 0.08, again }).shot?.form).toBe('around');
    }
  });

  it('become a layup when somebody steps in, wherever the stick is', () => {
    for (const way of ['on', 'off', 'left', 'back'] as const) {
      expect(dunk(0, way, { cuts: true, from: [0.5, 8] }).shot?.kind).toBe('layup');
    }
  });

  it('never turn into a fake when the run is a little off the hoop', () => {
    for (let degrees = 0; degrees <= 38; degrees++) {
      for (const seed of [1, 2, 3]) {
        const { shot } = dunk(0, 'on', { aim: (degrees * Math.PI) / 180, seed, long: 0 });
        if (shot) expect(shot.kind).not.toBe('jumper');
        else expect(degrees).toBeGreaterThan(35);
      }
    }
  });

  it('take turns by themselves when the defender is beaten and the stick stays on the hoop', () => {
    const forms = new Set<string>();
    for (let n = 0; n < 8; n++) {
      const g = liveGame({ me: [0, 7], foe: [-6, 9] });
      g.players[0].finishes = n;
      const seen = play(g, 2, () => ({ moveZ: -1, sprint: true, shoot: g.players[0].pos.z < 2.3 }));
      forms.add(find(seen, 'shot')?.shot.form ?? '');
    }
    for (const form of ['tomahawk', 'mill', 'behind', 'around']) expect(forms).toContain(form);
  });
});

describe('A thumb that is lifted just before it presses', () => {
  /** A sprint at the hoop. The thumb goes up at `lift` meters, and the press comes `wait` seconds later. */
  const lifted = (id: PlayerId, lift: number, wait: number, wall = false): { said: string; shot: ShotFlight | undefined } => {
    const from: [number, number] = [0.5, 7];
    const away: [number, number] = wall ? [0.1, 1] : [-6, 9];
    const game = liveGame({ offense: id, me: id === 0 ? from : away, foe: id === 0 ? away : from });
    const p = game.players[id];
    let up = -1;
    let said = '';
    const run = (_: typeof game, i: number): object => {
      const d = Math.hypot(p.pos.x, p.pos.z);
      if (up < 0 && d < lift) up = i;
      if (up < 0) return { moveX: -p.pos.x / d, moveZ: -p.pos.z / d, sprint: true };
      const pressed = i >= up + wait / STEP && i < up + (wait + 0.08) / STEP;
      if (pressed && !said) said = game.shotAhead(id);
      return { shoot: pressed };
    };
    const seen = play(game, 4, id === 0 ? run : undefined, id === 1 ? run : undefined, (_, s) => find(s, 'shot') !== undefined);
    return { said, shot: find(seen, 'shot')?.shot };
  };

  it('still gets the dunk that the button promised, for both players', () => {
    for (const id of [0, 1] as const) {
      for (const lift of [3.3, 2.8, 2.3]) {
        for (const wait of [0, 0.05, 0.1, 0.15, 0.2]) {
          const { said, shot } = lifted(id, lift, wait);
          expect(said, `${id}: lifted at ${lift} m, pressed ${wait} s later`).toBe('dunk');
          expect(shot?.kind, `${id}: lifted at ${lift} m, pressed ${wait} s later`).toBe('dunk');
        }
      }
    }
  });

  it('keeps the speed it has for that last step, and does not run off after a small push', () => {
    for (const push of [0.3, 0.6, 1]) {
      const game = liveGame({ me: [0, 4.5], foe: [-6, 9] });
      const [p] = game.players;
      let fastest = 0;
      play(game, 1.2, () => {
        const pushed = p.pos.z > 2.6;
        if (pushed) fastest = Math.hypot(p.vel.x, p.vel.z);
        else expect(Math.hypot(p.vel.x, p.vel.z)).toBeLessThan(fastest + 0.15);
        return pushed ? { moveZ: -push } : {};
      });
    }
  });

  it('stops for a jump shot when the press takes longer, and gets no dunk through a defender', () => {
    expect(lifted(0, 3.3, 0.6).said).toBe('jumper');
    expect(lifted(0, 3.3, 0.15, true).shot?.kind).not.toBe('dunk');
  });
});

describe('a blocked dunk', () => {
  it('leaves the body in front of the ring, not under it with the head in the net', () => {
    let blocked = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const game = new Game({ seed, firstBall: 0, bodies: [BODIES.you, BODIES.ostap] });
      const [p] = game.players;
      const me = new ScriptedPlayer(0, seed * 7 + 1);
      const foe = new Opponent(1, 'ostap', seed * 13 + 5);
      let flies = false;
      while (game.phase !== 'over' && game.time < 400) {
        game.step([me.update(game), foe.update(game)]);
        const { shot } = game.ball;
        if (game.events.some((e) => e.type === 'block' && e.player === 1) && shot?.kind === 'dunk') {
          blocked++;
          flies = true;
        }
        if (!p.airborne) flies = false;
        if (flies && p.pos.y > 0.4) expect(Math.hypot(p.pos.x, p.pos.z), `seed ${seed}, ${game.time.toFixed(2)} s`).toBeGreaterThan(HOOP.rimRadius + 0.05);
      }
    }
    expect(blocked).toBeGreaterThan(1);
  });
});

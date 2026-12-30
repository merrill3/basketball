import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BALL, PRIZE, PRIZES } from '../src/config.ts';
import type { PersonId, PrizeKind } from '../src/config.ts';
import { BONE, JOINT, LENGTH, Rig, SIDES, limbBone } from '../src/render/characters/bones.ts';
import { Mover } from '../src/render/characters/motion/mover.ts';
import { STYLES } from '../src/render/characters/motion/style.ts';
import { hairJoints } from '../src/render/characters/shape/hair.ts';
import { OUTFITS } from '../src/render/characters/shape/outfits.ts';
import { ViewBuffer } from '../src/render/view.ts';
import { BODIES } from '../src/sim/body.ts';
import { FENCE } from '../src/sim/court.ts';
import { Game } from '../src/sim/game.ts';
import type { GameEvent } from '../src/sim/types.ts';
import { brushOf, landsAt } from '../src/sim/prize.ts';
import { idleInput } from '../src/sim/types.ts';

const UP = new Vector3(0, 1, 0);
const PEOPLE = ['zlata', 'marko', 'vasyl', 'halyna', 'ihor', 'ostap', 'lesia', 'tymko'] as const;
const PLACES = [[0.6, 0.5], [-7, 9], [8, -1], [-9, -3], [5, 12.4]] as const;

/** They have just won. The ball is loose at `ball`, or in their hands. */
function won(who: PersonId, seed: number, ball: readonly [number, number] | null, prizes = true): Game {
  const game = new Game({ seed, bodies: [BODIES.you, BODIES[who]], ...(prizes && { prizes: [PRIZES.you, PRIZES[who]] as [PrizeKind, PrizeKind] }) });
  const [loser, winner] = game.players;
  Object.assign(winner.pos, { x: 1, y: 0, z: 3 });
  Object.assign(loser.pos, { x: -1, y: 0, z: 5 });
  game.ball.owner = ball ? null : 1;
  if (ball) Object.assign(game.ball.pos, { x: ball[0], y: 0.9, z: ball[1] });
  game.score[1] = 11;
  Object.assign(game, { winner: 1, phase: 'dead', phaseTime: 0, deadLength: 0 });
  return game;
}
const step = (game: Game): void => game.step([idleInput(), idleInput()]);

/** The first game after `seed` in which they go for the ball. */
function goes(who: PersonId, ball: readonly [number, number] | null, seed = 1): Game {
  for (let i = seed; ; i++) {
    const game = won(who, i, ball);
    for (let k = 0; k < 200 && game.phase !== 'over'; k++) step(game);
    if (game.prize) return game;
  }
}

describe('A win with the ball', () => {
  it('happens in half of the games, and never without being asked for', () => {
    let with_ = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const game = won('zlata', seed, PLACES[0]);
      for (let k = 0; k < 200 && game.phase !== 'over'; k++) step(game);
      if (game.prize) with_++;
    }
    expect(with_).toBeGreaterThan(160);
    expect(with_).toBeLessThan(240);
    const plain = won('zlata', 1, PLACES[0], false);
    for (let k = 0; k < 300; k++) step(plain);
    expect(plain.prize).toBeNull();
  });

  it('gets the ball from anywhere in the yard, brings it to the middle, and moves it without a jump', () => {
    const bad: string[] = [];
    for (const who of PEOPLE) for (const place of [null, ...PLACES]) {
      const game = goes(who, place);
      const last = { ...game.ball.pos };
      let shown = 0;
      for (let i = 1; i <= 120 * 14; i++) {
        step(game);
        const { pos } = game.ball;
        const speed = Math.hypot(pos.x - last.x, pos.y - last.y, pos.z - last.z) * 120;
        // As fast as a ball that is dribbled hard, or kicked.
        if (speed > 17 || pos.y < BALL.radius - 1e-6) bad.push(`${who} ${place} ${game.prize?.stage} ${game.prize?.time.toFixed(2)}: ${speed.toFixed(1)} m/s, ${pos.y.toFixed(2)} m high`);
        Object.assign(last, pos);
        if (!shown && game.prize?.stage === 'show') {
          shown = i / 120;
          const { spot } = game.prize;
          if (Math.abs(spot.x) > PRIZE.spotX + 0.4 || spot.z < PRIZE.spotZ[0] - 0.4 || spot.z > PRIZE.spotZ[1] + 0.4) bad.push(`${who} ${place}: at ${spot.x.toFixed(1)}, ${spot.z.toFixed(1)}`);
        }
      }
      if (!shown) bad.push(`${who} ${place}: never`);
    }
    expect(bad).toEqual([]);
  });

  it("goes over the fence and past the board from Ihor's foot", () => {
    for (const place of [null, ...PLACES]) {
      const game = goes('ihor', place);
      let over = 0;
      for (let i = 0; i < 120 * 16; i++) {
        const { z } = game.ball.pos;
        step(game);
        const { pos } = game.ball;
        if (!game.prize?.kicked) continue;
        if (z > 0 && pos.z <= 0) expect(Math.abs(pos.x)).toBeGreaterThan(1.1);
        if (z > FENCE.minZ && pos.z <= FENCE.minZ) over = pos.y;
      }
      expect(over).toBeGreaterThan(4.1);
      expect(game.ball.vel.x).toBe(0);
    }
  });

  it('has the ball in the hands, under the foot or under the seat, and no part of the body jerks', () => {
    const bad: string[] = [];
    for (const who of PEOPLE) {
      const game = goes(who, PLACES[0]);
      const views = new ViewBuffer(game);
      const hair = hairJoints(OUTFITS[who]);
      const rig = new Rig(hair);
      const mover = new Mover(rig, hair, STYLES[who]);
      const { size } = BODIES[who];
      const at = (bone: number, down = 0, ahead = 0): Vector3 => new Vector3(0, -down, -ahead).applyMatrix4(rig.skeleton.bones[bone].matrixWorld).multiplyScalar(size)
        .applyAxisAngle(UP, mover.moment.yaw).add(new Vector3(game.players[1].pos.x, mover.mood.hop * size, game.players[1].pos.z));
      const last = new Map<string, Vector3>();
      for (let i = 0; i < 60 * 14; i++) {
        // The whistle was before the first picture.
        const events: GameEvent[] = i === 0 ? [{ type: 'over', winner: 1 }] : [];
        for (let k = 0; k < 2; k++) {
          step(game);
          views.capture(game);
          events.push(...game.events);
        }
        const view = views.sample(1);
        mover.update(view.players[1], view.players[0], view, events, 1 / 60);
        const { prize, ball } = game;
        const t = prize?.time ?? 0;
        const note = (what: string): void => void bad.push(`${who} ${prize?.stage} ${t.toFixed(2)}: ${what}`);
        const middle = new Vector3(ball.pos.x, ball.pos.y, ball.pos.z);
        const palms = SIDES.map((side) => at(limbBone(side, 'hand'), LENGTH.palm));
        if (prize?.stage === 'show' && t > 0.7) {
          const gaps = palms.map((p) => p.distanceTo(middle) - BALL.radius);
          if (prize.kind === 'spin' && t > landsAt(size) + 0.1) {
            const side = game.players[1].ballHand === 1 ? 1 : 0;
            const tip = at(limbBone(side, 'indexTip'), LENGTH.index - (JOINT.wrist.y - JOINT.fingerJoint.y), LENGTH.indexAside).sub(middle);
            if (Math.abs(tip.y + BALL.radius) > 0.02 || Math.hypot(tip.x, tip.z) > 0.03) note(`fingertip ${tip.toArray().map((v) => v.toFixed(3))} from the ball`);
            if ((brushOf(t) ?? -1) >= 0 && gaps[1 - side] > 0.09) note(`brushes ${gaps[1 - side].toFixed(3)} m away`);
            if (gaps[1 - side] < -0.03) note('hand in the ball');
          }
          if (prize.kind === 'wheel') gaps.forEach((gap, side) => (gap > 0.06 || gap < -0.03) && note(`hand ${side} ${gap.toFixed(3)} m from the ball`));
          if (prize.kind === 'palm' && Math.min(...gaps) > 0.06) note(`no hand on the ball: ${Math.min(...gaps).toFixed(3)} m`);
          if (prize.kind === 'foot' && t > 1.1) {
            const sole = at(limbBone(1, 'toes')).sub(middle);
            if (Math.abs(sole.y - BALL.radius) > 0.06 || Math.hypot(sole.x, sole.z) > 0.08) note(`foot ${sole.toArray().map((v) => v.toFixed(2))} from the ball`);
          }
          if (prize.kind === 'seat' && t > 1.6) {
            const hips = at(BONE.hips).sub(middle);
            if (hips.y < BALL.radius + 0.07 || hips.y > BALL.radius + 0.2 || Math.hypot(hips.x, hips.z) > 0.14) note(`hips ${hips.toArray().map((v) => v.toFixed(2))} from the ball`);
          }
        }
        const parts: [string, Vector3][] = [['left palm', palms[0]], ['right palm', palms[1]], ['head', at(BONE.head)], ['hips', at(BONE.hips)], ['left foot', at(limbBone(0, 'foot'))], ['right foot', at(limbBone(1, 'foot'))]];
        for (const [name, now] of parts) {
          const speed = last.has(name) ? now.distanceTo(last.get(name)!) * 60 : 0;
          const most = name === 'right foot' && prize?.kind === 'punt' ? 12 : name.includes('palm') ? 10 : name.includes('foot') ? 9 : 5;
          if (i > 20 && speed > most) note(`${name} at ${speed.toFixed(1)} m/s`);
          if (now.y < (name.includes('foot') ? 0.02 : 0)) note(`${name} under the ground`);
          last.set(name, now);
        }
      }
    }
    expect(bad.slice(0, 40)).toEqual([]);
  });
});

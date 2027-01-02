import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { BONE, JOINT, LENGTH, Rig, limbBone } from '../src/render/characters/bones.ts';
import { Mover } from '../src/render/characters/motion/mover.ts';
import { HEEL } from '../src/render/characters/motion/stride.ts';
import { STYLES } from '../src/render/characters/motion/style.ts';
import { hairJoints } from '../src/render/characters/shape/hair.ts';
import { OUTFITS } from '../src/render/characters/shape/outfits.ts';
import { ViewBuffer } from '../src/render/view.ts';
import type { PersonId } from '../src/config.ts';
import type { GameEvent } from '../src/sim/types.ts';
import { idleInput } from '../src/sim/types.ts';
import { wrapAngle } from '../src/sim/vec.ts';
import { BODIES } from '../src/sim/body.ts';
import { Game } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { ScriptedPlayer } from '../tools/scripted-player.ts';
import { liveGame } from './support/court.ts';

const FPS = 60;
const UP = new Vector3(0, 1, 0);
const WHO = ['tymko', 'vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap'] as const;
const JOINTS = { head: [BONE.head, 0], left: [limbBone(0, 'hand'), LENGTH.palm], right: [limbBone(1, 'hand'), LENGTH.palm], leftFoot: [limbBone(0, 'foot'), 0], rightFoot: [limbBone(1, 'foot'), 0], leftKnee: [limbBone(0, 'shin'), 0], rightKnee: [limbBone(1, 'shin'), 0] } as const;
/** The ball of the foot and the heel, seen from the ankle. */
const SOLE = [new Vector3(0, -JOINT.ankle.y, JOINT.toes.z - JOINT.ankle.z), new Vector3(0, -JOINT.ankle.y, HEEL + JOINT.toes.z - JOINT.ankle.z)];
/** With where the body is and which way it faces, and how far the right foot is to the right of the left one. */
type Picture = Record<keyof typeof JOINTS, Vector3> & { x: number; z: number; yaw: number; legs: number; soles: Vector3[][] };

interface Setup {
  way?: 1 | -1;
  /** The same game with somebody who shows nothing, or with another strength in the event. */
  shows?: boolean;
  caught?: number;
  /** They read it far too late and lose their feet. The pictures begin there. Whoever stands is only told that they did. */
  trips?: boolean;
  /** They do not run along, they stand there. */
  stands?: boolean;
  /** They are fooled once more so many seconds later. */
  again?: number;
  seconds?: number;
}

/** Runs along with somebody who crosses over on the beat. Joints on the court from the crossover on, picture by picture, and how the game went. */
function film(who: PersonId, { way = 1, shows = true, caught, trips = false, stands = false, again, seconds = 1.8 }: Setup = {}): { pictures: Picture[]; caught: number; end: string } {
  const game = liveGame({ seed: 5, me: [0, 7], foe: [0, 5.3], who: ['you', who] });
  const hair = hairJoints(OUTFITS[who]);
  const rig = new Rig(hair);
  const { fooled, ...plain } = STYLES[who];
  const mover = new Mover(rig, hair, shows ? { ...plain, fooled } : plain);
  const views = new ViewBuffer(game);
  const pictures: Picture[] = [];
  let crossed = Infinity;
  let tripped = Infinity;
  let was = 0;
  for (let i = 0; i < 4 * FPS && pictures.length < seconds * FPS; i++) {
    const events: GameEvent[] = [];
    for (let k = 0; k < 2; k++) {
      const now = game.time;
      const before = crossed === Infinity;
      game.step([
        { ...idleInput(), moveX: before ? way * (stands ? 0.1 : 0.8) : -way, crossover: before && i > 0.35 * FPS && game.beatOf(0) === 1 },
        { ...idleInput(), moveX: stands ? 0 : now - crossed > (trips ? 0.6 : 0.28) ? -way : way, moveZ: stands ? 0 : 0.1 },
      ]);
      views.capture(game);
      for (const e of game.events) {
        if (e.type === 'crossover') {
          crossed = game.time;
          was = e.caught;
        }
        if (e.type === 'stumble' && e.player === 1 && e.length > 0.3) tripped = Math.min(tripped, game.time);
        events.push(e.type === 'crossover' && caught !== undefined ? { ...e, caught } : e);
      }
    }
    if (again !== undefined && pictures.length === Math.round(again * FPS)) events.push({ type: 'fooled', player: 1 });
    if (trips && stands && tripped === Infinity && crossed < Infinity) {
      tripped = crossed;
      events.push({ type: 'stumble', player: 1, cause: 'crossover', length: 0.4 });
    }
    const view = views.sample(1);
    const me = view.players[1];
    mover.update(me, view.players[0], view, events, 1 / FPS);
    if ((trips ? tripped : crossed) === Infinity) continue;
    const court = (p: Vector3, bone: number): Vector3 =>
      p.clone().applyMatrix4(rig.skeleton.bones[bone].matrixWorld).applyAxisAngle(UP, mover.moment.yaw).multiplyScalar(mover.moment.units.scale).add(new Vector3(me.x, me.y, me.z));
    const at = ([bone, down]: readonly [number, number]): Vector3 => court(new Vector3(0, -down, 0), bone);
    const local = (bone: number): number => rig.skeleton.bones[bone].matrixWorld.elements[12];
    pictures.push({ ...(Object.fromEntries(Object.entries(JOINTS).map(([name, j]) => [name, at(j)])) as Record<keyof typeof JOINTS, Vector3>), x: me.x, z: me.z, yaw: mover.moment.yaw, legs: local(limbBone(1, 'foot')) - local(limbBone(0, 'foot')), soles: ([0, 1] as const).map((side) => SOLE.map((p) => court(p, limbBone(side, 'foot')))) });
  }
  const [a, b] = game.players;
  return { pictures, caught: was, end: JSON.stringify([a.pos, b.pos, a.vel, b.vel, game.ball.pos, b.action]) };
}

/** From picture to picture, the farthest that one of these joints is from where it is in the other film. */
const apart = (a: Picture[], b: Picture[], names = Object.keys(JOINTS) as (keyof typeof JOINTS)[]): number[] =>
  a.map((p, i) => Math.max(...names.map((n) => p[n].distanceTo(b[i][n]))));
/** How far both shoes slide over the court, in meters: everything of a shoe that touches it moves. */
const slides = (pictures: Picture[]): number =>
  pictures.slice(1).reduce((sum, p, i) => {
    const moved = p.soles.map((sole, side) => Math.min(...sole.map((q, n) => (Math.max(q.y, pictures[i].soles[side][n].y) < 0.015 ? Math.hypot(q.x - pictures[i].soles[side][n].x, q.z - pictures[i].soles[side][n].z) : Infinity))));
    return sum + moved.reduce((a, b) => a + (b === Infinity ? 0 : b), 0);
  }, 0);
/** How far the feet are from each other. */
const spread = (p: Picture): number => Math.hypot(p.leftFoot.x - p.rightFoot.x, p.leftFoot.z - p.rightFoot.z);
/** How far something is to the right of the middle of the body, seen from the body: it may have turned to somebody who ran past. */
const beside = (p: Picture, name: keyof typeof JOINTS): number => (p[name].x - p.x) * Math.cos(p.yaw) - (p[name].z - p.z) * Math.sin(p.yaw);
const mean = (list: number[]): number => list.reduce((sum, v) => sum + v, 0) / list.length;
const during = (pictures: Picture[]): Picture[] => pictures.slice(0.2 * FPS, 0.4 * FPS);

describe.each([1, -1] as const)('somebody who lost their feet after a crossover, to the side %i,', (way) => {
  it('shows it, and the game goes on the same', () => {
    for (const who of WHO) {
      const shown = film(who, { way, trips: true });
      const plain = film(who, { way, trips: true, shows: false });
      expect(shown.caught).toBeGreaterThan(0.5);
      expect(shown.end).toBe(plain.end);
      expect(Math.max(...apart(shown.pictures, plain.pictures))).toBeGreaterThan(0.25);
    }
  });

  it('Ostap: one big step, with the head out over it', () => {
    const shown = during(film('ostap', { way, trips: true }).pictures);
    expect(mean(shown.map(spread))).toBeGreaterThan(0.75);
    // They look at the other player, so their right is the left of the court.
    expect(mean(shown.map((p) => -way * beside(p, 'head')))).toBeGreaterThan(0.2);
  });

  it('Zlata: one foot far out, a hand on the ground behind and the head back', () => {
    const shown = during(film('zlata', { way, trips: true }).pictures);
    const hand = way > 0 ? (p: Picture) => [p.left, p.right] : (p: Picture) => [p.right, p.left];
    const low = Math.min(...shown.flatMap((p) => hand(p).map((h) => h.y)));
    expect(low).toBeLessThan(0.1);
    expect(mean(shown.map((p) => -way * beside(p, 'head')))).toBeLessThan(-0.15);
    expect(mean(shown.map(spread))).toBeGreaterThan(0.5);
  });

  it('Vasyl: the head and shoulders go, the feet do what they would have done', () => {
    expect(mean(during(film('vasyl', { way, trips: true }).pictures).map((p) => -way * beside(p, 'head')))).toBeGreaterThan(0.15);
    const shown = film('vasyl', { way }).pictures;
    const plain = film('vasyl', { way, shows: false }).pictures;
    expect(Math.max(...apart(shown, plain, ['leftFoot', 'rightFoot']))).toBeLessThan(0.1);
  });

  it('Tymko: the legs cross, and the arms go round', () => {
    const shown = film('tymko', { way, trips: true }).pictures;
    expect(Math.max(...during(shown).map((p) => p.legs))).toBeLessThan(-0.3);
    for (const hand of ['left', 'right'] as const) {
      const high = shown.slice(0, 0.6 * FPS).map((p) => p[hand].y - p.head.y);
      expect(Math.max(...high) - Math.min(...high)).toBeGreaterThan(0.6);
    }
  });

  it('Marko: two hops on one leg, with the other one up', () => {
    const shown = film('marko', { way, trips: true }).pictures.slice(0.1 * FPS, 0.56 * FPS);
    const [stands, up] = way > 0 ? (['leftFoot', 'rightFoot'] as const) : (['rightFoot', 'leftFoot'] as const);
    expect(Math.min(...shown.map((p) => p[up].y))).toBeGreaterThan(0.25);
    const ground = Math.min(...shown.map((p) => p[stands].y));
    const off = shown.map((p) => p[stands].y - ground > 0.02);
    expect(off.filter((o, i) => o && !off[i - 1]).length).toBe(2);
  });

  it('Lesia: once all the way around, and then they face the same way as ever', () => {
    const shown = film('lesia', { way, trips: true }).pictures;
    const plain = film('lesia', { way, trips: true, shows: false }).pictures;
    const around = (list: Picture[]): number => list.slice(1).reduce((sum, p, i) => sum + wrapAngle(p.yaw - list[i].yaw), 0);
    expect(Math.abs(around(shown) - around(plain))).toBeCloseTo(Math.PI * 2, 3);
    expect(wrapAngle(shown.at(-1)!.yaw - plain.at(-1)!.yaw)).toBeCloseTo(0, 3);
  });

  it('Halyna: heels ahead, back against it, both hands on the wheel', () => {
    const shown = during(film('halyna', { way, trips: true }).pictures);
    const wrong = -way;
    for (const foot of ['leftFoot', 'rightFoot'] as const) expect(mean(shown.map((p) => wrong * beside(p, foot)))).toBeGreaterThan(0.2);
    for (const hand of ['left', 'right'] as const) expect(mean(shown.map((p) => wrong * (beside(p, hand) - beside(p, 'head'))))).toBeGreaterThan(0.3);
    expect(mean(shown.map((p) => wrong * beside(p, 'head')))).toBeLessThan(-0.15);
  });

  it('Ihor: all of the body goes for the wrong corner, with both hands', () => {
    const shown = during(film('ihor', { way, trips: true }).pictures);
    const wrong = -way;
    for (const hand of ['left', 'right'] as const) expect(mean(shown.map((p) => wrong * beside(p, hand)))).toBeGreaterThan(0.7);
    expect(mean(shown.map((p) => wrong * beside(p, 'head')))).toBeGreaterThan(0.45);
    expect(mean(shown.map(spread))).toBeGreaterThan(0.7);
  });

  it('is over after a good second', () => {
    for (const who of WHO) {
      for (const setup of [{ stands: true }, { stands: true, trips: true }]) {
      const shown = film(who, { way, ...setup }).pictures;
      const plain = film(who, { way, ...setup, shows: false }).pictures;
      expect(Math.max(...apart(shown, plain)), who).toBeGreaterThan(0.05);
      // The feet may have ended up somewhere else. What counts is that they stand up again, straight over them.
      for (let i = 1.3 * FPS; i < shown.length; i++) {
        expect(Math.abs(shown[i].head.y - plain[i].head.y), who).toBeLessThan(0.05);
        expect(Math.abs(shown[i].head.x - plain[i].head.x), who).toBeLessThan(0.15);
      }
      }
    }
  });

  it('the shoes stay where they come down, and the body goes over them', () => {
    for (const who of WHO) {
      for (const setup of [{}, { trips: true }, { trips: true, again: 0.35 }]) {
        expect(slides(film(who, { way, ...setup }).pictures), who).toBeLessThan(slides(film(who, { way, ...setup, shows: false }).pictures) + 0.15);
      }
    }
  });

  it('nothing goes into the ground, and nothing jumps', () => {
    for (const who of WHO) {
      for (const setup of [{}, { stands: true }, { again: 0.2 }, { again: 0.5 }, { again: 0.7 }, { trips: true }, { trips: true, again: 0.2 }, { trips: true, again: 0.5 }, { trips: true, again: 0.7 }]) {
        const { pictures } = film(who, { way, ...setup });
        expect(pictures.length).toBeGreaterThan(1.5 * FPS);
        for (const name of Object.keys(JOINTS) as (keyof typeof JOINTS)[]) {
          const speed = (i: number): number => pictures[i][name].distanceTo(pictures[i - 1][name]) * FPS;
          for (let i = 2; i < FPS; i++) {
            // A joint is in the middle of its limb.
            expect(pictures[i][name].y, `${who} ${name} ${i}`).toBeGreaterThan(0.045);
            // In m/s: a foot on a run may be fast, but not for one picture alone.
            expect(speed(i), `${who} ${name} ${i}`).toBeLessThan(16);
            expect(speed(i) - (speed(i - 1) + speed(i + 1)) / 2, `${who} ${name} ${i}`).toBeLessThan(6.5);
          }
        }
      }
    }
  });
});

describe('a crossover', () => {
  it('that caught nobody shows nothing', () => {
    for (const who of WHO) {
      const pictures = film(who, { caught: 0 });
      expect(Math.max(...apart(pictures.pictures, film(who, { caught: 0, shows: false }).pictures))).toBe(0);
    }
  });

  it('that did not cost them their feet only takes the head along: the steps and the guard stay', () => {
    for (const who of WHO) {
      const shown = film(who).pictures;
      const plain = film(who, { shows: false }).pictures;
      const most = (...names: (keyof typeof JOINTS)[]): number => Math.max(...apart(shown, plain, names).slice(0, 0.6 * FPS));
      expect(most('head'), who).toBeGreaterThan(0.05);
      expect(most('leftFoot', 'rightFoot'), who).toBeLessThan(0.1);
      expect(most('left', 'right'), who).toBeLessThan(0.65);
    }
  });

  it('that caught them a little shows less', () => {
    for (const who of WHO) {
      const plain = film(who, { shows: false }).pictures;
      const most = (caught: number): number => Math.max(...apart(film(who, { caught }).pictures, plain, ['head']).slice(0, 0.4 * FPS));
      expect(most(0.35), who).toBeLessThan(most(1) * 0.85);
      expect(most(0.35), who).toBeGreaterThan(0.05);
    }
  });
});

/** A real game: how low a knee gets, and how close a hand gets to the chest of the other player while they show that they were fooled. */
function play(who: PersonId, seed: number, until: number): { fooled: number; knee: number; hand: number } {
  const game = new Game({ seed, firstBall: (seed % 2) as 0 | 1, bodies: [BODIES.you, BODIES[who]] });
  const you = new ScriptedPlayer(0, seed * 7 + 1);
  const them = new Opponent(1, who, seed * 13 + 5);
  const views = new ViewBuffer(game);
  const [mine, theirs] = (['you', who] as const).map((name) => {
    const hair = hairJoints(OUTFITS[name]);
    const rig = new Rig(hair);
    return { rig, mover: new Mover(rig, hair, STYLES[name]) };
  });
  const out = { fooled: 0, knee: Infinity, hand: Infinity };
  let since = Infinity;
  while (game.time < until) {
    const events: GameEvent[] = [];
    for (let k = 0; k < 2; k++) {
      const input = you.update(game);
      if (game.beatOf(0) === 1) input.crossover = true;
      game.step([input, them.update(game)]);
      views.capture(game);
      events.push(...game.events);
    }
    const view = views.sample(1);
    const [me, foe] = view.players;
    mine.mover.update(me, foe, view, events, 1 / FPS);
    theirs.mover.update(foe, me, view, events, 1 / FPS);
    since += 1 / FPS;
    if (events.some((e) => (e.type === 'crossover' && e.player === 0 && e.caught > 0.3) || (e.type === 'stumble' && e.player === 1 && e.cause === 'crossover'))) {
      out.fooled++;
      since = 0;
    }
    const at = ({ rig, mover }: typeof mine, bone: number, down: number, p: typeof me): Vector3 =>
      new Vector3(0, -down, 0).applyMatrix4(rig.skeleton.bones[bone].matrixWorld).applyAxisAngle(UP, mover.moment.yaw).multiplyScalar(mover.moment.units.scale).add(new Vector3(p.x, p.y, p.z));
    const chest = at(mine, BONE.chest, 0, me);
    for (const side of [0, 1] as const) {
      out.knee = Math.min(out.knee, at(theirs, limbBone(side, 'shin'), 0, foe).y);
      const shows = (theirs.mover as unknown as { fooled: { share: number } }).fooled.share;
      if (since < 1.1 && shows > 0.02 && foe.action === 'free') out.hand = Math.min(out.hand, at(theirs, limbBone(side, 'hand'), LENGTH.palm, foe).distanceTo(chest));
    }
  }
  return out;
}

describe('in a game', () => {
  it('Zlata goes down without a knee in the court, however they ran into it', () => {
    const { fooled, knee } = play('zlata', 2, 30);
    expect(fooled).toBeGreaterThan(0);
    expect(knee).toBeGreaterThan(0.05);
  });

  it('their arms go around the other player and not through them', () => {
    for (const [who, seed, until] of [['ihor', 8, 28], ['ihor', 16, 5], ['lesia', 19, 48]] as const) {
      const { fooled, hand } = play(who, seed, until);
      expect(fooled, who).toBeGreaterThan(0);
      expect(hand, `${who} ${seed}`).toBeGreaterThan(0.2);
    }
  });
});

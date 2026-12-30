// Plays whole games with the drawn body and measures what a tape measure would: does the hand touch the ball, does the ball
// go through a leg, how high are the hands on guard.
// Run: npx tsx tools/lab/hands-and-legs.ts <person or you> [first seed] [last seed] [longer legs in m to compare: 0,0.03]
// Several runs with other seeds can go side by side. Same seeds before and after a change: the games are then the same ones.
import { Vector3 } from 'three';
import { BALL } from '../../src/config.ts';
import type { PersonId } from '../../src/config.ts';
import { BONE, LENGTH, Rig, SIDES, limbBone } from '../../src/render/characters/bones.ts';
import { Mover } from '../../src/render/characters/motion/mover.ts';
import { STYLES } from '../../src/render/characters/motion/style.ts';
import { hairJoints } from '../../src/render/characters/shape/hair.ts';
import { OUTFITS } from '../../src/render/characters/shape/outfits.ts';
import { ViewBuffer } from '../../src/render/view.ts';
import { BODIES } from '../../src/sim/body.ts';
import { Game } from '../../src/sim/game.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import type { GameEvent } from '../../src/sim/types.ts';
import { ScriptedPlayer } from '../scripted-player.ts';

const who = (process.argv[2] ?? 'zlata') as PersonId | 'you';
const first = Number(process.argv[3] ?? 1);
const last = Number(process.argv[4] ?? first + 2);
const style = STYLES[who];
const lengths = process.argv[5] ? process.argv[5].split(',').map(Number) : [style.legs ?? 0];
const id = who === 'you' ? 0 : 1;
const rival: PersonId = who === 'you' ? 'lesia' : who;

const UP = new Vector3(0, 1, 0);
const { size } = BODIES[who];
const hair = hairJoints(OUTFITS[who]);

/** Distance from a point to the line between two others. */
function toBone(p: Vector3, a: Vector3, b: Vector3): number {
  const along = b.clone().sub(a);
  const t = Math.min(1, Math.max(0, p.clone().sub(a).dot(along) / along.lengthSq()));
  return p.distanceTo(a.clone().addScaledVector(along, t));
}

const found = lengths.map(() => new Map<string, number[]>());
const note = (n: number, what: string, value: number): void => {
  const list = found[n].get(what);
  if (list) list.push(value);
  else found[n].set(what, [value]);
};

for (let seed = first; seed <= last; seed++) {
  const game = new Game({ seed, firstBall: (seed % 2) as 0 | 1, bodies: [BODIES.you, BODIES[rival]] });
  const you = new ScriptedPlayer(0, seed * 7 + 1);
  const them = new Opponent(1, rival, seed * 13 + 5);
  const views = new ViewBuffer(game);
  const figures = lengths.map((legs) => {
    const rig = new Rig(hair);
    return { rig, mover: new Mover(rig, hair, { ...style, legs }), nearest: Infinity, phase: 1 };
  });
  for (let i = 0; i < 60 * 400 && game.phase !== 'over'; i++) {
    const events: GameEvent[] = [];
    for (let k = 0; k < 2; k++) {
      game.step([you.update(game), them.update(game)]);
      views.capture(game);
      events.push(...game.events);
    }
    const view = views.sample(1);
    const me = view.players[id];
    const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
    figures.forEach((f, n) => {
      f.mover.update(me, view.players[1 - id], view, events, 1 / 60);
      /** A joint in the world, or the point `down` meters below it in the resting body. */
      const at = (bone: number, down = 0): Vector3 => {
        const p = new Vector3(0, -down, 0).applyMatrix4(f.rig.skeleton.bones[bone].matrixWorld).applyAxisAngle(UP, f.mover.moment.yaw);
        p.y += f.mover.mood.hop;
        return p.multiplyScalar(size).add(new Vector3(me.x, me.y, me.z));
      };
      const palms = SIDES.map((side) => at(limbBone(side, 'hand'), LENGTH.palm));
      if (me.hasBall && me.dribbling && me.action === 'free') {
        const legs = SIDES.map((side) => {
          const [hip, knee, ankle] = (['thigh', 'shin', 'foot'] as const).map((part) => at(limbBone(side, part)));
          return Math.min(toBone(ball, hip, knee), toBone(ball, knee, ankle));
        });
        note(n, 'ball in a leg, % of pictures', Math.min(...legs) < BALL.radius ? 100 : 0);
        // The nearest the hand comes to the ball in every bounce.
        if (me.dribblePhase < f.phase && f.nearest < Infinity) {
          note(n, 'hand to ball at the touch, cm', f.nearest * 100);
          f.nearest = Infinity;
        }
        f.phase = me.dribblePhase;
        f.nearest = Math.min(f.nearest, ...palms.map((palm) => palm.distanceTo(ball) - BALL.radius));
      } else {
        f.nearest = Infinity;
        f.phase = 1;
      }
      if (me.hands > 0 && !me.airborne && !me.hasBall) {
        note(n, 'on guard: higher palm, m', Math.max(palms[0].y, palms[1].y));
        note(n, 'on guard: lower palm, m', Math.min(palms[0].y, palms[1].y));
        note(n, 'on guard: head, m', at(BONE.head).y);
      }
    });
  }
}

for (const what of found[0].keys()) {
  console.log(what);
  found.forEach((each, n) => {
    const all = (each.get(what) ?? []).sort((a, b) => a - b);
    const part = (share: number): string => all[Math.min(all.length - 1, Math.floor(share * all.length))].toFixed(2);
    const mean = all.reduce((sum, v) => sum + v, 0) / all.length;
    console.log(`  legs +${lengths[n]} m: mean ${mean.toFixed(2)}, half below ${part(0.5)}, 95 % below ${part(0.95)}, most ${part(1)} (${all.length})`);
  });
}

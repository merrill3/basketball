// What a shot fake does to each neighbor: how often they jump at it, and what that is worth. One attack at a time, from a stand with them in front.
// Run: npx tsx tools/lab/your-fakes.ts <attacks> [people] [levels] [fakes before], for example: npx tsx tools/lab/your-fakes.ts 300 marko,ihor medium 0
// fakes before: so many they have seen just before this attack, because they get wise to it.
// Every line is one plan from one place. jumps: they went up at the fake and can block nothing. first: what the first shot did. points: of the
// whole attack, rebounds of your own included, until they have the ball or it is a basket (2 and 3).
import type { Level, PersonId } from '../../src/config.ts';
import { BUILDS, LEVELS, SHOT } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { NEIGHBORS } from '../../src/people.ts';
import { BODIES, bodyOf } from '../../src/sim/body.ts';
import { Game, STEP } from '../../src/sim/game.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import { Rng } from '../../src/sim/rng.ts';
import { rulesOf } from '../../src/sim/rules.ts';
import { idleInput } from '../../src/sim/types.ts';
import { set } from '../../src/sim/vec.ts';
import { SCRIPTED_SKILL, ScriptedPlayer } from '../scripted-player.ts';

type Plan = 'shoot' | 'drive' | 'fake, shoot' | 'fake, drive' | 'fake, look';
const PLANS: readonly Plan[] = ['shoot', 'drive', 'fake, shoot', 'fake, drive', 'fake, look'];
/** Where you stand, how far from you they are, and how long you wait before you do anything. */
const PLACES = { mid: { z: 4.8, gap: 1.1 }, outside: { z: 7.2, gap: 1.35 } } as const;
const WAITS = 0.7;
/** A short press. */
const TAP = 0.08;
/** Eyes and a thumb need this long to see whether they went up. */
const LOOKS = 0.3;

const [count = '300', people = NEIGHBORS.join(','), levels = LEVELS.join(','), before = '0'] = process.argv.slice(2);
const n = Number(count);

interface Result { jumped: boolean; shot: 'in' | 'out' | 'blocked' | 'none'; points: number; again: boolean }

function attack(seed: number, who: PersonId, level: Level, plan: Plan, at: keyof typeof PLACES): Result {
  const game = new Game({ seed, firstBall: 0, rules: rulesOf('50'), bodies: [BODIES.you, bodyOf(BUILDS[who])] });
  const foe = new Opponent(1, tuningOf(who, level), seed * 13 + 5);
  const mate = new ScriptedPlayer(0, seed * 7 + 1);
  const rng = new Rng(seed * 31 + 3);
  const off = rng.gauss() * SCRIPTED_SKILL.timingSpread;
  for (let i = 0; i < 1200 && game.phase !== 'live'; i++) game.step([idleInput(), { ...foe.update(game) }]);
  const [me, they] = game.players;
  const { z, gap } = PLACES[at];
  const x = rng.range(-2, 2);
  const d = Math.hypot(x, z);
  set(me.pos, x, 0, z);
  set(they.pos, x * (1 - gap / d), 0, z * (1 - gap / d));
  for (const p of game.players) set(p.vel, 0, 0, 0);
  for (let i = 0; i < Number(before); i++) {
    game.events.length = 0;
    game.events.push({ type: 'fake', player: 0 });
    foe.update(game);
  }
  game.events.length = 0;
  const wait = WAITS + rng.range(0, 0.4);
  const fakes = plan.startsWith('fake');
  let then: 'shoot' | 'drive' | null = fakes ? null : (plan as 'shoot' | 'drive');
  const out: Result = { jumped: false, shot: 'none', points: 0, again: false };
  let faked = -1;
  for (let i = 0; i < 14 / STEP; i++) {
    const t = i * STEP;
    const input = idleInput();
    const scripted = mate.update(game);
    if (t >= wait) {
      if (fakes && faked < 0) {
        input.shoot = t < wait + TAP;
        if (t >= wait + TAP + SHOT.fakeTime) faked = t;
      }
      if (faked >= 0 && then === null) {
        if (plan !== 'fake, look') then = plan === 'fake, drive' ? 'drive' : 'shoot';
        // Shoot over somebody who stays down is no good: go past whoever is in the air, and shoot only if they have come down far away.
        else if (t >= wait + LOOKS + TAP) then = out.jumped ? 'drive' : 'shoot';
      }
      if (then === 'shoot' && out.shot === 'none') {
        if (me.shot) input.shoot = !(me.action === 'shoot' && me.actionTime >= me.shot.apexTime + off - STEP);
        else input.shoot = true;
      } else if (then !== null) {
        if (me.action === 'free' || me.shot) {
          // The stand-in goes on from here, always at the hoop.
          (mate as unknown as { play: string }).play = 'drive';
          Object.assign(input, scripted);
        }
      }
    }
    game.step([input, { ...foe.update(game) }]);
    if (they.airborne && they.bit) out.jumped = true;
    for (const e of game.events) {
      if (e.type === 'block' && e.player === 1 && !out.again) out.shot = 'blocked';
      else if (e.type === 'shot' && e.player === 0) {
        if (out.shot === 'none') out.shot = 'out';
        else out.again = true;
      }
      else if (e.type === 'score' && e.player === 0) {
        out.points = e.points;
        if (!out.again) out.shot = 'in';
      }
    }
    if (game.phase !== 'live' || game.offense === 1) break;
  }
  return out;
}

const percent = (k: number): string => `${Math.round((100 * k) / n)}%`.padStart(4);
console.log(`${n} attacks a line, after ${before} fakes.`);
for (const who of people.split(',') as PersonId[]) {
  for (const level of levels.split(',') as Level[]) {
    for (const at of Object.keys(PLACES) as (keyof typeof PLACES)[]) {
      const line = PLANS.map((plan) => {
        const all = Array.from({ length: n }, (_, i) => attack(i + 1, who, level, plan, at));
        const points = all.reduce((sum, r) => sum + r.points, 0) / n;
        const jumped = plan === 'fake, shoot' ? `jumps ${percent(all.filter((r) => r.jumped).length)}, ` : '';
        return `${plan}: ${jumped}${points.toFixed(2)} (in ${percent(all.filter((r) => r.shot === 'in').length)}, blocked ${percent(all.filter((r) => r.shot === 'blocked').length)})`;
      });
      console.log(`${who.padEnd(6)} ${level.padEnd(6)} ${at.padEnd(7)} | ${line.join(' | ')}`);
    }
  }
}

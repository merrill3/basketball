// @ts-nocheck
// Measures defense and camera with a stand-in for a slow, inaccurate thumb. Run: npx tsx tools/lab/thumb.ts
import { Game, STEP } from '../../src/sim/game.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import { BODIES } from '../../src/sim/body.ts';
import { OPPONENT } from '../../src/config.ts';
import * as C from '../../src/config.ts';
import { Rng } from '../../src/sim/rng.ts';
import { idleInput } from '../../src/sim/types.ts';
import { pointOnCourt } from '../../src/input/direction.ts';
import { Guarding } from '../../src/input/guarding.ts';
import { Rebounding } from '../../src/input/rebounding.ts';
import { CameraRig } from '../../src/render/camera.ts';
import { ViewBuffer } from '../../src/render/view.ts';
import { guardOf, canReachFor } from '../../src/render/guard.ts';
import { ScriptedPlayer } from '../scripted-player.ts';

export const SLOW = { eyes: 0.38, swing: 0.12, look: 0.18, aim: 24, jumpSpread: 0.09, steal: 0.45, panic: 0.12 };
export const GOOD = { eyes: 0.26, swing: 0.07, look: 0.1, aim: 9, jumpSpread: 0.05, steal: 0.3, panic: 0.02 };
type Skill = typeof SLOW;
/** Without Guard they jump when they see somebody this close go up, or fake it, in meters. In a game nothing on the screen says so. `ring` in the options: by the ring, as in practice. */
const NEAR = 2.2;
const J = STEP;

/** Defends like a person: sees late, steers with a direction on the SCREEN that is off by some degrees, goes through the real help. */
export function run(seed: number, who: any, skill: Skill, opt: { help?: boolean; fixedYaw?: boolean; hold?: number; guard?: boolean; rest?: boolean; chase?: boolean; reads?: boolean; play?: string; rules?: any } , sink: any) {
  const game = new Game({ seed, rules: opt.rules, firstBall: (seed % 2) as any, handles: ['calm', (OPPONENT as any)[who.id ?? who].handle], bodies: [BODIES.you, (BODIES as any)[who.id ?? who]] });
  const tuning = who.tuning ?? who;
  const foeCtl = new Opponent(1, tuning, seed * 13 + 5);
  const mate = new ScriptedPlayer(0, seed * 7 + 1);
  sink.start?.(foeCtl);
  // reads: knows what gives this neighbor away, and answers it with what the eyes saw that long ago. Nothing else is better than without.
  const reads = opt.reads ? (who.id ?? who) : null;
  let runway = false, past = false, ran = -9, stopped = false;
  const guard = new Guarding(0); guard.on = opt.help !== false;
  const reb = new Rebounding(0);
  const rng = new Rng(seed * 31 + 7);
  const views = new ViewBuffer(game);
  const rig = new CameraRig(); rig.calm = true; rig.resize(844, 390);
  const seen: any[] = [];
  let right = 0, up = 0, wr = 0, wu = 0, sprint = false, next = 0, err = 0, t = 0, jumpAt = -1, jumpHold = 0, stealHold = 0, wasUp = false, lit = false, beat = 0, holding = false, letAt = -1, holdFrom = 0;
  const delay = Math.round(skill.eyes / J);
  const out = idleInput();
  while (game.phase !== 'over' && game.time < 900) {
    t += J;
    const [me, foe] = game.players;
    const view = views.sample(1);
    const g = guardOf(view as any, lit); lit = g.goesUp;
    if (game.ball.owner !== 1 || game.phase !== 'live') runway = false;
    seen.push({ fx: foe.pos.x, fz: foe.pos.z, vx: foe.vel.x, vz: foe.vel.z, mx: me.pos.x, mz: me.pos.z, yaw: rig.yaw, up: opt.ring ? g.goesUp : (foe.shot !== null || foe.action === 'fake') && Math.hypot(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z) < NEAR, going: foe.shot !== null || foe.action === 'fake', reach: canReachFor(view as any), own: game.ball.owner, phase: game.phase, bx: game.ball.pos.x, bz: game.ball.pos.z });
    if (seen.length > delay) seen.shift();
    const s = seen[0];
    let input;
    let press: string | null = null;
    if (opt.play && s.own === 0 && game.phase === 'live') (mate as any).play = opt.play;
    // Ihor comes out for a basket from outside and goes home after one from inside: so after the one try the other.
    if (reads === 'ihor' && s.own === 0 && game.phase === 'live') (mate as any).play = past ? 'drive' : 'outside';
    if (game.ball.owner === 0 || game.phase !== 'live') { const m = mate.update(game); input = Object.assign(out, m); right = up = wr = wu = 0; jumpAt = -1; }
    else {
      Object.assign(out, idleInput());
      if (t >= next) {
        next = t + skill.look * rng.range(0.7, 1.4);
        err = err * 0.5 + rng.gauss() * skill.aim * 0.87;
        let tx, tz;
        if (s.own === 1) {
          const d = Math.max(0.3, Math.hypot(s.fx, s.fz));
          const lead = skill.eyes * 0.4;
          const px = s.fx + s.vx * lead, pz = s.fz + s.vz * lead, room = (d > 8 ? 1.8 : 1.25) + ((skill as any).room ?? 0);
          const behind = Math.hypot(me.pos.x, me.pos.z) > d - 0.1;
          const k = Math.max(0, 1 - (behind ? Math.min(d, 2.2) : room) / d);
          tx = px * k; tz = pz * k;
          // Marko backing out to the middle behind the arc: wait for them in the lane. Until they are past that or go elsewhere.
          if (reads === 'marko') {
            const out = s.vx * s.fx + s.vz * s.fz;
            if (d > 8 && Math.abs(s.fx) < 2.2 && out > 0.8 * d) runway = true;
            else if (d < 2.6 || Math.abs(s.fx) > 3) runway = false;
            if (runway) { const at = Math.min(2.6, d * 0.6) / d; tx = px * at; tz = pz * at; }
          }
          // Lesia off to the left wing: be there first, a step in front, and go up at the stop.
          if (reads === 'lesia' && !behind && d > 6 && s.fx < 0.5) {
            const quick = Math.hypot(s.vx, s.vz);
            if (s.vx < -2.5) { ran = t; const k = 1 - 1.2 / 7.04; tx = -5.1 * k; tz = 4.85 * k; }
            else if (t - ran < 0.5 && quick < 1.5 && s.fx < -3.6) { ran = -9; stopped = true; }
          }
          sprint = behind || Math.hypot(tx - s.mx, tz - s.mz) > 1.6;
        } else { tx = s.bx; tz = s.bz; sprint = true; if (game.ball.owner === null && game.ball.shot && !game.ball.shot.touchedRim) { tx = 0; tz = 1.5; } }
        const dx = tx - me.pos.x, dz = tz - me.pos.z, d = Math.hypot(dx, dz);
        // direction on the screen as they saw it
        const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
        let r = dx * c - dz * sn, u = -dx * sn - dz * c;
        const a = (err * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
        const push = d < 0.25 ? 0 : Math.min(1, 0.45 + d * 0.8);
        const n = Math.max(1e-6, Math.hypot(r, u));
        wr = ((r * ca - u * sa) / n) * push; wu = ((r * sa + u * ca) / n) * push;
      }
      const k = Math.min(1, J / skill.swing * 1.6); right += (wr - right) * k; up += (wu - up) * k;
      if (Math.hypot(right, up) > 0.12) { pointOnCourt(right, up, opt.fixedYaw ? 0 : rig.yaw, out); out.sprint = sprint; }
      if (s.own === 1) {
        if (s.up && !wasUp && jumpAt < 0 && rng.chance(0.85)) jumpAt = t + Math.max(0, rng.gauss() * skill.jumpSpread);
        if (!s.up && jumpAt < 0 && Math.hypot(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z) < 2 && Math.hypot(foe.pos.x, foe.pos.z) < 5 && rng.chance(skill.panic * J)) jumpAt = t;
        if (s.reach && rng.chance(skill.steal * J)) stealHold = 8;
        wasUp = s.up;
      }
      if (jumpAt >= 0 && t >= jumpAt) { jumpHold = 10; jumpAt = -1; press = 'jump'; }
      if (stealHold === 8) press = 'steal';
      if (jumpHold > 0) { jumpHold--; out.shoot = true; }
      if (stealHold > 0) { stealHold--; out.steal = true; }
      // Trials, as inputs only. hold: the thumb rests on Jump, feet slower, and the jump comes when they go up.
      const hd = Math.hypot(foe.pos.x, foe.pos.z), gx = me.pos.x - foe.pos.x, gz = me.pos.z - foe.pos.z, gg = Math.hypot(gx, gz);
      const al = -(gx * foe.pos.x + gz * foe.pos.z) / Math.max(hd, 0.1);
      const since = foe.shot ? foe.actionTime + (foe.action === 'shoot' ? foe.shot.steps + foe.shot.bend : 0) : -1;
      if (s.own !== 1) stopped = false;
      if (opt.hold && s.own === 1) {
        const sg = Math.hypot(s.fx - s.mx, s.fz - s.mz), sd = Math.hypot(s.fx, s.fz), quick = Math.hypot(s.vx, s.vz) > 3.2;
        // Lesia off to the wing: no creeping with the thumb on Guard, run there.
        const runs = reads === 'lesia' && t - ran < 0.3;
        if (runs) { holding = false; letAt = -1; out.sprint = true; }
        if (!holding && !runs && !s.going && al > 0 && sg < 1.9 + ((skill as any).room ?? 0) && sd < 7.4 && (opt.guard || !quick) && t > holdFrom) { holding = true; jumpAt = -1; }
        else if (holding && letAt < 0 && (s.going || stopped)) letAt = t + Math.max(0, rng.gauss() * skill.jumpSpread);
        else if (holding && letAt < 0 && ((quick && !opt.guard) || al < 0 || sg > 2.6)) letAt = t;
        if (letAt >= 0 && t >= letAt) { holding = false; letAt = -1; holdFrom = t + 0.3; }
        // rest: whoever only holds Guard and leaves the feet to the help.
        if (holding) { out.shoot = true; jumpAt = -1; jumpHold = 0; if (opt.rest) { out.moveX = out.moveZ = 0; out.sprint = false; } }
        if (stopped && !holding && jumpAt < 0) jumpAt = t + Math.max(0, rng.gauss() * skill.jumpSpread);
        stopped = false;
      } else { holding = false; letAt = -1; }
      // chase: once beaten (and noticed), one press runs to the spot in front of the ring and goes up with them.
      if (al < -0.05 && hd < 8.5) beat += J; else if (al > 0.3) beat = 0;
      if (opt.chase && beat > skill.eyes && game.ball.owner === 1) {
        const k = Math.max(0.12, 1 - (1.1 + Math.hypot(foe.vel.x, foe.vel.z) * 0.3) / Math.max(hd, 0.1));
        const cx = foe.pos.x * k - me.pos.x, cz = foe.pos.z * k - me.pos.z, n = Math.max(0.3, Math.hypot(cx, cz));
        out.moveX = cx / n; out.moveZ = cz / n; out.sprint = true; jumpAt = -1; jumpHold = 0;
        out.shoot = since >= 0.17 && since < 0.25;
      }
      input = out;
      const raw = { x: out.moveX, z: out.moveZ };
      guard.help(game, out); reb.help(game as any, out);
      sink.steer?.(raw, out, game);
    }
    if (press) sink.press?.(press, game);
    game.step([input, foeCtl.update(game)]);
    for (const e of game.events) if (e.type === 'score' && e.player === 0) past = e.shot.outside;
    views.capture(game);
    if (Math.round(t / J) % 2 === 0) rig.update(views.sample(1), 2 * J);
    for (const e of game.events) sink.event?.(e, game, t);
    sink.step?.(game, rig, t);
  }
  return game;
}

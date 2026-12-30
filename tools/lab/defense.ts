// @ts-nocheck
// Measures defense and camera with a stand-in for a slow, inaccurate thumb. Run: npx tsx tools/lab/defense.ts
import { run, SLOW, GOOD } from './thumb.ts';
import { STEP } from '../../src/sim/game.ts';
import { GUARD_HELP, HANDS_UP, TACTICS } from '../../src/config.ts';
import * as P from '../../src/people.ts';
import * as O from '../../src/sim/opponent.ts';
import * as L from '../../src/levels.ts';
const N = +(process.argv[2] ?? 60), only = process.argv[3];
const tuningOf = (L as any).tuningOf ?? (O as any).tuningOf ?? (P as any).tuningOf;
function lab(name: string, id: string, level: string, skill: any, opt: any) {
  const S: any = { poss: 0, live: 0, front: 0, near: 0, beaten: 0, side: { L: [0, 0], R: [0, 0], M: [0, 0] }, foePts: 0, wins: 0, blocks: 0, foeShots: 0, press: {}, after: {}, afterN: 0, stolen: 0, stumbleT: 0, beatT: [] , how: {}};
  for (let seed = 1; seed <= N; seed++) {
    let b: any = null, last = -1, lastStum = ['', -9], T = 0, prevFoe = 0;
    const close = (what: string) => { if (b) { S.after[what] = (S.after[what] ?? 0) + 1; S.afterN++; S.beatT.push(T - b.t); b = null; } };
    const g = run(seed, { id, tuning: tuningOf(id, level) }, skill, opt, {
      step(game: any, rig: any, t: number) {
        T = t; const [me, foe] = game.players;
        // An attack begins when the ball comes to them from the other side, or with a check. A rebound of their own miss is the same attack.
        if (game.phase === 'live' && game.ball.owner !== null) { if (game.ball.owner === 1 && last !== 1) S.poss++; last = game.ball.owner; } else if (game.phase !== 'live') last = -1;
        if (game.phase !== 'live') { close('play over'); return; }
        if (game.ball.owner !== 1) return;
        S.live += STEP; S.side[foe.pos.x > 1.5 ? 'R' : foe.pos.x < -1.5 ? 'L' : 'M'][1] += STEP; if (me.action === 'stumble') S.stumbleT += STEP;
        const d = Math.hypot(foe.pos.x, foe.pos.z), dx = me.pos.x - foe.pos.x, dz = me.pos.z - foe.pos.z, gap = Math.hypot(dx, dz);
        const along = -(dx * foe.pos.x + dz * foe.pos.z) / Math.max(d, .1), off = Math.abs(dx * foe.pos.z - dz * foe.pos.x) / Math.max(d, .1);
        const infront = along > 0 && off < Math.max(0.7, along * 0.6);
        if (infront) S.front += STEP;
        if (infront && gap < 2.2) S.near += STEP;
        if (!b && !game.needsClear && along < -0.05 && d < 8.5 && d > 1.2 && foe.shot === null) { b = { t }; S.beaten++; S.side[foe.pos.x > 1.5 ? 'R' : foe.pos.x < -1.5 ? 'L' : 'M'][0]++; const h = t - (lastStum[1] as number) < 0.9 ? lastStum[0] as string : me.airborne || me.action === 'land' ? 'jumped' : 'run'; S.how[h] = (S.how[h] ?? 0) + 1; }
        if (b && along > 0.35 && foe.shot === null) close('back in front');
      },
      event(e: any, game: any, t: number) {
        if (e.type === 'shot' && e.player === 1) { const k = e.shot.pressure; S.pres ??= {}; S.pres[k] = (S.pres[k] ?? 0) + 1; const kk = 'kind ' + e.shot.kind; S.pres[kk] = (S.pres[kk] ?? 0) + 1; }
        if (e.type === 'crossover' && e.player === 1 && Math.hypot(game.players[0].pos.x - game.players[1].pos.x, game.players[0].pos.z - game.players[1].pos.z) < 2.5) { S.crosses = (S.crosses ?? 0) + 1; if (e.fake) S.fakes = (S.fakes ?? 0) + 1; }
        if (e.type === 'fooled' && e.player === 0) S.fooled = (S.fooled ?? 0) + 1;
        if (e.type === 'stumble' && e.player === 0 && e.cause === 'crossover') S.trips = (S.trips ?? 0) + 1;
        if (e.type === 'stumble' && e.player === 0) lastStum = [e.cause, t];
        if (e.type === 'shot' && e.player === 1) { S.foeShots++; if (b) b.shot = e.shot.kind + (e.shot.pressure === 'open' ? ' open' : ' bothered'); }
        if (e.type === 'block' && e.player === 0) { S.blocks++; close('I block it'); }
        if (e.type === 'steal' && e.player === 0) { S.stolen++; close('I steal it'); }
        if (e.type === 'score' && e.player === 1) close('they score'); 
        if (e.type === 'rebound' || e.type === 'pickup') close('they miss');
      },
      press(what: string, game: any) {
        const [me, foe] = game.players; let r = 'works';
        if (me.action === 'stumble') r = 'off balance';
        else if (me.airborne) r = 'in the air';
        else if (me.action === 'land') r = me.actionLength - me.actionTime > 0.13 ? 'landing' : 'works';
        else if (me.action !== 'free') r = 'busy ' + me.action;
        else if (what === 'steal' && me.stealCooldown > 0.13) r = 'resting after a reach';
        else if (what === 'steal' && (foe.shot || foe.holding || foe.airborne || foe.action === 'fake')) r = 'ball in both hands';
        S.press[what] ??= {}; S.press[what][r] = (S.press[what][r] ?? 0) + 1;
      },
    });
    S.foePts += g.score[1]; if (g.winner === 0) S.wins++;
  }
  const pc = (a: number, b: number) => Math.round((100 * a) / Math.max(1, b)) + '%';
  S.beatT.sort((a: number, b: number) => a - b);
  console.log(JSON.stringify({ name, id, level, fakes: S.fakes, fooled: S.fooled, trips: S.trips, crosses: S.crosses, win: pc(S.wins, N), inFront: pc(S.front, S.live), frontAndNear: pc(S.near, S.live), beatenPerPoss: pc(S.beaten, S.poss), how: S.how, blocksPerGame: +(S.blocks / N).toFixed(2), blockedShots: pc(S.blocks, S.foeShots), steals: +(S.stolen / N).toFixed(2), offBalance: pc(S.stumbleT, S.live), after: Object.fromEntries(Object.entries(S.after).map(([k, v]: any) => [k, pc(v, S.afterN)])), shots: S.pres, beatenPerMinLMR: ['L','M','R'].map((k) => +(60*S.side[k][0]/S.side[k][1]).toFixed(1)), foePts: +(S.foePts/N).toFixed(1), ptsPerPoss: +(S.foePts/S.poss).toFixed(2), possPerGame: +(S.poss/N).toFixed(1), medianSecs: S.beatT[S.beatT.length >> 1]?.toFixed(2), press: S.press }));
}
// All of them jump on what they see of the shooter. RING=1: on the ring, as in practice.
if (process.env.GAP) GUARD_HELP.back.room = +process.env.GAP;
if (process.env.KEEP) GUARD_HELP.back.share = +process.env.KEEP;
if (process.env.SIDE) GUARD_HELP.side.share = +process.env.SIDE;
if (process.env.BELIEVES) GUARD_HELP.side.believes = +process.env.BELIEVES;
if (process.env.OWN) GUARD_HELP.side.own = +process.env.OWN;
if (process.env.FOE) TACTICS.handsUp.chance = +process.env.FOE;
if (process.env.STAND) HANDS_UP.standing = +process.env.STAND;
if (process.env.REACH) (HANDS_UP.lane as any).reach = +process.env.REACH;
if (process.env.LANE) (HANDS_UP.lane as any).slow = +process.env.LANE;
if (process.env.WIDE) (HANDS_UP as any).speedWide = +process.env.WIDE;
if (process.env.SPEED) HANDS_UP.speed = +process.env.SPEED;
const cases: any = {
  rest: [SLOW, { hold: 0.72, guard: true, rest: true }], slow: [SLOW, {}], good: [GOOD, {}], slowNoHelp: [SLOW, { help: false }], hold: [SLOW, { hold: 0.72 }], chase: [SLOW, { chase: true }], both: [SLOW, { hold: 0.72, chase: true }], slowBack: [{ ...SLOW, room: 0.6 }, {}], slowFar: [{ ...SLOW, room: 1.2 }, {}], sees: [{ ...SLOW, eyes: 0.1 }, {}], seesBack: [{ ...SLOW, eyes: 0.1, room: 0.6 }, {}], holdBack: [{ ...SLOW, room: 0.6 }, { hold: 0.72 }], goodHold: [GOOD, { hold: 0.72 }], guard: [SLOW, { hold: 0.72, guard: true }], goodGuard: [GOOD, { hold: 0.72, guard: true }], slowAimed: [{ ...SLOW, aim: 0 }, {}], quickUnaimed: [{ ...SLOW, eyes: 0.22, swing: 0.06, look: 0.1 }, {}], slowBlindYaw: [SLOW, { fixedYaw: true }],
};
if (process.env.RING) for (const c in cases) cases[c][1].ring = true;
for (const c of (only ?? 'guard,rest,goodGuard').split(',')) for (const [id, lv] of [['tymko', 'easy'], ['lesia', 'medium'], ['ostap', 'hard']].filter((x) => !process.argv[4] || x[0] === process.argv[4]) as any) lab(c, id, lv, ...(cases[c] as [any, any]));

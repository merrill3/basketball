// @ts-nocheck
// Measures defense and camera with a stand-in for a slow, inaccurate thumb. Run: npx tsx tools/lab/camera-play.ts
import { Vector3 } from 'three';
import { run, SLOW } from './thumb.ts';
import { CAMERA } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
if (process.argv[2] === 'calm') { CAMERA.followTurn = 0.4; CAMERA.maxTurn = 0.33; CAMERA.followSide = 0.45; }
const W = 844, H = 390, pt = (rig: any, x: number, y: number, z: number) => { const v = new Vector3(x, y, z).project(rig.camera); return [(v.x + 1) * W / 2, (1 - v.y) * H / 2]; };
const r: any = { n: 0, underButtons: 0, rightColumn: 0, leftColumn: 0, offscreen: 0, hidden: { off: 0, def: 0 }, live: { off: 0, def: 0 } }; const swing: any = { wing: [], middle: [] }, sizes: number[] = [];
for (const [id, lv] of [['lesia', 'medium'], ['ostap', 'hard']] as any) for (let s = 1; s <= 12; s++) {
  let own: any = null, since = 0, y0 = 0, x0 = 0, n = 0;
  run(s, { id, tuning: tuningOf(id, lv) }, SLOW, {}, { step(g: any, rig: any, t: number) {
    if (g.phase === 'live' && g.ball.owner !== null && g.ball.owner !== own) { if (own !== null) { y0 = rig.yaw; x0 = g.ball.pos.x; since = t; } own = g.ball.owner; }
    if (since && t - since >= 1) { swing[Math.abs(x0) > 2.5 ? 'wing' : 'middle'].push(Math.abs(rig.yaw - y0) * 57.3); since = 0; }
    if (++n % 24 || g.phase !== 'live') return; r.n++; const [a, b] = g.players; const P = [pt(rig, a.pos.x, a.pos.y + 1, a.pos.z), pt(rig, b.pos.x, b.pos.y + 1, b.pos.z), pt(rig, g.ball.pos.x, g.ball.pos.y, g.ball.pos.z)];
    sizes.push(pt(rig, a.pos.x, 0, a.pos.z)[1] - pt(rig, a.pos.x, 1.92, a.pos.z)[1]);
    if (P.some(([x, y]) => Math.hypot(x - 769, y - 307) < 58 || Math.hypot(x - 698, y - 244) < 42)) r.underButtons++;
    if (P.some(([x, y]) => x > 780 && y < 195)) r.rightColumn++; if (P.some(([x, y]) => x < 64 && y < 195)) r.leftColumn++;
    if (P.some(([x, y]) => x < 0 || x > W || y < 0 || y > H)) r.offscreen++;
    if (g.ball.owner !== null) { const k = g.ball.owner === 0 ? 'off' : 'def'; r.live[k]++; if (Math.abs(P[0][0] - P[1][0]) < 16) r.hidden[k]++; }
  } });
}
const q = (a: number[], p: number) => a.length ? +[...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))].toFixed(1) : 0; const pc = (a: number, b: number) => (100 * a / b).toFixed(1) + '%';
console.log(process.argv[2] ?? 'now', 'under buttons', pc(r.underButtons, r.n), 'right column', pc(r.rightColumn, r.n), 'left column', pc(r.leftColumn, r.n), 'offscreen', pc(r.offscreen, r.n), 'one player covers the other: offense', pc(r.hidden.off, r.live.off), 'defense', pc(r.hidden.def, r.live.def), '| turn in the 1 s after the ball changes hands, wing', q(swing.wing, .5), q(swing.wing, .95), 'n', swing.wing.length, 'middle', q(swing.middle, .5), q(swing.middle, .95), '| px tall', q(sizes, .5));

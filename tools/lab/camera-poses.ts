// @ts-nocheck
// Measures defense and camera with a stand-in for a slow, inaccurate thumb. Run: npx tsx tools/lab/camera-poses.ts
import { Vector3 } from 'three';
import { liveGame, put } from '../../tests/support/court.ts';
import { CameraRig } from '../../src/render/camera.ts';
import { ViewBuffer } from '../../src/render/view.ts';
import { run, SLOW } from './thumb.ts';
import { tuningOf } from '../../src/levels.ts';
const W = 844, H = 390;
const px = (rig: any, x: number, y: number, z: number) => { const v = new Vector3(x, y, z).project(rig.camera); return [Math.round((v.x + 1) * W / 2), Math.round((1 - v.y) * H / 2)]; };
console.log('STANDING STILL: ball handler at x,z; defender 1.2 m toward the hoop');
for (const off of [0, 1] as const) for (const [x, z] of [[0, 7.5], [-4, 6], [4, 6], [-6.5, 3.5], [6.5, 3.5], [-6.5, 1], [6.5, 1]]) {
  const g = liveGame({ offense: off }); const d = Math.hypot(x, z), k = 1 - 1.2 / d;
  put(g, off, x, z); put(g, (1 - off) as any, x * k, z * k); g.ball.pos.x = x; g.ball.pos.z = z; g.ball.pos.y = 0.8;
  const vb = new ViewBuffer(g); vb.capture(g); const rig: any = new CameraRig(); rig.calm = true; rig.resize(W, H);
  for (let i = 0; i < 400; i++) rig.update(vb.sample(1), 1 / 60);
  const c = rig.camera.position, me = off === 0 ? [x, z] : [x * k, z * k];
  const a = px(rig, me[0], 0, me[1]), b = px(rig, me[0], 1.92, me[1]);
  console.log(off ? 'DEF' : 'OFF', `ball ${x},${z}`.padEnd(14), 'yaw', (rig.yaw * 57.3).toFixed(0).padStart(4), 'cam x', c.x.toFixed(1).padStart(5), 'dist to you', Math.hypot(c.x - me[0], c.y - 1, c.z - me[1]).toFixed(1), 'backed up', rig.extra.value.toFixed(1), 'you', a[1] - b[1], 'px tall at', b, 'handler', px(rig, x, 1, z), 'hoop', px(rig, 0, 3.05, 0));
}
const B: any = {};
for (const [id, lv] of [['lesia', 'medium'], ['ostap', 'hard'], ['tymko', 'easy']] as any) for (let s = 1; s <= 10; s++) {
  let prev: any = null, n = 0;
  run(s, { id, tuning: tuningOf(id, lv) }, SLOW, {}, { step(g: any, rig: any) {
    if (++n % 12) return; const me = g.players[0]; const bx = g.ball.pos.x;
    const now = { yaw: rig.yaw, x: rig.camera.position.x, z: rig.camera.position.z, hoop: px(rig, 0, 3.05, 0), live: g.phase === 'live' && g.ball.owner !== null, own: g.ball.owner };
    if (prev && now.live && prev.live && prev.own === now.own) {
      const key = (g.ball.owner === 0 ? 'OFF ' : 'DEF ') + (bx > 2.5 ? 'right' : bx < -2.5 ? 'left' : 'middle');
      const b = (B[key] ??= { n: 0, far: [], yaw: [], yv: [], hv: [], size: [], ex: [] });
      b.n++; const c = rig.camera.position;
      b.far.push(Math.hypot(c.x - me.pos.x, c.y - 1, c.z - me.pos.z)); b.yaw.push(Math.abs(rig.yaw * 57.3)); b.yv.push(Math.abs(now.yaw - prev.yaw) * 573); b.hv.push(Math.hypot(now.hoop[0] - prev.hoop[0], now.hoop[1] - prev.hoop[1]) * 10);
      b.size.push(px(rig, me.pos.x, me.pos.y, me.pos.z)[1] - px(rig, me.pos.x, me.pos.y + 1.92, me.pos.z)[1]); b.ex.push((rig as any).extra.value);
    }
    prev = now;
  } });
}
const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))].toFixed(1);
console.log('\nIN PLAY (median / 95%)');
for (const k of Object.keys(B).sort()) { const b = B[k]; console.log(k.padEnd(11), 'n', b.n, 'camera to you', q(b.far, .5), q(b.far, .95), '| backed up', q(b.ex, .5), q(b.ex, .95), '| yaw deg', q(b.yaw, .5), q(b.yaw, .95), '| turn deg/s', q(b.yv, .5), q(b.yv, .95), '| hoop moves px/s', q(b.hv, .5), q(b.hv, .95), '| you px tall', q(b.size, .5), 'smallest 5%', q(b.size, .05)); }

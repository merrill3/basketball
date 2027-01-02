// Which directions the camera reaches while somebody plays, past our two old blocks: looks.cjs <url> [w h]. Degrees from straight ahead, seen from
// [0, 14] and told for a spot 80 and 200 m away. In every frame only what is not behind a block counts.
const { open, autopilot } = require('./drive.cjs');
const [url, w = '780', h = '360'] = process.argv.slice(2);
(async () => {
  const { browser, page } = await open(url, { width: +w, height: +h, scale: 1 });
  await autopilot(page);
  const ride = (rival, drill, frames) => page.evaluate(([rival, drill, frames]) => {
    const a = window.elevenFloors; window.reseed(); a.start(rival, drill); const out = {};
    for (let i = 0; i < frames; i += 6) {
      window.ride(6);
      if (a.state.screen !== 'playing') break;
      const c = a.stage.rig.camera; c.updateMatrixWorld(); const V = c.position.constructor;
      const edge = (u) => { const p = new V(u, 0, 0.5).unproject(c).sub(c.position); return Math.atan2(p.x, -p.z); };
      const { x, z } = c.position; const to = (px, pz) => Math.atan2(px - x, z - pz);
      // Left block: x -28 and back, z -9 to -45. Right block: x 28 and out, z -24 to -60.
      const [L, R] = [edge(-1), edge(1)];
      const from = (t, far) => { const [px, pz] = [x + Math.sin(t) * far, z - Math.cos(t) * far]; return (Math.atan2(px, 14 - pz) * 180) / Math.PI; };
      const keep = (k, t, sign) => { for (const far of [80, 200]) { const d = from(t, far) * sign; if (!(out[k + far] >= d)) out[k + far] = +d.toFixed(1); } };
      const near = to(-28, -9); const nearR = to(28, -24);
      if (L < near) keep('left past the block, to ', L, -1);
      if (R > nearR) keep('right past the block, to ', R, 1);
      keep('left gap, to ', Math.max(L, to(-28, -45)), -1); keep('right gap, to ', Math.min(R, to(28, -60)), 1);
      if (!(out.minX <= x)) out.minX = +x.toFixed(1); if (!(out.maxX >= x)) out.maxX = +x.toFixed(1);
    }
    return out;
  }, [rival, drill, frames]);
  for (const rival of ['zlata', 'marko', 'tymko']) console.log(rival, JSON.stringify(await ride(rival, null, 14000)));
  for (const drill of ['shooting', 'dribbling', 'defense']) console.log(drill, JSON.stringify(await ride('bot', drill, 9000)));
  await browser.close();
})();

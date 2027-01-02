// Where the camera goes while somebody plays, and how far it looks to both sides: looks.cjs <url> [w h]. Over whole games and practice rounds.
// Told by how far it stands from the middle (x, both sides taken together): nearest and farthest z, how high, and the edges of the picture in
// degrees from straight ahead, across the court and outward. `tests/town.test.ts` holds these numbers for a phone of 22:9 (880 360) as SEATS.
const { open, autopilot } = require('./drive.cjs');
const [url, w = '780', h = '360'] = process.argv.slice(2);
(async () => {
  const { browser, page } = await open(url, { width: +w, height: +h, scale: 1 });
  await autopilot(page);
  const ride = (rival, drill, frames) => page.evaluate(([rival, drill, frames]) => {
    const a = window.elevenFloors; window.reseed(); a.start(rival, drill); const out = {};
    // The camera still comes down from the title.
    window.ride(120);
    for (let i = 0; i < frames; i += 4) {
      window.ride(4);
      if (a.state.screen !== 'playing') break;
      const c = a.stage.rig.camera; c.updateMatrixWorld(); const V = c.position.constructor;
      const edge = (u) => { const p = new V(u, -0.2, 0.5).unproject(c).sub(c.position); return (Math.atan2(p.x, -p.z) * 180) / Math.PI; };
      const { x, y, z } = c.position; const [l, r] = [-edge(-1), edge(1)]; const [across, outward] = x < 0 ? [r, l] : [l, r];
      const o = out[Math.round(Math.abs(x) / 2) * 2] ??= [99, 0, 0, -90, -90];
      o[0] = Math.min(o[0], z); [z, y, across, outward].forEach((v, k) => { o[k + 1] = Math.max(o[k + 1], v); });
    }
    return out;
  }, [rival, drill, frames]);
  const all = {};
  const rounds = [['zlata', null], ['marko', null], ['tymko', null], ['ihor', null], ['bot', 'shooting'], ['bot', 'dribbling'], ['bot', 'defense']];
  for (const [rival, drill] of rounds) for (const [k, o] of Object.entries(await ride(rival, drill, drill ? 9000 : 14000))) {
    all[k] = all[k] ? o.map((v, i) => (i ? Math.max(v, all[k][i]) : Math.min(v, all[k][i]))) : o;
  }
  for (const k of Object.keys(all).sort((a, b) => a - b)) console.log(`[${k}, ${all[k].map((v) => v.toFixed(1)).join(', ')}]`);
  await browser.close();
})();

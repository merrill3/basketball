// Counts, for any version: share of the screen per part, draw calls, triangles, and how long a software renderer needs per picture (a stand-in for shader work).
const { open, autopilot } = require('./drive.cjs');
const url = process.argv[2] ?? 'http://localhost:5301/';
const mode = process.argv[3] ?? 'all';
(async () => {
  const { browser, page, errors } = await open(url, { scale: 1 });
  await autopilot(page);
  await page.evaluate(() => {
    const s = window.elevenFloors.stage;
    // One picture: calls and triangles of everything, the shadow pass included.
    window.count = () => {
      const i = s.renderer.info;
      i.autoReset = false;
      i.reset();
      s.draw();
      const out = { calls: i.render.calls, triangles: i.render.triangles };
      i.autoReset = true;
      return { ...out, textures: i.memory.textures, geometries: i.memory.geometries, programs: i.programs.length };
    };
    window.work = (n = 6) => {
      const gl = s.renderer.getContext();
      const px = new Uint8Array(4);
      const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      s.renderer.shadowMap.autoUpdate = false;
      s.draw(); wait();
      const times = [];
      for (let i = 0; i < n; i++) { const t = performance.now(); s.draw(); wait(); times.push(performance.now() - t); }
      s.renderer.shadowMap.autoUpdate = true;
      times.sort((a, b) => a - b);
      return +times[Math.floor(n / 2)].toFixed(1);
    };
    window.shares = async () => {
      const THREE = await import('/node_modules/.vite/deps/three.js');
      const kinds = ['floor', 'sky', 'buildings', 'things', 'trees', 'earth', 'crowd', 'fence and hoop', 'players', 'ball'];
      const mats = kinds.map((_, i) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB((i + 1) / 20, 0, 0, 'srgb-linear'), fog: false, side: THREE.DoubleSide }));
      const kindOf = new Map();
      const all = (o, k) => o.traverse((c) => kindOf.set(c, k));
      const w = s.world.group.children;
      all(s.world.group, 3);
      kindOf.set(w[0], 2); kindOf.set(w[1], 3); kindOf.set(w[2], 4); kindOf.set(w[3], 5);
      kindOf.set(w[w.length - 1], 1); kindOf.set(w[w.length - 2], 1);
      all(s.crowd.group, 6); all(s.court.group, 7);
      kindOf.set(s.court.ground.mesh, 0); all(s.court.ball.mesh, 9);
      all(s.you.group, 8); all(s.foe.group, 8);
      const undo = [];
      s.three.traverse((o) => {
        if (!o.isMesh) return;
        const k = kindOf.get(o);
        undo.push([o, o.material, o.visible]);
        if (k === undefined || o.material.transparent) o.visible = false;
        else o.material = mats[k];
      });
      const target = new THREE.WebGLRenderTarget(780, 360);
      const bg = s.three.background;
      s.three.background = new THREE.Color(0, 0, 0);
      s.renderer.setRenderTarget(target);
      s.renderer.render(s.three, s.rig.camera);
      const px = new Uint8Array(780 * 360 * 4);
      s.renderer.readRenderTargetPixels(target, 0, 0, 780, 360, px);
      s.renderer.setRenderTarget(null);
      s.three.background = bg;
      for (const [o, m, v] of undo) { o.material = m; o.visible = v; }
      const n = kinds.map(() => 0);
      for (let i = 0; i < px.length; i += 4) { const k = Math.round((px[i] / 255) * 20) - 1; if (k >= 0 && k < n.length) n[k]++; }
      return Object.fromEntries(kinds.map((k, i) => [k, +((100 * n[i]) / (780 * 360)).toFixed(1)]));
    };
  });
  const views = {};
  const look = async (name) => {
    await page.evaluate(() => window.show());
    const c = await page.evaluate(() => window.count());
    const ms = await page.evaluate(() => window.work());
    const sh = mode === 'cost' ? {} : await page.evaluate(() => window.shares().catch((e) => String(e)));
    views[name] = { ...c, ms, ...(mode === 'cost' ? {} : { sh }) };
    console.log(name.padEnd(8), JSON.stringify(views[name]));
  };
  await page.evaluate(() => window.ride(90));
  await look('title');
  await page.evaluate(() => document.querySelector('#start').click());
  const until = (t) => page.evaluate((t) => { const a = window.elevenFloors; let g = 0; while (a.state.game.time < t && g++ < 20000) window.ride(1); }, t);
  for (const [name, t] of [['live', 4.6], ['jumper', 6.75], ['score', 12.35], ['guard', 16.2], ['duel', 25.6]]) { await until(t); await look(name); }
  await page.evaluate(() => { window.elevenFloors.pause(); window.ride(60); });
  await look('pause');
  if (errors.length) console.log('errors', errors.slice(0, 3));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

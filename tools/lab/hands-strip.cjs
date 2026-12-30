// Close-up pictures of Hands up, a few frames apart: raise, seen from the game's side, sideways steps, the jump out of it.
// Run: npx vite --port 5199, then NODE_PATH=$(npm root -g) node tools/lab/hands-strip.cjs <name> <folder>
const { chromium } = require('playwright'); const tag = process.argv[2] ?? 'a';
(async () => {
  const br = await chromium.launch(); const p = await (await br.newContext({ viewport: { width: 400, height: 420 }, deviceScaleFactor: 1 })).newPage(); p.on('pageerror', (e) => console.log('ERR', String(e)));
  await p.goto('http://localhost:5199/'); await p.waitForTimeout(2500);
  await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => /^play/i.test(x.textContent.trim())).click()); await p.waitForTimeout(3000);
  await p.evaluate(() => {
    const a = window.elevenFloors, g = a.state.game; window.requestAnimationFrame = () => 0; window.now = performance.now() + 100;
    const real = g.step.bind(g); window.cmd = { jump: false, x: 0, z: 0, fx: 0, fz: 0, shoot: false };
    g.step = () => { const c = window.cmd, no = { sprint: false, steal: false, crossover: false }; g.shotClock = 12; return real([{ moveX: c.x, moveZ: c.z, shoot: c.jump, ...no }, { moveX: c.fx, moveZ: c.fz, shoot: c.shoot, ...no }]); };
    window.tick = (n) => { for (let i = 0; i < n; i++) a.frame(window.now += 1000 / 60); };
    window.shot = (side) => { const s = a.stage, m = g.players[0], f = g.players[1]; const cam = s.rig.camera.clone(); const dx = f.pos.x - m.pos.x, dz = f.pos.z - m.pos.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L; const o = side === 'game' ? [0, 1.9, 3.4] : side === 'front' ? [ux * 2.3 - uz * 1.9, 1.5, uz * 2.3 + ux * 1.9] : [-uz * 3, 1.4, ux * 3]; cam.position.set(m.pos.x + o[0], m.pos.y + o[1], m.pos.z + o[2]); cam.fov = 48; cam.aspect = 400 / 420; cam.updateProjectionMatrix(); cam.lookAt(m.pos.x, 1.15 + m.pos.y, m.pos.z); cam.updateMatrixWorld(); s.draw(cam); return document.getElementById('court').toDataURL('image/jpeg', .85); };
  });
  const run = async (name, side, before, plan, count, every) => {
    await p.evaluate(async (before) => { const g = window.elevenFloors.state.game; window.cmd = { jump: false, x: 0, z: 0, fx: 0, fz: 0, shoot: false }; for (let i = 0; i < 900 && g.phase !== 'live'; i++) window.tick(1); g.ball.owner = 1; g.offense = 1; g.needsClear = false; const [m, f] = g.players; f.pos.x = 0; f.pos.z = 5.8; m.pos.x = 0; m.pos.z = 4.5; Object.assign(window.cmd, before); window.tick(45); }, before);
    const out = []; for (let i = 0; i < count; i++) out.push(await p.evaluate(([i, every, plan, side]) => { Object.assign(window.cmd, plan[i] ?? {}); const u = window.shot(side); const m = window.elevenFloors.state.game.players[0]; const l = m.hands.toFixed(2) + ' ' + m.action; window.tick(every); return [u, l]; }, [i, every, plan, side]));
    const q = await br.newPage({ viewport: { width: 1600, height: 840 } }); await q.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(6,1fr);gap:2px;font:14px sans-serif">${out.map(([u, l], i) => `<div>${Math.round(i * every * 16.7)} ms, ${l}<img style="width:100%;display:block" src="${u}"></div>`).join('')}`); await q.waitForTimeout(300); await q.screenshot({ path: `${process.argv[3] ?? '.'}/strip-${tag}-${name}.png` }); await q.close();
  };
  await run('raise', 'front', {}, { 0: { jump: true } }, 12, 2);
  await run('raise-game', 'game', {}, { 0: { jump: true }, 9: { jump: false } }, 12, 3);
  await run('slide', 'front', {}, { 0: { jump: true, x: 1, fx: 1 }, 7: { x: -1, fx: -1 } }, 12, 5);
  await run('jump', 'side', { jump: true }, { 0: { shoot: true }, 1: { jump: false } }, 12, 4);
  await br.close();
})().catch((e) => { console.log(String(e).slice(0, 600)); process.exit(1); });

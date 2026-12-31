// The ball in front of the crowd, seen from the free throw line and both wings: color distance to what is behind it.
const { open } = require('./drive.cjs');
(async () => { const { browser, page } = await open(process.argv[2], { scale: 2 });
 const res = await page.evaluate(async (hours) => { window.ride(60); window.reseed(17); document.querySelector('#start').click(); window.ride(290); const s = window.elevenFloors.stage, w = s.world, r = s.renderer, gl = r.getContext(), cam = s.rig.camera; s.rig.update = () => {};
  const solo = s.court.ball.group ?? s.court.ball.mesh; const V = cam.position.constructor;
  const lab = (p, i) => { const f = [0, 1, 2].map((k) => { const v = p[i + k] / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); const X = (0.4124 * f[0] + 0.3576 * f[1] + 0.1805 * f[2]) / 0.9505, Y = 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2], Z = (0.0193 * f[0] + 0.1192 * f[1] + 0.9505 * f[2]) / 1.089; const g = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); return [116 * g(Y) - 16, 500 * (g(X) - g(Y)), 200 * (g(Y) - g(Z))]; };
  const out = {};
  for (const h of hours) { if (h) { w.clock.start = h; Object.assign(w.clock, { now: () => h, hours: 0 }); w.update(window.elevenFloors.view ?? { rules: { target: 11 }, score: [0, 0], players: [] , winner: null }, [], 0.4); }
   for (const [n, x, z] of [['line', 0, 11], ['left', -6, 10], ['right', 6, 10]]) { cam.position.set(x, 4.6, z + 5); cam.lookAt(x * 0.2, 1.6, 0); cam.updateMatrixWorld(); const all = [];
    const size = r.domElement; const grab = () => { r.render(s.three, cam); const d = new Uint8Array(size.width * size.height * 4); gl.readPixels(0, 0, size.width, size.height, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
    const old = solo.position.clone();
    for (const px of [-7, -5, -3.5, 2.2, 3.5, 5, 7]) { solo.visible = true; const a = new V(px, 1.1, -5.8).sub(cam.position); const p = cam.position.clone().addScaledVector(a, 0.75); solo.position.copy(p); const on = grab(); solo.visible = false; const off = grab(); solo.visible = true;
     for (let i = 0; i < on.length; i += 4) { if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) < 30) continue; const [m, q] = [lab(on, i), lab(off, i)]; all.push(Math.hypot(m[0] - q[0], m[1] - q[1], m[2] - q[2])); } }
    solo.position.copy(old); all.sort((a, b) => a - b); out[`${h || 'now'} ${n}`] = [all.length, +all[all.length >> 1].toFixed(1), +all[Math.floor(all.length / 10)].toFixed(1)]; } } return out; }, process.argv[3].split(',').map(Number));
 console.log(JSON.stringify(res)); await browser.close(); })();

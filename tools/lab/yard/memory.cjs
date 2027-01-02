// How much memory the pictures on the graphics chip take: every texture and buffer that a page asks for, in MB.
// memory.cjs <url>
(async () => {
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 780, height: 360 }, deviceScaleFactor: 2.77, hasTouch: true, isMobile: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype; const live = new Map(); let bound = null, rb = null; window.__tex = live; let id = 0;
    const bpp = (f) => ({ 0x8058: 4, 0x8c43: 4, 0x881a: 8, 0x8814: 16, 0x8229: 1, 0x822b: 2, 0x81a6: 4, 0x8cac: 4, 0x88f0: 4, 0x81a5: 2, 0x8cad: 8, 0x8059: 4, 0x8c3a: 4, 0x822d: 2, 0x822e: 4, 0x822f: 4, 0x8230: 8 })[f] ?? 4;
    const wrap = (n, f) => { const o = P[n]; P[n] = function (...a) { f.call(this, a, o); return o.apply(this, a); }; };
    wrap('bindTexture', (a) => { bound = a[1]; if (bound && !bound.__id) bound.__id = ++id; });
    wrap('texStorage2D', (a) => { if (!bound) return; let b = 0; for (let l = 0; l < a[1]; l++) b += Math.max(1, a[3] >> l) * Math.max(1, a[4] >> l) * bpp(a[2]); live.set('t' + bound.__id, { w: a[3], h: a[4], levels: a[1], f: a[2].toString(16), b }); });
    wrap('texStorage3D', (a) => { if (!bound) return; live.set('t' + bound.__id, { w: a[3], h: a[4], d: a[5], levels: a[1], f: a[2].toString(16), b: a[3] * a[4] * a[5] * bpp(a[2]) * (a[1] > 1 ? 1.33 : 1) }); });
    wrap('texImage2D', (a) => { if (!bound || a.length < 9) return; live.set('t' + bound.__id, { w: a[3], h: a[4], levels: 1, f: a[2].toString(16), b: a[3] * a[4] * bpp(a[2]) }); });
    wrap('texImage3D', (a) => { if (!bound) return; live.set('t' + bound.__id, { w: a[3], h: a[4], d: a[5], levels: 1, f: a[2].toString(16), b: a[3] * a[4] * a[5] * bpp(a[2]) }); });
    wrap('deleteTexture', (a) => { if (a[0]?.__id) live.delete('t' + a[0].__id); });
    wrap('bindRenderbuffer', (a) => { rb = a[1]; if (rb && !rb.__id) rb.__id = ++id; });
    wrap('renderbufferStorage', (a) => { if (rb) live.set('r' + rb.__id, { w: a[2], h: a[3], f: a[1].toString(16), b: a[2] * a[3] * bpp(a[1]) }); });
    wrap('renderbufferStorageMultisample', (a) => { if (rb) live.set('r' + rb.__id, { w: a[3], h: a[4], s: a[1], f: a[2].toString(16), b: a[3] * a[4] * a[1] * bpp(a[2]) }); });
  });
  await page.goto(process.argv[2]); await page.waitForFunction(() => window.elevenFloors && document.body.dataset.ready !== undefined, null, { timeout: 40000 });
  await page.waitForTimeout(1500); await page.evaluate(() => document.querySelector('#start').click()); await page.waitForTimeout(3000);
  // Since the camera comes down from the sky, all of it is only there after that.
  await page.waitForFunction(() => !(window.elevenFloors.stage.arrivesIn > 0), null, { timeout: 90000, polling: 500 }); await page.waitForTimeout(1500);
  const r = await page.evaluate(() => [...window.__tex.entries()].map(([k, v]) => ({ k, ...v })));
  r.sort((a, b) => b.b - a.b); const mb = (b) => +(b / 1048576).toFixed(2);
  console.log(process.argv[2], 'total', mb(r.reduce((a, v) => a + v.b, 0)), 'MB in', r.length, '|', r.slice(0, 12).map((v) => `${v.w}x${v.h}${v.d ? 'x' + v.d : ''}${v.s ? ' s' + v.s : ''}/${v.levels ?? 1} ${v.f} ${mb(v.b)}`).join(' ; '), errors.slice(0, 2));
  await browser.close();
})();

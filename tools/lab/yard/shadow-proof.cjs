// The game with its own one-channel shadow picture against the one the library makes by itself: is a single pixel different?
// shadow-proof.cjs <url>   One page, one frozen moment after the other: title, play, later in the game, pause; each at seven hours.
const { open } = require('./drive.cjs');
(async () => { const { browser, page, errors } = await open(process.argv[2], { scale: 2 });
  const r = await page.evaluate(() => {
    window.ride(60); window.reseed(17); const a = window.elevenFloors, s = a.stage, w = s.world, near = s.daylight.near, gl = s.renderer.getContext(), out = {};
    const own = near.shadow.map; let made = null;
    const grab = () => { s.draw(); const d = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4); gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
    const diff = (p, q) => { let n = 0; for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) n++; return n; };
    const look = (name) => { for (const h of [5.5, 8, 12.5, 18.5, 20, 22, 2]) { w.clock.now = () => h; w.clock.start = h; w.clock.hours = 0; w.moveOn(0, w.clock.played, 0); s.draw = () => {}; a.frame(window.now); a.frame(window.now); delete s.draw;
      near.shadow.map = own; const p = grab(), again = grab(); near.shadow.map = made; const q = grab(); made = near.shadow.map; near.shadow.map = null; const fresh = grab(); near.shadow.map.dispose(); near.shadow.map = own;
      // Without any shadow at all, so that it is clear that the picture would show a difference.
      near.castShadow = false; const none = grab(); near.castShadow = true; grab();
      out[`${name} ${h}`] = { same: diff(p, again), library: diff(p, q), libraryFresh: diff(p, fresh), noShadow: diff(p, none) }; out.values = p.length; } };
    const kind = (t) => [t.texture.format, t.width, t.depthTexture.type, t.depthTexture.compareFunction, t.depthTexture.minFilter];
    look('title'); document.querySelector('#start').click(); window.ride(290); look('play'); const g = a.state.game; window.ride(500); look('later'); a.pause(); window.ride(120); out.screen = a.state.screen; look('pause');
    out.own = kind(own); out.made = kind(made); out.glError = gl.getError(); return out; });
  for (const [k, v] of Object.entries(r)) console.log(k, JSON.stringify(v)); console.log(errors.slice(0, 3)); await browser.close(); })();

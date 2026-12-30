// Which bare ground outside the court the game's camera shows: node seen.cjs <url> <out.json> <dice> <person> [level]
// Plays one seeded game and looks at it every so often in a small picture where the ground outside the fence is magenta.
const { open, autopilot } = require('./drive.cjs');
const [url, out, dice = '10', person = 'lesia', level = 'medium', length = '11'] = process.argv.slice(2);
(async () => {
  const { browser, page, errors } = await open(url, { scale: 1, person, length });
  await autopilot(page, 'zlata', level);
  const got = await page.evaluate(async (dice) => {
    const T = await import('/node_modules/.vite/deps/three.js');
    const a = window.elevenFloors;
    window.ride(150); window.reseed(dice); document.querySelector('#start').click();
    const s = a.stage;
    const W = 195, H = 90;
    const target = new T.WebGLRenderTarget(W, H);
    const pink = new T.MeshBasicMaterial({ color: 0xff00ff, fog: false });
    const px = new Uint8Array(W * H * 4);
    const X0 = -80, Z0 = -190, NX = 240, NZ = 230;
    const grid = new Float64Array(NX * NZ);
    const rows = [];
    const ray = new T.Vector3();
    let guard = 0, n = 0;
    const earth = s.world.earth;
    while (a.state.screen === 'playing' && guard++ < 700) {
      window.ride(45);
      const cam = s.rig.camera;
      const keep = earth.material;
      earth.material = pink;
      s.renderer.shadowMap.autoUpdate = false;
      s.renderer.setRenderTarget(target);
      s.renderer.render(s.three, cam);
      s.renderer.setRenderTarget(null);
      s.renderer.shadowMap.autoUpdate = true;
      s.renderer.readRenderTargetPixels(target, 0, 0, W, H, px);
      earth.material = keep;
      let hit = 0;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = (j * W + i) * 4;
        if (!(px[k] > 200 && px[k + 1] < 60 && px[k + 2] > 200)) continue;
        hit++;
        ray.set(((i + 0.5) / W) * 2 - 1, ((j + 0.5) / H) * 2 - 1, 0.5).unproject(cam).sub(cam.position).normalize();
        if (ray.y > -0.001) continue;
        const t = -cam.position.y / ray.y;
        const x = Math.floor(cam.position.x + ray.x * t - X0), z = Math.floor(cam.position.z + ray.z * t - Z0);
        if (x >= 0 && x < NX && z >= 0 && z < NZ) grid[z * NX + x]++;
      }
      n++;
      rows.push([+(hit / (W * H)).toFixed(4), +cam.position.x.toFixed(2), +cam.position.y.toFixed(2), +cam.position.z.toFixed(2), +s.rig.yaw.toFixed(3), cam.fov]);
    }
    return { n, X0, Z0, NX, NZ, pixels: W * H, grid: Array.from(grid), rows, score: a.state.game.score };
  }, +dice);
  require('fs').writeFileSync(out, JSON.stringify(got));
  console.log(dice, person, 'looks', got.n, 'score', got.score.join(':'), 'bare ground share', (got.rows.reduce((q, r) => q + r[0], 0) / got.n).toFixed(3), errors.slice(0, 2));
  await browser.close();
})();

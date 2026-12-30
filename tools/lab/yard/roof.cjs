// The whole yard from a roof: node roof.cjs <url> <out> <x,y,z> <x,y,z looked at> <fov> [frames into the game] [you:them, a score to hold]
const { open, autopilot } = require('./drive.cjs');
const [url, out, from, at, fov = '40', frames = '420', score = ''] = process.argv.slice(2);
(async () => {
  const { browser, page, errors } = await open(url, { scale: 2 });
  await autopilot(page, 'zlata', 'medium');
  await page.evaluate((n) => { window.ride(60); window.reseed(17); document.querySelector('#start').click(); window.ride(n); }, +frames);
  if (score) {
    await page.evaluate((held) => {
      const a = window.elevenFloors;
      const { world } = a.stage;
      const up = world.update.bind(world);
      world.update = (view, events) => { for (let i = 0; i < 4; i++) up(view, events, 5); };
      const sample = a.views.sample.bind(a.views);
      a.views.sample = (t) => { const v = sample(t); v.score[0] = held[0]; v.score[1] = held[1]; return v; };
      a.frame(window.now); a.frame(window.now); a.frame(window.now);
    }, score.split(':').map(Number));
  }
  await page.evaluate(([from, at, fov]) => {
    const c = window.elevenFloors.stage.rig.camera;
    window.elevenFloors.stage.rig.update = () => {};
    c.position.set(...from); c.fov = fov; c.updateProjectionMatrix(); c.lookAt(...at);
    document.querySelectorAll('#hud, #pad').forEach((e) => { e.style.visibility = 'hidden'; });
  }, [from.split(',').map(Number), at.split(',').map(Number), +fov]);
  await page.evaluate((held) => { const a = window.elevenFloors; if (held) { a.frame(window.now); a.frame(window.now); } else window.show(); }, score);
  await page.waitForTimeout(150);
  await page.screenshot({ path: out });
  if (errors.length) console.log(errors.slice(0, 2));
  await browser.close();
})();

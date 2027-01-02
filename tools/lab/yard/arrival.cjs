// The way down from the sky at the start of a game, picture by picture. arrival.cjs <url> <out prefix> <hour> [seconds,seconds,...] [w h scale]
const { open } = require('./drive.cjs');
const [url, out, hour, times = '0.1,0.25,0.36,0.6,0.9,1.3,1.8,2.3,2.8,3.2,3.6,4.2', w = '780', h = '360', scale = '1'] = process.argv.slice(2);
(async () => {
  const { browser, page, errors } = await open(url, { width: +w, height: +h, scale: +scale, sky: true });
  await page.evaluate((hour) => {
    const c = window.elevenFloors.stage.world.clock; c.now = () => hour; c.start = hour; c.hours = 0;
    window.ride(400); window.reseed(); document.querySelector('#start').click();
  }, +hour);
  let gone = 0;
  for (const t of times.split(',')) {
    const r = await page.evaluate((n) => {
      if (n > 1) window.ride(n - 1);
      const s = window.elevenFloors.stage, i = s.renderer.info; i.autoReset = false; i.reset(); window.show(); i.autoReset = true;
      const p = s.rig.camera.position;
      return { at: [p.x, p.y, p.z].map((v) => +v.toFixed(0)).join(' '), calls: i.render.calls, triangles: i.render.triangles, left: +s.arrivesIn.toFixed(2) };
    }, Math.max(1, Math.round((+t - gone) * 60)));
    gone = +t;
    await page.waitForTimeout(60);
    await page.screenshot({ path: `${out}${t}.png` });
    console.log(t, JSON.stringify(r));
  }
  if (errors.length) console.log('errors', errors.slice(0, 3));
  await browser.close();
})();

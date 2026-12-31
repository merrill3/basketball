// The yard from where nobody plays: node around.cjs <url> <outdir> <turn,turn,...> [fov] [height]: looks that many degrees to the right of the hoop.
const { open } = require('./drive.cjs');
const [url, out, turns, fov = '46', up = '4.2'] = process.argv.slice(2);
(async () => {
  const { browser, page, errors } = await open(url, { scale: 1.5 });
  await page.evaluate(() => window.ride(60));
  await page.evaluate(() => { document.querySelector('#start').click(); window.ride(120); });
  require('fs').mkdirSync(out, { recursive: true });
  for (const turn of turns.split(',').map(Number)) {
    await page.evaluate(([turn, fov, up]) => {
      const s = window.elevenFloors.stage;
      const c = s.rig.camera;
      s.rig.update = () => {};
      const a = (turn * Math.PI) / 180;
      c.position.set(0, up, 14);
      c.fov = fov;
      c.updateProjectionMatrix();
      c.lookAt(Math.sin(a) * 100, up + 7, 14 - Math.cos(a) * 100);
      document.querySelectorAll('body > *:not(canvas)').forEach((e) => { if (!e.querySelector('canvas')) e.style.visibility = 'hidden'; });
    }, [turn, +fov, +up]);
    await page.evaluate(() => window.show());
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${out}/turn${turn}.png` });
  }
  if (errors.length) console.log(errors.slice(0, 2));
  await browser.close();
})();

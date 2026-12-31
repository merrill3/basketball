// The yard from fixed places, several hours in one go: node views.cjs <url> <out prefix> <view@hour,view@hour,...> [scale]
// Views: mid, left, right (as the game's camera stands), far (from the top), roof, roofleft, roofright.
const { open } = require('./drive.cjs');
const [url, out, list, scale = '1.3'] = process.argv.slice(2);
const POSES = {
  mid: [[0.2, 4.3, 16.6], [0, 2.6, 3.7], 39],
  left: [[-9.3, 4.3, 14.5], [-2.83, 2.6, 2.5], 39],
  right: [[9.3, 4.3, 14.5], [2.83, 2.6, 2.5], 39],
  guard: [[2.6, 5, 13.4], [1.1, 2.4, 2.4], 39],
  roof: [[0, 21, 52], [0, 4, -30], 40],
  roofleft: [[-24, 17, 30], [6, 1, -30], 46],
  roofright: [[24, 17, 30], [-6, 1, -30], 46],
  // Closer looks at one thing: from where the game would see it, with a longer lens.
  gapl: [[0.2, 4.3, 16.6], [-40, 6, -75], 18],
  gapr: [[0.2, 4.3, 16.6], [38, 6, -90], 18],
  gaplr: [[9.3, 4.3, 14.5], [-42, 6, -75], 22],
  gaprl: [[-9.3, 4.3, 14.5], [46, 6, -90], 22],
  // Straight above the half court, the hoop at the top.
  above: [[0, 21, 5.6], [0, 0, 5.5], 40],
  // For the plan: one picture per piece.
  psky: [[0.6, 4.3, 14], [-1, 13, -60], 36],
  ptown: [[-2, 12, 20], [6, 9, -90], 26],
  pfull: [[0, 13.5, 27], [0, 0, 4.4], 38],
  pfloor: [[-6.8, 3.6, 15.4], [1.6, 0, 5.2], 34],
  psideL: [[4, 4.3, 12], [-15.5, 2.1, -14], 26],
  psideR: [[-6, 4.3, 12.5], [21, 2, -12], 24],
  zbus: [[0.2, 4.3, 16.6], [-17, 1.6, -12], 11],
  zloft: [[0.2, 4.3, 16.6], [-11, 1.6, -15], 9],
  zsprings: [[0.2, 4.3, 16.6], [-7.4, 1.4, -16], 8],
  zgoal: [[4, 4.3, 16.6], [8.4, 1, -19], 8],
  zparlor: [[2, 4.3, 16.6], [13.8, 1.3, -12.4], 11],
  zgarden: [[-6, 4.3, 14.6], [23.6, 0.9, -15.4], 12],
  zquilts: [[-9.3, 4.3, 14.5], [31, 1.3, -10.5], 10],
  zright: [[-9.3, 4.3, 14.5], [24, 1.6, -8], 30],
  zleft: [[9.3, 4.3, 14.5], [-24, 1.6, -8], 30],
};
(async () => {
  const { browser, page, errors } = await open(url, { scale: +scale });
  await page.evaluate(() => {
    window.ride(60); window.reseed(17); document.querySelector('#start').click(); window.ride(290);
    window.elevenFloors.stage.rig.update = () => {};
    document.querySelectorAll('#hud, #pad').forEach((e) => { e.style.visibility = 'hidden'; });
  });
  for (const item of list.split(',')) {
    const [view, hour = '0'] = item.split('@');
    await page.evaluate(async ([pose, h]) => {
      const a = window.elevenFloors;
      // Hours of the day; the light stands still.
      if (a.stage.world.clock) { const w = a.stage.world; w.clock.start = h; Object.assign(w.clock, { now: () => h, hours: 0 }); }
      const c = a.stage.rig.camera;
      c.position.set(...pose[0]); c.fov = pose[2]; c.updateProjectionMatrix(); c.lookAt(...pose[1]);
      // Time stands still for the players, the yard gets a moment.
      const { world } = a.stage;
      if (!world.__up) { world.__up = world.update.bind(world); world.update = (v, e) => world.__up(v, e, 0.4); }
      a.frame(window.now); a.frame(window.now); a.frame(window.now);
    }, [POSES[view], +hour]);
    await page.waitForTimeout(60);
    await page.screenshot({ path: `${out}${view}-${hour}.png` });
  }
  if (errors.length) console.log(errors.slice(0, 3));
  await browser.close();
})();

// Does a game start at the phone's hour, and only then? Winds an imitated phone clock while the real game is played by its own opponents.
// Run: node phone-hour.cjs <url>
const { open, autopilot } = require('./drive.cjs');
(async () => {
  const { browser, page, errors } = await open(process.argv[2], { scale: 1 });
  await autopilot(page);
  const at = (hour) => page.evaluate((h) => { window.elevenFloors.stage.world.clock.now = () => h; window.ride(5); }, hour);
  const say = async (what) => console.log(what.padEnd(46), await page.evaluate(() => { const w = window.elevenFloors.stage.world; return `${document.body.dataset.screen} ${window.elevenFloors.state.game.score.join(':')} light at ${(w.clock.hour).toFixed(2)}`; }));
  const real = await page.evaluate(() => { const d = new Date(); return (d.getHours() + d.getMinutes() / 60).toFixed(2); });
  await say(`title, the machine's clock says ${real}`);
  await at(21.9); await say('title, phone at 21.90');
  await at(22); await page.evaluate(() => { document.querySelector('#start').click(); window.ride(60); }); await say('game started at 22.00');
  await at(23); await say('phone at 23.00, before the first basket');
  await page.evaluate(() => { for (let i = 0; i < 900 && Math.max(...window.elevenFloors.state.game.score) < 6; i++) window.ride(30); window.ride(200); }); await say('half way');
  await page.evaluate(() => { window.elevenFloors.pause(); window.ride(60); }); await at(23.5); await say('paused, phone at 23.50');
  await page.evaluate(() => { window.elevenFloors.resume(); window.ride(120); for (let i = 0; i < 900 && document.body.dataset.screen === 'playing'; i++) window.ride(60); window.ride(200); }); await say('over');
  await at(0.2); await say('results, phone at 0.20');
  const press = (id) => page.evaluate((id) => { document.querySelector(id).click(); window.ride(30); }, id);
  await page.waitForTimeout(1000); await press('#rematch'); await say('rematch at 0.20');
  const pause = () => page.evaluate(() => { window.elevenFloors.pause(); window.ride(40); });
  await pause(); await at(1); await page.evaluate(() => { window.elevenFloors.setScreen('settings'); window.ride(40); }); await say('paused at 0:0, Settings open, phone at 1.00');
  await page.evaluate(() => { window.elevenFloors.setScreen('paused'); window.ride(20); window.elevenFloors.start(window.elevenFloors.rival, null); window.ride(20); }); await say('Restart at 0:0');
  await page.evaluate(() => { window.elevenFloors.toTitle(); window.ride(20); }); await at(9); await say('back on the title, phone at 9.00');
  console.log(errors.length ? errors : 'no errors');
  await browser.close();
})();

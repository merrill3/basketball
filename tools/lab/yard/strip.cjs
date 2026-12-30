// One moment of the real game, held still, while the score goes up: node strip.cjs <url> <outdir>
// Everything the yard does during a game follows the score, so this is the whole game in one pose.
const { open, autopilot, shot } = require('./drive.cjs');
const [url, out] = process.argv.slice(2);
const SCORES = [[0, 0], [1, 0], [2, 1], [3, 2], [4, 3], [5, 4], [6, 5], [7, 6], [8, 7], [9, 8], [10, 9], [11, 9]];
(async () => {
  const { browser, page, errors } = await open(url);
  await autopilot(page, 'zlata', 'medium');
  await page.addStyleTag({ content: '#hud, #pad { visibility: hidden !important }' });
  await page.evaluate(() => { window.ride(150); window.reseed(+(new URLSearchParams(location.search).get("dice") ?? 42)); document.querySelector('#start').click(); });
  await page.evaluate(() => {
    const a = window.elevenFloors;
    let calm = 0;
    let guard = 0;
    while (calm < 1 && guard++ < 6000) {
      window.ride(1);
      const g = a.state.game;
      const p = g.players[0];
      if (g.phase === 'live' && g.ball.owner === 0 && Math.abs(p.pos.x) < 4.5 && p.pos.z > 5 && Math.abs(p.pos.x - g.players[1].pos.x) > 0.95 && p.pos.z - g.players[1].pos.z > 0.4 && Math.hypot(p.pos.x - g.players[1].pos.x, p.pos.z - g.players[1].pos.z) < 3.2 && (g.ball.pos.x - p.pos.x) * (p.pos.x - g.players[1].pos.x) > 0.02 && g.time > 6) calm++;
    }
    window.ride(1);
    // From here on the yard goes on, but the game does not.
    const { world } = a.stage;
    const up = world.update.bind(world);
    world.update = (view, events) => { for (let i = 0; i < 4; i++) up(view, events, 5); };
    // The board and the towers read the score from the picture of the game, not from the game.
    const sample = a.views.sample.bind(a.views);
    window.held = [0, 0];
    a.views.sample = (t) => { const v = sample(t); v.score[0] = window.held[0]; v.score[1] = window.held[1]; return v; };
  });
  require('fs').rmSync(out, { recursive: true, force: true });
  require('fs').mkdirSync(out, { recursive: true });
  for (const [i, [you, foe]] of SCORES.entries()) {
    await page.evaluate(([you, foe]) => {
      const a = window.elevenFloors;
      window.held = [you, foe];
      a.frame(window.now);
      a.frame(window.now);
    }, [you, foe]);
    await page.waitForTimeout(60);
    await page.screenshot({ path: `${out}/s${i}.png` });
  }
  if (errors.length) console.log(errors.slice(0, 2));
  await browser.close();
})();

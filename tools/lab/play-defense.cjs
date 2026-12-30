// Plays a whole round of Defense practice by touch in the real app, on an imitated phone, and takes pictures of it.
// Run: npx vite --port 5199, then NODE_PATH=$(npm root -g) node tools/lab/play-defense.cjs <folder for the pictures>
// The thumb comes down as a real touch. It lifts from inside the page, because only there an exact game time can be met.
const { chromium, devices } = require('playwright');
const { mkdirSync } = require('node:fs');

const PORT = process.env.PORT ?? 5199;
const folder = process.argv[2];
/** When the thumb lets go in each try, seconds from the moment the shooter's feet leave the ground. */
const LETS_GO = [-0.05, -0.4, 0.25, 0, -0.1, 0.05, -0.1, 0, -0.35, 0.05, 0];

(async () => {
  if (folder) mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch();
  const phone = await browser.newContext({ ...devices['Pixel 7 landscape'], deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await phone.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const shot = (name) => (folder ? page.screenshot({ path: `${folder}/${name}.png` }) : null);
  const until = (test, arg, timeout = 30000) => page.waitForFunction(test, arg, { timeout, polling: 10 });
  const cdp = await phone.newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });

  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForSelector('body[data-ready]', { timeout: 60000 });
  await page.tap('#open-drills');
  await page.waitForTimeout(900);
  await page.tap('#drill-defense');
  await until(() => window.elevenFloors.state.game.phase === 'live');
  await page.evaluate(() => {
    const game = window.elevenFloors.state.game;
    const step = Object.getPrototypeOf(game).step.bind(game);
    const lab = (window.lab = { at: 0, sent: false, blocks: 0, tries: [] });
    game.step = (inputs) => {
      step(inputs);
      for (const e of game.events) {
        if (e.type === 'block') lab.blocks++;
        if (e.type === 'tried') lab.tries.push(`${e.try.off.toFixed(2)} ${e.try.good ? 'in time' : 'no'}`);
      }
      if (game.phase !== 'live') lab.sent = false;
      else if (!lab.sent && game.shooter.feetAt !== null && game.time >= game.shooter.feetAt + lab.at) {
        lab.sent = true;
        const up = { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [] };
        document.getElementById('pad-shoot').dispatchEvent(new TouchEvent('touchend', up));
      }
    };
  });
  const thumb = await page.evaluate(() => {
    const r = document.getElementById('pad-shoot').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 1 };
  });
  for (const [i, at] of LETS_GO.entries()) {
    await until(() => window.elevenFloors.state.game.phase === 'live');
    await page.evaluate((s) => (window.lab.at = s), at);
    await touch('touchStart', [thumb]);
    await until((n) => window.elevenFloors.state.game.round.tries.length > n, i);
    await page.waitForTimeout(120);
    if (i < 3) await shot(`try-${i + 1}`);
    await until(() => window.elevenFloors.state.game.phase !== 'live');
    await touch('touchEnd', []);
  }
  await until(() => window.elevenFloors.state.screen === 'drilled');
  await page.waitForTimeout(4500);
  await shot('end');
  const { tries, blocks } = await page.evaluate(() => window.lab);
  console.log(`tries: ${tries.join(', ')}\nblocks: ${blocks}, page errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  await browser.close();
})().catch((e) => {
  console.log(String(e).slice(0, 600));
  process.exit(1);
});

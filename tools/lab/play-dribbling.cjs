// Plays a whole round of Dribbling practice by touch in the real app, on an imitated screen, and takes pictures of it.
// Run: npx vite --port 5173, then NODE_PATH=$(npm root -g) node tools/lab/play-dribbling.cjs <width> <height> [folder for the pictures]
// The clock of the page is wound by hand, picture by picture, so that a slow computer changes nothing.
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');

const [width, height, folder] = [Number(process.argv[2] ?? 780), Number(process.argv[3] ?? 360), process.argv[4]];
/** For each try: the side of the push, and seconds until Cross. Null: never. */
const TRIES = [[1, 0.08], [-1, null], [1, 0.3], [-1, 0.35], [1, 0.7], [-1, 0.25], [1, 0.4], [1, 0.45], [-1, 0.12], [1, 0.33], [-1, 0.3]];

(async () => {
  if (folder) mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const phone = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await phone.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${process.env.PORT ?? 5173}/`, { waitUntil: 'commit' });
  await page.waitForSelector('body[data-ready]', { timeout: 60000 });
  await page.evaluate(async () => {
    const app = window.elevenFloors;
    const real = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => (String(f).includes('.frame(') ? 0 : real(f));
    await new Promise((done) => setTimeout(done, 300));
    const { stage } = app;
    const draw = stage.draw.bind(stage);
    stage.draw = () => {};
    let now = performance.now() + 500000;
    const lab = (window.lab = { log: [], fooled: 0, draw });
    lab.go = (n) => {
      for (let i = 0; i < n; i++) app.frame((now += 1000 / 60));
    };
    document.getElementById('drill-dribbling').click();
    const { game } = app;
    const step = Object.getPrototypeOf(game).step.bind(game);
    game.step = (inputs) => {
      step(inputs);
      for (const e of game.events) {
        if (e.type === 'fooled') lab.fooled++;
        if (e.type === 'tried') lab.log.push(`${e.try.side > 0 ? 'right' : 'left'} ${e.try.off.toFixed(2)} ${e.try.good ? 'good' : 'no'}`);
      }
    };
    const finger = (type, pointerId, x, y) => document.elementFromPoint(x, y).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId, clientX: x, clientY: y }));
    const stick = [innerWidth * 0.18, innerHeight * 0.8];
    lab.push = (side) => {
      finger('pointerdown', 1, ...stick);
      finger('pointermove', 1, stick[0] + side * 40, stick[1] - 3);
    };
    lab.rest = () => finger('pointerup', 1, ...stick);
    lab.cross = (down) => {
      const r = document.getElementById('pad-hand').getBoundingClientRect();
      finger(down ? 'pointerdown' : 'pointerup', 2, r.x + r.width / 2, r.y + r.height / 2);
    };
    lab.until = (test) => {
      for (let i = 0; i < 900; i++) {
        if (test()) return true;
        lab.go(1);
      }
      throw new Error(`stuck: ${app.screen} ${game.phase} ${JSON.stringify(game.round.asks)} ${game.round.tries.length}`);
    };
  });
  const shot = async (name) => {
    if (!folder) return;
    await page.evaluate(() => window.lab.draw());
    await page.screenshot({ path: `${folder}/${width}-${name}.png` });
  };
  const start = await page.evaluate(() => window.elevenFloors.game.time);
  for (const [i, [side, wait]] of TRIES.entries()) {
    const seen = i < 4 || i === 10;
    await page.evaluate(() => {
      window.lab.until(() => window.elevenFloors.game.round.asks === 'side');
      window.lab.go(12);
    });
    if (seen) await shot(`${i + 1}a-ready`);
    await page.evaluate((s) => {
      window.lab.push(s);
      window.lab.until(() => window.elevenFloors.game.round.asks === 'cross');
      window.lab.go(4);
    }, side);
    if (seen) await shot(`${i + 1}b-push`);
    if (wait !== null) await page.evaluate((w) => {
      window.lab.go(Math.max(0, Math.round(w * 60) - 5));
      window.lab.cross(true);
      window.lab.go(3);
      window.lab.cross(false);
    }, wait);
    await page.evaluate((n) => window.lab.until(() => window.elevenFloors.game.round.tries.length > n), i);
    await page.evaluate(() => {
      window.lab.rest();
      window.lab.go(20);
    });
    if (seen) await shot(`${i + 1}c-after`);
  }
  const long = (await page.evaluate(() => window.elevenFloors.game.time)) - start;
  await page.evaluate(() => {
    window.lab.until(() => window.elevenFloors.screen === 'drilled');
    window.lab.go(300);
  });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.lab.go(60));
  await shot('end');
  const { log, fooled, words } = await page.evaluate(() => ({ ...window.lab, words: document.getElementById('drilled-count').textContent }));
  console.log(`${width}x${height}: ${log.join(', ')}\nfooled: ${fooled}, ${long.toFixed(0)} s, "${words}", page errors: ${errors.join(' | ') || 'none'}`);
  await browser.close();
})().catch((e) => {
  console.log(String(e).slice(0, 600));
  process.exit(1);
});

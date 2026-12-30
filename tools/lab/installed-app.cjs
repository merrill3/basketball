// The installed app when a new version goes live: does it move over by itself, keep what was chosen, stay out of a running
// game, and open without a connection? No test page shows this, because a test page has no copy on the device.
// Run: build the live commit and the new one into two folders (npx vite build --outDir ...), then
// NODE_PATH=$(npm root -g) node tools/lab/installed-app.cjs <old build> <new build> [folder for pictures]
const { chromium } = require('playwright');
const http = require('node:http');
const { readFile } = require('node:fs');
const path = require('node:path');

const [OLD, NEW, PICTURES] = process.argv.slice(2);
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2',
};

/** One address, as on the web, whose content can change or go away. */
function serve() {
  const site = { root: OLD, up: true, server: null };
  site.server = http.createServer((ask, answer) => {
    if (!site.up) return ask.destroy();
    let file = decodeURIComponent(ask.url.split('?')[0]).replace(/^\/basketball/, '');
    if (file.endsWith('/')) file += 'index.html';
    readFile(path.join(site.root, path.normalize(file)), (error, data) => {
      answer.writeHead(error ? 404 : 200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' });
      answer.end(error ? undefined : data);
    });
  });
  return new Promise((done) => site.server.listen(0, () => done(site)));
}

const version = () => [...document.scripts].map((s) => s.src.split('/').pop()).join();
const chosen = () => JSON.stringify({ ...localStorage });

async function look(browser, name, inGame) {
  const site = await serve();
  const url = `http://localhost:${site.server.address().port}/basketball/`;
  const context = await browser.newContext({ viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true });
  const errors = [];
  const open = async () => {
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    return page;
  };
  const ready = (page) => page.waitForSelector('body[data-ready]', { timeout: 60000 });
  const say = (...words) => console.log(`${name}:`, ...words);

  let page = await open();
  await ready(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await ready(page);
  const before = await page.evaluate(version);
  await page.evaluate(() => {
    localStorage.setItem('eleven-floors:person', 'zlata');
    localStorage.setItem('eleven-floors:difficulty', 'hard');
  });
  await page.reload(); // The page reads them when it opens
  await ready(page);
  if (inGame) {
    await page.waitForTimeout(600);
    await page.tap('#start');
    await page.waitForTimeout(1500);
  }
  site.root = NEW;
  if (inGame) {
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
    await page.waitForTimeout(5000);
    say('stays on the old version in a game', (await page.evaluate(version)) === before, '| the new one waits', await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => !!r.waiting)));
  }
  await page.close();

  page = await open();
  const since = Date.now();
  while (Date.now() - since < 25000 && (await page.evaluate(version).catch(() => before)) === before) await page.waitForTimeout(200);
  await ready(page);
  const after = await page.evaluate(version);
  say(after === before ? 'STILL THE OLD VERSION' : 'moved to the new version', `after ${((Date.now() - since) / 1000).toFixed(1)} s`, '|', await page.evaluate(chosen));

  site.up = false;
  site.server.closeAllConnections();
  await page.reload();
  await ready(page);
  await page.waitForTimeout(800);
  say('opens without a connection', (await page.evaluate(version)) === after);
  if (PICTURES) await page.screenshot({ path: path.join(PICTURES, `installed-${name}.png`) });
  say('errors', errors);
  await context.close();
  site.server.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await look(browser, 'title', false);
  await look(browser, 'game', true);
  await browser.close();
})();

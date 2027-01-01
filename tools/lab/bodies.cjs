// Looks at bodies: any person in any moment, from any side, on one sheet. The numbers of what a body costs as well.
// Run: npx vite --port 5199, then NODE_PATH=$(npm root -g) node tools/lab/bodies.cjs <plan.json> <folder>
// A plan is a list of sheets: { name, across, cells: [{ who, moment, seconds, label, ...camera }] }, see shoot() in bodies-page.ts.
const { chromium } = require('playwright');
const { readFileSync, mkdirSync } = require('node:fs');

const PORT = process.env.PORT ?? 5199;

async function open(browser, size = { width: 780, height: 360 }, sharp = 1) {
  const page = await (await browser.newContext({ viewport: size, deviceScaleFactor: sharp, hasTouch: true, isMobile: true })).newPage();
  page.on('pageerror', (e) => console.log('page error:', String(e).slice(0, 300)));
  // HOUR=21.5 in front of the command: the light of that time of day.
  if (process.env.HOUR) await page.addInitScript((h) => { Date.prototype.getHours = () => Math.floor(h); Date.prototype.getMinutes = () => Math.round((h % 1) * 60); }, Number(process.env.HOUR));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.elevenFloors, null, { timeout: 120000 });
  await page.evaluate(() => import('/tools/lab/bodies-page.ts').then(() => 0));
  return page;
}

/** One picture with every cell of a sheet and its label. */
async function sheet(browser, page, { name, across, cells }, folder) {
  const done = [];
  let last = '';
  for (const { who, moment = 'stand', seconds, label, ...camera } of cells) {
    const key = `${who} ${moment} ${seconds}`;
    if (key !== last) await page.evaluate(([w, m, s]) => window.bodies.pose(w, m, s), [who, moment, seconds]);
    last = key;
    const url = await page.evaluate((c) => window.bodies.shoot(c), camera);
    done.push({ url, label: label ?? `${who}, ${moment}`, width: camera.width ?? 400, height: camera.height ?? 400 });
  }
  const wide = done.slice(0, across).reduce((sum, c) => sum + c.width + 4, 4);
  const out = await browser.newPage({ viewport: { width: wide, height: 200 }, deviceScaleFactor: 1 });
  await out.setContent(`<body style="margin:0;background:#222;color:#fff;font:13px sans-serif;display:flex;flex-wrap:wrap;gap:4px;padding:2px">${done
    .map((c) => `<div style="position:relative"><img src="${c.url}" style="display:block"><span style="position:absolute;left:4px;top:2px;text-shadow:0 0 3px #000,0 0 3px #000">${c.label}</span></div>`)
    .join('')}`);
  await out.waitForTimeout(150);
  mkdirSync(folder, { recursive: true });
  await out.screenshot({ path: `${folder}/${name}.png`, fullPage: true });
  await out.close();
  console.log(`${folder}/${name}.png`);
}

module.exports = { open, sheet };

if (require.main === module) {
  (async () => {
    const browser = await chromium.launch();
    const page = await open(browser);
    if (process.argv[2] === 'cost') {
      for (const who of process.argv[3]?.split(',') ?? ['you', 'bot', 'tymko', 'vasyl', 'marko', 'lesia', 'halyna', 'zlata', 'ihor', 'ostap']) console.log(JSON.stringify(await page.evaluate((w) => window.bodies.cost(w), who)));
      await page.evaluate(() => window.bodies.pose('zlata', 'dribble'));
      console.log('whole picture', JSON.stringify(await page.evaluate(() => window.bodies.picture())));
    } else if (process.argv[2] === 'pages') {
      // The neighbor's page at the size of the owner's phone: node bodies.cjs pages <folder> zlata:4 ostap:2.5
      const phone = await open(browser, undefined, 2);
      for (const each of process.argv.slice(4)) {
        const [who, seconds = 3] = each.split(':');
        await phone.evaluate(([w, s]) => window.bodies.page(w, s), [who, +seconds]);
        await phone.screenshot({ path: `${process.argv[3]}/page-${who.replace('/', '-')}-${seconds}.png` });
      }
    } else for (const each of JSON.parse(readFileSync(process.argv[2], 'utf8'))) await sheet(browser, page, each, process.argv[3] ?? '.');
    await browser.close();
  })().catch((e) => { console.log(String(e).slice(0, 800)); process.exit(1); });
}

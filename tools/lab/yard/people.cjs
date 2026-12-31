// People in the new light: node people.cjs <port> <query> <hours|-> <out>   One row per hour.
const { chromium } = require('playwright');
const [port, query, hoursAsked, out] = process.argv.slice(2);
const hours = hoursAsked === '-' ? [null] : hoursAsked.split(',').map(Number);
const cells = JSON.parse(process.env.CELLS ?? 'null') ?? [
  { who: 'you', moment: 'dribble', turn: 200 }, { who: 'marko', moment: 'stand', turn: -25 }, { who: 'ostap', moment: 'dribble', turn: 25 },
  { who: 'zlata', moment: 'stand', turn: 20 }, { who: 'you', moment: 'stand', look: 'head', up: 0.05, far: 1.6, fov: 26 }, { who: 'marko', moment: 'stand', look: 'head', up: 0.05, far: 1.6, fov: 26, turn: 25 },
];
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 780, height: 360 }, deviceScaleFactor: 1 })).newPage();
  page.on('pageerror', (e) => console.log('page error:', String(e).slice(0, 300)));
  await page.goto(`http://localhost:${port}/?${query}`);
  await page.waitForFunction(() => window.elevenFloors, null, { timeout: 60000 });
  await page.evaluate(() => import('/tools/lab/bodies-page.ts').then(() => 0));
  const rows = hours.map(() => []);
  for (const { who, moment, seconds, ...camera } of cells) {
    await page.evaluate(([w, m, s]) => window.bodies.pose(w, m, s), [who, moment, seconds]);
    for (const [i, h] of hours.entries()) {
      const url = await page.evaluate(([h, c]) => {
        const s = window.elevenFloors.stage;
        if (h !== null) {
          { const w = window.elevenFloors.stage.world; w.clock.now = () => h; w.clock.start = h; w.clock.hours = 0; }
          const w = s.world; w.__up ??= w.update.bind(w); w.update = (v, e) => w.__up(v, e, 0.4);
          for (let k = 0; k < 4; k++) { const v = window.elevenFloors.stage.__view; window.bodies.on(1 / 60); }
        }
        return window.bodies.shoot({ width: 330, height: 330, ...c });
      }, [h, camera]);
      rows[i].push([url, `${h ?? 'today'} ${who}`]);
    }
  }
  const sheet = await browser.newPage({ viewport: { width: cells.length * 334 + 4, height: 200 } });
  await sheet.setContent(`<body style="margin:0;background:#222;color:#fff;font:14px sans-serif">${rows.map((r) => `<div style="display:flex;gap:4px;margin:4px">${r.map(([u, l]) => `<div style="position:relative"><img src="${u}" style="display:block"><span style="position:absolute;left:4px;top:2px;text-shadow:0 0 3px #000">${l}</span></div>`).join('')}</div>`).join('')}`);
  await sheet.waitForTimeout(200);
  await sheet.screenshot({ path: out, fullPage: true });
  await browser.close();
})();

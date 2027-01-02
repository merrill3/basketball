// Drives the real game in Chromium: the same seed plays the same game, so every version can be photographed at the same moments.
const { chromium } = require('playwright');

async function open(url, { width = 780, height = 360, scale = 2, touch = true, beaten = 'tymko,marko,lesia,zlata', person = 'lesia', length = null, sky = false } = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // HOUR=8.5: the phone's clock says half past eight.
  if (process.env.HOUR) await page.addInitScript((h) => Object.assign(Date.prototype, { getHours: () => Math.floor(h), getMinutes: () => Math.floor((h % 1) * 60), getSeconds: () => 0 }), +process.env.HOUR);
  await page.addInitScript(([beaten, person, length]) => {
    let s = 12345;
    let g = 777;
    const step = (v) => (v * 1664525 + 1013904223) >>> 0;
    // The game's own dice are apart from everybody else's (the drawing library rolls too), so every version plays the same game.
    Math.random = () => {
      const from = new Error().stack.split('\n')[2] ?? '';
      if (from.includes('/src/app.ts')) return (g = step(g)) / 4294967296;
      return (s = step(s)) / 4294967296;
    };
    window.reseed = (to = 777) => {
      g = to;
      const a = window.elevenFloors;
      // Time left over from loading would shift every press by a hair, and so would the rounding of a clock that starts elsewhere.
      a.owed = 0;
      window.now = 262144;
      a.last = window.now;
    };
    try {
      localStorage.setItem('eleven-floors:beaten', beaten);
      localStorage.setItem('eleven-floors:person', person);
      localStorage.setItem('eleven-floors:difficulty', 'medium');
      localStorage.setItem('eleven-floors:sound', 'off');
      if (length) localStorage.setItem('eleven-floors:length', length);
    } catch {}
    const raf = window.requestAnimationFrame.bind(window);
    window.__held = null;
    window.__hold = false;
    window.requestAnimationFrame = (cb) => (window.__hold ? ((window.__held = cb), 0) : raf(cb));
  }, [beaten, person, length]);
  await page.goto(url);
  try {
    await page.waitForFunction(() => window.elevenFloors && document.body.dataset.ready !== undefined, null, { timeout: 25000 });
  } catch {
    console.error('the game did not start:', errors.slice(0, 2).join(' | ').slice(0, 900));
    process.exit(1);
  }
  if (process.env.NOHUD) await page.addStyleTag({ content: '#hud, #pad { visibility: hidden !important }' });
  // A game begins with the way down from the sky only when somebody wants to see it. Without it, it begins as it always did.
  if (!sky) await page.evaluate(() => { const { stage } = window.elevenFloors; if (stage.comeDown) stage.comeDown = () => stage.setShot('play'); });
  await page.evaluate(() => {
    window.__hold = true;
    window.now = performance.now() + 50;
    const a = window.elevenFloors;
    // Rides through time without drawing. The last frame is drawn.
    window.ride = (frames, each = 1000 / 60) => {
      const s = a.stage;
      s.draw = () => {};
      for (let i = 0; i < frames; i++) a.frame((window.now += each));
      delete s.draw;
    };
    window.show = () => { a.frame((window.now += 1000 / 60)); };
  });
  return { browser, page, errors };
}

/** Lets the game's own opponent play your side as well. */
async function autopilot(page, mine = 'lesia', level = 'medium') {
  await page.evaluate(async ([mine, level]) => {
    const { Opponent } = await import('/src/sim/opponent.ts');
    const { tuningOf } = await import('/src/levels.ts');
    const a = window.elevenFloors;
    const make = () => new Opponent(0, tuningOf(mine, level), 4242);
    let pilot = make();
    let game = null;
    window.log = [];
    a.readControls = () => {
      const g = a.state.game;
      if (g !== game) { game = g; pilot = make(); }
      return window.manual ?? pilot.update(g);
    };
    window.watch = (g) => {
      for (const e of g.events) window.log.push([+g.time.toFixed(2), e.type, e.player ?? null, e.shot?.kind ?? e.surface ?? null]);
    };
    const advance = a.advance.bind(a);
    a.advance = (now, dt, speed) => {
      const before = a.events.length;
      advance(now, dt, speed);
      const g = a.state.game;
      for (const e of a.events.slice(before)) window.log.push([+g.time.toFixed(2), e.type, e.player ?? null, e.shot?.kind ?? e.surface ?? null]);
    };
  }, [mine, level]);
}

async function shot(page, path) {
  await page.evaluate(() => window.show());
  await page.waitForTimeout(150);
  await page.screenshot({ path });
}

module.exports = { open, autopilot, shot };

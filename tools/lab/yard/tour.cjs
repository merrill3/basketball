// The same moments of the same game, in any version: node tour.cjs <url> <outdir> <scene,scene,...> [w h scale]
const { open, autopilot, shot } = require('./drive.cjs');
const fs = require('fs');
const [url = 'http://localhost:5301/', out = '.', wanted = 'all', w = '780', h = '360', s = '2'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const size = { width: +w, height: +h, scale: +s };
const want = (name) => wanted === 'all' || wanted.split(',').includes(name);

// Rides on until the game's clock shows this time.
const until = (page, time) => page.evaluate((time) => {
  const a = window.elevenFloors;
  let guard = 0;
  while (a.state.game.time < time && a.state.screen === 'playing' && guard++ < 40000) window.ride(1);
  return a.state.game.time;
}, time);

/** Steers you toward a place on the court, dribbling, and holds you there. */
const walk = (page, x, z, frames) => page.evaluate(([x, z, frames]) => {
  const a = window.elevenFloors;
  for (let i = 0; i < frames; i++) {
    const p = a.state.game.players[0];
    const dx = x - p.pos.x;
    const dz = z - p.pos.z;
    const d = Math.hypot(dx, dz);
    window.manual = { moveX: d > 0.15 ? dx / d : 0, moveZ: d > 0.15 ? dz / d : 0, sprint: d > 2, shoot: false, steal: false, crossover: false };
    window.ride(1);
  }
  const p = a.state.game.players[0];
  return [p.pos.x, p.pos.z, a.state.game.phase, a.state.game.offense];
}, [x, z, frames]);

const scenes = {
  async title(page) {
    await page.evaluate(() => window.ride(90));
    await shot(page, `${out}/title.png`);
  },
  async pick(page) {
    await page.evaluate(() => window.ride(30));
    await page.evaluate(() => window.elevenFloors.setScreen('pick'));
    await page.evaluate(() => window.ride(120));
    await shot(page, `${out}/pick.png`);
  },
  async how(page) {
    await page.evaluate(() => window.elevenFloors.setScreen('how'));
    await page.evaluate(() => window.ride(90));
    await shot(page, `${out}/how.png`);
  },
  async settings(page) {
    await page.evaluate(() => window.elevenFloors.setScreen('settings'));
    await page.evaluate(() => window.ride(90));
    await shot(page, `${out}/settings.png`);
  },
  // Offense, a jumper, a layup, defense, their basket, a duel: all from one seeded game.
  async play(page) {
    await autopilot(page);
    await page.evaluate(() => { window.ride(150); window.reseed(); document.querySelector('#start').click(); });
    for (const [name, time] of [['drop', 0.9], ['live', 4.6], ['jumper', 6.75], ['rebound', 8.75], ['score', 12.35], ['guard', 16.2], ['foe-score', 20.3], ['duel', 25.6]]) {
      const at = await until(page, time);
      await shot(page, `${out}/play-${name}.png`);
      console.log(name, at.toFixed(2));
    }
  },
  // One game from the first throw to the last point: a picture whenever the leader gets there.
  async evening(page) {
    await autopilot(page, 'zlata', 'medium');
    await page.evaluate(() => { window.ride(150); window.reseed(+(new URLSearchParams(location.search).get('dice') ?? 777)); document.querySelector('#start').click(); });
    for (const at of [0, 3, 6, 9, 10, 11]) {
      const got = await page.evaluate((at) => {
        const a = window.elevenFloors;
        let guard = 0;
        const lead = () => Math.max(...a.state.game.score);
        while (lead() < at && a.state.screen === 'playing' && guard++ < 60000) window.ride(1);
        if (at === 11) { window.ride(75); return [a.state.game.score, a.state.game.phase]; }
        // The next time you have the ball in open play, with the light settled.
        let calm = 0;
        while (calm < 1 && a.state.screen === 'playing' && guard++ < 60000) {
          window.ride(1);
          const g = a.state.game;
          const p = g.players[0];
          if (g.phase === 'live' && g.ball.owner === 0 && Math.abs(p.pos.x) < 4.5 && p.pos.z > 5 && Math.hypot(p.pos.x - g.players[1].pos.x, p.pos.z - g.players[1].pos.z) > 1.2) calm++;
        }
        window.ride(12);
        return [a.state.game.score, a.state.game.phase, +a.state.game.time.toFixed(1)];
      }, at);
      console.log('evening', at, JSON.stringify(got));
      await shot(page, `${out}/evening-${at}.png`);
    }
  },
  async pause(page) {
    await autopilot(page);
    await page.evaluate(() => { window.ride(150); window.reseed(); document.querySelector('#start').click(); });
    await until(page, 4.6);
    await page.evaluate(() => window.elevenFloors.pause());
    await page.evaluate(() => window.ride(90));
    await shot(page, `${out}/pause.png`);
  },
  // You walk to the wings and the corners with the ball; the neighbor stands still.
  async wings(page) {
    await autopilot(page);
    await page.evaluate(() => { window.elevenFloors.opponent.update = () => ({ moveX: 0, moveZ: 0, sprint: false, shoot: false, steal: false, crossover: false }); });
    await page.evaluate(() => { window.ride(150); window.reseed(); document.querySelector('#start').click(); });
    await until(page, 0.1);
    await page.evaluate(() => { window.elevenFloors.opponent.update = () => ({ moveX: 0, moveZ: 0, sprint: false, shoot: false, steal: false, crossover: false }); });
    for (let i = 0; i < 40 && (await page.evaluate(() => window.elevenFloors.state.game.phase)) !== 'live'; i++) await page.evaluate(() => { window.manual = undefined; window.ride(12); });
    for (const [name, x, z] of [['right', 5.9, 5.2], ['corner', 6.4, 1.2], ['far', 0.5, 9.6], ['left', -5.9, 5.2]]) {
      console.log(name, JSON.stringify(await walk(page, x, z, 190)));
      await shot(page, `${out}/wing-${name}.png`);
    }
  },
  async results(page) {
    await autopilot(page, 'zlata', 'hard');
    await page.evaluate(() => { window.ride(150); window.reseed(); document.querySelector('#start').click(); });
    const end = await page.evaluate(() => {
      const a = window.elevenFloors;
      let guard = 0;
      while (a.state.screen === 'playing' && guard++ < 40000) window.ride(1);
      window.ride(150);
      return [a.state.screen, a.state.game.score, a.state.game.time];
    });
    console.log('results', JSON.stringify(end));
    await shot(page, `${out}/results.png`);
    await page.evaluate(() => window.elevenFloors.setScreen('numbers'));
    await page.evaluate(() => window.ride(120));
    await shot(page, `${out}/numbers.png`);
  },
  // Eleven tries: hold Shoot, let go at the top or thereabouts.
  async drilled(page) {
    await autopilot(page);
    const end = await page.evaluate(() => {
      const a = window.elevenFloors;
      window.reseed();
      a.start('bot', 'shooting');
      let held = 0;
      let n = 0;
      const none = { moveX: 0, moveZ: 0, sprint: false, shoot: false, steal: false, crossover: false };
      let guard = 0;
      const long = [0.42, 0.5, 0.46, 0.36, 0.55, 0.47, 0.44, 0.6, 0.45, 0.48, 0.4];
      while (a.state.screen === 'playing' && guard++ < 9000) {
        const g = a.state.game;
        const p = g.players[0];
        const mine = g.ball.owner === 0 && (p.action === 'free' || p.action === 'gather' || p.action === 'shoot');
        if (mine && g.phase === 'live') held += 1 / 60;
        else held = 0;
        const t = long[n % long.length];
        const shoot = held > 0.25 && held < 0.25 + t;
        if (held >= 0.25 + t && held < 0.25 + t + 1 / 60) n++;
        window.manual = { ...none, shoot };
        window.ride(1);
        if (guard === 200) window.elevenFloors.__mid = true;
      }
      window.ride(150);
      return [a.state.screen, a.state.game.round && a.state.game.round.tries.length, guard];
    });
    console.log('drilled', JSON.stringify(end));
    await shot(page, `${out}/drilled.png`);
  },
  // Defense practice: the bot is about to shoot and its feet tell you what to press.
  async defense(page) {
    await autopilot(page);
    await page.evaluate(() => {
      const a = window.elevenFloors;
      const none = { moveX: 0, moveZ: 0, sprint: false, shoot: false, steal: false, crossover: false };
      window.manual = { ...none, shoot: true };
      window.reseed();
      a.start('bot', 'defense');
      window.ride(150);
      let guard = 0;
      while (!(a.stage.court.ground.uniforms.circles.value[1].w > 0.7) && guard++ < 900) window.ride(1);
      window.ride(6);
    });
    await shot(page, `${out}/defense.png`);
  },
  async practice(page) {
    await autopilot(page);
    await page.evaluate(() => {
      const a = window.elevenFloors;
      window.manual = { moveX: 0, moveZ: 0, sprint: false, shoot: false, steal: false, crossover: false };
      window.reseed();
      a.start('bot', 'shooting');
      window.ride(230);
    });
    await shot(page, `${out}/practice.png`);
  },
};

(async () => {
  for (const [name, run] of Object.entries(scenes)) {
    if (!want(name)) continue;
    const { browser, page, errors } = await open(url, { ...size, length: name === 'results' ? '5' : null });
    try {
      await run(page);
    } catch (e) {
      console.error(name, 'failed:', e.message);
    }
    if (errors.length) console.log(name, 'errors', errors.slice(0, 3));
    await browser.close();
  }
})();

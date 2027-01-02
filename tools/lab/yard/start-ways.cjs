// All ways into a game, with the rules' clock, the controls and the camera checked in the running page: the whole way down, a touch and a key on
// the way, a rematch, a pause on the way, practice, less motion, and leaving from up there. start-ways.cjs <url> [w h]
const { open } = require('./drive.cjs');
const [url, w = '780', h = '360'] = process.argv.slice(2);
(async () => {
  const { browser, page, errors } = await open(url, { width: +w, height: +h, scale: 0.5, sky: true });
  let wrong = 0;
  const check = (what, ok, more = '') => { if (!ok) wrong++; console.log(ok ? 'ok   ' : 'WRONG', what, more); };
  const see = () => page.evaluate(() => {
    const a = window.elevenFloors, s = a.stage, g = a.game, p = s.rig.camera.position, pad = getComputedStyle(document.querySelector('#pad')).opacity;
    return { screen: a.screen, x: p.x, y: p.y, z: p.z, left: s.arrivesIn, flies: s.flies, phase: g.phase, waiting: g.waiting, aloft: document.body.hasAttribute('data-aloft'), pad: +pad,
      held: { ...a.touch.held }, pressed: { ...a.touch.pressed }, rest: s.world.town.rest.visible, clouds: s.arrival.clouds.mesh.visible, far: s.rig.camera.far,
      stamina: g.players.map((q) => q.stamina), clock: g.clock ?? g.timeLeft ?? null, holder: g.players.findIndex((q) => q.hasBall) };
  });
  const go = (n) => page.evaluate((n) => { if (n > 1) window.ride(n - 1); window.show(); }, n);
  const until = (what, most = 600) => page.evaluate(([what, most]) => { const a = window.elevenFloors; const done = { lands: () => a.stage.arrivesIn === 0, live: () => a.game.phase === 'live', down: () => a.stage.arrival.flies }[what]; let n = 0; while (!done() && n < most) { window.ride(1); n++; } window.show(); return n / 60; }, [what, most]);
  const title = async () => { await page.evaluate(() => { const a = window.elevenFloors; if (a.screen !== 'title') a.toTitle(); window.ride(90); }); await page.waitForTimeout(300); };
  const start = () => page.evaluate(() => document.querySelector('#start').click());
  const finger = (type, x, y, id) => page.evaluate(([type, x, y, id]) => (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1, timeStamp: window.now })), [type, x, y, id]);
  const key = (type, code) => page.evaluate(([type, code]) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : code, bubbles: true })), [type, code]);
  await page.evaluate(() => { window.ride(400); window.reseed(); });

  // The whole way. Nothing of the game runs up there.
  await start(); await go(1);
  const first = await see();
  check('the whole way is', first.left > 4 && first.left < 5, `${first.left.toFixed(2)} s`);
  let calm = true;
  for (let i = 0; i < 20; i++) { await go(9); const s = await see(); if (s.left > 0.75 && !(s.phase === 'check' && s.waiting && s.aloft && s.pad === 0 && s.stamina.join() === first.stamina.join() && s.clock === first.clock && s.holder === first.holder)) calm = false; }
  check('no clock, no stamina, the same hands on the ball and nothing on the glass until the yard is near', calm);
  const landed = await until('live');
  const play = await see();
  check('the ball is live when the camera stands', play.left === 0 && !play.flies && !play.rest && !play.clouds && play.far === 600 && !play.aloft, `${landed.toFixed(2)} s more`);

  // A touch on the place of the big button, held through the landing, is not a press. The next one is.
  const [bx, by] = [+w - 70, +h - 78];
  await title(); await start(); await go(90); await finger('pointerdown', bx, by, 1); await go(1);
  const cut = await until('lands'); await until('live'); await go(20);
  const held = await see();
  check('a touch cuts the rest to', cut < 0.5, `${cut.toFixed(2)} s`);
  check('and is no press, even while it rests there', !held.held.shoot && !held.pressed.shoot);
  await finger('pointerup', bx, by, 1); await go(3); await finger('pointerdown', bx, by, 2); await go(4);
  check('the next one is', (await see()).held.shoot); await finger('pointerup', bx, by, 2); await go(60);

  // A key.
  await title(); await start(); await go(90); await key('keydown', 'Space'); await go(3); await key('keyup', 'Space');
  const byKey = await until('lands'); await until('live');
  const shots = await page.evaluate(() => { const a = window.elevenFloors; return { ball: a.game.ball?.state ?? a.game.ball?.mode ?? null, pressed: a.keyboard.pressed.size }; });
  check('a key cuts it short as well, and is no press', byKey < 0.5 && shots.pressed === 0, `${byKey.toFixed(2)} s`);

  // A rematch takes the short way.
  await page.evaluate(() => { const a = window.elevenFloors; a.game.score[0] = 11; a.finish(); window.ride(120); a.start('lesia'); }); await go(1);
  const again = await see(); check('a rematch takes', again.left > 2 && again.left < 3, `${again.left.toFixed(2)} s`);
  await until('live'); check('and begins like the first', (await see()).left === 0);

  // Paused up there, and back.
  for (const at of [20, 50, 130]) {
    await title(); await start(); await go(at); await page.evaluate(() => window.elevenFloors.pause()); await go(1); await go(40);
    const p = await see(); check(`a pause after ${at} pictures shows the court`, p.screen === 'paused' && p.y < 13 && !p.clouds && !p.rest && p.far === 600 && p.waiting);
    await page.evaluate(() => window.elevenFloors.resume()); await until('live');
    const b = await see(); check('and the game begins after it', b.screen === 'playing' && !b.waiting && b.left === 0 && !b.aloft);
  }
  // Out of the sky back to the title, and on from there.
  await title(); await start(); await go(100); await title(); const t = await see();
  check('the title after that is the title', t.screen === 'title' && !t.clouds && !t.rest && !t.aloft && t.far === 600);

  // Practice and less motion stay on the ground.
  await page.evaluate(() => window.elevenFloors.start('bot')); await go(10); const bot = await see();
  check('practice does not fly', !bot.flies && !bot.aloft && bot.y < 12);
  await title(); await page.evaluate(() => { window.elevenFloors.stage.rig.calm = true; }); await start(); await go(1); const still = await see();
  check('less motion cuts to the game', !still.flies && still.left === 0 && !still.waiting);
  check('no errors', errors.length === 0, errors.slice(0, 2).join(' '));
  console.log(wrong ? `${wrong} wrong` : 'all ok');
  await browser.close();
})();

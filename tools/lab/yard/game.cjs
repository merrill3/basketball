// A whole game to 11, played by the game's own opponents: the hour, a picture now and then, the end, all numbers and the rematch.
const { open, autopilot } = require('./drive.cjs');
(async () => { const { browser, page, errors } = await open(process.argv[2], { scale: 1 }); const out = process.argv[3];
 await page.screenshot({ path: out + '0-title.png' }); await autopilot(page); await page.evaluate(() => { document.querySelector('#start').click(); });
 let last = -1, n = 0; const log = [];
 for (let i = 0; i < 700; i++) { const st = await page.evaluate(() => { window.ride(60); const a = window.elevenFloors, g = a.state.game, w = a.stage.world; return { score: [...g.score], over: g.winner ?? null, hour: +((w.clock.start + w.clock.hours * w.gone) % 24).toFixed(2), screen: document.body.dataset.screen }; });
  const m = Math.max(...st.score); if (m !== last) { last = m; log.push(`${st.score.join(':')} ${st.hour}`); }
  if (n < 4 && m >= [1, 3, 6, 10][n]) { await page.evaluate(() => window.show()); await page.screenshot({ path: `${out}${++n}-play.png` }); }
  if (st.screen !== 'playing') { log.push(`${st.screen} ${st.score} ${st.hour}`); break; } }
 await page.evaluate(() => { window.ride(200); window.show(); }); await page.screenshot({ path: out + '5-results.png' });
 console.log(log.join(' | '), errors, await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.id || b.textContent.trim()).join(',')));
 await browser.close(); })();

// Which dice give which game? node dice.cjs <url> <from> <to>: prints the course of the score, without drawing.
const { open, autopilot } = require('./drive.cjs');
const [url, from, to] = process.argv.slice(2);
(async () => {
  for (let d = +from; d <= +to; d++) {
    const { browser, page } = await open(url, { scale: 1 });
    await autopilot(page, 'zlata', 'medium');
    const got = await page.evaluate((d) => {
      window.ride(150); window.reseed(d); document.querySelector('#start').click();
      const a = window.elevenFloors;
      const course = [];
      let last = '';
      let guard = 0;
      while (a.state.screen === 'playing' && guard++ < 60000) {
        window.ride(1);
        const s = a.state.game.score.join(':');
        if (s !== last) { course.push(s); last = s; }
      }
      return course;
    }, d);
    console.log(d, got[got.length - 1], got.join(' '));
    await browser.close();
  }
})();

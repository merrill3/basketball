// How clearly everything on the ground can be read, and how dark or flat the yard gets, hour by hour.
// Every picture is drawn once with a mark and once without it, so the numbers come from the pixels the player sees.
// Run: node readable.cjs <url> <hours,hours,...|-> <out.json>      (- for a version that has no hours)
// Contrast is the usual ratio of two brightnesses: 1 is invisible, 21 is black on white. `weak` is the weakest tenth of a mark, on a page the weakest twentieth of the ground.
const { open } = require('./drive.cjs');
const fs = require('fs');
const [url, hoursAsked = '-', out] = process.argv.slice(2);
const hours = hoursAsked === '-' ? [null] : hoursAsked.split(',').map(Number);

/** Lives in the page. */
function meter() {
  const a = window.elevenFloors;
  const s = a.stage;
  const from = s.renderer.domElement;
  const c = document.createElement('canvas');
  const ink = c.getContext('2d', { willReadFrequently: true });
  const lin = new Float32Array(256).map((_, v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const grab = () => {
    c.width = from.width; c.height = from.height;
    s.draw(); // The picture is only there until this turn ends.
    ink.drawImage(from, 0, 0);
    return ink.getImageData(0, 0, c.width, c.height).data;
  };
  const Y = (d, i) => 0.2126 * lin[d[i]] + 0.7152 * lin[d[i + 1]] + 0.0722 * lin[d[i + 2]];
  const L = (y) => (y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y);
  const lab = (d, i) => {
    const [r, g, b] = [lin[d[i]], lin[d[i + 1]], lin[d[i + 2]]];
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const [x, y, z] = [f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), f(0.2126 * r + 0.7152 * g + 0.0722 * b), f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089)];
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const ratio = (p, q) => (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
  const off = (d, e, i) => Math.abs(d[i] - e[i]) + Math.abs(d[i + 1] - e[i + 1]) + Math.abs(d[i + 2] - e[i + 2]);
  const sum = (list, part = 10) => {
    if (list.length < 40) return null;
    list.sort((p, q) => p - q);
    return { mid: +list[list.length >> 1].toFixed(2), weak: +list[Math.floor(list.length / part)].toFixed(2), n: list.length };
  };
  /** The mark is where the two pictures differ. Its thin edges are left out: they are half ground. */
  const between = (on, without, measure = (i) => ratio(Y(on, i), Y(without, i))) => {
    const by = [];
    for (let i = 0; i < on.length; i += 4) { const o = off(on, without, i); if (o > 12) by.push(o); }
    if (by.length < 40) return null;
    by.sort((p, q) => p - q);
    const full = by[Math.floor(by.length * 0.9)] * 0.5;
    const list = [];
    for (let i = 0; i < on.length; i += 4) if (off(on, without, i) > Math.min(full, 60)) list.push(measure(i));
    return sum(list);
  };
  /** Lines are part of the ground: painted black and white they show where they are, and the ground beside them says what they are read against. */
  const lines = (on) => {
    const { chalk, chalkWorn } = s.court.ground.uniforms;
    const keep = [chalk.value.clone(), chalkWorn.value.clone()];
    const both = (v) => { chalk.value.setScalar(v); chalkWorn.value.setScalar(v); return grab(); };
    const [black, white] = [both(0), both(3)];
    chalk.value.copy(keep[0]); chalkWorn.value.copy(keep[1]);
    const w = c.width;
    const cover = new Uint8Array(on.length / 4);
    for (let k = 0; k < cover.length; k++) { const o = off(white, black, k * 4); cover[k] = o > 150 ? 2 : o > 5 ? 1 : 0; }
    const list = [];
    for (let k = 0; k < cover.length; k += 2) {
      if (cover[k] !== 2) continue;
      let n = 0; let y = 0;
      for (const [dx, dy] of [[9, 0], [-9, 0], [0, 7], [0, -7], [14, 0], [-14, 0], [0, 11], [0, -11]]) {
        const j = k + dx + dy * w;
        if (j >= 0 && j < cover.length && cover[j] === 0) { y += Y(on, j * 4); n++; }
      }
      if (n > 1) list.push(ratio(Y(on, k * 4), y / n));
    }
    return sum(list);
  };
  /** The glowing part of the ring against what lies a hand beside it. */
  const beside = (on, dark, bare) => {
    const w = c.width; const list = [];
    for (let k = 0; k < on.length / 4; k++) {
      if (off(on, dark, k * 4) < 60) continue;
      let n = 0; let y = 0;
      for (const [dx, dy] of [[0, 7], [0, -7], [6, 5], [-6, 5], [6, -5], [-6, -5]]) { const j = k + dx + dy * w; if (off(on, dark, j * 4) < 6) { y += Y(on, j * 4); n++; } }
      if (n) list.push(ratio(Y(on, k * 4), y / n));
    }
    return sum(list);
  };
  const hide = (o) => { const was = o.visible; o.visible = false; const d = grab(); o.visible = was; return d; };
  const apart = (on) => (without) => between(on, without, (i) => { const [p, q] = [lab(on, i), lab(without, i)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); });
  const spread = (on) => {
    const list = [];
    for (let i = 0; i < on.length; i += 28) list.push(L(Y(on, i)));
    list.sort((p, q) => p - q);
    const at = (t) => +list[Math.floor((list.length - 1) * t)].toFixed(1);
    return { dark: at(0.1), mid: at(0.5), light: at(0.9), range: +(at(0.9) - at(0.1)).toFixed(1) };
  };
  return {
    play() {
      const g = s.court.ground.uniforms;
      const you = a.state.game.players[0].pos;
      g.circles.value[1].set(you.x, you.z, 0.85, 1);
      s.renderer.shadowMap.autoUpdate = false; // Hiding somebody must not take their shadow away.
      const on = grab();
      const differs = apart(on);
      const res = { yard: spread(on), lines: lines(on), words: between(on, hide(s.chalk.group)), paintings: between(on, hide(s.gallery.group)) };
      const ring = g.stamina.value.w; g.stamina.value.w = 0; const bare = grab(); g.stamina.value.w = ring;
      const full = g.staminaColor.value.clone(); g.staminaColor.value.setScalar(0); const dark = grab(); g.staminaColor.value.copy(full);
      res.ring = beside(on, dark, bare);
      g.circles.value[1].w = 0; res.circle = between(on, grab());
      res.you = differs(hide(s.you.group)); res.foe = differs(hide(s.foe.group));
      const ball = s.court.ball.group ?? s.court.ball.mesh; if (ball) res.ball = differs(hide(ball));
      s.renderer.shadowMap.autoUpdate = true;
      return res;
    },
    /** On a page the chalk is laid over the picture, always in the same cream and yellow. */
    page() {
      const d = grab();
      const w = c.width;
      const cream = [0xea, 0xdf, 0xc8]; const yellow = [0xe6, 0xa6, 0x31];
      const cs = []; const ys = [];
      for (let k = 0; k < d.length / 4; k += 5) { if (k % w > w * 0.98) continue; const y = Y(d, k * 4); cs.push(ratio(Y(cream, 0), y)); ys.push(ratio(Y(yellow, 0), y)); }
      return { cream: sum(cs, 20), yellow: sum(ys, 20) };
    },
  };
}

(async () => {
  const table = {};
  const settle = async (page, h, still) => page.evaluate(([h, still]) => {
    const a = window.elevenFloors;
    if (h !== null) { { const w = window.elevenFloors.stage.world; w.clock.now = () => h; w.clock.start = h; w.clock.hours = 0; } }
    const { world } = a.stage;
    if (h !== null && !world.__up) { world.__up = world.update.bind(world); world.update = (v, e) => world.__up(v, e, 0.4); }
    for (let i = 0; i < 4; i++) a.frame(window.now);
    // A page takes a moment to get darker. In play time stands still, so that every hour shows the same moment.
    if (still) window.ride(100);
  }, [h, still]);
  const run = async (kind) => {
    const { browser, page, errors } = await open(url, { scale: 2 });
    await page.evaluate(`window.meter = (${meter})()`);
    await page.evaluate((kind) => {
      const a = window.elevenFloors;
      window.ride(90);
      window.reseed(17);
      if (kind === 'play') { window.manual = { moveX: 0, moveZ: 0, sprint: false, shoot: false, steal: false, crossover: false }; a.start('bot', 'shooting'); window.ride(230); }
      if (kind === 'pause') { document.querySelector('#start').click(); window.ride(290); a.pause(); window.ride(90); }
      if (kind === 'pick') { a.setScreen('pick'); window.ride(120); }
    }, kind);
    for (const h of hours) {
      await settle(page, h, kind !== 'play');
      (table[h ?? 'now'] ??= {})[kind] = await page.evaluate((k) => (k === 'play' ? window.meter.play() : window.meter.page()), kind);
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${kind}-${h}.png` });
    }
    if (errors.length) console.log(kind, errors.slice(0, 2));
    await browser.close();
  };
  await Promise.all(['play', 'title', 'pause'].map(run));
  if (out) fs.writeFileSync(out, JSON.stringify(table));
  const f = (m) => (m ? `${m.mid.toFixed(1)}/${m.weak.toFixed(1)}` : '-').padStart(10);
  console.log(url.split('?')[1] ?? url);
  console.log(['hour', 'lines', 'words', 'paintings', 'ring', 'circle', 'title', 'yellow', 'pause', 'yellow', 'you', 'foe', 'ball', 'dark mid light'].map((t) => t.padStart(10)).join(''));
  for (const [h, t] of Object.entries(table).sort((p, q) => p[0] - q[0])) console.log(h.padStart(10) + [t.play.lines, t.play.words, t.play.paintings, t.play.ring, t.play.circle, t.title.cream, t.title.yellow, t.pause.cream, t.pause.yellow, t.play.you, t.play.foe, t.play.ball].map(f).join('') + `   ${t.play.yard.dark} ${t.play.yard.mid} ${t.play.yard.light}`);
})();

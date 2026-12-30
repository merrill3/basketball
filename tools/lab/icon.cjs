// Draws the icons of the app and the picture it opens with: the two blocks as an 11 in chalk, on the real yard, with the real ball.
// Run: npx vite --port 5173, then NODE_PATH=$(npm root -g) node tools/lab/icon.cjs
const { chromium } = require('playwright');
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');

const ROOT = join(__dirname, '../..');
/** Units of the drawing, and how much more ground there is around it: a phone may cut the icon to a circle. */
const SIDE = 512;
const AROUND = 26;
const PAGE = SIDE + 2 * AROUND;

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: PAGE, height: PAGE }, deviceScaleFactor: 2 });
  await page.goto('http://localhost:5173/');
  await page.waitForSelector('body[data-ready]');
  await page.evaluate(async ([side, around]) => {
    const { ChalkSheet, CHALK } = await import('/src/render/court/chalk-sheet.ts');
    for (const el of document.querySelectorAll('body > :not(#court)')) el.style.visibility = 'hidden';
    const whole = side + 2 * around;
    window.elevenFloors.stage.frameTitle({
      upright: false, unit: 3.7, line: 900 + around, person: { x: 200, head: 0, feet: 0 }, ball: { x: 262 + around, y: 412 + around },
      free: { x: 0, y: 0, w: whole, h: whole },
    });
    const canvas = document.createElement('canvas');
    canvas.style.cssText = `position:fixed;left:${around}px;top:${around}px;width:${side}px;height:${side}px`;
    document.body.append(canvas);
    const sheet = new ChalkSheet(canvas, side / 1.5, side / 1.5, 3, 11);
    const wide = 72;
    const high = 196;
    const foot = 247;
    // Two windows to a floor, four floors.
    const edge = wide * 0.2;
    const gap = wide * 0.14;
    const w = (wide - 2 * edge - gap) / 2;
    const h = (high - edge * 2.2 - gap * 3.3) / 4;
    const at = (i) => [edge + (i % 2) * (w + gap), -edge * 1.1 - h - Math.floor(i / 2) * (h + gap * 1.1)];
    const hole = (pen, i, more) => {
      const [x, y] = at(i);
      pen.fill([[x - more, y - more], [x + w + more, y - more], [x + w + more, y + h + more], [x - more, y + h + more]], true);
    };
    const flag = wide * 0.44;
    for (const [x, lit, light] of [[84, [0, 1, 2, 5], '#ffc552'], [204, [1, 2], '#d9532f']]) {
      sheet.sketch(x, foot, 1, CHALK, (pen) => {
        pen.fill([[-flag, wide * 0.6 - high], [0, -high], [wide, -high], [wide, 0], [0, 0], [0, wide * 0.7 - high], [-flag, wide * 1.12 - high]], true);
        pen.bare(true);
        for (let i = 0; i < 8; i++) hole(pen, i, 0);
        pen.bare(false);
      });
      sheet.sketch(x, foot, 1, light, (pen) => lit.forEach((i) => hole(pen, i, 0.6)));
    }
  }, [SIDE, AROUND]);
  await page.waitForTimeout(1800);
  const picture = `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
  await page.goto('about:blank');
  /** `more`: ground around the drawing. `round`: corners. `fade`: it runs out toward the edge, onto a page of the same color. */
  const make = (size, more, { round = 0, fade = false, type = 'image/png' } = {}) =>
    page.evaluate(async ([src, size, from, wide, round, fade, type]) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ink = canvas.getContext('2d');
      ink.imageSmoothingQuality = 'high';
      if (round) {
        ink.roundRect(0, 0, size, size, size * round);
        ink.clip();
      }
      ink.drawImage(image, from, from, wide, wide, 0, 0, size, size);
      if (fade) {
        const out = ink.createRadialGradient(size / 2, size / 2, size * 0.36, size / 2, size / 2, size * 0.5);
        out.addColorStop(0, '#000');
        out.addColorStop(1, 'transparent');
        ink.globalCompositeOperation = 'destination-in';
        ink.fillStyle = out;
        ink.fillRect(0, 0, size, size);
      }
      return canvas.toDataURL(type, 0.86).split(',')[1];
    }, [picture, size, (AROUND - more) * 2, (SIDE + 2 * more) * 2, round, fade, type]);
  const save = (path, data) => writeFileSync(join(ROOT, path), Buffer.from(data, 'base64'));
  save('public/icon-192.png', await make(192, 0, { round: 0.18 }));
  save('public/icon-512.png', await make(512, 0, { round: 0.18 }));
  save('public/icon-maskable-512.png', await make(512, AROUND));
  save('public/apple-touch-icon.png', await make(180, 0));
  save('src/ui/opening.webp', await make(560, AROUND, { fade: true, type: 'image/webp' }));
  await browser.close();
})();

// The whole town straight from above, as the game has it: the camera at the start of a game sees a part of this. sky.cjs <url> <out.png>
// [half the width in m] [middle x] [middle z] [hour] [size in px] [plan.json: also writes the plan]
const fs = require('fs');
const { open } = require('./drive.cjs');
const [url, out, half = '395', cx = '10', cz = '-95', hour = '15', size = '1000', json] = process.argv.slice(2);
(async () => {
  const { browser, page, errors } = await open(url, { width: +size, height: +size, scale: 2 });
  const [picture, plan] = await page.evaluate(async ([half, cx, cz, hour]) => {
    const [T, A, P] = await Promise.all(['town', 'town/around', 'town/plan'].map((f) => import(`/src/render/world/${f}.ts`)));
    const a = window.elevenFloors, st = a.stage, w = st.world;
    window.ride(60); document.querySelector('#start').click(); window.ride(290);
    document.querySelectorAll('.screen, #hud, #touch, #pad').forEach((e) => { e.style.visibility = 'hidden'; });
    const plan = A.wholeTown(T.IN_SIGHT);
    while (w.growing) w.town.grow(50);
    w.fromTheSky(true, 0, 3000, 0);
    w.town.air.value = 0;
    w.clock.now = () => hour; w.clock.start = hour; w.clock.hours = 0; w.moveOn(0, w.clock.played, 0); st.light?.(0);
    w.light.shown = -1; w.takeLight(w.light); w.sky.group.visible = false; window.show();
    const d = st.draw.bind(st), c = st.rig.camera.clone(), H = 3000, fog = st.three.fog;
    c.fov = (2 * Math.atan(half / H) * 180) / Math.PI; c.aspect = 1; c.near = 2000; c.far = 4000; c.position.set(cx, H, cz); c.up.set(0, 0, -1); c.lookAt(cx, 0, cz); c.updateProjectionMatrix(); c.updateMatrixWorld();
    let got = '';
    st.draw = () => { if (fog) { fog.near = 1e5; fog.far = 2e5; } d(c); got = st.renderer.domElement.toDataURL('image/png'); };
    window.show();
    const hills = []; for (let z = -60; z >= -560; z -= 20) for (let x = -320; x <= 240; x += 20) hills.push([x, z, +plan.hill(x, z).toFixed(1)]);
    return [got, { ...plan, hill: hills, streets: plan.streets.map((s) => ({ ...s, line: P.lineOf(s), wide: s.wide ?? P.WIDE[s.kind] })), houses: plan.houses.map((h) => { const o = P.outline(h); return { ...h, outline: [...o.left, ...[...o.right].reverse()] }; }) }];
  }, [+half, +cx, +cz, +hour]);
  fs.writeFileSync(out, Buffer.from(picture.split(',')[1], 'base64'));
  if (json) fs.writeFileSync(json, JSON.stringify(plan));
  console.log(out, `${plan.houses.length} houses`, errors.length ? errors.slice(0, 2) : 'ok');
  await browser.close();
})();

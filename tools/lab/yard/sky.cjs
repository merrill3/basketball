// The whole town straight from above, with the real court, houses and trees in it. The game never shows this: the part behind the camera is
// not even loaded there. sky.cjs <url> <out.png> [half the width in m] [middle x] [middle z] [hour] [size in px] [plan.json: also writes the plan]
const fs = require('fs');
const { open } = require('./drive.cjs');
const [url, out, half = '395', cx = '10', cz = '-95', hour = '15', size = '1000', json] = process.argv.slice(2);
(async () => {
  const { browser, page, errors } = await open(url, { width: +size, height: +size, scale: 2 });
  const [picture, plan] = await page.evaluate(async ([half, cx, cz, hour]) => {
    const [T, A, B, M, P] = await Promise.all(['town', 'town/around', 'town/build', 'town/map', 'town/plan'].map((f) => import(`/src/render/world/${f}.ts`)));
    const a = window.elevenFloors, st = a.stage, w = st.world;
    window.ride(60); document.querySelector('#start').click(); window.ride(290);
    document.querySelectorAll('.screen, #hud, #touch, #pad').forEach((e) => { e.style.visibility = 'hidden'; });
    const plan = A.wholeTown(T.IN_SIGHT);
    // A flat sheet for the whole square, 2 pixels for a hand's breadth.
    const [X, Z, W, N] = [-620, -640, 1200, 6144];
    const k = N / W;
    const sheet = { wide: N, high: N, at: ([x, z]) => [(x - X) * k, (z - Z) * k], scale: () => [k, k], shows: () => true, shader: `vMap = (vPlace.xz - vec2(${X}.0, ${Z}.0)) / ${W}.0;` };
    // What the camera sees of our own yard is the yard's own ground; the rest of it belongs to the town.
    const OWN = [[-27, -57], [-27, 17], [30, 17], [30, 8], [112, -16], [112, -57]];
    const ground = (s, plan, rng) => {
      B.land(s, plan, rng, Array.from({ length: 61 }, (_, i) => -180 + i * 6), [84, 104, 126, 148, 170, 194, 220, 248, 278, 310, 346, 386, 422, 460, 500, 560, 640, 760]);
      const q = (x, z) => [x, -0.04, z];
      for (let x = -90; x < 90; x += 3) for (let z = -76; z < 104; z += 3) {
        if (Math.hypot(x + 1.5, z + 1.5 - 14) > 88 || P.inside(OWN, [x + 1.5, z + 1.5])) continue;
        s.tri(q(x + 3, z + 3), q(x + 3, z), q(x, z), 0xffffff, 0.99, undefined, 0, B.KIND.land, true); s.tri(q(x, z + 3), q(x + 3, z + 3), q(x, z), 0xffffff, 0.99, undefined, 0, B.KIND.land, true);
      }
    };
    const shapes = new B.Shapes(true);
    // The two towers have no roof in the game: nobody sees it.
    for (const x of [-37, 37]) shapes.box([x, -132], 0, 0, 17, 12, 31.6, 0xb9ad9c, x < 0 ? 0xd9952f : 0xc8452f);
    // Nor the far side of the pitched roof on our right block.
    shapes.quad([40.6, 16.15, -23.4], [40.6, 16.15, -55.6], [34, 19.55, -50.6], [34, 19.55, -28.4], 0x6a615a);
    shapes.tri([27.4, 16.15, -55.6], [34, 19.55, -50.6], [40.6, 16.15, -55.6], 0x55504b);
    const town = new T.Town(plan, sheet, shapes, ground); town.grow();
    town.mesh.material.name = 'town from the sky';
    town.air.value = 0;
    w.group.remove(w.town.mesh); w.group.add(town.mesh); w.town = town;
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

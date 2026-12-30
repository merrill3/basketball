// @ts-nocheck
// Measures defense and camera with a stand-in for a slow, inaccurate thumb. Run: npx tsx tools/lab/window.ts
// When does a press on Jump pay? Defender stands 0.95 m in front, or trails; press so many seconds after their knees bend.
import { liveGame, put } from '../../tests/support/court.ts';
import { idleInput } from '../../src/sim/types.ts';
import { STEP } from '../../src/sim/game.ts';
import { ViewBuffer } from '../../src/render/view.ts';
import { guardOf } from '../../src/render/guard.ts';
for (const [name, me, foe, run] of [['jumper 5 m', [0, 4.0], [0, 5.0], false], ['layup run, you beside them', [0.8, 2.6], [0, 4.2], true], ['layup run, you a step behind', [0.6, 4.6], [0, 4.2], true]] as any) {
  const rows: string[] = []; let lightOn = -1, lightOff = -1, rel = -1, kind = '';
  for (let k = -2; k <= 12; k++) {
    const press = k * 0.05; const res: any = { b: 0, s: 0, c: 0, o: 0 };
    for (let seed = 0; seed < 10; seed++) {
      const game = liveGame({ offense: 1, me, foe, seed } as any); put(game, 0, me[0], me[1]); put(game, 1, foe[0], foe[1]);
      const views = new ViewBuffer(game); let start = -1, was = false, done = false;
      for (let t = -0.6; t < 2 && !done; t += STEP) {
        const a = idleInput(), b = idleInput();
        if (run) { b.moveZ = -1; a.moveZ = -0.95; } 
        const shootFrom = run ? game.players[1].pos.z < 3.1 : t >= 0;
        if (shootFrom && (start < 0 || (game.players[1].shot && t - start < 9))) {
          if (start < 0) start = t;
          const p = game.players[1]; b.shoot = !p.shot || p.action !== 'shoot' || p.actionTime < p.shot.apexTime - STEP;
        }
        const begun = game.players[1].shot ? 1 : 0;
        if (start >= 0 ? t >= start + press && t < start + press + 0.08 : (run ? false : t >= press && t < press + 0.08)) a.shoot = true;
        if (process.argv[2] === 'up') { const at = start >= 0 ? t - start : run ? -1 : t; a.shoot = at < press; }
        game.step([a, b]); views.capture(game);
        const up = guardOf(views.sample(1) as any, was).goesUp;
        if (k === 12) { if (up && !was && lightOn < 0) lightOn = t - start; if (!up && was) lightOff = t - start; }
        was = up;
        for (const e of game.events) { if (e.type === 'shot') { kind = e.shot.kind; res[e.shot.blocked ? 'b' : e.shot.pressure[0]]++; if (k === 12) rel = t - start; done = true; } }
      }
    }
    rows.push(`${press.toFixed(2)}s: block ${res.b} smothered ${res.s} contested ${res.c} open ${res.o}`);
  }
  console.log('\n' + name, kind, 'light on', lightOn.toFixed(2), 'off', lightOff.toFixed(2), 'ball leaves', rel.toFixed(2)); console.log(rows.join('\n'));
}

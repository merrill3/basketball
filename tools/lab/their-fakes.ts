// @ts-nocheck
// A neighbor's shot fakes against a simulated slow thumb that holds Guard: how often it jumps at them, what the attack brings, and the same
// neighbor without any fakes. Run: npx tsx tools/lab/their-fakes.ts <neighbor> <level> <games> guard [first seed]; good and free are other thumbs.
import { tuningOf } from '../../src/levels.ts';
import { run, SLOW, GOOD } from './thumb.ts';
const [who, level, games, kind] = process.argv.slice(2) as any; const N = Number(games);
const skills: any = { guard: [SLOW, { hold: 0.72, guard: true }], good: [GOOD, { hold: 0.72, guard: true }], free: [SLOW, {}] };
for (const share of ['as is', 0]) {
  const c = { fakes: 0, bit: 0, attacksWith: 0, ptsWith: 0, attacks: 0, pts: 0, wins: 0, after: {} as any };
  const F = Number(process.argv[6] ?? 1); for (let s = F; s < F + N; s++) {
    const t = tuningOf(who, level); const tuning = share === 0 ? { ...t, fakeShare: 0 } : t;
    let faked = -9, hadFake = false, lastFake = false; 
    const g = run(s, { id: who, tuning }, skills[kind][0], skills[kind][1], { event: (e: any, game: any) => {
      if (e.type === 'fake' && e.player === 1) { c.fakes++; faked = game.time; hadFake = true; lastFake = true; }
      else if (e.type === 'jump' && e.player === 0 && game.players[0].bit && lastFake) { c.bit++; lastFake = false; }
      else if (e.type === 'shot' && e.player === 1) { c.attacks++; if (hadFake) { c.attacksWith++; const k = e.shot.kind === 'jumper' ? (game.time - faked < 1.2 ? 'shot at once' : 'shot later') : e.shot.kind; c.after[k] = (c.after[k] ?? 0) + 1; } }
      else if (e.type === 'score' && e.player === 1) { c.pts += e.points; if (hadFake) c.ptsWith += e.points; hadFake = false; }
      else if (e.type === 'rebound' || e.type === 'check' || e.type === 'pickup') { hadFake = false; lastFake = false; }
    } });
    if (g.winner === 0) c.wins++;
  }
  console.log(`${who} ${level} ${kind} fakeShare ${share}: thumb wins ${(100 * c.wins / N).toFixed(0)}%, fakes ${(c.fakes / N).toFixed(1)} a game, jumped at ${(100 * c.bit / Math.max(1, c.fakes)).toFixed(0)}%; points a shot with a fake ${(c.ptsWith / Math.max(1, c.attacksWith)).toFixed(2)} (${c.attacksWith}), without ${((c.pts - c.ptsWith) / (c.attacks - c.attacksWith)).toFixed(2)}`, JSON.stringify(c.after));
}

// When does letting go of Guard block a jump shot? Seconds from the moment the shooter's feet leave the ground: ROUND.defense.good in
// src/config.ts comes from this. Run it again after any change to the jump, the bend of the knees, the block or the shot.
// Run: npx tsx tools/lab/block-window.ts [meters between the two, 1.1]
import { ROUND } from '../../src/config.ts';
import { STEP } from '../../src/sim/game.ts';
import { liveGame, play, put, shootWith } from '../../tests/support/court.ts';

const gap = Number(process.argv[2] ?? 1.1);
const FROM = 5.2;
const PLACES = [-1.2, -0.6, 0, 0.6, 1.2];
const SEEDS = 16;
/** The shot starts at this second, with Guard held long before. */
const SHOOTS = 1;

function throwOne(seed: number, angle: number, letGoAt: number): { feet: number; jumped: boolean; blocked: boolean } {
  const x = Math.sin(angle) * FROM;
  const z = Math.cos(angle) * FROM;
  const k = (FROM - gap) / FROM;
  const game = liveGame({ seed, offense: 1, me: [x * k, z * k], foe: [x, z], who: ['you', 'bot'] });
  put(game, 0, x * k, z * k);
  put(game, 1, x, z);
  const shoots = shootWith(1);
  const out = { feet: NaN, jumped: false, blocked: false };
  let t = 0;
  play(
    game,
    3,
    (_, i) => ({ shoot: i * STEP > 0.2 && i * STEP < letGoAt }),
    (g, i) => (i * STEP < SHOOTS ? {} : shoots(g, i)),
    (g) => {
      t += STEP;
      if (Number.isNaN(out.feet) && g.players[1].airborne) out.feet = t;
      if (g.players[0].airborne) out.jumped = true;
      if (g.events.some((e) => e.type === 'block')) out.blocked = true;
      return g.phase !== 'live';
    },
  );
  return out;
}

const { feet } = throwOne(1, 0, Infinity);
console.log(`Feet leave the ground ${(feet - SHOOTS).toFixed(3)} s after the press. Practice calls ${ROUND.defense.good.join(' to ')} s good.`);
for (let off = -0.34; off <= 0.26; off += 0.02) {
  let jumped = 0;
  let blocked = 0;
  for (const angle of PLACES) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const r = throwOne(seed, angle, feet + off);
      if (r.jumped) jumped++;
      if (r.blocked) blocked++;
    }
  }
  const all = PLACES.length * SEEDS;
  const good = off >= ROUND.defense.good[0] && off <= ROUND.defense.good[1];
  console.log(`${off.toFixed(2).padStart(5)} s  jumps ${String(jumped).padStart(3)} of ${all}  blocks ${String(blocked).padStart(3)}  ${good ? 'good' : ''}`);
}

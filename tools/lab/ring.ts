// @ts-nocheck
// Counts what happens to shots at the ring: balls taken by hands that would have gone in, balls that hands pull down through the hoop, and
// balls that fall through and do not count. Side 0 presses Rebound at every shot, with the real help.
// Run: npx tsx tools/lab/ring.ts <from> <to> <who,who,...>. 50 games against one take about 20 s.
import { BODIES } from '../../src/sim/body.ts';
import { stepLooseBall } from '../../src/sim/ball.ts';
import { HOOP, OPPONENT } from '../../src/config.ts';
import { Rebounding } from '../../src/input/rebounding.ts';
import { Game, STEP } from '../../src/sim/game.ts';
import { Opponent } from '../../src/sim/opponent.ts';
import { ScriptedPlayer } from '../scripted-player.ts';
import { playMatch } from '../match.ts';

const [from, to, who] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 51), (process.argv[4] ?? 'ostap').split(',')];
const LOW = HOOP.rimHeight - HOOP.netLength;

/** Presses Rebound for a moment whenever a shot is up. */
class Presser {
  mate; help = new Rebounding(0); since = 0;
  constructor(seed) { this.mate = new ScriptedPlayer(0, seed); }
  update(game) {
    const input = { ...this.mate.update(game) };
    const up = game.phase === 'live' && game.ball.owner === null && game.ball.shot;
    this.since = up ? this.since + STEP : 0;
    if (up) { input.shoot = this.since > 0.3 && this.since < 0.4; input.moveX = input.moveZ = 0; }
    this.help.help(game, input);
    return input;
  }
}

for (const id of who) {
  const c = { games: 0, points: [0, 0], wins: 0, shots: 0, made: 0, rebounds: [0, 0], wouldGoIn: [0, 0], kinds: {}, pulledThrough: [0, 0], notCounted: 0 };
  const rules = Game.prototype;
  const { takeBall, stepBall } = rules;
  let through = false;
  rules.takeBall = function (p, stolen = false) {
    const { shot } = this.ball;
    if (!stolen && shot) {
      c.rebounds[p.id]++;
      const copy = structuredClone(this.ball);
      let goes = false;
      for (let i = 0; i < 480 && !goes && copy.pos.y > LOW; i++) stepLooseBall(copy, STEP, { onContact() {}, onThrough() { goes = true; } });
      if (goes) { c.wouldGoIn[p.id]++; const k = `${shot.kind}${shot.shooter === p.id ? ' own' : ''}`; c.kinds[k] = (c.kinds[k] ?? 0) + 1; }
    }
    return takeBall.call(this, p, stolen);
  };
  rules.stepBall = function () {
    const { ball } = this;
    const { y } = ball.pos;
    const live = this.phase === 'live';
    stepBall.call(this);
    const inside = Math.hypot(ball.pos.x, ball.pos.z) < HOOP.rimRadius;
    if (ball.owner === null && live && this.phase === 'live') {
      if (!inside || ball.pos.y > HOOP.rimHeight) through = ball.pos.y > HOOP.rimHeight && inside;
      else if (through && ball.pos.y < HOOP.rimHeight - 0.2) { c.notCounted++; through = false; }
    } else {
      const p = ball.owner === null ? null : this.players[ball.owner];
      if (live && p && p.action !== 'shoot' && inside && y >= HOOP.rimHeight && ball.pos.y < HOOP.rimHeight) c.pulledThrough[p.id]++;
      through = false;
    }
  };
  for (let seed = from; seed < to; seed++) {
    const r = playMatch(seed, [new Presser(seed * 7 + 1), new Opponent(1, id, seed * 13 + 5)], seed % 2, (e) => {
      if (e.type === 'shot') c.shots++;
      if (e.type === 'score') c.made++;
    }, undefined, ['calm', OPPONENT[id].handle], [BODIES.you, BODIES[id]]);
    c.games++;
    c.points[0] += r.score[0]; c.points[1] += r.score[1];
    if (r.winner === 0) c.wins++;
  }
  Object.assign(rules, { takeBall, stepBall });
  console.log(id, JSON.stringify(c));
}

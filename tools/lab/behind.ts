// Shots from behind the backboard in whole games: who takes them, out of which move, how the ball gets to the front, whether they go in.
// Run: npx tsx tools/lab/behind.ts <games> [people] [levels] [stand-in], as in people.ts: scripted (the default), guard, rest or goodGuard.
// Counted is where the feet left the ground: where a straight way to the ring goes through the board. let go back there: so is the ball
// in the moment it leaves the hands. far out: behind the front face of the board too, but so far to the side that nothing is in the way.
import type { Level, PersonId } from '../../src/config.ts';
import { BALL, BUILDS, HOOP, LEVELS } from '../../src/config.ts';
import { tuningOf } from '../../src/levels.ts';
import { NEIGHBORS } from '../../src/people.ts';
import { scriptedMatch } from '../match.ts';
import type { Game } from '../../src/sim/game.ts';
import type { GameEvent, ShotFlight } from '../../src/sim/types.ts';
import { GOOD, run, SLOW } from './thumb.ts';

const THUMBS = { guard: [SLOW, { hold: 0.72, guard: true }], rest: [SLOW, { hold: 0.72, guard: true, rest: true }], goodGuard: [GOOD, { hold: 0.72, guard: true }] } as const;

const [games = '200', people = NEIGHBORS.join(','), levels = LEVELS.join(','), standIn = 'scripted'] = process.argv.slice(2);
const n = Number(games);

/** Where the straight way from here to the middle of the ring meets the front face of the board: inside the board or not. */
export function boardInWay(x: number, z: number): boolean {
  if (z >= HOOP.boardFaceZ) return false;
  return Math.abs((x * HOOP.boardFaceZ) / z) < HOOP.boardHalfWidth + BALL.radius;
}

interface Shot {
  by: 0 | 1;
  /** Where the feet left the ground, and where the ball left the hands. */
  x: number;
  z: number;
  ball: { x: number; z: number };
  /** Seconds since this player last caught a rebound. */
  board: number;
  kind: string;
  flight: ShotFlight;
  over: boolean;
  back: boolean;
  made: boolean;
}

function play(seed: number, who: PersonId, level: Level, onEvent: (e: GameEvent, game: Game) => void): void {
  if (standIn === 'scripted') {
    scriptedMatch(seed, tuningOf(who, level), undefined, BUILDS[who], onEvent);
    return;
  }
  const thumb = THUMBS[standIn as keyof typeof THUMBS];
  run(seed, { id: who, tuning: tuningOf(who, level) }, thumb[0], thumb[1], { event: onEvent });
}

console.log(`Per 100 games, over ${n} games each, against the stand-in "${standIn}".`);
for (const who of people.split(',') as PersonId[]) {
  for (const level of levels.split(',') as Level[]) {
    const shots: Shot[] = [];
    for (let seed = 1; seed <= n; seed++) {
      const up = [{ x: 0, z: 0 }, { x: 0, z: 0 }];
      const rebound = [-99, -99];
      let last: Shot | null = null;
      play(seed, who, level, (e, game) => {
        if (e.type === 'jump') up[e.player] = { x: game.players[e.player].pos.x, z: game.players[e.player].pos.z };
        else if (e.type === 'rebound') rebound[e.player] = game.time;
        else if (e.type === 'shot') {
          const { x, z } = up[e.player];
          last = { by: e.player, x, z, ball: { x: game.ball.pos.x, z: game.ball.pos.z }, board: game.time - rebound[e.player], kind: e.shot.form === 'jumper' ? 'jumper' : e.shot.form, flight: e.shot, over: false, back: false, made: false };
          shots.push(last);
        } else if (e.type === 'bounce' && last && e.surface === 'board' && e.z < HOOP.boardFaceZ - HOOP.boardThickness && !last.made) last.back = true;
        else if (e.type === 'score' && last && e.shot === last.flight) last.made = true;
      });
    }
    const tell = (by: 0 | 1, name: string): string => {
      const mine = shots.filter((s) => s.by === by);
      const per = (these: readonly Shot[]): string => `${((100 * these.length) / n).toFixed(1)} (${these.filter((s) => s.made).length} of ${these.length} in)`;
      const wedge = mine.filter((s) => boardInWay(s.x, s.z));
      const standing = wedge.filter((s) => s.kind === 'jumper');
      const near = wedge.filter((s) => s.kind !== 'jumper');
      const caught = standing.filter((s) => s.board < 2).length;
      return `${name}: jump shots ${per(standing)}, ${caught} within 2 s of a rebound, ${standing.filter((s) => s.back).length} hit the back | layups ${per(near)}, let go back there ${per(near.filter((s) => boardInWay(s.ball.x, s.ball.z)))} | far out behind the face ${per(mine.filter((s) => s.z < HOOP.boardFaceZ && !boardInWay(s.x, s.z)))} | all ${((100 * mine.length) / n).toFixed(0)}`;
    };
    console.log(`${who} ${level}\n  ${tell(1, 'neighbor')}\n  ${tell(0, 'stand-in')}`);
  }
}

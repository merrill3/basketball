import type { Who } from '../../src/config.ts';
import type { Body } from '../../src/sim/body.ts';
import { BODIES } from '../../src/sim/body.ts';
import { Game, STEP } from '../../src/sim/game.ts';
import { exposure } from '../../src/sim/hands.ts';
import type { GameRules } from '../../src/sim/rules.ts';
import type { GameEvent, PlayerId, PlayerInput, ShotFlight } from '../../src/sim/types.ts';
import { idleInput } from '../../src/sim/types.ts';
import { flatDistance, set, yawOf } from '../../src/sim/vec.ts';

export interface Setup {
  seed?: number;
  /** Who has the ball. */
  offense?: PlayerId;
  /** Where to stand, as [x, z]. */
  me?: [number, number];
  foe?: [number, number];
  rules?: GameRules;
  /** Who the two are, or their bodies. Without it both have the usual body. */
  who?: [Who | Body, Who | Body];
}

const bodyFor = (who: Who | Body): Body => (typeof who === 'string' ? BODIES[who] : who);

/** A game that is already in play, with both players where the test needs them. */
export function liveGame(setup: Setup = {}): Game {
  const game = new Game({ seed: setup.seed ?? 1, firstBall: setup.offense ?? 0, rules: setup.rules, bodies: setup.who && [bodyFor(setup.who[0]), bodyFor(setup.who[1])] });
  const idle = idleInput();
  for (let i = 0; i < 600 && game.phase !== 'live'; i++) game.step([idle, idle]);
  if (game.phase !== 'live') throw new Error('the game never went live');
  put(game, 0, ...(setup.me ?? [0, 7.7]));
  put(game, 1, ...(setup.foe ?? [-6, 9]));
  return game;
}

export function put(game: Game, id: PlayerId, x: number, z: number): void {
  const p = game.players[id];
  set(p.pos, x, 0, z);
  set(p.vel, 0, 0, 0);
}

/** Drops a loose ball into play. */
export function looseBall(
  game: Game,
  pos: [number, number, number],
  vel: [number, number, number] = [0, 0, 0],
  lastTouch: PlayerId = game.offense,
): void {
  const { ball } = game;
  ball.owner = null;
  ball.shot = null;
  ball.freeTime = 0;
  ball.inNet = ball.wasOver = false;
  ball.lastTouch = lastTouch;
  set(ball.pos, ...pos);
  set(ball.vel, ...vel);
  set(ball.spin, 0, 0, 0);
}

/** An open, perfectly timed jump shot from inside the arc, except for what `changes` says. */
export const flight = (shooter: PlayerId, changes: Partial<ShotFlight> = {}): ShotFlight => ({
  shooter,
  kind: 'jumper',
  form: 'jumper',
  outside: false,
  timing: 'perfect',
  timingError: 0,
  contest: 0,
  run: 0,
  pressure: 'open',
  distance: 4,
  legal: true,
  touchedRim: false,
  touchedBoard: false,
  touchedFloor: false,
  blocked: false,
  ...changes,
});

export type Script = (game: Game, tick: number) => Partial<PlayerInput>;

/** Plays until `until` says stop. Returns every event on the way. */
export function play(
  game: Game,
  seconds: number,
  me: Script = () => ({}),
  foe: Script = () => ({}),
  until: (game: Game, seen: GameEvent[]) => boolean = () => false,
): GameEvent[] {
  const seen: GameEvent[] = [];
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    game.step([
      { ...idleInput(), ...me(game, i) },
      { ...idleInput(), ...foe(game, i) },
    ]);
    seen.push(...game.events);
    if (until(game, seen)) break;
  }
  return seen;
}

export const has = (events: GameEvent[], type: GameEvent['type']): boolean =>
  events.some((e) => e.type === type);

export function find<T extends GameEvent['type']>(
  events: GameEvent[],
  type: T,
): Extract<GameEvent, { type: T }> | undefined {
  return events.find((e) => e.type === type) as Extract<GameEvent, { type: T }> | undefined;
}

/** Holds the shoot key and lets go `offset` seconds from the top of the jump. */
export function shootWith(id: PlayerId, offset = 0): Script {
  return (game) => {
    const p = game.players[id];
    if (p.action === 'shoot' && p.shot && p.actionTime >= p.shot.apexTime + offset - STEP * 1.5) {
      return { shoot: false };
    }
    return { shoot: p.shot !== null || (p.action === 'free' && game.ball.owner === id) };
  };
}

/** The dribbler has started, and the other player reaches from right beside the ball, looking at it. */
export function reachFromBallSide(seed: number): { game: Game; seen: GameEvent[] } {
  const game = liveGame({ seed, offense: 1, me: [-6, 9], foe: [0, 5.2] });
  play(game, 0.5, undefined, (_, i) => ({ moveZ: i < 4 ? 0.5 : 0 }));
  const dribbler = game.players[1];
  play(game, 1, undefined, undefined, () => exposure(dribbler) > 0.25 && dribbler.dribblePhase < 0.5);
  const away = flatDistance(game.ball.pos, dribbler.pos);
  const x = dribbler.pos.x + ((game.ball.pos.x - dribbler.pos.x) / away) * 1.1;
  const z = dribbler.pos.z + ((game.ball.pos.z - dribbler.pos.z) / away) * 1.1;
  put(game, 0, x, z);
  game.players[0].facing = yawOf(game.ball.pos.x - x, game.ball.pos.z - z);
  const seen = play(game, 0.3, (_, i) => ({ steal: i === 0 }), undefined, (_, s) => has(s, 'steal'));
  return { game, seen };
}

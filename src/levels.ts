import type { Level, OpponentTuning, PersonId } from './config.ts';
import { LADDER, OPPONENT, OWN_LEVEL } from './config.ts';

type Scale = readonly [easy: number, medium: number, hard: number];

const RUNG: Record<Level, 0 | 1 | 2> = { easy: 0, medium: 1, hard: 2 };

/** Chances keep between 0 and 1 when both sides of them are moved instead: how often it happens to how often it does not. */
const odds = (chance: number): number => chance / (1 - chance);

/** Somebody who is better or worse at something than their level stays so, by the same factor, on another one. */
function moveTime(own: number, scale: Scale, from: 0 | 1 | 2, to: 0 | 1 | 2): number {
  return (own * scale[to]) / scale[from];
}

function moveChance(own: number, scale: Scale, from: 0 | 1 | 2, to: 0 | 1 | 2): number {
  if (own <= 0 || own >= 1) return own;
  const moved = (odds(own) * odds(scale[to])) / odds(scale[from]);
  return moved / (1 + moved);
}

/**
 * How somebody plays on a level. Their body, their moves and their favorites stay theirs. What a level changes
 * is how fast they see things, how well they judge them and how steady their hands are.
 */
export function tuningOf(person: PersonId, level: Level): OpponentTuning {
  const own = OPPONENT[person];
  const from = RUNG[OWN_LEVEL[person]];
  const to = RUNG[level];
  if (from === to) return own;
  const out = { ...own };
  const { times, chances, tells, shotEye } = LADDER;
  for (const key of Object.keys(times) as (keyof typeof times)[]) out[key] = moveTime(own[key], times[key], from, to);
  for (const key of Object.keys(chances) as (keyof typeof chances)[]) out[key] = moveChance(own[key], chances[key], from, to);
  for (const key of Object.keys(tells) as (keyof typeof tells)[]) out[key] = moveChance(own[key], tells[key], from, to);
  out.crossBite = Math.min(1, moveTime(own.crossBite, LADDER.crossBite, from, to));
  out.drawnOut = moveTime(own.drawnOut, LADDER.drawnOut, from, to);
  out.shotEye = shotEye[person][to];
  const slower = LADDER.pause[to] / LADDER.pause[from];
  out.patience = [own.patience[0] * slower, own.patience[1] * slower];
  return out;
}

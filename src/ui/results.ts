import type { GameRules } from '../sim/rules.ts';
import { floorsFor } from '../sim/rules.ts';
import type { PlayerStats } from '../sim/types.ts';
import { byId, make, setText } from './dom.ts';

export interface Results {
  won: boolean;
  score: [number, number];
  stats: [PlayerStats, PlayerStats];
  rules: GameRules;
  opponent: string;
  /** The level it was played on. */
  level: string;
  minutes: number;
}

type Read = (s: PlayerStats) => number;

/** Every kind of shot on its own. They show the share, then made and taken. */
const SHOOTING: [string, Read, Read][] = [
  ['Dunks', (s) => s.dunks, (s) => s.dunksTaken],
  ['Layups', (s) => s.layupsMade, (s) => s.layupsTaken],
  ['Mid-range', (s) => s.insideMade - s.dunks - s.layupsMade, (s) => s.insideTaken - s.dunksTaken - s.layupsTaken],
  ['Outside the arc', (s) => s.outsideMade, (s) => s.outsideTaken],
];

const COUNTS: [string, Read][] = [
  ['Perfect timing', (s) => s.perfectReleases],
  ['Rebounds', (s) => s.rebounds],
  ['Steals', (s) => s.steals],
  ['Blocks', (s) => s.blocks],
];

const share = (made: number, taken: number): string =>
  taken === 0 ? '–' : `${Math.round((100 * made) / taken)}%`;

type Numbers = { main: string; detail: string };

/** One row reads from the middle out: the label, the main numbers beside it, what they come from outside. */
function row(label: string, mine: Numbers, theirs: Numbers): HTMLElement {
  const tr = document.createElement('tr');
  const head = document.createElement('th');
  head.scope = 'row';
  head.textContent = label;
  const left = document.createElement('td');
  left.append(make('span', 'of', mine.detail), ' ', make('b', '', mine.main));
  const right = document.createElement('td');
  right.append(make('b', '', theirs.main), ' ', make('span', 'of', theirs.detail));
  tr.append(left, head, right);
  return tr;
}

/** Builds a block with as many floors as the points lit. */
function stack(id: string, floors: number, tallest: number): void {
  const block = byId(id);
  block.style.setProperty('--floors', String(tallest));
  block.replaceChildren(...Array.from({ length: floors }, () => document.createElement('i')));
}

export function fillResults(r: Results): void {
  const [me, foe] = r.stats;
  setText(byId('result-line'), r.won ? 'You win' : `${r.opponent} wins`);
  setText(byId('result-me'), String(r.score[0]));
  setText(byId('result-foe'), String(r.score[1]));
  setText(byId('result-foe-name'), r.opponent);
  setText(byId('stat-foe-name'), r.opponent);
  setText(byId('stat-level'), r.level);
  byId('results').dataset.winner = r.won ? 'you' : 'foe';
  const [mine, theirs] = r.score.map((points) => floorsFor(points, r.rules));
  const tallest = Math.max(mine, theirs);
  stack('floors-me', mine, tallest);
  stack('floors-foe', theirs, tallest);

  const shooting = (s: PlayerStats, made: Read, taken: Read): Numbers => ({
    main: share(made(s), taken(s)),
    detail: `${made(s)}/${taken(s)}`,
  });
  const count = (s: PlayerStats, read: Read): Numbers => ({ main: String(read(s)), detail: '' });
  byId('stat-rows').replaceChildren(
    ...SHOOTING.map(([label, made, taken]) => row(label, shooting(me, made, taken), shooting(foe, made, taken))),
    ...COUNTS.map(([label, read]) => row(label, count(me, read), count(foe, read))),
  );
}

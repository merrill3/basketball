/**
 * Balance report: how often shots go in, and how hard everybody is on every level.
 * Run it after changing src/config.ts.
 *
 *   npm run sim             100 games against each neighbor on each level
 *   npm run sim -- 1000     more games, steadier numbers
 *
 * The work is spread over all processor cores.
 */
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { Level, PersonId } from '../src/config.ts';
import { BUILDS, COURT, LEVELS } from '../src/config.ts';
import { tuningOf } from '../src/levels.ts';
import { NEIGHBORS } from '../src/people.ts';
import type { PlayerStats } from '../src/sim/types.ts';
import { scriptedMatch } from './match.ts';
import type { LabShot } from './shot-lab.ts';
import { percentage } from './shot-lab.ts';

const DISTANCES = [3, 4.5, 5.8, 7, 8.5];
/** Straight on, from the wing and near the corner. */
const ANGLES = [0, 35, 70];
const SHOTS_PER_ANGLE = 400;
const GAMES_PER_JOB = 10;

const CONDITIONS: [string, Omit<LabShot, 'distance'>][] = [
  ['At the very top, open', {}],
  ['0.05 s late, still perfect, open', { timingError: 0.0499 }],
  ['0.09 s early, open', { timingError: -0.09 }],
  ['0.09 s late, open', { timingError: 0.09 }],
  ['0.18 s early, open', { timingError: -0.18 }],
  ['0.18 s late, open', { timingError: 0.18 }],
  ['At the very top, contested', { contest: 0.5 }],
  ['At the very top, smothered', { contest: 0.9 }],
  ['0.09 s late, contested', { timingError: 0.09, contest: 0.5 }],
];

type Job =
  | { type: 'shots'; row: number; column: number }
  | { type: 'games'; person: PersonId; level: Level; from: number; count: number };

interface GameTotals {
  games: number;
  wins: number;
  stuck: number[];
  minutes: number;
  points: [number, number];
  made: [number, number];
  taken: [number, number];
}

type Answer = { job: Job; percent?: number; totals?: GameTotals };

const emptyTotals = (): GameTotals => ({
  games: 0,
  wins: 0,
  stuck: [],
  minutes: 0,
  points: [0, 0],
  made: [0, 0],
  taken: [0, 0],
});

function work(job: Job): Answer {
  if (job.type === 'shots') {
    const shot = { ...CONDITIONS[job.row][1], distance: DISTANCES[job.column] };
    const each = ANGLES.map((angle, i) => percentage({ ...shot, angle }, SHOTS_PER_ANGLE, i + 1));
    return { job, percent: each.reduce((a, b) => a + b, 0) / each.length };
  }
  const totals = emptyTotals();
  const madeBy = (s: PlayerStats): number => s.insideMade + s.outsideMade;
  const takenBy = (s: PlayerStats): number => s.insideTaken + s.outsideTaken;
  for (let seed = job.from; seed < job.from + job.count; seed++) {
    const r = scriptedMatch(seed, tuningOf(job.person, job.level), undefined, BUILDS[job.person]);
    totals.games++;
    totals.minutes += r.minutes;
    if (r.winner === 0) totals.wins++;
    if (!r.finished) totals.stuck.push(seed);
    for (const side of [0, 1] as const) {
      totals.points[side] += r.score[side];
      totals.made[side] += madeBy(r.stats[side]);
      totals.taken[side] += takenBy(r.stats[side]);
    }
  }
  return { job, totals };
}

/** Hands the jobs to child processes, one at a time each, until none are left. */
async function runAll(jobs: Job[]): Promise<Answer[]> {
  const queue = [...jobs];
  const answers: Answer[] = [];
  const workers = Math.min(availableParallelism(), queue.length);
  const self = fileURLToPath(import.meta.url);
  await Promise.all(
    Array.from(
      { length: workers },
      () =>
        new Promise<void>((resolve, reject) => {
          const child = fork(self, ['worker']);
          const next = (): void => {
            const job = queue.shift();
            if (job) child.send(job);
            else child.disconnect();
          };
          child.on('message', (answer) => {
            answers.push(answer as Answer);
            next();
          });
          child.on('error', reject);
          child.on('exit', (code) => (code ? reject(new Error(`a worker stopped with code ${code}`)) : resolve()));
          next();
        }),
    ),
  );
  return answers;
}

const pad = (value: string | number, width: number): string => String(value).padStart(width);

function printShots(answers: Answer[]): void {
  const cells = new Map(
    answers.map((a) => [a.job.type === 'shots' ? `${a.job.row}:${a.job.column}` : '', a.percent ?? 0]),
  );
  const shots = SHOTS_PER_ANGLE * ANGLES.length;
  console.log(`Jump shots that go in, by distance (${shots} shots each; the arc is at ${COURT.arcRadius} m)\n`);
  console.log(`${''.padEnd(36)}${DISTANCES.map((d) => pad(`${d} m`, 8)).join('')}`);
  CONDITIONS.forEach(([name], row) => {
    const line = DISTANCES.map((_, column) => pad(`${Math.round(cells.get(`${row}:${column}`)!)}%`, 8));
    console.log(`${name.padEnd(36)}${line.join('')}`);
  });
}

function printGames(answers: Answer[]): boolean {
  console.log('\nFull games: a scripted player of fixed skill against everybody, on every level\n');
  console.log('                  games   finished   scripted player wins   average score   minutes   shooting');
  let allFinished = true;
  let falling = true;
  for (const person of NEIGHBORS) {
    let before = Infinity;
    for (const level of LEVELS) {
      const sum = emptyTotals();
      for (const { job, totals } of answers) {
        if (job.type !== 'games' || job.person !== person || job.level !== level || !totals) continue;
        sum.games += totals.games;
        sum.wins += totals.wins;
        sum.minutes += totals.minutes;
        sum.stuck.push(...totals.stuck);
        for (const side of [0, 1] as const) {
          sum.points[side] += totals.points[side];
          sum.made[side] += totals.made[side];
          sum.taken[side] += totals.taken[side];
        }
      }
      const n = sum.games;
      const rate = (100 * sum.wins) / n;
      falling &&= rate < before;
      before = rate;
      const score = sum.points.map((p) => (p / n).toFixed(1)).join(' : ');
      const shooting = sum.made.map((m, i) => `${Math.round((100 * m) / sum.taken[i])}%`).join(' : ');
      console.log(
        `${person.padEnd(8)}${level}`.padEnd(15) +
          pad(n, 8) +
          pad(n - sum.stuck.length, 11) +
          pad(`${rate.toFixed(0)}%`, 23) +
          pad(score, 16) +
          pad((sum.minutes / n).toFixed(1), 10) +
          pad(shooting, 13),
      );
      if (sum.stuck.length > 0) {
        allFinished = false;
        console.log(`  stuck seeds: ${sum.stuck.join(', ')}`);
      }
    }
  }
  console.log(`\n${allFinished ? 'Every game finished.' : 'Some games got stuck.'}`);
  console.log(falling ? 'Everybody is harder to beat on a higher level.' : 'Somebody is NOT harder to beat on a higher level.');
  return allFinished && falling;
}

async function main(): Promise<void> {
  const games = Math.max(GAMES_PER_JOB, Number(process.argv[2]) || 100);
  const shotJobs: Job[] = CONDITIONS.flatMap((_, row) =>
    DISTANCES.map((_d, column): Job => ({ type: 'shots', row, column })),
  );
  const gameJobs: Job[] = NEIGHBORS.flatMap((person) =>
    LEVELS.flatMap((level) =>
      Array.from({ length: Math.ceil(games / GAMES_PER_JOB) }, (_, i): Job => {
        const from = i * GAMES_PER_JOB + 1;
        return { type: 'games', person, level, from, count: Math.min(GAMES_PER_JOB, games - i * GAMES_PER_JOB) };
      }),
    ),
  );
  const answers = await runAll([...gameJobs, ...shotJobs]);
  printShots(answers.filter((a) => a.job.type === 'shots'));
  if (!printGames(answers.filter((a) => a.job.type === 'games'))) process.exitCode = 1;
}

if (process.argv[2] === 'worker') {
  process.on('message', (job) => process.send!(work(job as Job)));
} else {
  await main();
}

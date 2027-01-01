# Handover: traits and difficulties

Kept up to date by the traits session as it goes, so that a memory cut or a change of session costs nothing. `CLAUDE.md` says what
the owner decided; this page says where the work stands. Where it disagrees with the code, the code is right.

## The two steps

1. **Traits** (now): every neighbor gets one thing they are clearly best at, one tell you can learn to read, one weakness you can
   punish, and a home spot where it fits. Direction "Tells with Home spots", chosen by the orchestrator on the owner's word to it.
2. **Difficulties** (not begun, only after the owner has judged step 1).

## Rules for a tell

- A lean, never a law: shows most on Easy, rarer or later on Hard, never gone.
- It is something the neighbor does for a reason inside the same rules, not a flag for the player. Nothing on the glass or in words.
- A picture may only show what a body is already doing (action, post, stamina, dribble, speed, place, stick), never what the
  opponent has in mind. Agreed with Bodies: Tymko's show dribble, Halyna's push and rest, Ostap's lowered shoulder; Vasyl only short
  of breath; none for Lesia and Zlata; Marko's toe bounces and Ihor's hands on knees only from where they stand, decided in piece 3.
- Each trait gets a number (how often it shows per game) and a test, and a reader's gain: a stand-in that knows the tell against one
  that does not, 200 games or more. A tell nobody gains from goes.
- Each trait's test includes the share of shots from outside against the stand-in `guard`; the neighbors of a piece must end up apart.

## The plan table (proposals until built)

| Who | Best at | Tell | Weakness | Home spot |
| --- | --- | --- | --- | --- |
| Tymko | Fanciest dribble | Shows off with the ball far from the hand before going | Take it during the show; easy to push | none |
| Vasyl | Shot fakes | After a fake the next go-up is mostly real (old legs, breath) | Slow, does not come back | left elbow |
| Marko | Dunks | Backs out to the arc, sprints down the middle | Stand in the runway: weak layup; jumps at fakes | middle lane |
| Lesia | Outside shots | Dribbles hard at you, steps back when you back away | Stay close: must drive, no dunk | one wing |
| Halyna | Pushing you under the hoop | Back to you at the same spot, push, rest, push | Step away in a push: stumble; no outside shot | the block |
| Zlata | Taking the ball | Reaches right after you change hands | A fake change: they miss and stand; shoot over them | none |
| Ihor | Blocks | Stays under the hoop until you made shots from outside | Free outside shots; slow feet once out | the paint |
| Ostap | Going through you | Lowers a shoulder, comes in a straight line | Sidestep; slow to turn; tires | none |

## Pieces

1. **The mend: done** (814aac8, tie test 1d0eeca). The opponent picks a floater, euro step or reverse only where `pickFinish` in
   `game.ts` would offer it. It keeps a COPY of those conditions in `useFinish` (`opponent.ts`); `tests/finish-choice.test.ts` fails
   if the two drift apart. Margins of its own: `TACTICS.stepSure`.
2. **The guarding stand-in: done** (9aaff11). The "reader" half comes with each trait.
3. Marko, Ihor, Lesia: waits for the owner's yes.
4. Zlata, Tymko, Vasyl: steals measured first of all.
5. Halyna, Ostap: with the question to the owner whether Halyna's back-down comes on (open: how often they fall).
6. Cards (`src/people.ts`, 21 letters at most), three or four pass-or-fail limits per neighbor as tests, the README win table.

Self-play to tune numbers and a learner that hunts for weaknesses: proposals for later, only on the owner's yes to their size.

## Measuring

```sh
npx tsx tools/lab/people.ts 200                          # all eight, all levels, against the scripted player (hardly guards)
npx tsx tools/lab/people.ts 200 marko,ihor medium guard  # against the simulated thumb that steers slowly and holds Guard
```

Four runs side by side on four cores: all eight on three levels take about 3.5 minutes (scripted) or 4.5 (guard). Give numbers from
both stand-ins, named. A difference under about 10 points at 200 games, or 5.5 at 600, is chance. Compare on the same base: an old
commit in a `git worktree` with `node_modules` linked in.

Baseline after piece 1, stand-in's wins Easy/Medium/Hard, 200 games:

| Who | scripted | guard | outside shots on Medium, scripted / guard |
| --- | --- | --- | --- |
| Tymko | 91/67/50 | 87/63/43 | 33 / 46 % |
| Vasyl | 87/40/29 | 78/53/29 | 30 / 49 % |
| Marko | 87/58/38 | 90/69/49 | 20 / 28 % |
| Lesia | 88/47/44 | 83/53/37 | 38 / 48 % |
| Halyna | 95/61/41 | 95/72/49 | 13 / 27 % |
| Zlata | 81/46/24 | 82/63/43 | 28 / 40 % |
| Ihor | 89/37/16 | 94/48/25 | 50 / 60 % |
| Ostap | 95/47/17 | 98/61/27 | 32 / 36 % |

## Finds

- Against a stand-in that guards, everybody becomes an outside shooter. That is the sameness to break, and the owner's worry for Hard.
- About 7 of 10 drives find the scripted player already beaten, so there is nobody to go around. Use `guard` for anything near the hoop.
- Crossovers trip the guarding thumb 1 to 2.5 times a game, the scripted player never.
- Marko's dunks fall from 58 to 35 % of shots once somebody is in the lane.
- Zlata's steals are the same against both stand-ins (about 1.2 a game on Medium). After piece 1 at 600 games: Medium 47 -> 46,
  Hard 30 -> 26, within chance; Hard leans harder, keep watching.
- About 4 in 10 picked euro steps still run out of speed. Left alone.
- Open for the owner in piece 3: Ihor takes 60 % of their shots from outside against a guard. A trait or a fault for a goalkeeper?

## Not tested by anybody here

A browser, a phone, a thumb. The simulated thumb never fakes and reads nothing.

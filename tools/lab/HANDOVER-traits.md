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
3. Marko and Ihor: **built**, only tuning left. Lesia: **nothing in the game**, waits for the owner's answer, see below.
   - Marko (`runUp`, `TACTICS.runUp`, `takesRunUp` in `opponent.ts`) and Ihor (`drawnOut`, `learn` and `guard`). Tests: `tests/tells.test.ts`.
     `home` (a side they drift to) is in the rules too; only Marko uses it, for the middle.
   - Lesia, tried four times: charge and step back if you back away. The stand-in never backs away (a person might), 0.5 to 0.9 step
     backs a game as without it, outside share 46 -> 38 %. Proposal to the owner instead: a hard stop on the left wing and mostly a quick
     shot; with the defender in the air or crowding, one step back first (rarer on Easy, more on Hard). A lean, never a law, no fake.
     Before tuning, tell Bodies what the feet must show. Outside share has to go up from 46 %.
   - A home wing for Lesia (`home: { x: -4.2, pull: 0.85 }`) works (outside shots from the left 31 -> 45 %) and costs nothing, but
     `tests/fooled.test.ts` and `tests/lefty.test.ts` hold on to how they move today: lefty wants them to pass on both sides alike.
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

After piece 3, guard, a game to 11, 200 games, Easy/Medium/Hard:

| | wins: does not know it | wins: knows it | always drives | how often a game |
| --- | --- | --- | --- | --- |
| Marko | 73/50/45 | 92/78/57 | | run-ups 5.2/4.1/2.7, dunks out of them 4.0/3.3/2.2, and 0.3/0.1/0.1 if you know |
| Ihor (see below) | 92/49/19 | 95/49/28 | 89/40/10 | all the way out 0.6/1.3/0.7 if you know; blocks 1.8/3.0/4.0, 0.5/1.8/1.6 if you know |

Scripted: Marko 83/49/35, Ihor 85/37/16. Outside share, guard: Marko 21/23/30, Ihor 65/61/70 %. `npx tsx tools/lab/tells.ts 200 marko medium`;
`OFF=1` takes the habits away, `GAME=4:00` plays another kind of game.

- Marko's habit is worth knowing, and it is the habit: with it off the same reader wins 69, and so does one who does not know it. In a game of
  4:00 (2 and 3) 43 > 89 %. It also makes Marko harder for whoever does not know it: 90 > 73 on Easy, 69 > 50 on Medium.
- **Ihor's is a change in how they guard, not yet a tell worth reading.** Medium, wins for mixed play / reader / only drives / only outside:
  to 11 before 48/53/40/56, now 49/49/40/47; 4:00 now 36/26/32/16 (before, in a game to 30: 39/30/33/39). So it takes away the one trick
  of only shooting, but nobody gains by reading it over mixing, and it makes their weakness (free shots outside) smaller. To settle:
  come out less far (`TACTICS.comesOut`), or later (`drawnOut`), or slower once out.
- Outside share on Medium, guard, to 11 / 4:00: Marko 23 / 13 %, Ihor 61 / 46 %.

## For step 2: a league

`playMatch` in `tools/match.ts` takes two `Opponent`s today, nothing to build: `new Opponent(0, ...)` on the player's seat, with both handles and
bodies given. Two copies of the same neighbor, 200 games each on Medium: the player's seat wins 51 (Marko), 53 (Ihor), 55 % (Zlata), so no
seat is clearly better. All 28 pairs at 200 games are about 8 minutes of one core, 2 to 3 on four. What is missing is a small script with a table. The
shape of step 2 is in `NEXT.md` (top first, then take away; league, thumb and reader, the owner's phone).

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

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
3. Marko, Ihor, Lesia: **built**, waits for the owner to play it.
   - Marko (`runUp`, `TACTICS.runUp`, `takesRunUp`), Ihor (`drawnOut`, in `learn` and `guard`), Lesia (`stops`, `TACTICS.hardStop`, `stopsHard`), all in
     `opponent.ts`. Tests: `tests/tells.test.ts`. `home` (a side they drift to) is in the rules too; only Marko uses it, for the middle.
   - Lesia has to SPRINT into the wing: Bodies measured that the brake shows by itself from 6.3 m/s and not from 4.3. At least 0.35 s from
     letting go of the stick to the shot on Easy, 0.3 on Medium, 0.22 on Hard.
4. Zlata, Tymko, Vasyl: steals measured first of all.
5. Halyna, Ostap: with the question to the owner whether Halyna's back-down comes on (open: how often they fall).
6. Cards (`src/people.ts`, 21 letters at most), three or four pass-or-fail limits per neighbor as tests, the README win table.

After piece 6, decided by the owner (told to the orchestrator, 2 January): a learner that only hunts for what beats each neighbor and never goes into the
game, and self-play that tunes the hand-written numbers toward aims the owner names. No trained network plays in the game. Wanted first, as a plan and not
as code: the order (the hunter first, as the check of the eight weaknesses), the size (games, hours on four cores, share of the limit, the smallest version worth
having), a list of aims for the owner to choose from (share of outside shots on Hard, trips per crossover per level, who leads in blocks and steals, how often
each trait shows, and variety beside winning; no win rates by level), and what each tool cannot tell us, since a stand-in is not the owner.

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

After piece 3, guard, a game to 11, 200 games, wins Easy/Medium/Hard:

| | does not know it | knows it | only drives | only shoots from outside | before piece 3 |
| --- | --- | --- | --- | --- | --- |
| Marko | 70/54/50 | 96/76/56 | | | 90/69/49 |
| Ihor | 94/55/26 | 95/76/41 | 89/40/10 | 94/49/22 | 94/48/25 |
| Ihor, habit off | -/50/25 | -/72/42 | -/40/10 | -/71/59 | |

| Lesia | 76/47/31 | 90/57/44 | | | 83/53/37 |

Lesia: stops 6.1/5.2/3.1 a game, 5.4/4.7/2.9 end in a shot, 0.47/0.41/0.37 s after the stop, made 30/39/43 %. Outside share 66/61/59 % (Medium 48 before), two
thirds from the left. Who runs to the spot and goes up at the stop blocks 48/24/13 % of them, others 5 to 7 %, and gets a step back 0.9 times a game on Medium.
Habit off, Medium: 53, knows it 51. In 4:00 on Medium 59 and 63, which is chance.
**The price:** the scripted player always runs at a shooter, which is the answer to this habit, and blocks two thirds of these shots. Lesia against them: 88/47/44 >
97/79/55 wins. Tried: Lesia notices a runner and drives past, always as `fakeRead` says (60 on Medium, but then knowing the habit gains nothing: 48 and 50) or half
as often (76, and 51 and 50). Taken out again, since it takes the weakness away without giving Lesia much. If the owner finds Lesia too easy, begin here. As much from outside as Ihor, but makes 31 % of them against 18.

In 4:00 (2 and 3) on Medium: Marko 37, knows it 82. Ihor 52, knows it 69, only drives 32, only shoots 17. Scripted: Marko 81/50/32,
Ihor 87/39/15. `npx tsx tools/lab/tells.ts 200 marko medium`; `OFF=1` takes the habits away, `GAME=4:00` plays another kind of game, `TRY`
replaces values of `TACTICS`. `tools/lab/payoff.ts`: what each way of playing is worth against Ihor at home and drawn out.

- Marko: run-ups 5.0/4.1/2.7 a game, dunks out of them 3.7/3.4/2.2, and 0.2/0.1/0.1 against somebody who waits at the hoop. Then they may stop
  for a jump shot (`TACTICS.stopsShort`), which took the reader in 4:00 from 89 to 82.
- **Open: Marko on Easy is harder than before for who does not know it (90 > 70).** Three things tried and without effect (73 to 75): standing
  longer before the run, starting nearer, coming straight on without going around. Not tried: fewer run-ups on Easy, or missing more of them.
- Ihor: what the habit does is take away "only shoot from outside" (Hard 59 > 22) and make changing the best way. Three tries: too close once
  out (`crowdsOut`), then also slow to get home (`backsUp`); the third was the reader's cue. Ihor's place as an attack begins is a poor cue, the last
  basket is a good one. On Easy everything wins.
- Outside share on Medium, guard, to 11 / 4:00: Marko 23 / 13 %, Ihor 59 / 46 %.

## Being fooled by a crossover (measured, nothing changed; the owner finds it too easy)

`npx tsx tools/lab/fooled.ts 200`. Trips per 100 crossovers, Easy/Medium/Hard, for one who crosses over whenever it can (about 20 a game): Tymko 26/32/21,
Vasyl 32/19/14, Marko 24/43/28, Lesia 26/29/18, Halyna 17/32/19, Zlata 31/34/19, Ihor 22/34/18, Ostap 32/34/24. Caught on the beat (the picture from
0.3 on): 1 to 5. So nearly all of it is trips, Medium is no better than Easy, and nobody gets wise to one who does nothing else. Wins hardly move by it.
Where it lives: whether they go along is `biteChance`, `reaction` and `learning` with `crossoverHabit` (`opponent.ts`, ours); how long they stumble and from
which lean on is `CROSSOVER` and `checkBalance` in `game.ts` (not ours, and the same for the player).

Why, 60 games each for Marko, Zlata, Ostap (`TUNE` in the tool): with `biteChance` 0 trips fall from 34-44 to 1-5 on Medium and from 19-27 to 1-2 on Hard.
So it is the bite, and no rule in `game.ts` has to change. Easy keeps 9 to 33 even then: eyes of 0.33 s are simply late. Medium is worse than Easy because
of the eyes, too: a trip counts only within `readTime` (0.4 s), and who sees the crossover after 0.33 s bites when that is nearly over. Easy with quick
eyes (0.19) trips 66 to 81, Medium with slow eyes 15 to 19.

## For step 2: a league

`playMatch` in `tools/match.ts` takes two `Opponent`s today, nothing to build: `new Opponent(0, ...)` on the player's seat, with both handles and
bodies given. Two copies of the same neighbor, 200 games each on Medium: the player's seat wins 51 (Marko), 53 (Ihor), 55 % (Zlata), so no
seat is clearly better. `npx tsx tools/lab/league.ts 200 medium 0 4` plays a quarter of the 28 pairs. Medium, 200 games a pair,
mean wins, with Lesia's hard stop: Vasyl 65, Zlata 59, Tymko 59, Lesia 55 (60 before it), Ostap 47, Ihor 41, Marko 38, Halyna 37. A ladder, with one
circle: Halyna beats Ihor beats Ostap beats Halyna (60, 62, 62). Never tune toward it. The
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

- From the orchestrator, for the next pieces (not checked here): stamina is full again before every play (`STAMINA.betweenPlays`), so a
  weakness of tired legs (Ostap, Vasyl) has to be measured before it is promised. The app always gives the player the first ball, the
  tools by turns: in a game to 5 that was 60 against 38 %, so say which. Tymko on Easy was called out of bounds right after rebounds several
  times: tell the orchestrator if it shows up. `tools/lab/thumb.ts` is not typechecked. `tests/games-ostap.test.ts` is the only alarm for
  steals in whole games and stays.

## Not tested by anybody here

A browser, a phone, a thumb. The simulated thumb never fakes and reads nothing.

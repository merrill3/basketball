# Plan: the hunter and the tuner

Written by the orchestrator on 2 January for the traits session, on the owner's word: "Lets build idea 2 and 3 after traits
are finished", then "lets plan exactly for this", with "fallbacks for failure scenarios, as well as an overall vision. Lots and
lots of context." Four planners each designed one tool from the code as it was on `claude/audit` that day, two checkers tested
the designs against the code, the rules page and the cost, and this page is what was left standing. Where it disagrees with the
code, the code is right. Where it disagrees with `CLAUDE.md`, that page is right.

Nothing here is built. Nothing here starts before piece 6 of the traits is done and the owner has judged the traits.

## 1. The picture

Eleven Floors has eight neighbors. Each is meant to be a small puzzle: one thing they are best at, one habit you can learn to
read, one weakness you can punish. The owner plays them on a phone with a thumb that is not exact, and finds in seconds what
hours of tests here did not: that a plain crossover trips everybody, that Lesia slides.

The two tools are there to find such things before the owner has to, and to turn the owner's sentences into numbers without
guessing. Neither plays in the game. The neighbors stay hand-written.

- **The hunter** is a play-tester that never tires. Its question: "what beats this neighbor, and is it what we meant?" For each
  neighbor it says: the plain player wins this often, the weakness we wrote down wins this often, and the best thing it found
  wins this often. If one cheap habit beats nearly everybody, it says so.
- **The tuner** is a careful clerk. The owner says a sentence ("on Hard they should keep their feet", "not outside shots only").
  The tuner measures where every neighbor stands against that sentence, shows what one number does to it, and proposes a small
  change of numbers that a person reads and accepts or refuses.

They work as a loop, with the owner at its end:

1. The owner says what they want, in their own words.
2. The tuner shows where the game stands against it and proposes numbers.
3. The hunter attacks the new numbers, looking for what the change opened.
4. The owner gets ONE thing to try on the phone, and says yes or no. That answer is written down beside the numbers.

Done means: every neighbor has a line "plain / written weakness / best found" that the owner has tried at least once; the
owner's sentences each have a measure and a place in one file; and a change of numbers costs a short run and one question,
not a week.

It is not the aim to close every hole. The owner decided that nobody has to be the hardest. A weakness that holds is a pass.

## 2. What the owner said, and what they did not

Said, and on the rules page or in `NEXT.md`:

- No trained network in the game. Both tools outside the game; the game only gets changed numbers, read by a person.
- Reward variety, or a certain kind of behavior, beside winning.
- Win rates by level are no goal for now. Nobody has to be the hardest. Zlata stays strong.
- On harder levels everybody punishes bad guarding with shots from outside the arc, and guards the owner's outside shots
  well. But Hard must not become outside shots only. On easy levels it is fine if the player wins by outside shots.
- Strong stealing does not come back by accident.
- Neighbors are fooled too easily by plain crossovers. (A proposal of about 1 in 3 / 6 / 12 trips per level waits for their
  answer in the traits chat. It is not an aim until they say so.)
- Both players follow the same rules. Controls must work for a thumb that is not exact.
- The usage limit is shared: modest runs.

NOT said by the owner, so these are proposals to choose from, never defaults: how often a trait should show per game, how
much a player who knows the trick should gain, who should lead in blocks, how many kinds of shot a neighbor should use, that
the eight should be "apart" by some number, that win rates should stay within so many points. Nobody knows yet which variety
the owner means: the eight differing from each other, or one neighbor doing different things within a game.

## 3. How the neighbors work today, and the traps in it

- **One brain** (`src/sim/opponent.ts`, about 1,540 lines) for all eight. A neighbor is a row of numbers (`OPPONENT` in
  `src/config.ts`), a body (`BUILDS`), and the shared tactics (`TACTICS`). It sees the game after its reaction time and
  presses the same six things a player can: stick left-right and up-down, sprint, shoot, steal, crossover
  (`src/sim/types.ts`).
- **Within a game it learns a little** (`Opponent.learn`): how much you shoot from outside, cross over, fake, step.
- **A candidate set of numbers is just an object** handed to `new Opponent(1, tuning, seed)`. A tool can try numbers without
  changing any file of the game, and four runs can go side by side.
- **A player is anything that returns those six inputs** (`tools/match.ts`, `playMatch`). The game has no copy or restore, so
  nothing can search from the middle of a play; a tool can only play forward.

**The ladder trap.** Each neighbor's numbers are written at their OWN level (`OWN_LEVEL`: six at Medium, Tymko at Easy, Ostap
at Hard). `tuningOf` in `src/levels.ts` returns them untouched on that level and only moves them away from it, by the ratio
of two `LADDER` values. So:

- A neighbor's own number moves all three of their levels at once.
- A `LADDER` value for Medium changes nobody who is written at Medium on Medium, and moves those six the OTHER way on Easy
  and Hard.
- "Everybody on Medium" is therefore never one number. One of the four designs was built on the opposite reading and fell.
- Any tool must get a level's numbers by calling `tuningOf`, never by its own copy of that arithmetic, and a test must say so.
- The agreed shape of the difficulties (build each neighbor's top first, step down by taking away; the number of levels is
  still a question to the owner) may replace this structure. Tools read `LEVELS` and `LADDER` and assume nothing about three.

**The stand-ins, and where each one lies.** No stand-in is the owner.

- The scripted player (`tools/scripted-player.ts`): steers exactly, hardly guards, never fakes a shot, never spins or steps
  back. The game's tests use it as the fixed yardstick, so it must not change.
- The guarding thumb (`tools/lab/thumb.ts`, `SLOW` and `GOOD`): sees late, steers off by some degrees, holds Guard, goes
  through the real guarding and rebound help. But with the ball it IS the scripted player, exact steering and all. And its
  defense reads the opponent's true position in four places (about lines 100, 109 to 120, 128, and the `chase` branch), so it
  is not yet a player who only knows what was on the screen.
- The readers (`reads` in `thumb.ts`): know Marko's, Ihor's and Lesia's trick. Five more come with the traits.
- The crosser (`Crosser` in `tools/lab/fooled.ts`): crosses whenever it can. `fooled.ts` runs its whole measurement when
  imported, so the class has to move to a file of its own before anything reuses it.
- All of them play with both helps on, in games to 11, with the first ball by turns. In the app the player always gets the
  first ball, may switch the helps off, and has eight kinds of game. A reader's gain can differ a lot by kind of game (Marko
  in 4:00 on Medium: 37 against 82).
- On the phone the small button does nothing for 0.3 s after the ball changes hands (`TOUCH.handPause`). Every headless
  player skips that. A hunter that presses in that time presses something no thumb can.
- Because nobody in the lab fakes a shot, spins, steps back or hesitates, some numbers cannot be measured at all today
  (`fakeRead`, `stepTrust`), and `biteChance`, which decides crossover trips, ALSO decides whether they fall for a spin, a
  step back and a hesitation (`opponent.ts`, about 1267 to 1278). Moving it toward a crossover aim changes things nobody
  measures yet. The hunter's player is what closes this gap.

**Measured on 2 January, to plan with:**

- A game to 11 costs about 0.25 to 0.32 s of one core against the scripted player and 0.42 to 0.55 s against the thumb (its
  camera runs too). Plan with about 35,000 games an hour on four cores, not more. Time it once on a quiet machine first.
- About 12 attacks a side per game; 15 to 17 checks. About a third of attacks start from a rebound or a steal, with no walk
  to the check, and stamina only comes back on that walk. So plays are not independent little units.
- A difference under about 10 points of win rate at 200 games, or 5.5 at 600, is chance. Rates of behavior (shares of shots,
  trips per 100 crossovers) settle much sooner: shares to about 2 points at 200 games.
- Fancy finishes are 0 to 3 % of everybody's shots. Variety counted over kinds of shot is really outside, middle, layup, dunk.

## 4. The stages

Each stage is one step with one sentence, ends with a report to the orchestrator and something for the owner, and has a stop
rule. No stage starts because the one before it was fun.

### Stage 0: one way to measure (first sitting, for both tools)

Sentence: "one piece of lab code plays a set of numbers against a named stand-in over a block of seeds and gives back counts
per game, and every result file says which commit and which seeds made it."

- One measuring function, taken out of what is now locked inside `tools/lab/people.ts`, `tells.ts` and `fooled.ts`. Both
  tools import it. `people.ts` may keep working as it does.
- A runner over four processes that writes each finished batch to a file (under a folder that is not committed), so a stop
  loses nothing and a run can go on after a cut by the usage limit. A ceiling on games is a REQUIRED argument.
- "The trait showed" as public, read-only counters on `Opponent`, like the existing `picked` and `cameOut`. Today `tells.ts`
  reads private fields (`runUp`, `stop`, `drawn`), which breaks silently when one is renamed. This is the only change in
  `src/`, it is on traits' own ground, and the count must fail loudly if a trait never shows.
- `Crosser` in a file of its own.
- **Reference numbers**: today's game, all neighbors and levels, on fixed blocks of seeds, at a named commit, kept in the
  repository. "No more steals than now" and "Zlata no easier than now" always mean THIS file, never a fresh measurement,
  because a fresh "now" each round lets steals creep up a little inside chance every time.
- A fixed-seed check that tells when the thumb stand-in itself has shifted. `thumb.ts` is outside the typecheck and imports
  camera and guard code, so a change elsewhere can move it unnoticed.
- Seeds: the tests and the old lab numbers use 1 to n. The tools use their own blocks (for example 10001 up for reference,
  20001 up for searching, 40001 up for confirming), and no block is used twice for two purposes.

Stop rule: done when `people.ts`'s numbers for two neighbors come out the same through the new function. No searching yet.

### Stage 1: the hunter, smallest first

Sentence: "for each neighbor, a list of plain habits is played against them, and the owner gets one line: plain player, the
weakness we wrote down, the best habit found, and whether one habit beats nearly everybody."

**1a. The first run needs almost no new code.** The thumb can already be told how to attack (`opt.play` in `thumb.ts`), and
the crosser and three readers exist. So: only drive, only pull up, only from outside, always cross over, and mixed, against
all eight on Medium and Hard, 200 games each. That is 16,000 games, 20 to 35 minutes of four cores. Its findings are hints,
because this player attacks with exact steering. It already answers: does one habit beat nearly everybody, and is any single
habit worth more than the written weakness.

**1b. The habit player.** Only if 1a leaves something worth knowing:

- A new player for the player's seat in `tools/lab`. Each habit is a small rule that is handed only the DELAYED picture of
  what was on the screen and its own state, never the game, so it cannot peek by construction. It respects the dead small
  button. Its steering goes through the thumb's error with the ball too: this is the first stand-in that handles the ball
  like a thumb and that fakes, spins and steps back.
- Each press is a short routine with a test that it really produces its move (a fake event, a spin event). These tests are
  quick and belong in the suite. A learning run or anything that depends on chance does NOT go into `tests/`.
- About a dozen habits to start, ones a thumb does differently from each other: only drive, only outside, cross whenever
  near, fake once before shooting, spin when met, step back when met, wait in the lane, run at every shot, never jump (hands
  up only), reach every time, always the same side, stand and dribble first. Plus each neighbor's written weakness as a
  named habit that is always measured. Leave pull-up distance, pace and the choice of finish for later.
- Screen each habit alone at 200 games against all eight on Medium and Hard. Confirm only what stands out, with 600 games on
  seeds the screen never saw. Only confirmed numbers may go into a sentence: the best of a dozen is always flattered.
- Run each confirmed finding once "sloppy" (its numbers moved by 30 %, one press in ten left out). A finding that only works
  exact is printed with that label, not as a finding.
- Counting points per attack instead of wins may save about a third of the games. Nobody has shown it. Use it only after the
  first baseline run has.

**The report**, per neighbor and level, in words the owner can try:

> Marko, Hard. Plain player wins 50 of 100. The weakness we wrote (wait in the lane) wins 56. Best found: only shoot from
> outside, wins 71. Still works sloppy: yes. What changes: Marko's dunks fall from 47 to 20 % of shots.

with one of three labels: **weakness holds** (the written one is best, or within chance of it), **cheap trick** (one habit
does as well as the best and beats the written weakness), **undecided**. Then one table of every habit against all eight. A
habit that alone beats five or more is a cheap trick, not somebody's weakness. "Cheap" is read per level: winning by outside
shots on Easy is fine by the owner's word. Differences inside chance are printed as "no difference".

Every report ends with ONE thing for the owner to try on the phone, and their yes or no is written into the report.

Size: about 12 habits x 8 neighbors x 2 levels x 200 = 38,400 games, a bit over an hour; confirming about three lines per
neighbor and level at 600 is another 28,800, under an hour. Easy is run only for the neighbors where something is open
(Marko on Easy is: 70 against 90).

Stop rule: if every neighbor comes out "weakness holds" and no habit is cheap, the hunter is finished. That is a pass, not a
reason to make it bigger.

### Stage 2: the tuner's first half, "where we stand"

Sentence: "one file holds the owner's aims in their own words, and one page shows for every neighbor and level whether each
aim is met, missed, or cannot be told."

- The aims file: each aim is a counted thing, a stand-in, a band from-to, and whether it is a LIMIT (must hold, or no
  proposal is made) or a WISH. The owner's own sentence stands beside each one. An aim the owner has not said is not in the
  file.
- Limits that are always on, from the rules page, measured against the reference file of stage 0: steals per game for nobody
  above the reference; Zlata no easier than the reference; the walls the tests already hold (`tests/levels.test.ts`: each
  level better step by step, reaction minus the eye for a shot above its floor).
- Every aim is measured against at least two stand-ins where two exist, and the worse one counts.
- "Cannot tell" is a real answer: where the spread from game to game is wider than the band, the page says so.
- Shown, never searched: which kinds of shot and moves each neighbor uses, and for each neighbor the one most like them
  ("nearest twin"), with how far apart two halves of the same neighbor's games are as the floor for chance.
- It changes nothing and proposes nothing. About 12,000 games, under 20 minutes.

This stage needs the owner's aims, so it comes after question 2 below. It does not need the hunter.

### Stage 3: the tuner's second half, one number at a time

Sentence: "for one missed aim, the owner sees what one named number does to everything that is counted, and gets one slip of
changed numbers to accept or refuse."

- For a missed aim, sweep ONE named number over five values at 200 games each, through `tuningOf`, and show a person the
  curve of every counted thing, not only the aimed one. This is deliberate: no optimizer picks the "best" of noisy
  candidates, because at 200 games the best is mostly the luckiest.
- The chosen value is confirmed with 600 games per stand-in on fresh seeds, plus the stand-ins the sweep never saw. The
  hunter's player is one of those. Only confirmed numbers go on a slip.
- A slip is: the numbers, before and after of every counted thing with its chance range, which tests it would push out of
  their bands (tests are never weakened; a band changed on purpose is named in the commit), and one thing for the owner to
  try. The traits session types an accepted slip into `src/config.ts` by hand.
- Never on the search list: `TACTICS`; the numbers of a trait the owner has played and accepted (moving one is a change to
  what they judged, so it is a question); `stealRate`, `stealPatience` and `chanceRead` upward; `fakeRead` and `stepTrust`
  until a stand-in fakes.
- After every accepted slip the small hunter runs again for that neighbor.
- If an aim cannot be reached by numbers, "not reachable with these numbers" is a valid result. It goes to the traits session
  as a possible change of rules, with the owner's yes first. (Earlier find: the share of outside shots on Hard only came
  down by changing how they judge a shot, which is code.)
- If two aims need the same number moved opposite ways, the tool names the two and the owner chooses.

Size: about 1,000 games a sweep and 1,200 a confirmation per neighbor and level; one aim for all neighbors and levels is
about 53,000 games, about an hour and a half.

This stage waits for the shape of the difficulties (how many levels; top first, then take away), because that decides where
a level-wide number can live at all.

### Later, only if a stage above leaves a named question open

- **A small learner** (a table of "in this situation this press was worth so much"): only for weaknesses with an "if" or an
  "after" in them (Ihor, Vasyl, Zlata, Marko), and only where the best habit and the written weakness land within chance of
  each other. Nothing yet shows it finds more than a habit does; its own planner advised building the habit search first.
- **Pairs and triples of habits**, a sharper thumb, Easy for everybody.
- **A fit over several numbers at once** (a planned batch of candidates and a straight-line fit): only where one number does
  not reach an aim, and only after the sweeps have shown that straight lines hold. The brain compares shot, drive and wait
  with very little noise, so effects can jump.
- **A second kind of game** beside games to 11: the one the owner plays most.

## 5. When it goes wrong

| What goes wrong | How we notice | What we do |
| --- | --- | --- |
| The hunter finds nothing beyond the written weaknesses | Every line says "weakness holds" | Stop. That is the good result. Do not grow the tool to find something |
| It finds things no thumb could do | The finding dies in the sloppy run, or the owner cannot do it on the phone | Label it, drop it. Tighten the thumb's numbers; never report a machine's trick as a weakness |
| The owner finds a trick the list did not have | They tell a session | Add it as a habit (cheap), run it against all eight. Every trick the owner finds becomes a habit for good |
| The new habit player is weaker or stronger than a person, so everything looks like a gain or nothing does | It is set beside the scripted player and the guarding thumb on the same seeds first; the three numbers are printed together | Adjust its thumb numbers. Best source: a game the owner really played (see question 5) |
| Counting points per attack saves no games | The baseline run shows it | Count wins; shorten the habit list |
| The tuner fits the stand-ins, not a person | The held-out stand-ins or the hunter's player disagree with the sweep; or the owner says no | The slip is not made. One question to the owner with one thing to try. More stand-ins do not prove a fit to a person; only a thumb does |
| An aim cannot be reached by numbers | The sweep's curve never enters the band | Report "needs code"; it becomes a traits step with the owner's yes, or the aim changes |
| Two aims pull against each other | One number, opposite directions | Name both; the owner picks |
| Steals creep up, or Zlata softens, a little each round | Compared with the reference file, not with a fresh "now" | Refuse the slip; the ceiling is the reference |
| A level-wide change moves the wrong people | The tool's numbers are checked against `tuningOf` in a test | See the ladder trap in section 3; a personal number per neighbor instead, or wait for the new shape of the difficulties |
| The traits or the difficulties change after a run | Result files carry their commit | Old results are history, not truth. Rerun the smallest version; never quote a number from another commit as today's |
| The usage limit cuts a run | The check-ins after each reset | Runs write each batch to a file and go on from there; the ceiling on games is required |
| A run turns out three times as big as planned | The ceiling stops it | Report what it has; ask before raising the ceiling |
| An accepted slip breaks a win-rate test (`tests/games-tymko`, `-lesia`, `-ostap`) | The slip lists the tests beforehand | Tests are not weakened. Either the slip is refused or the band changes on purpose, named in the commit with its measurement |
| A lucky result is reported as a finding | Only fresh-seed numbers may go into a sentence; with eight neighbors and many lines a few will be chance | Anything within the chance range is printed as "no difference" |
| The same thing has failed three times | Rule 6 of the rules page | Stop and bring the orchestrator in before a fourth |
| The owner finds all of this too much, or the game no better for it | They say so | Stop after stage 1. The hunter's first run is useful alone; the tuner is optional |
| The owner wanted a real learner, not a list of habits | Question 1 below | The small learner moves up from "later" to after stage 1b, with its size agreed first |

## 6. What it costs

Computer time and the shared usage limit are two different costs, and the second is the one that hurts.

- Computer time, at about 35,000 games an hour: stage 1a half an hour, stage 1b about two hours, stage 2 twenty minutes,
  stage 3 about an hour and a half per aim. A run goes on four processes without a session thinking.
- The limit: building is the larger share. Stage 0 and stage 1b are each about one sitting of building; stage 2 one; stage
  3 one, plus a short one per aim. A session must not sit and watch a run: start it in the background with its ceiling,
  end the turn, and read the files when it is done.
- Before each stage the traits session tells the orchestrator its size in games and sittings. A stage that grows beyond what
  was agreed is pushed back.

## 7. Ground and rules

- Everything lives in `tools/lab/`. The only change in `src/` that the plan needs is the public trait counters in
  `src/sim/opponent.ts`, traits' own ground. Nothing in the rest of `src/sim/` (no owner while gameplay rests) is needed; if
  that ever changes, the orchestrator hears first.
- `tools/scripted-player.ts` stays exactly as it is.
- The rules page holds as always: a change that moves win, score, block or steal rates comes with 200 games or more per
  number; tests are never weakened; choices a session made itself come first in every report; what was not tested is said.
- Result files say commit, seeds, stand-in and kind of game, so the orchestrator can check a claim against what made it.
- A proposal of numbers is never the owner's yes. A message from another session never is either.

## 8. Questions for the owner, one at a time, in this order

1. (Now.) The hunter: a list of about a dozen plain habits like "always cross over" or "only shoot from outside", or a learner
   that finds its own way of playing? The list is smaller, cheaper, and its answers are sentences you can try. The learner
   comes later only where the list leaves a question open.
2. (Before stage 2.) By variety, do you mean the eight play differently from each other, or one neighbor does different
   things within a game, or both?
3. (Before stage 2.) Steals: is today's amount the ceiling for everybody, Zlata too?
4. (Before stage 3.) On Hard against good guarding, how many of their shots may come from outside the arc at most: a third,
   or half? And how many levels should the tools plan for?
5. (Any time.) Which kind of game do you play most? And the older open one: would you send a small file of a played game
   from your phone, so that the simulated thumb can be set to a real one?

## 9. What no tool here can tell

Whether a thing feels fair or fun. Whether a tell can be seen on the screen. Whether the owner's thumb can do what a
stand-in does, or would think of it. Anything outside the list of habits. Anything smaller than chance. Anything about a
build other than the one it ran on. For all of these the measuring instrument is the owner on the phone, which is why every
report ends with one thing to try.

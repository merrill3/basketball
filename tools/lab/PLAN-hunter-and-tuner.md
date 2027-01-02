# Plan: the hunter and the tuner

Written by the orchestrator on 2 January for the traits session, on the owner's word: "Lets build idea 2 and 3 after traits
are finished", then "lets plan exactly for this", with "fallbacks for failure scenarios, as well as an overall vision. Lots and
lots of context." Four planners each designed one tool from the code as it was on `claude/audit` that day (e506659), two
checkers tested the designs against the code, the rules page and the cost, and two more went over this page: one looked for
ways it could fail, one checked its claims against the code. This is what was left standing. Where it disagrees with the code,
the code is right. Where it disagrees with `CLAUDE.md`, that page is right.

Nothing here is built. Nothing here starts before piece 6 of the traits is done and the owner has judged the traits.

The owner's answer to question 1, 2 January: "List of habits first, learner later. Both stages must be included." So the
learner is stage 1c below, not an option.

**An objection to the order, open with the owner (Traits, 2 January).** The plan assumes that Medium stays when the
difficulties are rebuilt. The agreed shape is "each neighbor's top first, then step down by taking away", and then Medium
is rewritten too, for six of eight, and a hunt on it is partly thrown away. Traits' proposal, which the orchestrator
shares: stage 1a alone before the difficulties (cheap, and it tells which weaknesses are worth anything), stages 1b and 1c
after the new tops. The other way out is to fix Medium as their own level and build up and down from it. Until the owner
has answered, nothing after 1a is started.

**The order, in one line:** traits judged by the owner, then stage 0, then stage 1 on each neighbor's own level (habits,
then the learner), then the
difficulties (by the traits session, by hand, as agreed: each neighbor's top first, then stepping down by taking away), then
the hunter once more on the new tops, then stage 2, then stage 3 only if its gate passes.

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
4. The owner plays the change and says yes or no. That answer is written down beside the numbers.

**A finding must lead somewhere.** The tools themselves change nothing in the game, and the owner judges by playing. So:

- What the hunter asks the owner is always the same question: "is this a way to win that you are fine with?" Yes: the line
  is closed and written down. No: the traits session proposes ONE change (a number or a rule) as a small step of its own,
  with a version to play, before the next stage starts.
- After stage 1a the owner has either been offered at least one change to the game, or been told plainly that nothing was
  found.
- The owner gets at most one thing to try per stage and one slip per aim. Nobody sends them tables.

Done means: every neighbor has a line "plain / written weakness / best found"; the owner has tried the lines they chose to
try; the owner's sentences each have a measure and a place in one file; and a change of numbers costs a short run and one
question, not a week.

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
much a player who knows the trick should gain, who should lead in blocks (a test holds Ihor and Ostap ahead in blocks and
Zlata in steals today; the owner has not said it), how many kinds of shot a neighbor should use, that the eight should be
"apart" by some number, that win rates should stay within so many points. Nobody knows yet which variety the owner means:
the eight differing from each other, or one neighbor doing different things within a game.

## 3. How the neighbors work today, and the traps in it

- **One brain** (`src/sim/opponent.ts`, about 1,540 lines) for all eight. A neighbor is a row of numbers (`OPPONENT` in
  `src/config.ts`), a body (`BUILDS`), and the shared tactics (`TACTICS`). It sees the game after its reaction time and
  presses the same six things a player can: stick left-right and up-down, sprint, shoot, steal, crossover
  (`src/sim/types.ts`).
- **Within a game it learns a little** (`Opponent.learn`): what share of your shots come from outside, how often a crossover
  has TRIPPED them (not how often you cross), your shot fakes, your fake first steps; also your baskets from outside for
  whoever can be drawn out (Ihor), a pulled chair, and their own blocked dunks.
- **A candidate set of numbers is just an object** handed to `new Opponent(1, tuning, seed)`. A tool can try numbers without
  changing any file of the game, and four runs can go side by side.
- **A player is anything that returns those six inputs** (`tools/match.ts`, `playMatch`). The game has no copy or restore, so
  nothing can search from the middle of a play; a tool can only play forward.

**The ladder trap.** Each neighbor's numbers are written at their OWN level (`OWN_LEVEL`: six at Medium, Tymko at Easy, Ostap
at Hard). `tuningOf` in `src/levels.ts` returns them untouched on that level. Away from it, times move by the ratio of two
`LADDER` values, chances by the ratio of their odds (a chance of 0 or 1 never moves), and `shotEye` is replaced outright by
`LADDER.shotEye[person][level]`. Numbers that are not on the ladder (the favorites, `home`, `longShots` and so on) are the
same on every level. So:

- A neighbor's own number moves all three of their levels at once (except `shotEye`, which counts on their own level only).
- A `LADDER` value for Medium changes nobody who is written at Medium on Medium, and moves those six the OTHER way on Easy
  and Hard.
- "Everybody on Medium" is therefore never one number. One of the four designs was built on the opposite reading and fell.
- Any tool must get a level's numbers by calling `tuningOf`, never by its own copy of that arithmetic, and a test must say so.
- For six of the eight, Hard and Easy are arithmetic, not something anybody wrote. The agreed shape of the difficulties
  replaces exactly this. So anything measured on a level that is not the neighbor's own is measured on ground that is about
  to move. Tools read `LEVELS` and `LADDER` and assume nothing about three.

**The stand-ins, and where each one lies.** No stand-in is the owner.

- The scripted player (`tools/scripted-player.ts`): steers exactly, hardly guards, never fakes a shot. It hesitates about
  once every two games by accident (its crossover press with the stick at rest) and spins or steps back almost never (1
  each in 48 games). It gets no guarding or rebound help. The game's tests use it as the fixed yardstick, so it must not
  change.
- The guarding thumb (`tools/lab/thumb.ts`, `SLOW` and `GOOD`): sees late, steers off by some degrees, goes through the real
  guarding and rebound help, and holds Guard when asked to (`hold` and `guard` in its options). But with the ball it IS the
  scripted player, exact steering and all. And its defense is not yet a player who only knows what was on the screen: it
  reads the opponent's true position in four places (about lines 100, 109 to 120, 128, and the `chase` branch), and who has
  the ball, the phase and the opponent's shot clock without delay (about lines 49, 58, 86, 111, 129, 142).
- The readers (`reads` in `thumb.ts`): know Marko's, Ihor's and Lesia's trick. Five more come with the traits.
- The crosser (`Crosser` in `tools/lab/fooled.ts`): crosses whenever the defender is within 2.5 m and the hand is free. It
  is not exported, it plays through `playMatch` with the scripted defense and no help, and `fooled.ts`, like `people.ts` and
  `tells.ts`, runs its whole measurement when imported.
- `thumb.ts` and `tells.ts` switch their own type check off (`// @ts-nocheck`, line 1), which is also how `tells.ts` can
  read the brain's private fields.
- All of them play games to 11 with the first ball by turns. In the app the player has the first ball in a first game and
  the loser has it in a rematch, the helps can be switched off, and there are eight kinds of game. This matters: a reader's
  gain against Marko on Medium is 37 against 82 in a 4:00 game, and who gets the first ball alone was worth 60 against 38 %
  in a game to 5.
- On the phone the small button does nothing for 0.3 s after the ball changes hands (`TOUCH.handPause`). Every headless
  player skips that. A hunter that presses in that time presses something no thumb can.
- No THUMB in the lab fakes a shot or sells a first step. But a neighbor put in the player's seat, as `league.ts` does,
  fakes, spins and steps back on purpose (Vasyl fakes 1 to 3 times a game), and since 2 January two tools measure fakes
  that way: Traits' `tools/lab/fakes.ts` on claude/traits (jumps within 0.6 s after a near fake, 200 games, Easy/Medium/
  Hard: Zlata 32/31/13 %, Marko 22/32/18, Ostap 20/27/14, Lesia 23/12/6, Tymko 13/17/9, Halyna 9/17/7, Ihor 9/7/13; some
  of these jumps were not meant for the fake) and Rules' `your-fakes.ts` and `their-fakes.ts`. So `fakeRead` CAN be
  measured without the habit player; what cannot is a thumb doing it, and how `stepTrust` fades after fake steps. Both
  numbers are live: `stepTrust` already makes them wait on a real first step, and `fakeRead` also decides Lesia's step
  back after the hard stop, so moving `fakeRead` moves Lesia's trait. (Corrected after Traits checked this section against
  the code; line numbers in this section have moved since it was written.)
- Since the crossover step (traits af836f0): crossover trips hang on `crossBite` (new, on the ladder) times `biteChance`,
  and on `TACTICS.cross`: they get wise from every crossover they SEE, beside the trips `learn()` counts. Being wise also
  takes away bites on spins and hard turns (measured for spins and step backs: 0.15 m at most, no clear direction; plain
  hard turns and hesitations not measured). `fooled.ts` no longer runs when imported: it exports `crossing()`. `Crosser`
  itself is still not exported.
- `tuningOf` moves more than the paragraph above says: also `patience` (by `LADDER.pause`), `runUp`, `stops`, `drawnOut`
  and `crossBite`.
- `biteChance`, which decides crossover trips, ALSO decides whether they fall for a spin, a step back and a hesitation, bites
  on a plain hard change of direction, and how far they overplay a side (about 1265 to 1278). It is scaled down by `learning`
  after each trip (about 1191), so `learning` moves crossover trips as well. Moving either toward a crossover aim changes
  things nobody measures yet. The hunter's habit player is what closes this gap.

**Measured on 2 January, to plan with:**

- A game to 11 costs about 0.26 s of one core against the scripted player and 0.42 to 0.55 s against the thumb (its camera
  runs too). Plan with about 35,000 games an hour on four cores, not more. Time it once on a quiet machine first.
- About 12 to 13 attacks a side per game; 16 to 17 checks. About a third of attacks start from a rebound or a steal, with no
  walk to the check, where stamina comes back fastest (40 a second, against 15 to 24 in play while not sprinting). So plays
  are not independent little units.
- A difference under about 10 points of win rate at 200 games, or 5.5 at 600, is chance. Rates of behavior (shares of shots,
  trips per 100 crossovers) settle much sooner: shares to about 2 points at 200 games.
- Fancy finishes are 0 to 3 % of the neighbors' shots. Variety counted over kinds of shot is really outside, middle, layup,
  dunk.

## 4. The stages

Each stage is one step with one sentence, ends with a report to the orchestrator, and has a stop rule. No stage starts
because the one before it was fun. A stage ends when its stop rule says so, whatever the results look like; going round
again needs the orchestrator's yes and a named question.

**What "a thing to try" is.** Something to DO and something to SEE within one game, for example: "stand in the lane three
times when Marko backs out: do they still dunk?" A result that only shows over many games (56 against 71 wins in 100) is told
in one sentence and not asked: one or two games cannot show it, and the owner's answer would be a coin.

### Stage 0: one way to measure (first sitting, for both tools)

Sentence: "one piece of lab code plays a set of numbers against a named stand-in over a block of seeds and gives back counts
per game, and every result file says which commit, which seeds and which kind of game made it."

1. One measuring function, taken out of what is now locked inside `tools/lab/people.ts`, `tells.ts` and `fooled.ts`. Both
   tools import it. `people.ts` may keep working as it does.
2. A runner over four processes that writes each finished batch to a file (under a folder that is not committed), so a stop
   loses nothing and a run can go on after a cut by the usage limit. A ceiling on games is a REQUIRED argument.
3. "The trait showed" as public, read-only counters on `Opponent`, like the existing `picked` and `cameOut`. Today `tells.ts`
   reads private fields (`runUp`, `stop`, `drawn`), which breaks silently when one is renamed. This is the only change in
   `src/` that the plan needs, it is on traits' own ground, and the count must fail loudly if a trait never shows.
4. `Crosser` exported from a file of its own, and `run()` in `thumb.ts` taking the attacking player as an argument instead
   of making its own scripted player (line 30). Without that the crosser cannot play through the thumb, and its line cannot
   stand beside the others.
5. **The kind of game.** The tools play the kind of game the owner plays most (question 2 below), with the first ball as in
   the app: the player in a first game, the loser in a rematch. Games to 11 by turns are kept only for comparing with old
   numbers. Every result line names the kind of game in words.
6. **Reference numbers**: today's game, all neighbors and levels, 600 games a line, on fixed blocks of seeds, at a named
   commit, with its stand-ins and kind of game named, kept in the repository. "No more steals than now" and "Zlata no easier
   than now" always mean THIS file, never a fresh measurement, because a fresh "now" each round lets steals creep up a little
   inside chance every time. The reference is remade only after a combined step that changes the rules or the levels, by the
   orchestrator's word; the old file stays, and the report shows old beside new for steals and for Zlata, with the owner
   asked if either rose.
7. A fixed-seed check that tells when the thumb stand-in itself has shifted: it is not type-checked and imports camera and
   guard code, so a change elsewhere can move it unnoticed.
8. Seeds: the tests and the old lab numbers use 1 to n. The tools use their own blocks, far from those. A ledger in the
   repository lists every range used; a confirmation always takes the next unused one, so "fresh seeds" stays true.

Stop rule: done when all eight exist, `people.ts`'s numbers for two neighbors come out the same through the new function, and
the reference file is written. No searching yet.

### Stage 1: the hunter, smallest first

Sentence: "for each neighbor, a list of plain habits is played against them, and the owner gets one line: plain player, the
weakness we wrote down, the best habit found, and whether one habit beats nearly everybody."

**Which levels.** Until the difficulties are rebuilt, the hunter runs each neighbor on their OWN level only (Tymko Easy,
Ostap Hard, the other six Medium): eight lines, half the games, and nothing the owner says about them is lost when Hard and
Easy are rewritten. One exception that is already open: Marko on Easy (a player who does not know the run-up wins 70, and
won 90 before the trait; one who knows it wins 96). The other levels are hunted once, after the new tops exist.

**1a. The first run.** With stage 0 done, it needs almost no new code. The thumb can be told one of the scripted player's
four plays (`opt.play`: drive, pull up, outside, and "crossover", which is ONE crossover early in a play and then a drive).
"Always cross over" is the `Crosser`. So: only drive, only pull up, only from outside, always cross over, and mixed, against
all eight on their own level, 200 games each, then 600 on unused seeds for what stands out. About 8,000 games for the screen,
about a quarter of an hour. Its findings are hints, because this player attacks with exact steering. It already answers:
does one habit beat nearly everybody, and is any single habit worth more than the written weakness.

**1b. The habit player.** It is the biggest piece of building in this plan, so it comes in two parts, each reported alone.
Part one is built in any case, because the learner of stage 1c plays with its presses. **Part two is built only if** 1a or
part one shows, at 600 games on unused seeds, a habit beating a written weakness for at least two neighbors, **or** stage
3's gate has passed and needs a stand-in that guards without peeking.

- *Part one, with the ball:* a new player for the player's seat in `tools/lab`. Its steering goes through the thumb's error
  with the ball too, it fakes, spins, steps back and hesitates on purpose, and it respects the dead small button. Each press
  is a short routine with a test that it really produces its move (a fake event, a spin event). These tests are quick and
  belong in the suite. A learning run or anything that depends on chance does NOT go into `tests/`.
- *Part two, without the ball:* a defense that is handed only the DELAYED picture of what was on the screen and its own
  state, never the game, so that it cannot peek by construction.
- Until a played game from the owner's phone exists (section 7), the habit player's plain numbers must land between the
  scripted player's and the guarding thumb's on the same seeds. It is not tuned further than that.
- About a dozen habits to start, ones a thumb does differently from each other: only drive, only outside, cross whenever
  near, fake once before shooting, spin when met, step back when met, wait in the lane, run at every shot, never jump (hands
  up only), reach every time, always the same side, stand and dribble first. Plus each neighbor's written weakness as a
  named habit that is always measured. Leave pull-up distance, pace and the choice of finish for later.
- Screen each habit alone at 200 games. Confirm only what stands out, with 600 games on unused seeds. Only confirmed numbers
  may go into a sentence: the best of a dozen is always flattered.
- Run each confirmed finding once "sloppy" (its numbers moved by 30 %, one press in ten left out). A finding that only works
  exact is printed with that label, not as a finding.
- Counting points per attack instead of wins may save about a third of the games. Nobody has shown it. Use it only after the
  first baseline run has.

**The report**, per neighbor, in words:

> Marko, Medium, games to 11. Plain player wins 50 of 100. The weakness we wrote (wait in the lane) wins 56. Best found: only
> shoot from outside, wins 71. Still works sloppy: yes. What changes: Marko's dunks fall from 47 to 20 % of shots.

with one of four labels:

- **weakness holds**: the written one beats the plain player by more than chance, and nothing found beats it by more than
  chance.
- **weakness worth nothing**: the written weakness is within chance of the plain player. ("A tell nobody gains from goes",
  says the traits handover.) It goes to the traits session like a cheap trick.
- **cheap trick**: one habit does as well as the best found and beats the written weakness.
- **undecided**: everything else. It is reported as undecided and not chased.

Then one table of every habit against all eight. A habit that alone beats five or more is a cheap trick, not somebody's
weakness. "Cheap" is read per level: winning by outside shots on Easy is fine by the owner's word. Differences inside chance
are printed as "no difference".

The report to the owner is short: what was found, in sentences, and the one question ("is this a way to win that you are
fine with?") for at most one finding, with a thing to try if one exists.

Size of 1b: about 12 habits x 8 neighbors x 200 = 19,200 games, a bit over half an hour; confirming about three lines per
neighbor at 600 is another 14,400. Building is the real cost: plan two sittings, not one.

Stop rule for 1a and 1b: each ends after one screen and one round of confirming, whatever the labels say. If every neighbor
comes out "weakness holds" and no habit is cheap, that is a pass, not a reason to make the list longer.

**1c. The learner.** Included by the owner's word, after the habits. Sentence: "a player that learns by playing which press
is worth most in which situation, and whose findings are told as sentences beside the habits' lines."

- A table, not a network: in each coarse situation (who has the ball, how far from the rim, which side, defender near or
  far, just crossed over or not, and one or two bits of what happened earlier in the game) it chooses among the presses of
  1b part one, and each press used in an attack is credited with what that attack brought. It tries little-used presses
  first and then leans to the best. Defense is left to the guarding thumb.
- What counts is an ATTACK, from getting the ball to losing it, not check to check: about a third of attacks start from a
  rebound or a steal, and folding those into the play before credits the wrong presses.
- First for the four neighbors whose weakness has an "if" or an "after" in it (Ihor, Vasyl, Zlata, Marko), on their own
  level. That is where a list of single habits is weakest. Then the other four only if it found, for at least one of the
  first four, something the habits did not.
- The learned table is frozen and played on unused seeds, 600 games, beside the plain player, the written weakness and the
  best habit. Only that comparison is a finding, never the table by itself. Its most visited rows are turned into sentences;
  rows with too few visits are left out.
- Labels and the owner's question are the same as for the habits. One more label: **nothing new**, when the frozen table is
  within chance of the best habit. That is a fair result and is reported as such.
- Nothing shows yet that it settles: the planner's guess was 4,000 learning games a neighbor. So the first neighbor is a
  trial with a ceiling of 6,400 games (4,000 to learn, 2,400 to compare, about eleven minutes). If two runs of the same
  neighbor end with different best presses, say so and stop; do not raise the games without the orchestrator's yes.
- Size if the trial holds: four neighbors about three quarters of an hour, all eight about an hour and a half. Building:
  two sittings (situations and table, then merging four processes and the report). The table and its report are kept with
  commit and seeds, so a claim can be checked against what made it.
- No learning run goes into `tests/`. A quick test that the crediting of an attack is right does.

Stop rule for 1c: the trial, then one run for the four, then at most one for the other four. Then it is finished, whatever
it found.

### Stage 2: the tuner's first half, "where we stand"

Sentence: "one file holds the owner's aims in their own words, and one page shows for every neighbor and level whether each
aim is met, missed, or cannot be told."

- The aims file: each aim is a counted thing, a stand-in, a band from-to, and whether it is a LIMIT (must hold, or no
  proposal is made) or a WISH. The owner's own sentence stands beside each one. An aim the owner has not said is not in the
  file. A band is put to them as one question with two choices ("a third, or half?") and is not in the file before they
  answer.
- Limits that are always on, from the rules page, measured against the reference file of stage 0: steals per game for nobody
  above the reference; Zlata no easier than the reference.
- Walls the tests already hold, which a proposal must not run into unseen: `tests/levels.test.ts` (the times and chances of
  the ladder better step by step, except numbers that are 0; reaction minus the eye for a shot above 0.17 s; no chance at 1;
  own level untouched; favorites the same on every level); the seasons `tests/games-easy`, `-medium`, `-hard` with
  `tests/support/season.ts` (a win band for every neighbor on every level, Ihor and Ostap ahead in blocks, Zlata ahead in
  steals); `tests/games-tymko`, `-lesia`, `-ostap` (win bands, and Ostap's steals between 0.6 and 3 a game).
- Every aim is measured against at least two stand-ins where two exist, and the worse one counts.
- "Cannot tell" is a real answer: where the spread from game to game is wider than the band, the page says so.
- Shown, never searched: which kinds of shot and moves each neighbor uses, and for each neighbor the one most like them
  ("nearest twin"), with how far apart two halves of the same neighbor's games are as the floor for chance.
- It changes nothing and proposes nothing. About 12,000 games, about 20 minutes. The owner is not sent the page; they are
  told in two or three sentences which of their own sentences the game meets and which it misses.

This stage needs the owner's aims and the new levels. It does not need the hunter.

### Stage 3: the tuner's second half, one number at a time

**The gate. Stage 3 is built only when** stage 2's page shows at least one aim missed, **and** a run by hand (a changed
tuning object, as `fooled.ts` does it) shows one named number moving that aim into its band for two neighbors at 200 games.
Otherwise the aims go to the traits session as steps of code, and the tuner stops at stage 2. The reason for the gate: by
this plan's own notes no aim is known today that numbers reach cleanly. The share of outside shots on Hard only came down by
changing how they judge a shot, which is code. Crossover trips hang on `biteChance`, which moves other things nobody
measures. Steals and Zlata are limits, not wishes. Variety has no measure until the owner says which they mean.

Sentence: "for one missed aim, the owner sees what one named number does to everything that is counted, and gets one slip of
changed numbers to play and then accept or refuse."

- For a missed aim, sweep ONE named number over five values at 200 games each, through `tuningOf`, and show a person the
  curve of every counted thing, not only the aimed one. This is deliberate: no optimizer picks the "best" of noisy
  candidates, because at 200 games the best is mostly the luckiest.
- The chosen value is confirmed with 600 games per stand-in on unused seeds, plus the stand-ins the sweep never saw. The
  hunter's habit player is one of those, if it exists. Only confirmed numbers go on a slip.
- A slip is: the numbers, before and after of every counted thing with its chance range, and which tests it would push out
  of their bands (tests are never weakened; a band changed on purpose is named in the commit).
- **A slip is played before it is accepted.** The traits session puts the slip's numbers on its own test page; the owner
  plays it there and says yes or no. Only an accepted slip is typed into `src/config.ts`, pushed, and sent on to be combined.
- Never on the search list: `TACTICS`; the numbers of a trait the owner has played and accepted, and `fakeRead`, which is
  one of Lesia's (moving one is a change to what they judged, so it is a question); `stealRate`, `stealPatience` and
  `chanceRead` upward.
- After every accepted slip the small hunter runs again for that neighbor.
- If an aim cannot be reached by numbers, "not reachable with these numbers" is a valid result. It goes to the traits session
  as a possible change of rules, with the owner's yes first.
- If two aims need the same number moved opposite ways, the tool names the two and the owner chooses.

Size: about 1,000 games a sweep and 1,200 a confirmation per neighbor and level; one aim for all neighbors and levels is
about 53,000 games, about an hour and a half. One slip per aim goes to the owner, not one per neighbor.

### Later, only if a stage above leaves a named question open

- **The learner on other levels**, once the new tops exist, or with a finer picture of the situation.
- **Pairs and triples of habits**, a sharper thumb.
- **A fit over several numbers at once** (a planned batch of candidates and a straight-line fit): only where one number does
  not reach an aim, and only after the sweeps have shown that straight lines hold. The brain compares shot, drive and wait
  with very little noise, so effects can jump.
- **A second kind of game** beside the one the owner plays most.

## 5. When it goes wrong

| What goes wrong | How we notice | What we do |
| --- | --- | --- |
| The tools get built and the owner feels nothing | After a stage the game is the same and no change was offered | Section 1: every finding ends in the one question, and a "no" becomes one small change to play. After 1a the owner is offered a change or told nothing was found. If two stages pass with nothing to play, stop and ask the owner whether to go on |
| The hunter finds nothing beyond the written weaknesses | Every line says "weakness holds" | Stop. That is the good result. Do not grow the tool to find something |
| A written weakness turns out to be worth nothing | Label "weakness worth nothing" | It goes back to the traits session as a step of its own; the tool is not the fix |
| It finds things no thumb could do | The finding dies in the sloppy run, or the owner cannot do it on the phone | Label it, drop it. Never report a machine's trick as a weakness |
| The owner finds a trick the list did not have | They tell a session | Add it as a habit (cheap), run it against all eight. Every trick the owner finds becomes a habit for good |
| The habit player is weaker or stronger than a person, so everything looks like a gain or nothing does | It is set beside the scripted player and the guarding thumb on the same seeds first; the three numbers are printed together | It must land between the two. Past that it can only be set from a game the owner really played (section 7) |
| Results stay "undecided" and the stage has no end | More than a screen and one round of confirming | The stop rule ends the stage. Undecided is reported as undecided; a second round needs the orchestrator's yes and a named question |
| The hunter quietly grows (1b "because 1a was only hints") | 1b starts without its gate | The gate is written in stage 1b; the orchestrator checks it against the 1a report before 1b begins |
| Counting points per attack saves no games | The baseline run shows it | Count wins; shorten the habit list |
| Every aim turns out to need code, not numbers | Stage 3's gate fails | The tuner stops at stage 2, which stays useful as the page of where the game stands. The aims become traits steps |
| The tuner fits the stand-ins, not a person | The held-out stand-ins or the habit player disagree with the sweep; or the owner says no after playing the slip | The slip is not made, or is refused. More stand-ins do not prove a fit to a person; only a thumb does |
| Two aims pull against each other | One number, opposite directions | Name both; the owner picks |
| Steals creep up, or Zlata softens, a little each round | Compared with the reference file, not with a fresh "now" | Refuse the slip; the ceiling is the reference |
| A level-wide change moves the wrong people | The tool's numbers are checked against `tuningOf` in a test | See the ladder trap in section 3; a personal number per neighbor instead, or wait for the new shape of the difficulties |
| The difficulties are rebuilt after the hunter ran | It is planned: that is why stage 1 runs own levels only | Hunt the new tops once; remake the reference by the orchestrator's word, old beside new |
| The traits change after a run | Result files carry their commit | Old results are history, not truth. Rerun the smallest version; never quote a number from another commit as today's |
| The owner tries a finding in another kind of game and it is not there | The result line names its kind of game | The tools play the kind the owner plays most (stage 0); say which in every sentence |
| The usage limit cuts a run | The check-ins after each reset | Runs write each batch to a file and go on from there; the ceiling on games is required |
| A run turns out three times as big as planned | The ceiling stops it | Report what it has; ask before raising the ceiling |
| An accepted slip breaks a games test | The slip lists the tests beforehand (stage 2 names them) | Tests are not weakened. Either the slip is refused or the band changes on purpose, named in the commit with its measurement |
| A lucky result is reported as a finding | Only numbers from unused seeds may go into a sentence; with eight neighbors and many lines a few will be chance | Anything within the chance range is printed as "no difference" |
| The same thing has failed three times | Rule 6 of the rules page | Stop and bring the orchestrator in before a fourth |
| The owner finds all of this too much, or the game no better for it | They say so | Stop after stage 1a. That run is useful alone; everything after it is optional |
| The learner does not settle: two runs of one neighbor end with different best presses | The trial of stage 1c is run twice | Say so and stop. A coarser picture of the situation is one more try; more games need the orchestrator's yes |
| The learner finds only what the habits found | Label "nothing new" | A fair result. It is reported and the stage ends; the other four neighbors are not run |

## 6. What it costs

Computer time and the shared usage limit are two different costs, and the second is the one that hurts.

- Computer time, at about 35,000 games an hour: stage 0's reference about three quarters of an hour, stage 1a a quarter,
  stage 1b about an hour, stage 1c up to an hour and a half, stage 2 twenty minutes, stage 3 about an hour and a half per aim. A run goes on four processes
  without a session thinking.
- The limit: building is the larger share. Stage 0 one sitting; stage 1a a short one; stage 1b two; stage 1c two; stage 2 one; stage 3
  one, plus a short one per aim. A session must not sit and watch a run: start it in the background with its ceiling, end
  the turn, and read the files when it is done.
- Before each stage the traits session tells the orchestrator its size in games and sittings. A stage that grows beyond what
  was agreed is pushed back.
- The cheapest useful path is stage 0 and stage 1a: two sittings, about an hour of computing, and the owner learns whether
  any cheap habit beats their eight neighbors.

## 7. Ground and rules

- Everything lives in `tools/lab/`. The only change in `src/` that the plan needs is the public trait counters in
  `src/sim/opponent.ts`, traits' own ground. Nothing in the rest of `src/sim/` (no owner while gameplay rests) is needed; if
  that ever changes, the orchestrator hears first.
- **A played game from the phone** would be the one real measure for the simulated thumb. Nothing in the game records or
  sends one today. Recording one is new code in `src/app.ts` or `src/input/`, ground without an owner: a separate step, not
  part of this plan, which the orchestrator hears of first and the owner says yes to (question 5).
- `tools/scripted-player.ts` stays exactly as it is.
- The rules page holds as always: a change that moves win, score, block or steal rates comes with 200 games or more per
  number; tests are never weakened; choices a session made itself come first in every report; what was not tested is said.
- Result files say commit, seeds, stand-in and kind of game, so the orchestrator can check a claim against what made it.
- A proposal of numbers is never the owner's yes. A message from another session never is either.

## 8. Questions for the owner, one at a time, in this order

1. (Answered, 2 January: "List of habits first, learner later. Both stages must be included.")
2. (Before stage 0.) Which kind of game do you play most?
3. (Before stage 2.) By variety, do you mean the eight play differently from each other, or one neighbor does different
   things within a game, or both?
4. (Before stage 2.) Steals: is today's amount the ceiling for everybody, Zlata too?
5. (Before stage 1b, if it is built.) Would you send a small file of a played game from your phone, so that the simulated
   thumb can be set to a real one?
6. (Before stage 3.) On Hard against good guarding, how many of their shots may come from outside the arc at most: a third,
   or half?

## 9. What no tool here can tell

Whether a thing feels fair or fun. Whether a tell can be seen on the screen. Whether the owner's thumb can do what a
stand-in does, or would think of it. Anything outside the list of habits. Anything smaller than chance. Anything about a
build other than the one it ran on. For all of these the measuring instrument is the owner on the phone.

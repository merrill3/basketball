# Handover of the gameplay ground

For whoever does traits and difficulties next. Written on 30 December by the gameplay session; the numbers are from that day's code.
`CLAUDE.md` says what the owner decided and `DECISIONS.md` why things are as they are. This page says where it breaks, how to measure, and
what is half done. Where it disagrees with the code, the code is right.

"The scripted player" is the stand-in for a person in whole games (`tools/scripted-player.ts`). It is always side 0, the neighbor side 1.

## Read this first

1. **Side 0 and side 1 live by the same rules.** The owner insists on it. An opponent presses the same buttons after its reaction time
   (`look()` in `src/sim/opponent.ts`). Something that only one side can do belongs into `src/input/` as help for a thumb, never into
   `src/sim/`.
2. **Strong stealing must not come back by accident.** Steals hang on more than `STEAL`: also on where the ball is in every bounce. See
   below.
3. **A win rate moves for reasons that have nothing to do with your change.** One more draw from a dice sequence gives other games from the
   same seed. A difference of 5 points in 200 games is nothing yet. See "How sure a number is".
4. **The scripted player is not the owner.** It uses no Guard and no help, never fakes, and does not learn. Every idea about guarding needs
   the simulated thumb (`tools/lab/defense.ts`), and in the end the owner's own.

## Where it breaks

### The rules, `src/sim/`

- **The order inside `Game.step`.** Side 0 acts before side 1. What one side may know about the other in this step is written down before
  both (`wentUp`, `hindered`). A new rule that looks at the other player inside `act()` favors one side unless it goes the same way.
- **`hands.ts` is rules, not only picture.** Where the ball is decides steals (`exposure`, `isShielded`) and blocks. A nicer dribble there
  is a change of the rules: measure steals. `looseFrom` in `flair.ts` says from where on it can be taken: `cover` moves that from
  `STEAL.exposedAt` (open) to `STEAL.guardedAt` (minded), a fancy dribble starts at its own `loose`, and the bodies of both count
  (`exposed`, `snatch`).
- **One big button, five meanings on defense** (`raiseHands`): a press while they hold or dribble is Guard, a press once they go up is a
  jump, shorter than `HANDS_UP.tap` is a jump, letting go as they go up or at a fake is a jump, letting go otherwise is nothing.
  `tests/hands-up.test.ts` holds them apart.
- **A jump at a fake cannot block** (`bit`), for `SHOT.fakeLasts` after the fake began, unless the real shot has been on its way for
  `SHOT.fakeEyes` by then. Shorten the time from a fake to the real shot anywhere, and right answers start to count as fooled. Defense
  practice waits 1.12 s for that reason.
- **`ROUND.defense.good` is measured, not chosen.** From 1.1 m away blocks go from -0.27 to 0.165 s, and the early end is set a little
  inside. After a change to the jump, the bend of the knees, the block or the shot, run `tools/lab/block-window.ts` and move it. The marks
  on the court read the same value (`src/render/court/row.ts`).
- **Dribbling practice is `src/sim/doll.ts`** and a few lines in `game.ts`. `Doll.count()` says what of the thumb counts, `play()` moves the
  dummy, `judge()` decides the try. "Good" and the event `fooled` have to stay the same thing: the dummy sets off 0.15 s after the push
  (`ROUND.dribbling.goes`) because at 0.2 s it must run fast enough to be fooled (`boughtBy`). Change `good`, `goes`, `gap` or anything in
  `FIRST_STEP`, and `tests/dribbling-round.test.ts` tells you whether the two still agree.
- **In Defense practice a try is counted long before the play ends.** The phase stays `live` until nobody can block the ball any more.
  Whatever is shown for a try must listen to the `tried` event and not to the phase.
- **Jump shots have no steps.** Timing, distance and defender each move the chance along a smooth curve, and then the real ball flies.
  "Perfect" is a word, not a promise. A bonus for perfect, or a limit where a chance jumps, undoes a decision of the owner. **Layups,
  floaters, reverses and hooks still have a step** at the edge of perfect (`offStep` and `perfectNerve` in `FINISH`, used in `shooting.ts`).
  The owner has not been asked about those.
- **Layups under the ring:** `stayInFront` keeps the body 0.6 m in front of it. Without it late layups hit the ring from below, and
  everybody who lives off layups gets weaker at once (Zlata by 18 points on Medium).
- **The fence and the feet are two values at the sides** (`court.ts`): `FENCE.x` is where a loose ball bounces off and where the fence is
  drawn, `FEET_X` is where people and a ball in the hand stop. They are the same number until the full court comes. See "Half done".

### The opponents, `src/sim/opponent.ts`

- **Three dice:** `rng` for nearly everything, `handsRng` for Guard, `stepRng` for first steps. Changing a habit that is there already gives
  other games from the same seed. Give a new one a sequence of its own, so that with its chance at 0 every game is the same as before. That
  is also the best test that it is really off.
- **It sees through `Sight` only.** `look()` returns a moment from `reaction` seconds ago, but `shotKind` and `faking` are newer by
  `shotEye`. A new thing to see goes into `Sight`. Reading `game` directly in `guard()` or `attack()` gives it eyes without delay.
- **The stick is smoothed** at the end of `update()` (`TACTICS.stickTime`). A direction set for one step does nothing.
- **Handing the hands down too soon is a jump.** `raise()` keeps them up for `HANDS_UP.tap + 0.04` because of that.
- **`learn()` hears events at once,** without the reaction time. That is meant for habits over many plays, not for an answer in the same
  play.

### Levels, `src/levels.ts` and `LADDER`

- Everybody is written down on one level (`OWN_LEVEL`), and the other two follow by a factor. So **one changed number in `OPPONENT` moves
  that person on all three levels.** Only `shotEye` has its own table by person and level (`LADDER.shotEye`): change both.
- **There is no place yet for "this person, on Hard only".** It would go at the end of `tuningOf`, or into a table like `LADDER.shotEye`.
- **A chance of exactly 0 or 1 stays 0 or 1 on every level.** Tymko's `fakeShare` is 0, so they never fake a shot on Hard either.
- **These do not change with the level at all:** handle, jumpDelay, showChance, spinChance, stepBackChance, hesitationChance, layupShare,
  tricks, postsUp, floaterChance, euroChance, reverseChance, fakesFrom, shoulderChance, strongSide, staysWithin, longShots. For the owner's
  idea "on Hard they punish with shots from outside" that is the first thing to look at. `tests/levels.test.ts` ("leave their favorites
  alone") keeps ten of them equal on purpose. `longShots`, `staysWithin` and `jumpDelay` are not among those.
- **Reaching for the ball** is three numbers: `stealRate` (how often they look for it), `stealPatience` (whether they then wait for a good
  moment) and `chanceRead` (whether they notice an open ball). Patience moves it the most, but the same test wants it to rise with the
  level. A miss costs balance, so somebody who reaches more can be easier to beat: measure wins as well as steals.
- The practice bot is in `OPPONENT` too, but not on the ladder. A harder one, which the owner wants later, needs its own way.

### The help for a thumb, `src/input/guarding.ts`

- The owner has judged its strength: first "fine", then "too strong". It is now at half of that sideways (`side.share` 0.4, was 0.8) and at
  two thirds straight back (`back.share` 0.47, was 0.7). Do not raise it without them.
- Cutting only the sideways part changed nothing for a thumb that just holds Guard. The way back carries that thumb.
- `side.believes` keeps crossovers worth something. Without it, a thumb on Guard tripped over them half as often.
- It changes nothing but the push. Sending you back by itself once you are beaten was tried and changed nothing.

## Measuring

Everything runs without a browser unless it says so. Times are for a computer with 4 cores.

| What you want to know | Command | Time |
| --- | --- | --- |
| Shot chances, and wins of everybody on every level | `npm run sim -- 500` | 6 min, all cores |
| What a neighbor does: shots by kind, fakes, blocks, steals, reaches | `npx tsx tools/lab/people.ts 100 zlata,ihor medium` | 15 s a person and level |
| Guarding with a simulated thumb | `npx tsx tools/lab/defense.ts 100 guard,rest lesia` | about 1 min |
| When letting go of Guard blocks | `npx tsx tools/lab/block-window.ts` | 5 s |
| Opponents who guard more or less often | `npx tsx tools/lab/rates.ts 0.5 200 ostap` | about 1 min |
| What a loose ball does when the side fences stand farther out | `npx tsx tools/lab/side-fence.ts 200 9.4,15.9 lesia,ihor` | about 1 min |
| Camera: what is hidden or cut off | `npx tsx tools/lab/camera-play.ts` and `camera-poses.ts` | seconds |
| A round of Defense practice by touch, with pictures | `npx vite --port 5199`, then `tools/lab/play-defense.cjs` | 1.5 min, browser |

All tests: `npx vitest run --shard=1/2` and `--shard=2/2` side by side, 4 minutes. Do not touch `src/` while they run.

**How to read them**

- `sim`: "scripted player wins". Lower means a harder neighbor. The table in the README comes from it and still fits within 5 points, except
  Zlata on Easy: 78% there, 83% now.
- `people.ts`: per game. Shares are of all shots by that neighbor.
- `defense.ts <games> <thumbs> [neighbor]`, one line of JSON each. Always Tymko on Easy, Lesia on Medium, Ostap on Hard. The thumbs: `guard`
  steers slowly and holds Guard, `rest` keeps the stick still while it holds Guard and steers like `guard` once it is beaten or too far
  away, `goodGuard` is exact and holds Guard, `slow` and `good` never use Guard, `slowNoHelp` has the help off as well. With the ball, all
  of them are the scripted player. `inFront` is the share of their time with the ball that you are between them and the hoop,
  `beatenPerPoss` how often they get past per attack, `trips` crossovers that put you off balance, `fakes` their shoulder fakes, `fooled`
  how often you went along with one, `how` what beat you, `after` how that ended, `press` what a press of the button met. `trips`, `fakes`
  and `fooled` are sums over all games. Values can be tried without touching the code: `SIDE=0.8 KEEP=0.7 npx tsx tools/lab/defense.ts ...` is the old,
  too strong help. The other names are at the end of the file.
- `rates.ts <chance> <games> <people>`: the chance that a neighbor puts the hands up, 0.25 in the game today. `win` is the scripted
  player's, `blk` and `stl` are the neighbor's per game.
- `camera-play.ts` and `camera-poses.ts` imitate 844 x 390 with the calm camera and look at live play only. They do not see the start of a
  game, nor 780 x 360, where the opponent is cut off.
- **Numbers from before 30 December are not comparable.** The thumbs used to jump on the ring turning white, which a game no longer shows;
  now they jump when somebody within 2.2 m goes up or fakes it (`RING=1` brings the ring back, for practice). And `beatenPerPoss` used to
  leave out attacks that began with a rebound or a steal, which made it a fifth to two thirds too high.
- **Trap: `scriptedMatch(seed, tuningOf(who, level))` without `BUILDS[who]`** plays with the practice bot's body, and nothing warns you.
- A changed number can be compared side by side by copying `src`, `tests` and `tools` into a folder outside the project and running both.

**How sure a number is.** For wins around 50% the uncertainty is about 7 points with 200 games, 4 with 500, 4 with 600. For the difference
between two runs it is about 1.4 times that. The project's rule is 200 games or more for every number.

**Where it stood on 30 December,** 300 games each, Easy, Medium and Hard:

| Thumb | wins | gets passed per attack | in front |
| --- | --- | --- | --- |
| steers slowly and holds Guard (`guard`) | 88, 54, 22% | 31, 37, 26% | 74, 67, 69% |
| only holds Guard (`rest`) | 84, 43, 27% | 35, 36, 27% | 69, 65, 67% |
| exact and holds Guard (`goodGuard`) | 100, 92, 62% | 13, 17, 15% | 84, 78, 78% |

## The exceptions in the season tests

`tests/support/season.ts` lets some neighbors be harder than their level, by the owner's word, until the difficulties step takes that out
again. The test judges 60 games, and 600 if those are outside. Measured on exactly those 600 games:

| Who | Least wins without the exception | With it | Now |
| --- | --- | --- | --- |
| Zlata on Easy | 78% | 68% | 83.5% |
| Zlata on Medium | 35% | 25% | 46.0% |
| Zlata on Hard | 10% | 0% | 29.3% |
| Ihor on Medium | 35% | 30% | 35.7% |

- **All four would pass today without the exception.** Ihor only just: 0.7 points is less than chance, and they were at 32.9% before the
  last dribble step. Taking Ihor's out means making Ihor a little easier on Medium first, for example a later or rarer jump, or fewer steps
  out to the shooter.
- Taking Zlata's out needs only the deletion. That they feel too strong to a person is another matter: the owner lost 31:43 on Hard, and
  Zlata made 17 of 21 layups. The scripted player does not show that.
- To undo: delete the entries in `HARDER` and run `games-easy`, `games-medium` and `games-hard`. If nobody is left, `HARDER` and `least` go
  too.
- **Hard is also wide at the top:** 78% in `tests/games-hard.test.ts`, where it was 62%. The easiest one on Hard is Tymko with 50%, so it
  can go back to 62.
- A band is changed because the owner decided how hard somebody should be, never to make a run green.

## What a successor should know about the traits

- What works well as a trait is a number in `OPPONENT` or `BUILDS` that already exists. `people.ts` before and after shows whether anybody
  could see it.
- **Many moves hardly happen.** In 100 games a neighbor's crossover almost never puts the scripted player off balance, floaters and reverses
  are 0 to 3% of the shots, euro steps nearly none. A higher chance alone does nothing there. One reader set Lesia's `euroChance` to 1: in
  150 games there was room for 30, and only 5 came out. `useFinish` in `opponent.ts` gives up after `TACTICS.finishTime`; start by finding
  out why.
- Vasyl lives off shot fakes (2.6 a game on Medium, everybody else at most 1), Marko off dunks (60% of the shots), Ihor off blocks (3.1 a
  game) and shots from outside, Zlata off layups and steals.
- The strengths on the cards are tested on every level: Ihor blocks the most, Ostap comes second, Zlata steals the most. A new specialty
  needs the same kind of test: `leads` in `tests/support/season.ts` knows blocks and steals only, so anything else has to be counted there
  first. The cards are `PEOPLE` in `src/people.ts`, 21 letters at most. By `CLAUDE.md` the cards and the people's values are the characters
  session's ground.
- A strong side for Vasyl was tried as a weakness and is none: whoever waits there wins no more often.
- On Hard two thirds of Ihor's shots come from outside, and over 40% of Lesia's. Teaching everybody the true chances brought the share to
  20%, and then the scripted player won only 18%.

## Half done

- **Halyna's back to the basket** is built, tested (`tests/back-to-basket.test.ts`) and off. `posts: true` in `BUILDS` and `postsUp` above 0
  in `OPPONENT` turn it on. Open: how often they may fall. A defender who tries for it gets about five falls a game. The hook has no name in
  `src/render/shot-note.ts` yet.
- **The fence for the full court,** ready for Yard: `COURT.sideMargin` in `config.ts`, 1.9 today, 8.4 for a fence at 15.9 m. Players keep
  today's limit, also with the ball in the hand. Measured with 200 games a number, wins, balls out of bounds, rebounds and length stay the
  same: only 1 ball in 8 games against Ihor gets past 9.4 m at all, 1 in 30 against Ostap, 1 in 200 against Lesia. Not built: the people at
  the sides as something a ball bounces off. `hitBody` in `ball.ts` does that for the players already and only needs to know where they sit.
- **The ball through the near leg** after a Cross on the run. The way of the ball is `WAYS.front` in `hands.ts` (`middle` 0.38, `bend` 2).
  To try: 0.46 with bend 4 and 8. Only if steals stay the same.
- **Dribbling, third step:** a better fake stop, and a second Cross that may come sooner. Only when the owner asks for it.
- **The words on the buttons change often,** many for less than 0.3 s. No plan yet.
- **Pausing in the air** lets go of the ball on resume, and in practice that counts as a try.
- **A calmer camera** when the ball changes hands is parked by the owner. At the start of a game on 780 x 360 the opponent is cut off at the
  top.
- **To watch:** in a game nothing on the screen calls for the jump any more except the word on the button. If the owner cannot find the
  block again, that is the first place to look. The white ring stays in practice for good, in every try, also after the closing circle is
  gone. They said so: a harder practice bot does not take it out.

## Said by the owner, for the difficulties

These are in `NEXT.md` too. Practice stays easy for beginners, "We'll counteract it with harder bot difficulties later". On harder levels
everybody punishes bad guarding from outside the arc and guards your shots from there well, but Hard must not turn into shooting from
outside only. Easy bots that lose their dribble because the ball gets away from the hand: "a useful idea". Perhaps more than three levels.
Nobody has to be the hardest.

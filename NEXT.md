# What comes next

One step at a time, with a version to play after each.

1. **More neighbors**: their looks, body and motion. Zlata, Marko, Vasyl, Ihor and Halyna are there: eight people, and the title screen is full. An idea that would make a strong side matter:
   the ball is easier to reach in the other hand, so that it pays to send somebody there.
   Playing as any of them comes later.
2. **How everybody plays**: habits, specialties, weaknesses, for all of them in one step. Halyna's back-down and hook are built, tested (`tests/back-to-basket.test.ts`) and switched off (`posts` in `BUILDS`). When the hook comes back, it needs its name in `src/render/shot-note.ts`.
3. **Difficulties**, after that. Ihor and Ostap are the hardest on Hard so far, and nobody has to be the hardest.
4. **Sound**, later. Perhaps other kinds of games than one on one.

## Open steps of the sessions

**Going live, by the owner's word (30 December):** when the sessions have finished the work they have in hand, the
combined version goes live, and edits come afterward. No rush: a clean combination without bugs matters more than
the day. **Live since 30 December:** main is at 61e7868 (frozen game code 8505d9c), published with all tests green. Nobody
has seen the live address itself yet; the owner looks on their phone.

**The owner's plan after the release (30 December), being worked out with them:** (1) small: every word during a
game is chalk on the floor, and the worded warning to take the ball out after a rebound goes; (2) bigger: the
background, since the court floor is plain and sky and buildings are drab; a session at high effort, with planning
first; (3) then character traits and difficulties, and the empty boxes of the hopscotch filled. Side by side only
where it costs nothing but usage. Already agreed before and to be fitted in: practice (Shooting first), the full
court lying across, the leg that makes way for the ball, celebrations with the ball. The shoulder fake is combined.
Also due: the audit on the owner's real phone.

**Blender: dropped by the owner (30 December),** after outside advice said it only pays with a person shaping bodies
by hand at a computer. Their wish behind it stands: characters that look more like real people (faces, bodies, skin, clothes;
not the motion this time), at a higher resolution. Ideas for
that, none decided: a pose sheet (a tool that shows any moment of the real game from four sides, so that sessions
see what they change); a look at how sharp the game is drawn on the owner's phone, in the phone audit.

- **Gameplay, before the next version goes live:** more room in the guarding help (built, waits for the owner's
  verdict), then dribbling with the characters session: wrists, weight shifts, fakes, quick and skilled dribbles.
- **Parked by the owner:** a calmer camera when the ball changes hands; building practice in three parts (below).
- **After going live, by the owner's word:** a way back into the play after being beaten on defense (gameplay).
- **Shot chances (gameplay):** built and combined. Smooth curves for timing, distance and defender; open and exactly
  at the top 77 / 67 / 43 % from 3 / 4.5 / 7 m. Waits for the owner to feel it. Games run a little longer (to 11: 2.5
  minutes in the middle, to 50: 6.0), Easy is unchanged at 90 % won. Still to measure: the README's win table.
- **Dribbling (gameplay with characters), three steps:** (1) lower and quicker with a defender close: built and
  combined. Leftovers, looks only: in some spins the palm is over 20 cm from the ball for a few frames, and one
  spin direction has the ball near a leg. On Easy, Zlata takes the ball a little more often from somebody who stands
  still (60 -> 66 %). (2) built (b0add62 on claude/gameplay), waits on its branch until the release is out; combined and checked then. First step, shoulder fake by Cross, crossover out of it; a fake
  stop, and a second Cross that may come sooner.
- **After going live:** one new session for everybody's unique points, then difficulties; and the audit on a real phone.
- **Zlata and Lesia have new bodies and faces, combined (bodies 693dc37 with characters c9c9a38):** a woman's trunk
  of its own, Zlata's leg bones 3 cm longer and the trunk that much shorter (rules untouched). The other eight are
  bit for bit as before. The outline behind others is heavier (about 2,000 against 1,400 triangles), not lowered
  yet. Known rough: a crease under a raised arm; the shading on Lesia's jersey draws the chest as two points on the
  neighbor's page. Waits for the owner's verdict. Then: the plan for the men. The owner: "short will be the most
  muscular", which bodies reads as Marko and is asking about; not decided until they answer.
- **Bodies (its own session since 30 December):** the people should look more like real people. Its look at all ten
  is done: one trunk for everybody (a tube from armpit to hem; Lesia was taken for a young man), arms hung beside the
  trunk with a notch at the shoulder, one face for everybody, hair like a swimming cap, shorts like a box, shirts
  like sheet metal. In play a body is about 90 px tall and a head 13, so there the outline counts; faces count on the
  neighbor's page. A body has about 20,000 triangles against a test limit of 22,000: better faces are paid for by
  simpler shoes, shorts and shirts. It built a viewer for any body from four sides (tools/lab/bodies.cjs), free for
  all sessions. Next: three versions of Zlata for the owner. Later, once the owner has said who they are: the looks
  of three new neighbors for the empty hopscotch boxes.
- **Being fooled has no picture (find by characters):** a crossover on the beat or a believed first step only makes
  the defender's legs slower; nothing shows that it worked. Matters for real Dribbling practice; characters gave look
  an idea for the mannequin. The owner has not chosen it.
- Handovers written: tools/lab/HANDOVER-look.md, HANDOVER-characters.md (with tools/lab/hands-and-legs.ts for hand to
  ball and ball in a leg for any person). HANDOVER-gameplay.md with four measuring scripts.
- **From gameplay's handover (30 December):** the full court's rules half is ready: COURT.sideMargin 1.9 -> 8.4
  moves the fence, feet keep their limit, wins move by half a point at most; left for piece 4: people at the sides
  stop a ball softly. The white ring stays in practice for good (the owner). Corrected numbers for the weaker
  guarding help, 300 games: a slow thumb that steers wins 88/54/22, one that only holds Guard 84/43/27; passed per
  attack 31/37/26 % (the earlier 37/50/43 were wrong). Win table, 500 games, Easy/Medium/Hard: Tymko 91/71/50,
  Vasyl 86/51/25, Marko 91/61/41, Lesia 87/51/40, Halyna 95/66/37, Zlata 83/47/29, Ihor 89/37/13, Ostap 95/46/16;
  the README says 78 for Zlata on Easy. The four exceptions in season.ts would pass without them today, Ihor on
  Medium only just; left in. For difficulties: layups, floaters, reverses and hooks still have a small step at the
  edge of "perfect" (the owner said "without steps"; only jump shots were changed). For traits: euro steps nearly
  never happen (5 of 30 chosen ones came out in 150 games).
- **New faces for the player, Marko and Ihor, combined (bodies c3f7bb8):** picked by the owner from three each
  (player friendly, Marko with a grin and a small chin beard, Ihor with a full red beard); new hair comes with the
  heads. Ihor is at 21,828 triangles of 22,000. In before the freeze. The owner has seen the drafts, not yet the
  finished faces in the game. Next question from bodies: finer eyes for Halyna, Vasyl, Tymko and Ostap.
- **Yard piece 1, the light, built but NOT combined (2b77f39 on its branch): for the release after.** The sun
  sinks from 17:00 to 22:00 with the score or the clock, then the lamp. Not judged by the owner. Beyond the
  sentence and for the owner to see: bluer green on today's court with whiter lines, a moon, thinner wire, fresher
  colors on walls and garages, darker pages. Cost: 175,878 triangles (170,419), 45 calls. When combined: line 23 of
  the rules page (light.ts is src/render/daylight/ then), and its finds: glowing towers and the moon pull the eye
  at night; the ball is hard to find in front of post and crowd. Not tested: whether moving light stutters on a
  phone.
- **FROZEN for the release (30 December): the game as of 3ce110b.** Dribbling practice combined (look 3ce110b with
  gameplay 8113dad and the doll's swing): 787 pass, 1 skipped, typecheck clean; one round played by script here,
  7 of 11, no page errors. Only mends of faults found in the frozen version go in until it is live. To do: the
  installed-app check by look, bodies' look at the round, then the owner's yes to the exact commit, here and in
  the characters session. Chosen without the owner in the round: the bot stands half a step to the side; camera
  1.5 m higher and 2 m back; words "Go right/left", "Cross", then "It fell for it", "Wait longer", "Late".
- **LIVE since 31 December 07:37 UTC: 49ed3d5** (the hoop mend alone, on cc7401b). The owner's "Yup! Talk to
  audit first though" in the characters session's chat; publishing run passed. Light, mist, town: in claude/audit
  only. The owner's phone is the check.
- **Named for a small release of its own: 49ed3d5** (characters' second check holds: 201 games with 0 uncounted
  baskets, 0 catches in the ring, 0 baskets from below; 200,000 throws from below equal the old code; rebounds
  and blocks at the rim look right). Characters asks the owner in its chat and moves main on their yes.
- **Yard's budget, counted:** at most 209,000 triangles in play for the whole yard; now 194,535; about 14,500 left
  for pieces 4, 5 and 6; the 17 small trees of the town cost more than its houses and are the first place to save.
- **The mend, second version: gameplay 49ed3d5 (on cc7401b; replaces 2a36fab, which counted a ball that came up
  from below and touched the ring: found by characters, 1 false point in 300 games).** The ball now remembers that
  it was over the ring. Orchestrator: full suite on 49ed3d5 alone 793 pass, 1 skipped. It carries a measuring
  tool (tools/lab/ring.ts) and one DECISIONS line besides the game. Blocks unchanged; a ball on the ring is
  nobody's until it rolls off (longest 1.7 s). Waits for characters' second check, then the owner.
- **The mend for the live fault: gameplay 2a36fab, directly on cc7401b, able to go live alone.** Checked by the
  orchestrator: full suite on 2a36fab 792 pass, 1 skipped; three of its five new tests fail on cc7401b. In the
  rules since the very first commit, both players. Before > after, 300 games each with Rebound pressed: baskets
  taken away Lesia 52 > 0, Ostap 65 > 0, Marko 32 > 0, Zlata 42 > 0; wins within chance; shots made up by about
  half a point. Chosen by gameplay: nobody takes a ball while any part of it is over the ring; nobody reaches
  through the net; an opponent's stick no longer goes past all the way (opponent.ts, test made stricter).
  Combined into claude/audit too. Not mended, to watch: short airballs fall through the side of the net from in
  front and can look like a basket.
- **FAULT IN THE LIVE VERSION, from the owner's phone (31 December):** "players can catch balls that have already
  gone through the rim, and the shot doesn't count." Gameplay mends it: a ball on its way down through the ring
  counts, and nobody can take it before it has. Wanted with it: a test that fails first, since when it has been
  so, and measurements if rates move. Then a small release of its own.
- **Finer eyes for Halyna, Vasyl, Tymko and Ostap, combined (bodies 66f9a31), NOT live:** 805 pass. With the
  owner's "If you have any creative tweaks you wanna make, that's great": Halyna a little blue on the lids,
  Vasyl one eye half shut, Tymko one brow raised, Ostap a scar through a brow; not yet seen by the owner. Halyna
  and Tymko sit at 21,870 and 21,844 triangles of 22,000. At phone size the eyes read; the four details only
  close up. To ask the owner: the blue on Halyna's lids, since they wanted Halyna's looks kept as they are.
- **Traits, direction chosen by the orchestrator on the owner's word ("I trust you to coordinate with the
  session", 1 January): Tells with Home spots mixed in.** Asked for in the plan: best-at / tell / weakness for all
  eight in one table; a tell is a lean, never a law, and rarer on Hard; no flag or word announces it; each with a
  count per game and what reading it gains; first the chooser's mend alone, then a better stand-in, then two or
  three neighbors per piece. The owner sees the plan before any trait is built and can still say no.
- **Traits session started (claude/traits), first finds, nothing built:** the people are more alike than their
  cards (everybody 12 to 66 % of shots from outside; floaters, euro steps and reverses 0 to 3 % for all; no
  crossover trips the stand-in). Why fancy finishes do not happen: in about 70 % of drives the stand-in is
  already beaten, and where a move is picked the rules mostly do not offer it (reverse 70 picked, 9 came out):
  the chooser in opponent.ts and the conditions in game.ts disagree. Pitch with the owner: Signature moves /
  Tells you can read / Home spots; its advice is Tells with Home spots mixed in.
- **1 January, the owner: Characters, Gameplay and Look rest ("Yup, let them rest"); a new session for traits,
  then difficulties, starts once its prompt is reviewed.** Bodies moves main from now on and needs the owner's yes
  in its own chat each time. The owner likes: self-play that tunes the hand-written opponent's numbers toward
  targets, and a learner that only hunts for what beats each neighbor; no trained network in the game. Their
  caveat: reward variation or a kind of behavior alongside winning.
- **Wish of the owner, 2 January, for when work starts again:** "can we set an option for winner ball/loser ball
  in settings?" Today the ball always goes to the one who was scored on (`endPlay(other(shooter), ...)` in
  `src/sim/game.ts`). Rules' ground plus a switch in Settings (look's ground). To weigh: with winner's ball a
  strong side can run a whole game to 5 without the other touching the ball, the neighbors' win rates move (200
  games per number), and whether it belongs in Settings or beside the kind of game on the neighbor's page.
- **FREEZE, 2 January.** The owner: "That's fine. Also, lets wrap up our workflow for now. Freeze, then release.
  We'll start again later". ("That's fine": the weaving side effect against Vasyl and Halyna.) All four sessions
  answered and rest after the release. IN the release: everything combined up to bodies 685cb6a, traits af836f0,
  yard 70cccc6 (light by the phone's hour, first colors, the town), gameplay's clock games at 2 and 3. NOT in it,
  kept on the branches and NOT to be merged as they are: bodies' tip 37be69f (half of the shot fake, a227a94);
  rules' half as `tools/lab/fake-rules.patch` (suite passes with it; bites, blocks and wins not measured; must go
  in together with bodies' half); yard's camera from the sky (built, still being mended, owner has not seen it).
  Handovers: `tools/lab/HANDOVER-bodies.md`, `-rules.md`, `-traits.md`, and `-yard.md` on yard's branch.
  New words of the owner for when work starts again: to rules, on shots behind the board: "Both, but mostly A"
  (A the jump shot from behind the glass, B the layup from under it), what should happen instead is open; to
  yard: "Uh id like it if the clouds at the start were ultra realistic in both shape and that we phase through
  the clouds instead of them making way." Unjudged by the owner and going out so: seven of eight reactions
  (bodies is least sure of Zlata's planted foot), the town, the three traits, the crossover step. The lag: yard
  measured live against this version: same calls, about 7 % more triangles, about 13 % more time in a software
  renderer, 32 KB more to load; "somewhat heavier, not a different class"; the town is built in portions during
  the first ten seconds on the title. The owner was asked to play the test page on the phone before the yes.
- **The crossover step, measured further (traits 2826dad, lab tools only, combined):** one crossover then a
  straight drive is no new hole (points an attack -0.04 to +0.03, wins within chance). Plain hard turns after a
  crossover: neighbors stay 0.1 to 0.34 m closer; a real side effect for a player who weaves a lot: against
  Vasyl wins 24 to 3 % on Medium and 20 to 4 on Hard, Halyna on Medium 30 to 11 (an extreme and weak stand-in).
  Hesitations: too few to say. Easy by person (Ostap 3 of 4) is with the owner as a question in the traits chat.
- **The owner, 2 January, on the order of the hunter: "After the difficulties".** Stage 0 and 1a before the
  difficulties; the habit player (1b) and the learner (1c) after the new tops. In the plan; Traits told.
- **Traits checked the plan against the code (2 January), and the plan is corrected:** fakes CAN be measured
  with a neighbor in the player's seat (its `tools/lab/fakes.ts`; Rules' tool of that name is `your-fakes.ts`
  since b46a01f, combined first so that the two do not clash); the crossover step changed three lines of section
  3; `tuningOf` moves more numbers than the page said. Its objection to the order (answered, see above): the new
  difficulties rewrite Medium too for six of eight, so 1a before the difficulties, 1b and the learner after the
  new tops. Traits adds the public counters for "the trait showed" with each remaining piece. Not measured:
  what being wise to crossovers does to plain hard turns and hesitations. Rules: the owner has a picture of both
  kinds of shot behind the board and one question; the fake's length is a first guess of 0.46 to 0.5 s with bodies.
- **One hand shoots (bodies 685cb6a), combined 2 January:** 857 pass, typecheck clean, test page updated. The
  owner to bodies: "Yup, lesia looks natural now." and "when shooting. Shouldn't one hand support the ball from the
  side, the other actually shoot it? I want one hand shoots like an actual basketball player. Not two handed
  ones". On the rules page. The helping hand lets go at 0.76 of the way to the top of the jump, the same for
  everybody; layups and dunks untouched; only the picture. One new test in `tests/figure.test.ts`. The other
  seven reactions are still unjudged. The shot fake will use the same hands.
- **Rules, measured, nothing changed (tools only, ce01468):** behind the glass there are two things. Jump shots
  from behind the board: neighbors 1 to 17 in 100 games, 3 of 698 went in, most right after a rebound, no rule
  stops them. Layups that take off under or just behind it: Tymko 1.0 / 2.4 / 2.2 a game, Marko up to 0.6, the
  others 0.2 or less; likely cause `driveIn` in `opponent.ts` (traits' ground), and mending it probably makes
  Tymko stronger. The fake: neighbors jump at 13 to 69 % of first fakes from 4.8 m, some never from outside the
  arc (Ihor, Marko on Easy); a shot after a fake is blocked less (Marko Medium 18 to 5 %); the slow thumb on
  Guard jumps at 72 to 79 % of Vasyl's fakes, and against Vasyl on Hard wins 29 % with their fakes and 42 %
  without; a fake costs only time; a tap close to the hoop is a layup, so no fake there; the picture lasts 0.38 s
  with flat feet. Its plan and one question are with the owner. Bodies draws the fake, Rules gives timing and the
  way of the ball.
- **Neighbors keep their feet on crossovers (traits af836f0), combined 2 January:** 854 pass, typecheck clean,
  test page updated. Owner's yes in the traits chat ("Sure, go for it"). A share of its own (`crossBite`, on the
  ladder 1 / 0.45 / 0.35) instead of moving `biteChance`, so spins, step backs and hesitations stay as they were;
  and they get wise to repeats (`TACTICS.cross`). Trips per crossover, all eight, Easy/Medium/Hard: one an attack
  38/13/6 %; crossing all the time 14/15/9 % for the first, 9/9/6 % for repeats (before: 21/34/22 and 29/30/19
  for four of them). Wins for thumb and scripted player within chance. Traits' own choice: a neighbor who was
  just crossed pushes to the side less, so a straight drive after one crossover may pay more: NOT measured, asked
  for. Easy differs by person from 7 % (Ihor) to 74 % (Ostap): to tell the owner. Tests changed on purpose in
  `tests/contact.test.ts` (400 tries; Marko must fall more than the calm four, no longer by 15 in 100; after
  three stumbles less than half as often instead of 12 in 100 less); new `tests/keeps-feet.test.ts`. Bodies was
  told the new counts are smaller. Traits' find: `tests/finish-choice.test.ts` asks for 35 % of reverse layups
  from about 15 tries; over 720 games it is about 30 %, so it passes by luck and may fail on an unrelated change.
  Rules checked point 2 on the screen: clock games count 2 and 3 in the combined version; How to play's "Every
  point lights a floor" gets mended with its first step; the neighbor's page never says what a basket counts (a
  question for the owner).
- **The owner, 2 January: "Game lags a bit rn btw."** Not known yet: the combined test page or the installed
  app, and when in a game. Since they last played, the combined page got the new town, the first colors, the
  reactions with planted feet, and yard's condition in `scene.ts` (sharpness is not lowered while the town grows).
  Asked of the owner: where. Asked of yard and bodies: what their last step costs per picture, and one thing to
  try that tells the parts apart. Nothing mended on a guess. Frame rates measured here say nothing about a phone.
  The owner's answer: the installed app. That is main 49ed3d5 of 31 December, unchanged since, so none of today's
  steps is the cause; yard and bodies were told. Asked next: new today, or from the start. The live version lowers
  its sharpness by itself when pictures come slower than 56 a second (`src/render/sharpness.ts`), and it draws at
  most 2 of the phone's 3 pixels. An idea, not planned: a small line on the pause page with the version, the
  pictures a second and the sharpness it settled on, so that the owner can tell a session facts instead of a feel.
  The owner, later the same day: "The lag has been there since the recent updates, idk. Dont address it for now,
  bring it up later." PARKED. The orchestrator brings it up before the next release: what went live with the last
  update is the place to look first, and the combined version adds a town and moving light on top.
- **The owner, 2 January: "List of habits first, learner later. Both stages must be included."** In the plan as
  stage 1c and on the rules page. And: "id like you to open a session on opus high ultracode to address these
  issues: 1. Players shoot form behind the backboard rn. Smhw it isn't counted as out of bounds. 2. I said I wanted
  timed modes to be 2/3 in scoring instead of 1/2. It wasn't addressed TT. 3. Realistic pump fake animations. It
  doesn't need its own button, pressing shoot shortly works already. Also, added to game mechanics if it hasn't
  been already, albeit checking in with the other sessions for possible error that could arise." The new session
  is **Rules**, branch `claude/rules`, on gameplay's ground while its list lasts. On point 2 the orchestrator
  checked: clock games count 2 and 3 in the combined version since 1 January (`GAMES` in `src/config.ts`, gameplay
  ab9e63e) but not in the live app, which is still 49ed3d5; the owner was told so. The picture of the fake is
  bodies' ground: the two settle who draws it.
- **The plan for the hunter and the tuner is written: `tools/lab/PLAN-hunter-and-tuner.md`** (owner: "lets plan
  exactly for this", with fallbacks, a vision and lots of context). Four designs, two checkers, then a pre-mortem
  and a fact check of the written page. Order: traits judged, stage 0 (one way to measure, reference numbers),
  stage 1 the hunter on each neighbor's own level (1a almost no new code; 1b the habit player only behind a gate),
  the difficulties by hand, the hunter on the new tops, stage 2 the tuner's page of where the game stands, stage
  3 one number at a time only behind its gate. The checkers' gravest points, all in the page: a finding must end
  in one question to the owner and a change to play; no aim is known today that numbers reach cleanly, so the
  tuner may stop at stage 2; a Medium ladder value moves nobody written at Medium; steals are held against a fixed
  reference, not a fresh "now". Open with the owner: a list of habits or a learner (question 1 of the page).
- **The owner to yard, 2 January, on the town: "Yea, add the camera coming down from the sky."** On the rules
  page. Yard's step: every game begins with the camera coming down from the sky onto the court, and a touch skips
  it; not practice, not the way back from a pause. It needs ground without an owner (`src/render/camera.ts`,
  `src/app.ts`, `CAMERA` in `src/config.ts`) and loads the part of the town behind the camera, so download and
  memory rise. The orchestrator asked: how long, and whether a rematch flies again (theirs to ask the owner); that
  the rules do not run before it lands; the buttons during the flight; numbers for download, memory and triangles.
- **The new town (yard 70cccc6, f983542), combined 2 January:** 851 pass, typecheck clean, test page updated.
  The old town is out of `claude/audit` with this. A long street up to a lit cinema, an old winding road, houses
  around yards, a greener near ground; seen by the orchestrator in a game at 13 h and 21.5 h. Yard's numbers: 47
  calls, 182,898 triangles in play (194,535 with the old town, limit 209,000), memory 35.39 MB (33.89), download
  424,430 bytes (408,858). Yard's own choices: the part behind the camera (`src/render/world/town/around.ts`) is
  not loaded by the game, because no page looks there; it exists for the sky map, its pictures and the tests. The
  right old block is two bays shorter. Outside its ground: one condition in `scene.ts` (sharpness is not lowered
  while the town grows behind the title, about two seconds). Not judged by the owner. Not tested: a real phone
  (flicker of small far windows, a hitch when a game starts before the town is whole).
  Yard's finds, none mended: in close contact the two players melt into one shape (bodies); at night the
  scoreboard's shadow on the back fence reads like a hole; at night the floor under the action is muddled (dark
  patch, two shadows, the ball's shadow); lit tower floors are the strongest color even at noon; the back arrow
  lies on a chalk drawing at the end of Defense practice; the Pause sign is weak on the pale morning sky; square
  pixels at the left edge of Settings held upright.
- **The owner, 2 January: "Lets build idea 2 and 3 after traits are finished."** On the rules page. Idea 2:
  self-play tunes the hand-written opponent's numbers toward aims the owner sets; idea 3: a learner that only
  hunts for what beats each neighbor, never in the game. The orchestrator's order, told to the owner: the hunter
  first (it checks the eight weaknesses that were just built and finds cheap tricks), then the tuner as the way
  the difficulties are set. Before either: traits proposes a size (games, hours, share of the weekly limit) and
  the owner names the aims, since "win rates by level are no goal for now" still stands. Their own point from
  the start: variety or a kind of behavior is rewarded beside winning.
- **Feet stay down (bodies b1b968b) and Lesia's hard stop (traits ffa17a4), combined 2 January:** 843 pass,
  typecheck clean, test page updated. Nobody has played either.
  Bodies: the big picture only for a stumble longer than 0.3 s; a mere catch takes head and chest along, steps and
  guard stay. Shoes slid per reaction, cm, before to after: Tymko 303 to 5, Lesia 159 to 5, Halyna 299 to 4, Zlata
  221 to 4, Ihor 307 to 5, Ostap 164 to 6, Marko 19 to 4, Vasyl 4 to 4. Reactions a game / of them large, against
  one who crosses over on every beat: 2.3 to 5.8 / 0 to 1.5. Zlata no longer slides (one foot far out, a hand
  down): that changes what the owner had said yes to, so it is theirs to judge. Tests in `tests/fooled.test.ts`
  changed (signatures filmed from a real trip; "something shows" 0.1 to 0.05 m). Bodies' finds: a guarding hand
  sweeps through a shooter's chest from about 0.7 m; a stumble still scrapes long streaks into the paint
  (`src/render/court/scuffs.ts`) although the shoes no longer slide.
  Traits: Lesia sprints into the left wing once a play, stops hard and mostly shoots (owner: "Sure, go for it").
  Thumb E/M/H 83/53/37 to 76/47/31, knowing it 90/57/44; the scripted player, who always runs at a shooter,
  88/47/44 to 97/79/55, a big move, to tell the owner. Piece 3 complete.
  Crossovers, measured, nothing built: 14 to 43 trips per 100 crossovers, Medium mostly worse than Easy, 3 to 9
  trips a game against one who crosses whenever it can. Proposal with the owner: they get wise to a second and
  third crossover; per level about 1 in 3 / 6 / 12; per person with the traits. The orchestrator asked: why
  Medium is worse than Easy; proof it can be done without `game.ts`; the player's own stumbling stays as it is.
  Traits' answers: a trip counts only within 0.4 s of the crossover; on Easy they see it after 0.33 s, too late
  to go along, on Medium just in time (Easy with quick eyes 81/66/75 trips per 100 instead of 25/34/31). With
  biteChance at 0 trips on Medium fall to 1/1/5 per 100: it can be done in `opponent.ts` and the people's values
  alone. Price to expect: the one who always crosses wins less (Marko 63 to 48, Ostap 55 to 32 with no bite at
  all, 60 games, rough). League on Medium with the new Lesia: Vasyl 65, Zlata 59, Tymko 59, Lesia 55 (was 60),
  Ostap 47, Ihor 41, Marko 38, Halyna 37. Waits for the owner's answer in the traits chat.
- **The first colors are back (yard 7adc43d), combined 2 January:** 839 pass, typecheck clean, test page updated.
  Olive court with brown patches on every page (the same at every hour) and in play (lit by the hour); the teal
  stays in `src/render/court/courts.ts`, not yet choosable. Seen by the orchestrator at noon and at 22 h: title
  and play. Yard's numbers: ball never below live (43.3 / 20.6 at worst against 38.9 / 18.1), the player from 8
  to 10 h and the opponent from 8 to 14 h a little below live (35.5 at worst against 41.4); no jump from page to
  play. Outside its ground: `scene.ts` (`light()`, `DIM`, the row page 0.54/0.26 to 0.7/0.2). Not judged by the
  owner yet. Open: the opponent against the olive ground around noon, to look at on the phone.
- **The owner to yard, 2 January:** "on the sky map, the area near the basketball court seems empty. I want the
  court to be somewhat in the middle although NOT dead center of the town, so expanding the town behind the
  court would be nice, albeit with the same modeling real life sky maps rule as before." On the rules page.
  Part of the town step; the houses behind the camera get a mesh that is not drawn in play. Yard's order:
  the first version's colors back first (paint mixed to look as it did under the new light; 0x66735c had become
  0x54807b), then the town, then it asks the owner about the court choice in Settings before the full court.
- **The owner, 2 January (their time), after a few seconds of play on the combined version:**
  "lesia's stop feels unnatural. Really people don't slide THAT much, plus it seems lesia is fooled too easily
  by basic crosses instead of maintaining guard. That prolly goes for the others too, although I havent tested
  it myself. Also, i want these two to be the basic color scheme, with the new ones as selectable added
  options. Otherwise go ahead with building the town." (two pictures of the live version: the opening picture
  and the title, olive ground with brown patches). Sent on: the sliding and how big a small catch shows to
  bodies; how often a plain crossover fools each neighbor, measured first, to traits (a step of the
  difficulties: on Easy they bite, on Hard they keep their feet); the town's yes and the colors to yard. The
  colors are on the rules page: the first version's colors are the basic court, the new ones are choices. The
  orchestrator's reading, told to the owner: ground and court colors, not the light by the hour. The other seven
  reactions are still unjudged.
- **Marko and Ihor tuned (traits de5b300), combined, NOT live:** 838 pass in the orchestrator's full run (the
  session's own full run had one fail, its own new Ihor test, rewritten). Ihor stands 1 m too close out there
  and backs up facing the ball; Marko stops for a jump shot when somebody waits at the hoop. Ihor, guarding
  thumb, to 11, E/M/H: mixed 94/55/26, changing (outside made: drive; inside made: shoot) 95/76/41, only drives
  89/40/10, only shoots 94/49/22; the reader was changed AFTER it failed, so weigh that; reading where Ihor
  stands still gains nothing. Marko: does not know 70/54/50, knows 96/76/56; 4:00 Medium 37 and 82. OPEN: Marko
  on Easy 90 to 70 for who does not know it (three tries, stopped; left for the owner's play); the gap in 4:00.
  League (tools/lab/league.ts), Medium, 200 games a pair, mean wins: Vasyl 64, Lesia 60, Tymko 58, Zlata 58,
  Ostap 45, Marko 39, Ihor 39, Halyna 36; one circle: Halyna beats Ihor 60, Ihor beats Ostap 62, Ostap beats
  Halyna 62. Lesia still waits for the owner.
- **"What else would be useful" (owner, 1 January): five angles proposed, three checkers tried to knock each idea
  down; 40 ideas, 13 dropped. Nothing is decided or planned.** Kept by all three checkers:
  - The phone hands a played game back: a small file with every press, the version and the pictures per second,
    sent by the owner to a session, replayed here bounce for bounce. Carries about ten other ideas. First step,
    tiny: the version shown on the pause page (the word exists in tools/offline.ts and is shown nowhere).
  - "All numbers" says why: a bigger mark for early, a smaller for late, the sign Shooting practice teaches.
  - Remember every finished game (neighbor, level, kind of game, score), storing only. Cheap now, not repairable
    later; the difficulties have nowhere to keep "beaten on which level". Ask first: the log says on purpose
    "The level does not matter" (DECISIONS.md, README).
  - How to play: one sentence for the number in the middle of the scoreboard (the time to shoot, explained
    nowhere), together with the false "Every point lights a floor".
  - A first game a stranger can win: a phone that never played offers Lesia on Medium to 11; the lowest square
    (Tymko, Easy, to 5) instead. Thin proof (one clumsy script). Question behind it: is the game for others?
  - Tools: a second referee riding along in every test game (calls what cannot happen: a ball through the ring
    and no point); a fingerprint of the rules (48 games in 6 s, "no change seen" for picture-only steps); a
    first-day player among the stand-ins, for the Easy column only.
  Kept in a smaller form: who is at the sides depends on the hour (from the people there are, chosen at the
  start, with the full court); at match point the people who can get up do so; doors on the test page to a
  staged moment, one per question to the owner; a Rematch keeps what the neighbor just learned (inside the
  difficulties step); a soft tick of the phone in the last four seconds of a clock game.
  Dropped: check ball, a shot for the first ball, a game kept across a call (no loss ever reported), a judging
  round with ticks, the court wearing where you play, replays from All numbers, left-handed layout.
  The checkers' own point: the owner's finds from real games (frozen 0.7 s after a missed steal, the camera far
  out on the right wing, the ball on a head after a basket, the block out of Guard, button words under 0.3 s)
  and the owner's own ideas (a strong side; where perfect lies) come before all of these, and nearly everything
  a player would see lies on the ground of a resting session: it is one choice, to wake one for a short list.
- **Finds on the way, 1 January, none mended:** the game never draws finer than 2 dots per point
  (src/render/scene.ts applySize; the owner's phone has 3, so two thirds of its sharpness each way: likely part
  of the wish for "a higher resolution"; costs frames, to try on the phone). Rematch lies where Shoot and
  Rebound are, and a thumb still tapping after the last basket started a rematch twice before the results
  could be read. Tymko on Easy: six times in two and a half games called out of bounds within a second of a
  rebound (not looked into). The app always gives the first ball to the player, the measuring tools by turns:
  in a game to 5, 60 against 38 % (Lesia, Medium). The crowd's "close to eleven" is a fixed 9 points
  (src/audio/neighbors.ts), wrong for every other kind of game. The ring of stamina is full again before every
  play, so "tires soon" and "never tired" on the cards change little. A power layup let go under the ring can
  go up through it, drop back and count (1 in 250 games). The only alarm for steals in whole games is
  tests/games-ostap.test.ts: do not remove it as a duplicate. The eight paintings for beaten neighbors lie
  0.95 m outside the side lines, where the full court will be floor. Seven tools in tools/lab, thumb.ts among
  them, are outside the typecheck. Nothing listens for the phone taking the graphics away in the background.
  The yard's sound is fixed at dusk while the light follows the hour. "push" on a card, "Shoulder" in How to play.
- **Traits piece 3, Marko and Ihor, combined (traits 5a17954), NOT live and NOT for a release as it stands:**
  838 pass. Marko needs a run-up down the middle to dunk (still dunks without one too): run-ups 5.2/4.1/2.7 a
  game E/M/H; the guarding thumb's wins 90/69/49 to 73/50/45, and 92/78/57 for one who knows it (with the habit
  off, 69 either way). Easy moved most: the owner will feel it. In 4:00 on Medium: 43, and 89 for one who
  knows. Ihor comes out for baskets MADE from outside and goes back after one from inside: NOT a tell worth
  reading yet (Medium to 11, mixed/knows/only drives/only outside: 49/49/40/47); tuning left. Lesia open: the
  owner is asked (the feet, with the step back against an early jump). Test changed on purpose:
  goalkeeper.test.ts feeds made baskets instead of shots. New: tells.test.ts. A neighbor can sit in the
  player's seat today (playMatch takes two Opponents; same against same gives 51 to 55 % for that seat); a
  league of all 28 pairs is 2 to 3 minutes of computing.
- **Idea of the owner, 1 January, noted, not planned:** "the perfect timing differs based on location, what type
  of shoot it is, and maybe even whether there are defenders". Today: perfect is always the top of the jump; what
  differs by kind of shot is how wide the window is (jump shot 0.05 s, hook 0.06, floater 0.065, reverse 0.07,
  layup 0.085) and how long the jump takes; place and defender change the chance, not the moment. The
  orchestrator's view: by kind of shot and by the body (tired legs, a shot on the run) yes, since the body and
  the circle can show it; by place only through the jump; by defender no (a thumb cannot re-aim inside 0.05 s,
  and the circle would give the guarding away). Gameplay's ground; after traits and difficulties, since it
  moves every rate.
- **Clock games count 2 and 3 (owner, 1 January), combined (gameplay ab9e63e), NOT live.** 834 pass. It moves
  rates: the stand-in's wins on Medium, 200 games, before to after: Marko 1:00 56.5 to 49.5, 2:30 64 to 51.5,
  4:00 69 to 55; Ihor 40.5 to 33, 35.5 to 19, 26.5 to 17. The neighbors read what a basket is worth and now
  shoot less from outside (Marko 250 to 117 outside baskets in 200 games of 4:00, Ihor 676 to 439) and score
  more in all; the stand-in never adapts, so a person probably loses less. The other six not measured. Tests
  changed on purpose in rules.test.ts (what clock games count; a shot in the air in time; lit floors). Find,
  without an owner: How to play says "Every point lights a floor of your block" (src/ui/lessons.ts:398), false
  wherever a basket counts 2; "Baskets light the floors of your block" would be true everywhere.
- **Difficulties (step 2), the shape the owner agreed to as a direction on 1 January ("Yup, give that to the
  traits session"):** build each neighbor's top first (best honest self inside their character limits; the top
  may differ in hardness per neighbor: "Its okay if the hardest levels actual difficulty is different character
  to character"), then step down by taking away what a player can see (slower eyes, more mistakes, clearer tell,
  wider weakness, the ball getting away on the easiest). Measured three ways together: a league of the eight
  against each other (the owner's idea: "pit our best characters against each other"; for ranking and holes,
  never tuned toward), the guarding thumb and a reader, and the owner's phone. Number of levels: to ask.
- **Traits piece 2, a stand-in that guards (tools/lab/people.ts with "guard", a tool only), combined:** its wins
  E/M/H on 814aac8, 200 games: Tymko 87/63/43, Vasyl 78/53/29, Marko 90/69/49, Lesia 83/53/37, Halyna 95/72/49,
  Zlata 82/63/43, Ihor 94/48/25, Ostap 98/61/27. Against a guard everybody turns into an outside shooter (Vasyl
  30 to 49 % of shots, Lesia 38 to 48, Tymko 33 to 46, Zlata 28 to 40, Halyna 13 to 27, Ihor 50 to 60): the
  sameness the traits have to break, and it matters for "Hard must not be outside shots only". Marko's dunks fall
  from 58 to 35 %. Crossovers trip a thumb 0.9 to 2.5 times a game. The simulated thumb never fakes.
- **Traits piece 1, the chooser's mend, combined (traits 814aac8), NOT live:** on the owner's "Yup, start piece 1".
  Neighbors pick a floater, euro step or reverse only where the rules offer it; no chance raised, no values
  changed. Euro steps about 0.2 to 1 % of shots, floaters about +1 point. Stand-in's wins E/M/H before to after,
  200 games: Tymko 90/71/47 to 91/67/50, Vasyl 85/49/29 to 87/40/29 (Medium rechecked at 600: 50 to 47), Marko
  89/60/42 to 87/58/38, Lesia 89/50/43 to 88/47/44, Halyna 94/67/40 to 95/61/41, Zlata 81/51/28 to 81/46/24,
  Ihor 88/37/17 to 89/37/16, Ostap 96/49/17 to 95/47/17. Steals unchanged. 832 pass. Watch: Zlata a few points
  harder: rechecked at 600 games, Medium 47 to 46, Hard 30 to 26, within chance, Hard leans harder. The rules'
  conditions stand twice (game.ts and opponent.ts); a test now ties them (floors: floater 35 %, euro step 40 %,
  reverse 35 % of picks come out; the reverse floor rests on only 11 picks).
- **The combined town plan is with the owner as pictures (yard 627c293, drafts only, nothing in the game):** A as
  base, from B the old road and red roofs, from C houses bent around yards and the open meadow behind the hoop;
  each borrowed part numbered so it can be struck. C's second court with people left out, its own question later.
  6,858 triangles against 18,178. The ball against the night sky: as dark as the sky from about 22 to 3 h, but
  its color stands out nearly twice as strongly as in the live version; nothing changed, wait for the owner.
  Finds by yard, without an owner: a blank end wall at the right edge (yard, with piece 6); one single star in the
  middle of the night sky; the scoreboard can read like a clock ("0 11 0"); the left bar of the Pause sign
  vanishes against the house in the evening; from the left side the Cross button covers part of the player's
  head and the opponent turns half transparent.
- **Hands and heads in the other player during the reactions, mended (bodies 10490d5), combined, NOT live:** an
  arm goes around the other player and nobody leans in from closer than about 1 m, so up close every reaction is
  a little smaller. Pictures with contact, all eight, six games: 114 without reactions, 89 before, 48 now; in 14
  fresh games Lesia 30/19/7, Ihor 1/9/0, Vasyl 11/23/6. Signs BEFORE a move (bodies with traits): only what the
  body already does in the rules, so four or five neighbors, not all eight; none for Lesia and Zlata.
- **The other five show that they were fooled too, combined (bodies 5c9bcc2), NOT live:** on the owner's "Yup, go
  ahead with the other five". Picture only, nothing in src/sim. 829 pass. doll.test.ts "is the only one who does"
  now checks the player alone. Open: hands or head in the other player more often during the reaction (Lesia 8
  to 19 of 1,492 pictures, Ihor 9 to 18 of 954, Vasyl 2 to 9 of 2,145); Zlata's knee into the court is mended
  (4f74393, 18 to 0 of 1,588, with a test); Ihor is rarely caught, so rarely seen. The player's own figure shows nothing when fooled; not asked for.
- **Ostap, Zlata and Vasyl show that they were fooled, combined (bodies 7680764), NOT live:** picture only, no
  rules; nothing in src/sim. 819 pass. Test changed on purpose: doll.test.ts "is the only one who does" no longer
  asks it of Ostap. Known: Zlata's knee goes a little into the court in about 1 of 100 reaction pictures. The
  owner has not judged it yet. Not tested on a phone. The traits session's tells should build on these pictures.
- **The shadow picture takes a quarter of the memory, combined (yard 907f21c), NOT live:** pictures on the
  graphics chip 46.9 MB before, 34.9 MB now; 28 moments compared, not one color value differs. 805 pass. Not
  tested on a phone. A fresh reader on town layout A: best as a place, worst to play on, because the painted sun
  had the ball's color; the front is being changed. A find that is in today's game too: at night a ball in front
  of the sky is exactly as dark as the sky and stands out by color only; yard measures it.
- **The new town, the owner's pick (1 January): "Personally like A. Lets take parts from all three, tbo".** A is
  the long street up to a lit cinema; B an old winding road; C yards, with a second court. Yard makes one
  combined draft on A, each borrowed part named so it can be struck; builds after their yes. The three plans
  cost about 5,000 to 6,200 triangles (18,178 today) and about 11 MB less memory with the shadow saving.
- **The town is NOT judged good (owner, 1 January): "Rebuild the town around real streets and yards. Lets plan
  first, then build."** Seen from above it stands in rings around the court with hardly a street. Yard plans
  (a map from above, drafts from the court, nothing pushed), builds on the owner's yes, within today's 18,178
  triangles. The town now in claude/audit (b40ee08) gets replaced and should not go live as it is.
- **Yard piece 3, the town, combined (b40ee08), NOT live, not judged:** low houses with red roofs between and
  beside the towers, a hazy town on a hill with two chimneys behind. Beyond the sentence, for the owner: the
  towers stand 20 m farther back and look smaller; a school, a bus depot and a sports hall. Cost: about 190,000 to
  195,000 triangles in play (176,357), 47 or 48 calls. 804 pass with gameplay's mend in. Not tested: a phone,
  shimmer of small windows while the camera moves. Built before the mist was answered.
- **Yard piece 2 combined (88cb4a1), NOT live:** a game starts at the phone's hour; begun from 21:00 it ends at
  sunrise (6:00), the owner's B. 798 pass. Not judged: mist in the early morning, practice at the phone's hour.
  Open: the seam (20:59 ends at 1:59, 21:00 at 6:00). Not tested: a phone, a clock game begun late.
- **Yard piece 2, the phone's real hour, built (3292ca1), not judged, not combined.** A late player sees mostly
  night: put to the owner. With daylight: the Pause sign on the glass is weak on a pale morning sky (look mends
  it once piece 2 is combined); stick and small button by day not looked at; red jersey a little under the floor
  on bright mornings.
- **Yard piece 1, the light, combined (cd2b0f2), NOT live:** the owner judged it from a picture ("Looks good!",
  31 December), took nothing back, the moon stays. 791 pass. Still to hear: whether the moving light stutters on
  the phone in a one-minute game. Piece 2 (the phone's real hour) has begun.
- **LIVE since 31 December 00:17 UTC: cc7401b.** main moved by the characters session after the owner's "Yup!"
  typed in its chat (and in look's); the publishing run passed with its full tests. Nobody here can open the
  live address: the owner's phone is the check. The freeze is over; next into the combined version: Yard's piece
  1 (cd2b0f2), once judged.
- **The commit for the release is the one that holds this line** (cda899f from look plus NEXT.md): the one mend
  after the freeze moves the chalk words of Dribbling practice clear of the snake (chalk.ts only). Full suite on
  cda899f by look: 787 pass, 1 skipped; installed-app check passed twice (update with the app open, offline,
  Settings kept, two games with rematches, all three practice rounds); bodies found nothing breaking. Not
  checked: a real phone and thumb, smoothness, sound by ear, the real address, games from 20 points, the longer
  clocks, whole games against anybody but Lesia. For later: on an upright phone "Wait longer" loses its L at the
  edge after an early try to the left.
- **Freeze, by the owner's word (30 December, before going to sleep): "Lets automatically freeze it after
  dribbling practice ends."** When Dribbling practice is combined, the orchestrator names one commit, nothing more
  goes into it, full tests and the installed-app check run on it. Going live still needs the owner's yes to that
  exact version, here and in the session that moves main. Yard's pieces and the three faces go on beside it and
  are for the release after, unless finished and judged before the freeze.
- **The owner's plan for the sessions (30 December, no rush):** approach a freeze; after it Bodies and Yard go on,
  Characters, Gameplay and Look and interface are put down, and ONE new session does traits and then difficulties
  (one session, two steps: same files, same win-rate measurements). Before that: gameplay finishes and writes a
  handover (fragile spots, measuring tools, the Zlata and Ihor exceptions in tests/support/season.ts); characters'
  ground is shared out by the owner's yes (on the rules page): motion, skeleton, crowd and moving main to bodies,
  the people at the sides to yard, who the people are to the new session; look's loose ends are named (real Dribbling practice, three empty hopscotch boxes, chalk
  readable on the painted court).
- **Yard (its own session since 30 December):** looked, and showed the owner three yards as pictures with a playable
  rough try of each; waits for the pick. Nothing committed. Main cause of the drab look: the sun sets behind the
  houses, so everything shows its dark side, and 98 % of the picture lies between brown and olive.
  Last Sun (its recommendation): the sun goes down as the score goes up, ending at night under the lamp; about
  +10 % cost. Leftover Paint: a clear day, each point paints a floor of a tower; about +8 %. Sky on the Ground: after
  the storm, the wet court mirrors the sky and dries; twice the cost. A town comes into each. It leads the full
  court. **The owner picked a mix: Leftover Paint for the court, Last Sun for everything around, and the blank
  sides between court and town filled.** Next: its plan in pieces with pictures, before anything is built.
  **Its plan (30 December, page "Yard plan" with the owner), seven pieces in order:** 1 light (sun from behind the
  player, lamp takes over; mends the dots on skin), 2 your hour (the game starts at the phone's time), 3 town,
  4 full court, 5 Leftover Paint, 6 sides (one thing per neighbor), 7 court choice in Settings (Leftover Paint, new
  green rubber, worn green, after the rain). Cost of the whole against today: draw calls 46 -> 46, triangles 174,000
  -> 221,000, drawing time a fifth more; after the rain about twice and only if it runs on the owner's phone.
  Open with the owner: does the light stand still at the real hour, or start there and move on with the score.
  It needs: a fence value (gameplay), stances at the sides and lighter clothes for the crowd (characters), a place
  for the court choice (look). Finds: the left house has a blank end wall; the moon sits close to the red tower; old
  chalk and a chipped backboard look odd on a new rubber court.
  Its floor for every hour and court: nothing reads worse than in today's game, measured by
  tools/lab/yard/readable.cjs. Weakest hour against today (words / lines / ring / circle / ball): today 2.2 / 2.6 /
  1.7 / 3.1 / 39; Leftover Paint 2.1 / 2.1 / 1.8 / 3.4 / 48; new green 2.1 / 2.8 / 1.8 / 3.5 / 48; worn green 2.1 /
  2.2 / 1.8 / 3.6 / 43; after the rain 1.8 / 1.8 / 1.7 / 2.8 / 38, which fails the floor by day. Not met on the
  painted court: the worn lines; to bring up when the owner judges piece 5. Fault found and mended in the try:
  skin away from the lamp went blue-gray at night, Marko's face nearly black. All three halves from the resting
  sessions are in; open until piece 4: a loose ball that meets somebody at the side is stopped softly.
  Its tries sit on an old base and change, for the pictures only, things on others' ground (the crowd's
  clothes, three stances at the sides): those are asked of their owners when the pick is made.
- **Finds by the yard session's fresh readers.** Look, mended and combined (42e8d29): the end of a practice now says how
  many were in time and that big is early and small is late, with the court lines nearly gone; on the title the
  drawings on 7, 9 and 11 keep away from their numbers. NOT chosen by the owner, so nobody builds them: a colon for
  the clock on the scoreboard; court lines fading behind "Paused" and "Leave". The yellow frame is the mark for
  keyboards and does not show by touch. Bodies (after Marko's body; a dark shade with the ball's seams, shown to the owner
  first): the ball behind the player's back shows as an orange glow on the yellow shirt and was taken for a stain.
  Characters: the crowd is one dull brown
  band; from straight above the people at the side look as if they lie on the ground. Yard: the eleventh floor is in
  the picture only 18 % of the time; the dotted skin is the lamp's own shadow in light.ts, mended with its first
  light piece.
- **Practice Defense: built and combined (look cf0659d with gameplay 39ca37a).** The bot shoots eleven times, you hold
  Guard and let go as its feet leave; chalk at its feet says "Hold Guard", then "Let go", for the first tries. To
  The owner played it: letting go in time feels a bit too easy, but it stays for beginners; a harder practice bot
  comes later, with the difficulties.
- **The men (bodies), plan:** one man's body from real measures, tried on Marko (confirmed: Marko is the most muscular) in three builds for the owner to pick from; then
  Ostap and the player; then handsomer faces for the player, Marko, Ihor. A lighter outline is part of step one.
- **Full court lying across (the yard session leads), decided by the owner, after the release:** our half court is
  its middle, the ground runs on to both sides with a faded key and a hoop at each end, the side fences stand farther
  out. Lines that count, bounds, rules and camera stay. It touches gameplay (the fence is also the wall for ball and
  players: measured before and after, 200 games a number) and characters (crowd, benches, lamp, the neighbors' spots).
  The plan from the three sessions is there: look draws ground, hoops and fences first; gameplay gives the side fence
  its own value; characters give the people at the sides new stances. The people stay beside the game (the owner).
  Open between gameplay and look: players keep today's limit at the sides, and what a ball does that flies toward
  the people. Advice on the order: practice Shooting, then the full court; the owner has not been asked yet.
- **Practice (look and interface with gameplay):** Shooting is built and combined: eleven tries along a bow, the
  closing circle stays as the mark of each try, a chalk caterpillar at the end. Until Dribbling practice is
  built, its box opens the free game against the mannequin (the owner agreed; look 4ac42d7, combined); real Dribbling
  practice later replaces what the box opens.
  Then Defense, then Dribbling. Small: pausing in the air lets go of the ball on resume, and in a round that counts
  as a try.
- **Gameplay with look and interface:** practice in three parts, Shooting, Dribbling and Defense. The owner decided on
  the split and sees one plan with a picture before anyone builds.
- **Kinds of game, by the owner's word, and "up to change":** to 5, 11, 20, 30 or 50 points, or 1, 2.5 or 4
  minutes on the clock. To 5 and 11 a basket counts 1 and 2; to 20, 30 and 50 it counts 2 and 3. Clock games count
  2 and 3 since 1 January, by the owner's word. One list in `src/config.ts`, easy to change. Rules: gameplay. The choice
  on screen: look and interface, as part of the new settings.
- **Look and interface:** the hopscotch title and the first round are accepted by the owner ("the screens all stay").
  Combined and waiting for their verdict: no stamina bar (the ring empties toward both sides, red when out of
  breath), a new app icon and loading picture, the level under Rematch. Kept by the owner: "All numbers" as a court with a mark per shot.
- **Characters:** the practice bot is a pale mannequin now; combined, waits for the owner's verdict.

## To come back to

- The season test on Medium lets Zlata win more than the others (`tests/support/season.ts`), because the owner said a
  strong Zlata is fine for now. Take the exception out again in the step about difficulties.
- The season test on Hard allows up to .78 wins instead of .62 (`tests/games-hard.test.ts`), widened when Halyna's
  play style was switched off. Tighten it again in the step about difficulties.
- The win table in the README was measured before the fix for the shoved dunker and before the spin fix. Measure it
  again before the step about difficulties, not before.

- The season tests against Tymko can run past their 60 s limit when many tests run at once on few cores. Those are
  timeouts, not wrong results. Worth a look in the audit: slow tests that fail by the clock.

- For the step about difficulties, from the owner: on harder levels everybody punishes bad guarding with shots from
  outside the arc, and guards the owner's shots from outside the arc well. They are thinking about more than three
  levels for each person. On hard levels the game must not turn into shooting from outside the arc only; on easy
  levels it is fine if the owner wins that way. With softer shot timing a shot "does seem easy", so harder levels have to make up for it.
- For the step about difficulties: on Hard almost half of the opponents' shots come from outside the arc. Teaching
  them the true chances brought that to 20 %, but then the scripted player won only 18 %.
- For the step about difficulties, the owner's idea: "the ball being far from the hand is a useful idea for easy mode
  bots that lose their dribbles".
- When a spin or a fake stop starts with the ball near the floor, the ball jumps to the hand for about 0.1 s. In a
  layup right under the edge of the board the ball is held down and then pops up about 25 cm in one step (rare).
- The buttons change their word often: the small one about twice a second, the big one almost once, and many words
  last under 0.3 s (measured with the scripted player, not a thumb). Gameplay brings the owner a plan.
- Season tests: when a result is outside its band, the test plays on to 600 games and judges those (the owner said
  yes; gameplay builds it). Measured on 600 games each, the speed cap changes nobody's win rate by more than 1.5 points.
- For the audit: `games-lesia`, `games-ostap` and `games-tymko` replay opponents that the season files already cover.

- The scoreboard on the backboard: a ball just over the board passes through it. On an upright phone close to the
  hoop your score can be cut off at the edge, and a timing word and "Loose ball" can touch.

- Ostap's folded arms float a little above each other, seen from close up (characters).

- Once the owner has played the hopscotch title and kept it, the lit windows are no longer seen. Then unused, for the
  characters session to remove: the figures in `src/render/world/neighbors.ts`, `windowOf` in `world.ts`, the title
  part of `world/scoreboard.ts`, and `LOOKOUTS` as far as the title used it.

- At the start of a game on 780 x 360 the opponent is cut off at the top edge while the camera comes down (gameplay).

- With a defender 1.3 m away, the ball passes through the dribbler's own leg in about one case in seven during
  dribbles on the spot (worst Halyna, Ostap, Vasyl, Marko). The leg test only has the defender at 2.8 m, so it never
  saw it. Looks only. To be mended in the tight-dribble step, with the close defender added to the test.

- A game starts with empty ground and cut-off players while the camera comes down (camera, parked).
- For the audit on the phone: whether Android swaps the icon of an app that is already installed.

- **Celebrations with the ball: built and combined (characters feb387c).** After a win, half the time without the
  ball as before, half the time the winner fetches it: Zlata spins it on a finger (the owner's wish; ceed66d), Marko puts a foot on it, Vasyl
  sits on it, Halyna drives a lap with it as a wheel, Ihor kicks it over the fence, Ostap lifts it in one hand, the
  player, Tymko and Lesia throw it up. The owner has judged them: "Otherwise, looking good!"

- README win table measured on the release candidate (500 games a number): every level is harder than the one before
  for everybody. Ihor is clearly harder than the old table said: 35 % on Medium, 14 % on Hard. Ostap on Hard 18 %.
  For the difficulties step.
- The pause shows the frames per second in a corner: useful for the phone audit, odd for a player afterwards.

- Running to one side with the ball in the hand on the other side, the near leg passes through the ball for a few
  pictures (after a Cross with the stick held on: 201 of 288 clips). Old, and in the release. Looks only. Also: in about half
  of the crossovers the ball touches a leg, and in about 1 of 10 it goes through one for a frame or a few. Characters' half is built
  and combined: when running on, the near leg makes way (ball through a leg in 48 of 1152 staged clips, was 106). The
  Cross itself is unchanged (47 of 288 clips, 1 to 3 pictures long): it happens sooner than a foot can move. A number
  for gameplay, not hurried, since it may make steals easier: `front` in hands.ts with middle .46 and bend 8.

- In games on the clock the time left is small digits above the big shot clock, too small on a phone; the owner
  missed it altogether. They keep it as it is for now. Idea: in clock games the time left is the big number.

- **Blocking out of Guard is not understood (the owner could not block at all):** you block by letting go of Guard
  as they shoot. It works (5 of 6 by imitated touch), but the button says "Jump" for half a second under the thumb
  that holds it, and "Jump" reads as a press. A matter of telling: gameplay asks the owner about "Let go" shown
  where the thumb does not cover it; look and interface would build it. Practice Defense teaches the same thing.
- **Guarding help to the side: built and combined (gameplay 59f47b0).** While Guard is held the feet drift back
  between opponent and hoop, late like eyes, at up to 80 % of a run (70 was announced), and for 0.42 s after a
  crossover, spin or hesitation they go on the old way. Simulated slow thumb, 600 games: in front 73/68/69 ->
  77/72/72 %, wins 84/57/27 -> 88/61/26, steals unchanged; fooled 21/7/5 % less on Easy/Medium/Hard (the owner allows
  20). A thumb that only holds Guard: wins 69/38/25 -> 87/45/26. An exact thumb gains nothing. The owner after a few
  games: too strong. Now (gameplay 0b734bf, combined): sideways at half, straight back at two thirds; the button
  no longer lights up when they shoot. Simulated: a slow thumb that steers wins 89/51/26, one that only holds Guard
  83/43/24. The ring no longer
  turns white at a shot in a game either, only in practice (gameplay 60a673b, combined). To watch: whether the
  owner still finds the block in a game. To watch: Easy sits at the limit, and holding Guard without steering now wins Easy as
  often as steering.
- **The kind of game on the neighbor's page: built and combined (look 1df08d7).** A row of chalk boxes at the
  neighbor's feet, swiped or tapped; squares are points, circles are minutes. Settings is now a page of large boxes
  that are on or off: Sound, Guarding help, Rebound help (look b27a96d; off, the big button says Jump on a loose
  ball). The owner: "Swiping feels right". Not tried: how a game feels without rebound help.
- Find: the pale edge of the ground runs behind the lower part of the boxes on the Settings and Practice pages.
- Find by bodies: a dotted pattern on skin at grazing light, also on today's bodies; perhaps the shadow setting in
  light.ts (yard). Cause not confirmed.
- Bodies, a question that comes after Zlata is picked: the new faces have finer eyes, so Halyna, Vasyl and Tymko, who
  keep their looks, will look simpler beside the other five.

## Seen in real games and still open

- The owner against Zlata on Hard, live version, lost 31:43. Zlata made 17 of 21 layups, 3 of 3 from mid-range,
  1 of 2 outside, with 10 rebounds and 5 steals. The owner made 7 of 17 outside with 19 perfect releases, 6 rebounds,
  no steal, 1 block. Almost all of Zlata's points are layups: for the difficulties step, how to stop a drive.

- After a missed steal the body stands still for about 0.7 s, which can feel like a frozen game.
- The ball comes back by itself for the next play, and both players stand around for a moment after a basket.
- Up to 3.6 s pass between two plays without anything to do.
- The camera swings far out on the right wing.
- After a basket the ball can come down on a player's head.

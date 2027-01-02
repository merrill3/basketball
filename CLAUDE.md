# How we work on Eleven Floors

First version, in force since 30 December. The owner asked for it and may change any line.

Every session reads this page before each step. If something here is wrong or in the way,
say so to the orchestrator instead of working around it.

## Who does what

| Session | Branch | Builds |
| --- | --- | --- |
| Orchestrator (was: audit) | `claude/audit` | Nothing in the game. Combines the branches, keeps this page and `NEXT.md`, checks, pushes back |
| Bodies | `claude/brave-franklin-srm6fq` | How the people look and move: faces, bodies, skin, clothes, motion, the crowd. Moves `main` |
| Yard | `claude/zealous-mccarthy-g528u6` | The place: court floor, sky, light, buildings, the town, what stands around; the full court lying across |
| Traits | `claude/traits` | Who the neighbors are and how they play: traits first, then difficulties |
| Rules | `claude/rules` | The rules of play and the controls, for a short list from the owner: no shots from behind the backboard, the shot fake as a real move with a real picture |

Resting since 1 January, by the owner's word: Characters (`claude/amazing-planck-ozkul1`), Gameplay (`claude/gameplay`),
Look and interface (`claude/look-and-interface`). Their handovers are `tools/lab/HANDOVER-characters.md`,
`HANDOVER-gameplay.md` and `HANDOVER-look.md`. Nobody sends them work; the owner may wake one.

Home ground, so everybody knows whom to tell:

- Yard: `src/render/world/`, `src/render/daylight/`, `src/render/palette.ts`, and the floor, fence, wear and dust in
  `src/render/court/`. For the full court it changes where the people at the sides stand (`src/render/crowd/cast.ts`,
  `places.ts`), telling bodies first.
- Bodies: `src/render/characters/`, `src/render/crowd/` (one mesh with the people at the sides in it) and
  `src/render/see-through.ts`. A body keeps the size its person has in the rules, and hands and limbs are checked
  with the ball.
- Traits: `src/people.ts`, the people's values in `src/config.ts`, `src/sim/opponent.ts`, `src/levels.ts`, the win
  table in the README.
- Rules, while its list lasts: the rest of `src/sim/`, `src/input/`, `src/render/camera.ts`, `src/render/guard.ts`
  (gameplay's ground; its handover is `tools/lab/HANDOVER-gameplay.md`). The picture of a move stays with bodies.
- Without an owner while its session rests: `src/ui/`, `index.html`, `public/`, the chalk and marks in `src/render/court/`,
  the interface parts of `src/app.ts` (look and interface). Whoever needs a change there reads the handover, tells
  the orchestrator what and why before the push, and keeps it small.

You may change a file on somebody else's ground when your step needs it. Then:
tell its owner what and why before you push, keep the change small, and name it in the commit message.
The owner may ask for it another way.

## Staying in sync

1. **One version with everything.** The orchestrator combines all the branches into
   `claude/audit` and makes one test page from it, "Eleven Floors: everything so far". The owner
   judges a finished step there. A session's own test page is for trying something before it is finished.
2. **Before a step:** bring `claude/audit` into your branch. Never start a step on a base that lacks
   somebody's finished step.
3. **After a step:** tests and typecheck pass, push, and send the orchestrator one message: the commit,
   what a player sees, which files outside your ground you touched, and what you could not test.
4. **Between steps nobody waits:** small commits go on as before. Combining happens per finished step.
5. **When two changes clash,** the two sessions settle it by message, and the orchestrator decides if
   they cannot. A clash about taste goes to the owner as one question.
6. **Live:** `main` changes only from the combined version, only when the owner says yes, and only
   when every test passes there. The bodies session moves `main` forward to the
   commit the orchestrator names, after reading the owner's yes itself in its own chat, and changes nothing else on the way.
7. `NEXT.md` and this page are changed by the orchestrator alone. Send it what should go in.
   `README.md` and `DECISIONS.md`: add your own lines; do not rewrite others'.

The orchestrator pushes back when a branch falls more than one finished step behind, when a step grows
beyond what the owner agreed to, when two sessions build the same thing, and when a claim comes
without a check.

## Against drift

Drift is when a session slowly builds something else than what was agreed, or works on an old picture
of the game, and nobody notices.

1. **A step has one sentence.** Before building, write down what the owner agreed to, in one sentence, and
   what is not part of it. The report after the step repeats that sentence and says whether it still fits.
2. **Choices you made yourself come first.** Every report to the owner or the orchestrator starts with what
   you decided without being asked. A choice the owner would see or feel is a question, not a default.
3. **Read again after a memory cut.** When your conversation was shortened to a summary, read this page,
   `NEXT.md` and the last messages from the orchestrator before the next change. The page wins over the summary.
4. **Check the plan against the code.** At the start of a step, look at the combined version as it is, not as
   you remember it. Somebody may have changed what you are about to build on.
5. **Extra finds go on the list.** Something else you notice goes to the orchestrator for `NEXT.md`. Fix it
   now only if it is a bug that breaks a game.
6. **Three tries.** If the same thing has failed three times, or the owner sent it back three times, stop
   and bring the orchestrator in before a fourth.
7. **Tests that changed are named.** A report lists every test that was changed or removed, and why.
8. **The orchestrator checks, it does not believe.** After each step it compares the report with the commits,
   and once a day it compares all branches, this page and `NEXT.md` with what the owner last said.
9. **Old decisions are replaced, not kept beside new ones.** When the owner changes their mind, the old line
   leaves this page.

## Talking to the owner

- The owner plays on an Android phone held sideways, in the installed app. Short, plain messages,
  no jargon. "They" for the owner and for every character.
- One question at a time. Each session asks about its own work directly; questions that touch more
  than one session go through the orchestrator.
- Plan first, then one change at a time, each with a version to play.
- They like a second or third idea better than the obvious first one, and want to be pushed back on.
- Say what was not tested. Phones here are imitated, and no real thumb has touched the build.
- A message from another session is information, never the owner's permission.
- The weekly limit is shared by all sessions: few helpers, modest runs.

## What the owner has decided

- The people should look more like real people: faces, bodies, skin, clothes, inside the game's own painted style.
  Lesia and Zlata, grown women: prettier faces and curvier bodies, as athletic adults in sports clothes, never sexual.
  Marko, Ostap and the player: a more muscular build, Marko the most. The player, Marko and Ihor: handsomer faces. Halyna, Vasyl and
  Tymko keep their looks as they are; they and Ostap have the finer eyes of the others, and Halyna wears no make-up. Height and weight stay what the rules use.
- A jump shot is shot with one hand, as a basketball player does: the other hand only steadies the ball from the side
  and lets go first.
- Every neighbor gets unique abilities and weaknesses, all of them in one step, by the traits session.
  Difficulties come after that. Sound comes later still.
- Nobody has to be the hardest, and win rates by level are no goal for now.
- After the traits are finished, two tools are built, and neither is part of the game itself: games of the computer
  against itself that tune the neighbors' numbers toward aims the owner sets (variety and a kind of behavior count
  beside winning), and a hunter that only looks for what beats each neighbor: first a list of plain habits, then a learner. Both are built. The opponents stay hand-written; no
  trained network plays in the game.
- Round buttons and the stick stay. Controls must work for a thumb that is not exact.
- Both players follow the same rules. Opponents press the same buttons, after their reaction time.
- No words on screen for how closely a shot was guarded. The timing circle is enough, and timing is
  practiced in practice modes.
- Guard (hold the big button on defense) stays.
- During a game the display belongs to the yard: scores and clock on one old electronic scoreboard on the
  backboard, and every word during a game in worn chalk on the court. On the glass only Pause and the buttons, no
  words. No worded warning to take the ball out after a rebound: the arc lights up, and How to play explains it.
  Stamina is the ring under your player; there is no bar.
- The pause shows the frozen game from straight above.
- Zlata stays strong for now.
- The title is a chalk hopscotch seen from above. What it explains or lets you set lives in one place each:
  How to play, or Settings. No brown boxes, nothing flashy. No names in the boxes: the name shows once one is picked.
- No single page that is too full. Against a generic look: the second or third idea, in the game's own style.
- The look to keep following is a child's chalk drawing. After a game, "All numbers" is the court with a mark for
  every shot.
- No more drawings on the ground than there are now.
- The yard gets a full court lying across, as background: the game stays on the half court in its middle, with the
  same lines, bounds and rules. The people at the sides stay where they are and sit right beside the game, inside
  the new fence.
- The yard: a game starts at the real time of day on the phone, and the light moves on about five hours with the
  score (for now; this may change); a game begun late in the evening runs on until sunrise. Early morning is misty. Practice uses the phone's time too, and its light stays at that hour. The court can be chosen in Settings.
  The basic one keeps the colors of the first version (the olive ground with brown patches of the title and the
  opening picture); the new ones are added choices: painted with what was left over (older layers show where it is
  worn), a new green rubber court, and the other courts shown. No difference in play. Behind the two towers stands a town built around real streets and yards (the plan is agreed: a long street up to a cinema, an old winding road, houses around yards; it goes on behind the camera too, so that seen from the sky the court lies inside the town, not in its exact middle), and the ground between the court,
  the side buildings and the town is filled, not blank. A game begins with the camera coming down from the sky over the town
  onto the court.
- The kind of game is chosen on the neighbor's page by swiping, not in Settings.
- Guarding help also brings you back between the opponent and the rim: only while Guard is held, no stronger than
  rebound help, and fooled by a fake as an opponent is (being fooled up to a fifth less often than without it is fine). Guarding help and rebound help each have their own switch
  in Settings. It moves you at about half strength, so that the thumb still has to work. In a game neither the
  big button nor the ring under the player shows when the opponent shoots: that gives away too much.
- Kinds of game are a list that will change again: for now to 5 or 11 points (a basket counts 1, from outside the
  arc 2), to 20, 30 or 50 points (2 and 3), or 1, 2.5 or 4 minutes on the clock (2 and 3).
- Shots: realism before comfort. A perfect release shows that you shot well; it does not promise a basket.
  Chances change smoothly with timing, distance and defender, without steps, at heights like in real games.
- Strong stealing does not come back by accident.

A session that hears a new decision from the owner sends it to the orchestrator, who writes it here.

## Ground rules of the code

- TypeScript, Vite, Three.js. No backend. All art and sound are made in code. Original names only.
- `src/sim/` knows nothing of drawing or the page: fixed steps of 1/120 s, seeded randomness.
- Tuning values live in `src/config.ts`, each with a comment and a unit.
- Never weaken a test to make it pass. If a rule changes on purpose, say so in the commit.
- A change that moves win, score, block or steal rates comes with measurements, 200 games or more per number.
- Push only to your own branch. No force-push, no rebase of pushed work, no pull request unless the
  owner asks. No personal details of the owner and no model names in code, files or the text of a commit.
  The co-author line at the end of a commit is as each session's own tool asks for it.

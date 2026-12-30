# How we work on Eleven Floors

DRAFT, not yet approved by the owner. Until it is, nothing here binds anybody.

Every session reads this page before each step. If something here is wrong or in the way,
say so to the orchestrator instead of working around it.

## Who does what

| Session | Branch | Builds |
| --- | --- | --- |
| Orchestrator (was: audit) | `claude/audit` | Nothing in the game. Combines the branches, keeps this page and `NEXT.md`, checks, pushes back |
| Characters | `claude/amazing-planck-ozkul1` | The neighbors: looks, bodies, motion |
| Gameplay | `claude/gameplay` | Rules, movement, defense, opponent, camera, controls |
| Look and interface | `claude/look-and-interface` | Screens, display during play, court paint, menus |

Home ground, so everybody knows whom to tell:

- Gameplay: `src/sim/`, `src/input/`, `src/render/camera.ts`, `src/render/guard.ts`, rules and tactics in `src/config.ts`.
- Look and interface: `src/ui/`, `index.html`, `public/`, `src/render/court/`, the interface parts of `src/app.ts`.
- Characters: `src/people.ts`, the people's values in `src/config.ts`, `src/render/characters/`,
  `src/render/world/neighbors.ts` and `lookouts.ts`, the win table in the README.

You may change a file on somebody else's ground when your step needs it. Then:
tell its owner what and why before you push, keep the change small, and name it in the commit message.
The owner may ask for it another way.

## Staying in sync

1. **One version with everything.** The orchestrator combines all three branches into
   `claude/audit` and makes one test page from it. The owner judges only that page and the live game.
2. **Before a step:** bring `claude/audit` into your branch. Never start a step on a base that lacks
   somebody's finished step.
3. **After a step:** tests and typecheck pass, push, and send the orchestrator one message: the commit,
   what a player sees, which files outside your ground you touched, and what you could not test.
4. **Between steps nobody waits:** small commits go on as before. Combining happens per finished step.
5. **When two changes clash,** the two sessions settle it by message, and the orchestrator decides if
   they cannot. A clash about taste goes to the owner as one question.
6. **Live:** `main` changes only from the combined version, only when the owner says yes, and only
   when every test passes.
7. `NEXT.md` and this page are changed by the orchestrator alone. Send it what should go in.
   `README.md` and `DECISIONS.md`: add your own lines; do not rewrite others'.

The orchestrator pushes back when a branch falls more than one finished step behind, when a step grows
beyond what the owner agreed to, when two sessions build the same thing, and when a claim comes
without a check.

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

- Characters are looks, body and motion for now. Habits, specialties and weaknesses come later, for
  all of them in one step. Difficulties come after that. Sound comes later still.
- Nobody has to be the hardest, and win rates by level are no goal for now.
- Round buttons and the stick stay. Controls must work for a thumb that is not exact.
- Both players follow the same rules. Opponents press the same buttons, after their reaction time.
- No words on screen for how closely a shot was guarded. The timing circle is enough, and timing is
  practiced in practice modes.
- Guard (hold the big button on defense) stays.
- Strong stealing does not come back by accident.

A session that hears a new decision from the owner sends it to the orchestrator, who writes it here.

## Ground rules of the code

- TypeScript, Vite, Three.js. No backend. All art and sound are made in code. Original names only.
- `src/sim/` knows nothing of drawing or the page: fixed steps of 1/120 s, seeded randomness.
- Tuning values live in `src/config.ts`, each with a comment and a unit.
- Never weaken a test to make it pass. If a rule changes on purpose, say so in the commit.
- A change that moves win, score, block or steal rates comes with measurements, 200 games or more per number.
- Push only to your own branch. No force-push, no rebase of pushed work, no pull request unless the
  owner asks. No personal details of the owner and no model names in anything pushed.

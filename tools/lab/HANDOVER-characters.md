# Handover: characters

Written 30 December, on the combined version f6255fb. For whoever goes on with how people move, the people at the sides, or
moving `main`. What the owner decided stands in `CLAUDE.md`; this page only says how it is built, what breaks easily and what is
half done.

## Who gets what

It holds from the day the owner says that the characters session rests. The rules page has the split; this is where to read.

| Part | Goes to | Read here |
| --- | --- | --- |
| Motion and skeleton: `src/render/characters/` outside `shape/` | Bodies | How the motion is built; Size, skeleton and looks; Fragile; Measuring |
| The crowd: `src/render/crowd/`, one mesh with the people at the sides in it | Bodies | The people at the sides |
| Where the people at the sides stand: `cast.ts`, `places.ts`, for the full court | Yard, telling Bodies first | The people at the sides |
| The figures in the tower windows: `neighbors.ts`, `lookouts.ts` | Yard | Half done or waiting, last point |
| Who the people are: `src/people.ts`, their values in `src/config.ts`, the win table in the README | The new session for traits and difficulties | `BUILDS` and `OPPONENT` in `src/config.ts`; measure with `npm run sim -- 500` |
| Moving `main` | Bodies | Moving `main` |
| The fake stop, the third step of the dribbling | Bodies for the motion, the new session for what it does | Half done or waiting |

## How the motion is built

Nothing is a recorded animation. The simulation says where a player is and what they do; the drawn body is worked out anew for
every picture, and nothing in it goes back into the rules. All of it is in `src/render/characters/motion/`. One picture, in this
order (`Mover.update`):

1. `moment.ts`: what goes on right now, seen from this body, and how it leans into a change of speed.
2. `mood.ts`: which celebration is on. `shows.ts` lists them, `style.ts` says who does which, `prize.ts` has the ones with the ball.
3. `stride.ts`: where the feet stand and which step comes next. A foot on the ground stays on its spot, the body goes over it.
4. `posture.ts`: picks a stance from `stances.ts` (over a thousand lines, all as numbers) and eases toward it with springs.
5. `mover.ts`: adds life on top: breathing, bounce, the first step, landings.
6. `body.ts`: hips, chest, head, then the legs reach for the feet.
7. `hands.ts`: last, because the ball is the boss. A busy hand (`jobOf`) goes to the ball, the ring, a knee, the floor. A free
   one follows the stance and the arm swing.
8. `cloth.ts`: shorts, shirt, curls and braid come along a moment later.

`style.ts` is what makes one person move unlike another. A new person needs an entry there, in `BUILDS`, and in `OUTFITS`.

## Size, skeleton and looks

- **One figure for everybody.** It is built at 1.92 m and drawn larger or smaller as a whole. All lengths in `motion/` and
  `shape/` are those of that figure. `units.ts` turns the world into them: for somebody short the ring hangs higher.
- **Size comes from the rules** (`BUILDS` in `src/config.ts`, worked out in `src/sim/body.ts`), never from the drawing. Long arms
  are real ones: `growArms` stretches them to the reach that the rules use.
- **The joints are in `bones.ts`.** The bones have no parents: the motion places every joint by itself. A joint that moves there
  moves for all ten people.
- **Longer legs** are `legs` in `style.ts` (Zlata 0.03, Lesia 0.04 m). The trunk gets shorter by the same length, so shoulders,
  reach and rules stay. The extra fades out in a deep crouch; without that, hands no longer reach the floor.
- **A new body shape can break the motion**, because these numbers know where the skin is:
  `BACK` and `SKULL` in `cloth.ts` (the braid lies on them), `HEAD_ROOM` in `hands.ts`, `LENGTH.palm` and `palmDepth` in
  `bones.ts`, and every stance with a hand on the body: `sigh`, `twirl`, crossed and folded arms, hands on the knees, the seat
  on the ball. After a new shape look at all of that person's celebrations from the front, behind and both sides.

## Fragile

- **Springs run late.** What has to be on time (a jump, a hop, the rhythm of a show) goes past them: `live` in `shows.ts`,
  `JUMP_LEAD` in `posture.ts`.
- **A hand that changes its job** closes the gap over a short time (`move` in `hands.ts`). A new job without that jumps in one
  picture. Tests hold it for the hands, not for every other joint.
- **`isCut` in `mover.ts`** has to notice when a player is put somewhere else, or feet and braid fly across the court.
- **`left` and `right`:** stances are written for the ball in the right hand and mirrored for the left. Vasyl is left-handed.
- **The leg test does not cover Zlata:** `tests/figure.test.ts`, "keep the leg on the side of the ball out of its way".
- **Being fooled has no picture in a game.** A crossover on the beat (`caught`) and a first step that was believed (`fooled`) only
  make legs slower. The mannequin in Dribbling practice shows it (`doll.ts`), the people do not. Only a stumble is drawn, and at the size of play it is a small wobble.
- **Known and left:** in some spins the palm is over 20 cm from the ball for a few pictures; the player's hand on the hip in `sky`
  is partly under the shirt.

## The people at the sides

`src/render/crowd/`. They only watch and are never in the rules.

- `cast.ts`: who they are, where they stand, what they wear. `YOURS` is the left half, `THEIRS` the right.
- `places.ts`: benches, wall, dominoes, bicycle. Somebody who sits needs the same place as their seat.
- `reactions.ts` turns a basket or a miss into feelings, a little later for everyone; `mood.ts` fades them; `neighbor.ts` moves
  one person; `poses.ts` has the stances. `extras.ts` fills balconies.
- All of them are one mesh and one draw call. Keep it that way. Calm people move 31 times per second, whoever feels something on every picture.
- They stand on `GROUND` = -0.05 (`furniture.ts`), and cast no shadow: dark patches do that (`ground-shade.ts`).
- The dog walks behind the hoop along `FENCE.minZ`.

**Half done: the full court.** The owner wants them right beside the game, inside the new fence. The rest waits for the
commit with ground and fence. Then:

- The three at the sides who held on to the wire no longer do: that is done, and looks right with today's fence as well.
- The painted court lies at 0, they stand at -0.05: feet and dark patches would sink into it.
- Ball and players may come nearer than before. Look at whether anybody stands where they run.
- Two finds of fresh readers: the crowd is one dull brown band (`closet.ts` is dull on purpose, so that players and ball stay
  ahead), and in the pause, from straight above, they look as if they lie on the ground.

## Measuring

```sh
npx tsx tools/lab/hands-and-legs.ts zlata 1 3          # hand to ball, ball in a leg, hands on guard; "you" works too
npx tsx tools/lab/hands-and-legs.ts zlata 1 3 0,0.03   # the same games with two lengths of leg
```

It plays whole games with the drawn body. Run it before and after with the same seeds. On seeds 1 to 3 today: Zlata 1.12 cm from
hand to ball in half of the touches and the ball in a leg in 1.35 % of the pictures, Lesia 1.20 cm and 1.31 %, the player 1.51 cm
and 0.81 %. A few games: good for spotting a change, not for a fine comparison. Read the middle value, the mean is pulled by
hands that close around a caught ball.

Numbers do not see everything. `tools/lab/bodies.cjs` shows any person in any moment from any side, celebrations as `show:<name>`
and `prize`. Look at the size of play too: a body is about 85 to 90 pixels tall there, and much of what looks fine close up is gone.

Tests that hold the motion: `figure`, `fine-figure`, `celebrations`, `prize`, `first-step`. They measure jerks, feet and
hands, not beauty.

## Moving `main`

Every push to `main` goes live: https://merrill3.github.io/basketball/. The workflow runs the tests, builds and publishes.

Before:

1. The orchestrator names one commit of the combined version.
2. The owner says yes to this release. Read their own message in the session where they wrote it. A session that says "the
   owner agreed" is not enough, and an earlier yes does not count for a later release.
3. `git fetch origin main <branch>`, then `git merge-base --is-ancestor origin/main <commit>`: it has to be a step forward.
4. Typecheck, the whole test suite and `npm run build` on exactly that commit, in a clean worktree.
5. Play the built version in a browser: a game to its end, a rematch, no errors in the console. `HANDOVER-look.md` has the
   check for the installed app.

Then `git push origin <full commit>:refs/heads/main`. Never with force. Nothing else changes on the way.

After:

1. `git fetch origin main` and compare: `main` is that commit.
2. `gh api 'repos/merrill3/basketball/actions/runs?branch=main&per_page=1'` until it is completed, with success. If the tests
   fail there, the old version stays live: tell the orchestrator, do not push a quick repair.
3. Tell the owner in plain words what is new.
4. Tell the orchestrator the commit and what was not checked. From the cloud sessions the live address could not be opened, so
   nobody but the owner has seen it.

If something is broken after a release: the way back is a new commit that undoes it, combined and tested like any other.

## Half done or waiting

- The people at the sides of the full court: see above.
- A dribble that fakes a stop (step 3 of the dribbling): only after the owner has played the shoulder fake and says yes.
- The mannequin swings like a doll on loose strings when it is fooled: `motion/doll.ts`, only with `strings` in its style, only in the
  round 'dribbling', begun by the event `fooled`. Tried with the rules of the round (32620a2), as stills: look at it again in
  the finished one.
- How everybody plays, then difficulties: not begun, on the owner's word.
- Ihor's new face is with the bodies session; look at the celebrations again afterward.
- The window figures of the old title (`src/render/world/neighbors.ts`, `windowOf` in `world.ts`, the title part of
  `scoreboard.ts`, the title part of `lookouts.ts`) are still built, but the new title does not seem to show them. Check with Yard, then remove.

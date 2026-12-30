# What comes next

One step at a time, with a version to play after each.

1. **More neighbors**: their looks, body and motion. Zlata, Marko, Vasyl, Ihor and Halyna are there: eight people, and the title screen is full. An idea that would make a strong side matter:
   the ball is easier to reach in the other hand, so that it pays to send somebody there.
   Playing as any of them comes later.
2. **How everybody plays**: habits, specialties, weaknesses, for all of them in one step. Halyna's back-down and hook are built, tested (`tests/back-to-basket.test.ts`) and switched off (`posts` in `BUILDS`). When the hook comes back, it needs its name in `src/render/shot-note.ts`.
3. **Difficulties**, after that. Ihor and Ostap are the hardest on Hard so far, and nobody has to be the hardest.
4. **Sound**, later. Perhaps other kinds of games than one on one.

## Open steps of the sessions

- **Gameplay, before the next version goes live:** more room in the guarding help (built, waits for the owner's
  verdict), then dribbling with the characters session: wrists, weight shifts, fakes, quick and skilled dribbles.
- **Parked by the owner:** a calmer camera when the ball changes hands; practice in three parts (below).
- **After going live, by the owner's word:** a way back into the play after being beaten on defense (gameplay).
- **Shot chances (gameplay), chosen by the owner, built before dribbling:** a jump shot's chance follows smooth curves
  for timing, distance and defender, at realistic heights (open and exactly at the top about 77 / 66 / 45 % from
  3 / 4.5 / 7 m). "Perfect" grades the release and promises nothing. Not part of it: layups, floaters, hooks, shots on
  the run, tiredness. Not before it is in: going live, and measuring the README's win table again.
- **After going live:** one new session for everybody's unique points, then difficulties; and the audit on a real phone.
- **Gameplay with look and interface:** practice in three parts, Shooting, Dribbling and Defense. The owner decided on
  the split and sees one plan with a picture before anyone builds.
- **Kinds of game, by the owner's word, and "up to change":** to 5, 11, 20, 30 or 50 points, or 1, 2.5 or 4
  minutes on the clock. To 5 and 11 a basket counts 1 and 2; to 20, 30 and 50 it counts 2 and 3. Clock games count
  1 and 2 until the owner says otherwise. One list in `src/config.ts`, easy to change. Rules: gameplay. The choice
  on screen: look and interface, as part of the new settings.
- **Look and interface:** the hopscotch title, part 1, is built and waits for the owner's verdict. Next, by the owner's
  word: go through every page and moment as a player would and fix the five things that look most generic or too
  full. That includes How to play, Settings, the pause and the results. Not part of it: rules, characters, the camera
  during play, the buttons, practice itself, the title's boxes.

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

- The phone still remembers the old "scoring" value, which nobody reads any more (look and interface, with the
  settings). On a neighbor's page Ihor's raised hands may touch the top edge.

## Seen in real games and still open

- After a missed steal the body stands still for about 0.7 s, which can feel like a frozen game.
- The ball comes back by itself for the next play, and both players stand around for a moment after a basket.
- Up to 3.6 s pass between two plays without anything to do.
- The camera swings far out on the right wing.
- After a basket the ball can come down on a player's head.

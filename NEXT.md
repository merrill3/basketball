# What comes next

One step at a time, with a version to play after each.

1. **More neighbors**: their looks, body and motion. Zlata, Marko, Vasyl, Ihor and Halyna are there: eight people, and the title screen is full. An idea that would make a strong side matter:
   the ball is easier to reach in the other hand, so that it pays to send somebody there.
   Playing as any of them comes later.
2. **How everybody plays**: habits, specialties, weaknesses, for all of them in one step. Halyna's back-down and hook are built, tested (`tests/back-to-basket.test.ts`) and switched off (`posts` in `BUILDS`). When the hook comes back, it needs its name in `src/render/shot-note.ts`.
3. **Difficulties**, after that. Ihor and Ostap are the hardest on Hard so far, and nobody has to be the hardest.
4. **Sound**, later. Perhaps other kinds of games than one on one.

## Seen in real games and still open

- After a missed steal the body stands still for about 0.7 s, which can feel like a frozen game.
- The ball comes back by itself for the next play, and both players stand around for a moment after a basket.
- A new score rolls over the name below it.
- Up to 3.6 s pass between two plays without anything to do.
- The camera swings far out on the right wing.
- After a basket the ball can come down on a player's head.

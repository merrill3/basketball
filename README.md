# Eleven Floors

A 1-on-1 half-court basketball game for the browser. You play a neighbor on the
court between two eleven-floor housing blocks at dusk. Every point lights another
floor of your block, and the first block that is lit to the top wins.

TypeScript, Vite and Three.js. Characters, court and sounds are all made in code.
There is no backend and no account.

**Play it:** https://merrill3.github.io/basketball/ (every push to `main` updates it)

## Run it

You need Node 22.12 or a later 22, Node 24, or Node 26 and up.

```sh
npm install
npm run dev        # play at the address it prints, usually http://localhost:5173
```

`npm run build` writes a version to `dist/` that runs from any static web host.
`npm run preview` serves that build locally.

## Controls

### Keyboard

| Key | On offense | On defense |
| --- | --- | --- |
| W A S D | Move | Move |
| Shift | Sprint, drains stamina | Sprint, drains stamina |
| Space | Hold to jump, let go to shoot | Jump to block or rebound |
| Q | Crossover, beats a defender who leans the wrong way | |
| E | | Reach for the ball. A miss leaves you off balance |
| Esc | Pause | Pause |

### Phone or tablet

Hold it upright or sideways. The controls appear by themselves.

| Thumb | On offense | On defense |
| --- | --- | --- |
| Left, anywhere on the left half | Move. Past the ring you sprint | The same |
| Big button | **Shoot:** hold to jump, let go to shoot | **Jump** to block or rebound |
| Small button | **Cross:** crossover | **Steal:** reach for the ball. Dim while there is nothing to reach for |

The two bars below the other score pause the game. The pause screen also shows how
many pictures per second the game reaches on your device.

### On both

**Shooting:** let go at the very top of the jump. After a jump shot or a layup the
game shows whether you were early, perfect or late, and how closely you were guarded.

**Near the hoop:** a shot while moving toward the rim becomes a layup. Sprint at it
with some stamina left and it becomes a dunk, unless somebody stands in the way. Which
layup or dunk you get depends on how you arrive: your speed, and where the defender is.

**On defense:** stay between them and the hoop. The ring under you fills when a jump
from where you are would smother their shot. When they go up it turns white, and so
does the Jump button: that is the moment to jump. After a jump shot or a layup the game
says what was missing.

**Guarding help:** near the ball handler your push works from where they are, so you
run along with them instead of past them. A light push is enough to keep up, a run at them
ends at arm's length, and your direction bends by at most 35 degrees. With no push it does
nothing, and a hard push against their run switches it off for as long as you keep at it.
The opponent has nothing like it. The pause menu turns it off.

## Rules

- A basket from inside the arc is worth 1, from outside 2. First to 11, win by 2.
- After a basket the other player gets the ball at the top.
- After a defensive rebound or a steal, take the ball back past the arc before you
  score. A basket before that does not count and gives the ball away.
- 14 seconds to shoot. Out of bounds gives the ball to the other player.
- No fouls and no free throws.

Smaller choices, such as where a blocked ball goes, are listed in
[`DECISIONS.md`](DECISIONS.md).

## Tuning

Every speed, jump height, timing window and opponent setting is in
[`src/config.ts`](src/config.ts), with a comment and a unit. Save the file and the
dev server reloads the game with the new value.

After a change to shooting, defense or the opponent, check the balance:

```sh
npm run sim            # 200 games per difficulty and the shot table
npm run sim -- 1000    # more games, steadier numbers
```

With the values as they are, `npm run sim -- 400` says:

| Jump shots that go in (1200 per number) | 3 m | 4.5 m | 5.8 m | 7 m | 8.5 m |
| --- | --: | --: | --: | --: | --: |
| Perfect timing, open | 100% | 96% | 86% | 76% | 33% |
| 0.09 s early, open | 85% | 59% | 45% | 34% | 23% |
| 0.09 s late, open | 76% | 61% | 44% | 36% | 21% |
| 0.18 s early, open | 17% | 17% | 17% | 15% | 11% |
| 0.18 s late, open | 1% | 0% | 0% | 0% | 0% |
| Perfect timing, contested | 82% | 65% | 49% | 39% | 23% |
| Perfect timing, smothered | 49% | 36% | 25% | 21% | 15% |

The arc is 6.75 m from the hoop.

| Scripted player of fixed skill against | Wins | Average score | Minutes per game |
| --- | --: | --: | --: |
| Easy | 99% | 11.1 : 6.2 | 2.4 |
| Medium | 66% | 11.2 : 10.3 | 2.9 |
| Hard | 16% | 8.4 : 11.2 | 2.7 |

All 1200 games finished.

The opponent presses the same inputs as you, has the same speed, jump and shot,
and sees you only after its reaction time. Difficulty changes nothing else than how
quickly it notices, how well it decides and how exactly it times a shot.

## Tests

```sh
npm test               # rules, physics, movement, shooting, opponent, camera, figures and 480 full games
npm run typecheck
```

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/config.ts` | All tuning values |
| `src/sim/` | The game itself: rules, ball physics, movement, shooting, opponent. Fixed 120 steps per second, seeded randomness, no graphics |
| `src/input/` | Keyboard and touch. Both keep the time of every press, so shot timing does not depend on the frame rate |
| `src/render/` | Three.js: camera, light, courtyard, court, crowd and players |
| `src/audio/` | All sounds, built with the Web Audio API. How loud each one is: `src/audio/tuning.ts` |
| `src/ui/` | Title, display during play, pause and results |
| `src/app.ts` | Connects the parts and runs the clock |
| `tests/`, `tools/` | Tests, the scripted test player and the balance report |

The simulation never touches the screen, so whole games run in a fraction of a
second in the tests, and the same seed and inputs always give the same game.

The typeface is [Anybody](https://github.com/Etcetera-Type-Co/Anybody) by Etcetera
Type Company, under the SIL Open Font License.

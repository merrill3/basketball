# Eleven Floors

A 1-on-1 half-court basketball game for the browser. You play a neighbor on the
court between two eleven-floor housing blocks at dusk. Every point lights another
floor of your block, and the first block that is lit to the top wins.

TypeScript, Vite and Three.js. Characters, court and sounds are all made in code.
There is no backend and no account.

**Play it:** https://merrill3.github.io/basketball/ (every push to `main` updates it)

## Install it

It also runs as an app, with its own icon, without the bars of the browser and without a connection.

- **Android:** open the link in Chrome and press **Install the game** on the title. If the
  button is not there: menu, then "Add to home screen".
- **iPhone, iPad:** open it in Safari, then Share, "Add to Home Screen".
- **Computer:** Chrome and Edge show the same button.

After that the game starts from a copy on the device. It looks for a new version whenever it is
opened, gets it in the background, and moves on to it on the title, never during a game.

## Run it

You need Node 22.12 or a later 22, Node 24, or Node 26 and up.

```sh
npm install
npm run dev        # play at the address it prints, usually http://localhost:5173
```

`npm run build` writes a version to `dist/` that runs from any static web host.
`npm run preview` serves that build locally. The build also writes `sw.js`, which keeps the copy
for playing without a connection (`tools/offline.ts`). `npm run dev` does without it.

## Controls

### Keyboard

| Key | On offense | On defense |
| --- | --- | --- |
| W A S D | Move | Move |
| Shift | Sprint, drains stamina | Sprint, drains stamina |
| Space | Hold to jump, let go to shoot. A quick tap fakes | Jump to block. With a loose ball: go and get it |
| Q | Crossover, beats a defender who leans the wrong way. A shoulder when you push into them | |
| E | | Reach for the ball. A miss leaves you off balance |
| Esc | Pause | Pause |

### Phone or tablet

Hold it upright or sideways. The controls appear by themselves.

| Thumb | On offense | On defense |
| --- | --- | --- |
| Left, anywhere on the left half | Move. Past the ring you sprint | The same |
| Big button | **Shoot, Lay up, Dunk:** says what a press gives you right now. Hold to jump, let go to shoot. A quick tap on Shoot fakes | **Jump** to block |
| Big button, loose ball | **Rebound:** one tap, and you run to it and go up in time | The same |
| Small button | **Cross:** crossover. **Shoulder** when you push into the defender | **Steal:** reach for the ball. Dim while there is nothing to reach for |

The two bars below the other score pause the game. The pause screen also shows how
many pictures per second the game reaches on your device.

### On both

**Shooting:** let go at the very top of the jump. Perfect is a clear
step better than almost, and a hand in your face bothers a perfect shot less. After a jump shot or a layup the
game shows whether you were early, perfect or late, and how closely you were guarded.

**Fake:** let go of Shoot before your feet leave the ground and it was only a fake. A defender
who jumps at it cannot block the shot after it. Opponents fall for it now and then, and
learn when you do it all the time. The hard one fakes back.

**Shoulder:** with the defender right on you and the stick pushing into them, the small button
is a shoulder. It knocks them about a meter back, for half a second, and costs stamina. Against
somebody who stands still with set feet and faces you it does nothing but cost you your stride:
opponents set theirs now and then, so do not lean on them for long.
On defense that is your answer as well: let go of the stick and hold your ground.

**Near the hoop:** a shot while moving toward the rim becomes a layup. Sprint at it
with some stamina left and it becomes a dunk, unless somebody stands in the way. Which
layup or dunk you get depends on how you arrive: your speed, and where the defender is.

A dunk needs no timing and no holding: one tap when the button turns red, up to a step or two
early, and you run on until you are close enough. If somebody steps in the way it becomes a
layup that leaves your hands a little off the top. A layup forgives more than a jump shot.

**Rebounds:** when a shot comes off the ring, a circle on the court closes in on the spot
where it comes down. One press on Rebound (Space on a keyboard) sends you there and up for
the ball. It sees a bounce as late as you would, so standing between the other player and
the hoop still decides who gets it. Pull the stick away for a moment to call it off.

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

With the values as they are, `npm run sim` says:

| Jump shots that go in (1200 per number) | 3 m | 4.5 m | 5.8 m | 7 m | 8.5 m |
| --- | --: | --: | --: | --: | --: |
| Perfect timing, open | 100% | 96% | 86% | 57% | 24% |
| 0.09 s early, open | 56% | 36% | 24% | 19% | 17% |
| 0.09 s late, open | 55% | 35% | 22% | 17% | 11% |
| 0.18 s early, open | 21% | 19% | 17% | 12% | 7% |
| 0.18 s late, open | 0% | 0% | 0% | 0% | 0% |
| Perfect timing, contested | 93% | 80% | 65% | 41% | 21% |
| Perfect timing, smothered | 66% | 50% | 38% | 28% | 17% |

The arc is 6.75 m from the hoop.

| Scripted player of fixed skill against | Wins | Average score | Minutes per game |
| --- | --: | --: | --: |
| Easy | 96% | 11.2 : 6.9 | 2.6 |
| Medium | 55% | 10.7 : 10.3 | 2.8 |
| Hard | 19% | 8.8 : 11.0 | 2.6 |

All 600 games finished. This player never fakes and never uses the shoulder.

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
| `src/offline.ts` | Brings the installed game up to date |
| `src/app.ts` | Connects the parts and runs the clock |
| `tests/`, `tools/` | Tests, the scripted test player and the balance report |

The simulation never touches the screen, so whole games run in a fraction of a
second in the tests, and the same seed and inputs always give the same game.

The typeface is [Anybody](https://github.com/Etcetera-Type-Co/Anybody) by Etcetera
Type Company, under the SIL Open Font License.

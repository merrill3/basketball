# Handover: yard

Written 2 January, at the freeze. For whoever goes on with the place around the court. What the owner decided stands in `CLAUDE.md`; how things
work and why stands in `DECISIONS.md`; this page says what is half done and open.

## In the release

Up to 70cccc6, all of it in `claude/audit`: the light, the hour of the phone, the first version's colors as the basic ones, the town.

Against the live version 49ed3d5, same seed, 780 x 360, 15:00: the same draw calls in play (about 45), about 7 % more triangles (179,000 to 183,000
against 167,000 to 171,000), about 13 % more time for a software renderer, about 32 KB more to download. Nobody has measured it on a phone.

## Not in the release: the camera coming down from the sky

**The step:** every game begins with the camera coming down from the sky onto the court, and a touch skips it. Not part of it: practice, the way back
from a pause, the rules, the camera during play, sound, the town's layout, the title, the full court, the choice of courts, and the drawn clouds in
the sky during play.

**The owner's words, 2 January:** "Yea, add the camera coming down from the sky", and then "Uh id like it if the clouds at the start were ultra
realistic in both shape and that we phase through the clouds instead of them making way."

**State:** built on `claude/zealous-mccarthy-g528u6`, newer than the combined version. The owner has not seen it. It is not to be combined before
it was checked once more and shown.

### Chosen without being asked, to be said first when it is shown

1. A touch or a key skips the rest (0.45 s). It is never also a press.
2. From the title the way is 4.5 s. A rematch or another neighbor right after a game takes a short way, 2.6 s.
3. No flight for practice, after a pause, or for people who asked their phone for less motion.
4. Stick, buttons, scores and Pause are hidden up there and fade in just before it lands.
5. A pause on the way is a cut to the pause picture; afterward the game goes on at the court.
6. The real-looking clouds are only there. The sky in play keeps its drawn ones.
7. There is country around the town now: fields, woods, and the roads and the river going on. Without it the town ended in a round green edge.

### The orchestrator's four points

1. One question to the owner: is the length right, and should a rematch fly at all?
2. The rules stand still until it lands. `game.begin()` comes at the same moment before arriving as before (`RULES.checkMinTime`). Checked in the running
   page by `tools/lab/yard/start-ways.cjs`: no clock, no stamina used, no first ball during the way, and a touch or key that skips is no press, even while
   the finger stays down; the next one counts.
3. The glass is empty on the way. In play it is as before.
4. Cost: play unchanged (45 to 51 calls, about 179,000 triangles); the heaviest moment of the way 198,570 triangles (the limit is 209,000) and about 50
   calls, but see "Open" for one picture with 107; among the clouds 42 calls and 82,000 triangles, but 100 to 180 reads of the cloud block for each cloud pixel, in a picture
   of 200 lines that gets smaller when a phone is slow. Download 12.7 KB more. Memory after landing 44.8 MB (35.4). First picture as before. If a game starts
   before the town behind the camera is built, the camera waits in the cloud for it, 3 s at most; then it comes out right above the court.

### Files outside the yard's ground, to be told to rules, look and the orchestrator before it is combined

- `src/render/camera.ts`: near and far are constants and set in every update; `setShot(shot, cut = false)`; `get left()`, the seconds until it stands.
- `src/render/stage.ts`, `scene.ts`: `comeDown(again)`, `flies`, `hurry()`, `arrivesIn`. Sharpness is not judged on the way.
- `src/app.ts`: the timer `startIn` became `opens`, which waits for `stage.arrivesIn <= RULES.checkMinTime`; `aloft`, `hearControls()` and `isAloft()` switch the controls
  on near the ground; `setScreen(screen, sky)`; a pointer or key while playing calls `stage.hurry()`.
- `src/config.ts`: `CAMERA.sky`. `src/ui/touch.css`: `#pad` and `#hud` fade, hidden under `body[data-aloft]`.

Its own files: `src/render/arrival.ts`, `way-down.ts`, `clouds.ts`, `tests/way-down.test.ts`. One test changed its title, not what it asks: in
`tests/town.test.ts`, "... can see in play".

### Mended after somebody with fresh eyes read 17 pictures of it

Night clouds are dark blue instead of bright pink; clouds have a lit and a shaded side in the evening; the cloud tears into shreds on the way out instead of
clearing like a fade; the dark edge behind the left crest is gone; the river joins its painted part; the lane beside the court has a tidy end.

### Open

- The road that leaves the boulevard on the left sinks into the ground for a stretch (`wayOut` in `src/render/world/town/build.ts` lies along straight pieces
  of 75 m, and the ground between them is higher).
- Two streets at the lower left end in the meadow.
- The first picture that `arrival.cjs` counts in a run has about 110 draw calls, wherever on the way it is (107 at 2.6 s, 110 at 1.0 s), and all later ones 39 to
  50. Probably the tool counts something twice there; not looked into.
- After the mending all tests and `start-ways.cjs` pass, and triangles are counted. Not done again: download and memory, every hour, the film, and fresh eyes.
- Only a phone can tell: what the clouds cost, whether small far windows flicker, whether it stutters while the town grows.
- `HASTE.page` went from 3 to 5 ms, and a portion of the town that took 140 ms on a slow machine is split. Both are only on this branch.

## After that, in this order

1. The owner judges the way down.
2. **Choice of courts in Settings.** One question to them, then the exact lines to the orchestrator, because Settings is look's ground. Look's proposal
   (`HANDOVER-look.md`) was never answered: no fourth box; below the three boxes an arrow, the court's name, an arrow, swiped like the kind of game, and the
   ground under the page changes at once. Start with the two courts there are, `COURTS.olive` (basic) and `COURTS.teal` in `src/render/court/courts.ts`. Later
   Leftover Paint, the new green rubber (court 0x3e8156, key 0x275c40, lines 0xfdfaf0, worn lines 0xf6f2e6) and a worn green.
3. **The full court.** Ground to x 14 on both sides, a faded key and a hoop at each end, fences at about 15.9. Lines, bounds, rules and camera stay.
   `COURT.sideMargin` goes from 1.9 to 8.4 and feet stay at 9.4, which is a rules value: see "Half done" in `HANDOVER-gameplay.md`. `FENCE.x` is also read by
   `court/fence.ts`, `chain-link.ts`, `edge.ts` and `AREA` in `ground.ts`. People at the sides should stop a ball softly. The eight paintings in
   `src/render/court/gallery.ts` lie where there will be floor.
4. Leftover Paint. 5. The sides, one thing for each neighbor. Each is judged before the next begins.

The owner asked for a second lit court with people once; it is a question of its own, later. The page "Yard plan" says that the part of the town behind
you is only on the map; that is no longer true once the way down is in.

## Tools, in `tools/lab/yard/`

`drive.cjs` opens the real game with fixed dice, and needs the development server. `measure.cjs <url> cost` counts calls and triangles; `HOUR=21.5` sets the phone's clock.
`memory.cjs`, `readable.cjs`, `sky.cjs` (the town from straight above), `arrival.cjs <url> <out> <hour> [times]` (pictures of the way down), `start-ways.cjs <url>` (all ways
into a game). Frame rates measured without a graphics card mean nothing.

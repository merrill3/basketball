# Handover: look and interface

Written 30 December, on the combined version d3ebf4d. For whoever goes on with the screens, the display during play and the
chalk on the court. What the owner decided stands in `CLAUDE.md`; this page only says what is open and what breaks easily.

## Half done

**Three empty boxes.** Floors 1, 4 and 10 of the hopscotch have no neighbor. A new one needs: a floor in `src/people.ts`, a chalk
drawing on the title (`src/ui/title.ts`), a painting on the court for beating them (`src/render/court/`, the gallery), a body.
No names and no greyed-out hints in the empty boxes: the owner wants no names in boxes at all.

**The court in Settings.** The owner wants to pick the court there; it is the last piece of the yard's plan. Proposal, shown to them as a
picture on 30 December and not answered yet: no fourth box. The three boxes end above the far line, and in the row below them (`plan.row`)
stands an arrow, the name of the court, an arrow, swiped like the kind of game. The ground under the whole page changes at once, so
the page itself is the preview. Open: "Install the game" uses the same row where the browser offers it.

**Not chosen by the owner, do not build:** a colon in the clock with a smaller middle number; court lines fading behind "Paused"
and "Leave".

**Waits for the difficulties:** the owner finds letting go in time in Defense a bit too easy, and leaves it for beginners.
Harder practice bots come with the difficulties.

## Fragile

- **Title:** the drawings on 7, 9 and 11 (`REACHES`) are smaller, because they ran into their numbers. A new drawing needs a
  look at 780x360 and 568x320; no test sees two drawings touch.
- **Text is written twice:** drawn as chalk, and as real text in `index.html` for screen readers and buttons. Change both.
- **Play stays in the same place** on the title and a neighbor's page. A test holds that.
- **End of a practice:** its two lines lie under Again, on ground the camera already keeps free of the row. Move them, and the
  row may slide under the slab (`framedRow`).
- **Dribbling practice:** the numbers of the snake are in `src/render/court/bends.ts`, the drawing in `snake.ts`, the words in
  `crossHint` and `crossWord` (`src/render/shot-note.ts`). Each bend has a sheet of its own and starts and ends straight ahead, so
  that two always meet. "Go right" has to lie on the right (`placeBeside` with a side). `tools/lab/play-dribbling.cjs` plays a round.
- **Help for one moment only:** on defense the closing circle shows on tries 1 to 4 and closes at the bot's feet, and the words
  "Hold Guard" and "Let go" show in practice only. In a game nothing may give the shot away: no button, no ring, no word.
- **A swipe on the neighbor's page** must still work when it begins on a box and when the thumb slips (`tests/swipe.test.ts`).
- **The yellow frame** around Play or Again in scripted pictures is the mark for keyboards. Touch does not show it.

## Chalk on a new floor: for Yard

All pages show the real ground, only the camera differs. If the floor changes, these places have to stay dark, calm and flat,
because cream and yellow chalk is read on them (x sideways, z away from the hoop, in meters):

| Page | Where |
| --- | --- |
| Title, How to play, Settings, Practice | straight down on the strip around the far line, z = 11.02; about 8 m wide around x = 0, more on wide screens; held upright a quarter turn further, around x = 1.2 |
| A neighbor | their box: x -0.95 to 0.95, z 8.15 to 10.05; the game boxes in front: z 10.15 to 10.99, x -2.5 to 2 |
| Pause | straight down, 6 to 13 m of ground, anywhere on the half court |
| End of a practice | straight down on the row around the hoop, and the ground beside it under the slab |
| Words and paintings in a game | anywhere on the half court |

- `DIM` in `src/render/scene.ts` darkens ground and lines per page. A lighter floor needs every value looked at again.
- "All numbers" draws its own court and needs nothing from the floor.
- The light follows the hour of the phone and moves on with the score. Look at words and paintings at noon, at sunset and at night.
- No line of the new floor through the title strip: it runs between the boxes and Play.
- After the owner has picked the floor, one pass over all chalk is due. It has not been done.

## Checking a release as an installed app

A test page has no copy on the device, so it never shows this. Build the live commit and the new one, then:

```sh
npx vite build --outDir /tmp/new --emptyOutDir      # the same in a worktree of main, to /tmp/old
NODE_PATH=$(npm root -g) node tools/lab/installed-app.cjs /tmp/old /tmp/new
```

It opens the old version in an imitated phone and swaps the content of the same address. Right is: it moves to the new version by
itself, keeps neighbor and difficulty, stays on the old one during a running game while the new one waits, opens without a
connection, no errors. Last run: main 61e7868 to d3ebf4d, all of that held, 6 to 8 seconds until the new version is there.

By hand besides: one whole game to its end in the built version, one without a connection, the icons and the text in
`public/manifest.webmanifest`, and saved settings whose list changed (an unknown value has to fall back, not break).

**Never tested by us:** Install itself, a real phone, a real thumb, whether Android swaps the icon of an app that is already there,
a screen reader, how smooth it runs.

## Pictures and tests

- Look at 780x360 first (the owner's phone, sideways), then 568x320, 390x780 and 320x568. Wait over a second after a page opens:
  chalk fades in, and an early picture looks pale. The game is at `window.elevenFloors` for scripts.
- The whole test suite takes about eight minutes here. `--shard=1/2` and `--shard=2/2` split it.

# Eleven Floors

A 1-on-1 half-court basketball game for the browser. You play a neighbor on the
court between two eleven-floor housing blocks. Baskets light your
block floor by floor, and the first block that is lit to the top wins.
A game starts at the time of day on your phone, and the light moves on as the score goes up.
It begins above the clouds: the camera comes down through them, over the town, to the court. A tap skips that.
A game begun late in the evening ends at sunrise.

TypeScript, Vite and Three.js. Characters, court and sounds are all made in code.
There is no backend and no account.

**Play it:** https://merrill3.github.io/basketball/ (every push to `main` updates it)

## Install it

It also runs as an app, with its own icon, without the bars of the browser and without a connection.

- **Android:** open the link in Chrome, press **Settings** on the title, then **Install the game**. If the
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
| Shift | Sprint, empties the ring under you | The same |
| Space | Hold to jump, let go to shoot. A quick tap fakes | Hold to guard, let go when they shoot to jump. With a loose ball: go and get it |
| Q | A dribble move. The direction you hold picks it, see below | |
| E | | Reach for the ball. A miss leaves you off balance |
| Esc | Pause | Pause |

### Phone or tablet

Hold it upright or sideways. The controls appear by themselves.

| Thumb | On offense | On defense |
| --- | --- | --- |
| Left, anywhere on the left half | Move. Past the ring you sprint | The same |
| Big button | **Shoot, Lay up, Dunk:** says what a press gives you right now. Hold to jump, let go to shoot. A quick tap on Shoot fakes | **Guard:** hold to guard. Your arms go wide against a drive and high against a shot. Let go when they shoot, and you **jump** to block |
| Big button, loose ball | **Rebound:** one tap, and you run to it and go up in time | The same |
| Small button | **Cross, Spin, Step back, Fake stop** or **Shoulder:** the left thumb picks the move, the button says which | **Steal:** reach for the ball. Dim while there is nothing to reach for |

The two strokes of chalk in the corner pause the game: you see it from straight above, exactly as it stood. **How to play** and
**Settings** are one tap from there and lead back to the same game. The pause also shows, very small, how
many pictures per second the game reaches on your device.

### On both

**Shooting:** let go at the very top of the jump. The closer to it, the better the chance, and that falls
smoothly with the distance and with a hand in your face as well. Perfect says that you shot well, and it can
still miss: from 4.5 m with nobody near, that happens at least one time in three. After a jump shot or a layup,
early, perfect or late lies on the court beside you for a moment. After a dunk its name lies there.
In practice a chalk circle closes in on the ring under you while you go up: let go when they meet. It fades with
every perfect shot and comes back after a run of bad ones, so that you learn the jump and not the circle.

**Fake:** let go of Shoot before your feet leave the ground and it was only a fake. A defender
who jumps at it cannot block the shot after it. Opponents fall for it now and then, and
learn when you do it all the time. The hard one fakes back.

**Dribble moves:** one button, and the direction you hold picks the move.

| You hold | Move | Beats a defender who |
| --- | --- | --- |
| To the side, or nothing while standing | **Cross:** the ball changes hands | leans the wrong way |
| Straight at a defender who is near | **Spin:** you roll around them with your back to them. Lean a little to one side to choose it | guards the straight way |
| Away from the defender | **Step back:** a hop backward, and the shot comes right out of it | backs up |
| Nothing, right after running | **Fake stop:** a hesitation. You rise as if to stop. Push again and you go faster than before | steps up to you |
| Straight into a defender who touches you | **Shoulder** | does not stand still |

All of them cost stamina, and a defender who falls for one stumbles. The opponents have the same
moves: Tymko, Marko and Vasyl like the fake stop, Lesia steps back, Zlata stops and goes, Ostap spins.

**Shoulder fake:** a firm push to one side, out of a slow dribble, always looks like the start of a drive that way. Keep
pushing and it is one. Press Cross right after it and you cut the other way: a defender who went along with the step has to
come all the way back. Fake a lot and opponents wait to see whether you mean it, and then the real drive gets easier. They fake as well.

**Fancy dribbles:** with a little room, players play with the ball by themselves: between the legs, behind the back,
low from hand to hand, in and out, hard pounds, way up high. There is no button for them, they never hold up a press,
and by themselves they do nothing to a defender. But press Cross just as the ball comes up from between the legs, from
behind the back or out of an in-and-out, and you are **on the beat**: a defender on the move pushes off about 0.2 s
later than usual. Feet that are set hardly fall for it, and the same defender falls for it less right after.
The ball is a little easier to steal while it is on such a way, so they stop when somebody comes close. The same goes for the opponents, and each has
their own habits: Tymko shows off, Vasyl does no more than needed, Marko bounces it high, Lesia is low and quick, Halyna keeps it plain and steady, Zlata fakes one way and goes the other, Ihor bounces it slow and way up high, Ostap pounds.

**Shoulder:** with the defender right on you and the stick pushing into them, the small button
is a shoulder. It knocks them about a meter back, for half a second, and costs stamina. Against
somebody who stands still with set feet and faces you it does nothing but cost you your stride:
opponents set theirs now and then, so do not lean on them for long.
On defense that is your answer as well: let go of the stick and hold your ground. The ring under you
gets thick the moment your feet are set.

**Near the hoop:** a shot while moving toward the rim becomes a layup. Sprint at it
with some stamina left and it becomes a dunk, unless somebody stands in the way. Which
layup or dunk you get depends on how you arrive: your speed, and where the defender is.

A dunk needs no timing and no holding: one tap when the button turns red, up to a step or two
early, and you run on until you are close enough. If somebody steps in the way it becomes a
layup that leaves your hands a little off the top. Somebody who jumps behind you hardly bothers a dunk. A layup forgives more than a jump shot.

**Dunks for show:** once you have pressed Dunk, the run goes on by itself and your thumb is free to pick which one:

| Stick after the press | Dunk |
|---|---|
| Still at the hoop | One hand or two, now and then a surprise when the defender is beaten |
| Let go | **Tomahawk:** cocked far behind the head |
| To the side | **360:** a full turn to that side |
| Back, away from the hoop | **Reverse dunk:** with the back to the ring |

You have until just after your feet leave the ground. They all go in equally often, so pick what you like.
The opponents show off too, each with a favorite.

With a defender around you the stick picks the way to finish, and the button says which:

| Stick | Button says | What it is for |
|---|---|---|
| Let go of it on the run, close to the hoop, with somebody in the way | **Floater** | A soft, high ball that is gone before they get up there. A quick tap fakes it |
| Clearly to the side, a step or two before the hoop, with somebody in the way | **Euro step** | One long step this way, one that way, and up on the far side of them. Whoever jumps at the first step jumps at nothing |
| Along the baseline toward the hoop, with somebody next to you | **Reverse** | On under the ring and up on its other side, so that the ring and the net are between the ball and them |

Straight at the hoop stays a layup, and a dunk goes before all of them. Let go at the top, as with any layup.

After a good play everyone celebrates in their own way: short during a game, longer after a win. It is
only for show. You keep full control, and it stops the moment play goes on.
After a win it is heads or tails: they celebrate as they are, or they go and get the ball first and do their own thing with it.
The opponents do all three as well.

**Rebounds:** when a shot comes off the ring, a circle on the court closes in on the spot
where it comes down. One press on Rebound (Space on a keyboard) sends you there and up for
the ball. It sees a bounce as late as you would, so standing between the other player and
the hoop still decides who gets it. A press at their shot counts too, and pushing the stick
roughly toward the ball is enough to run to the right spot. Pull the stick away for a moment to call it off.
After your own block or a steal that knocks the ball loose you go after it by yourself.
**Settings** turn all of this off, also in the middle of a game: then you run and jump yourself, and the button says Jump.

**Steals and loose balls:** wait for an open ball. Whoever minds it often keeps it although you get a hand on it, and
after a try they mind it even more for two seconds, so pressing Steal over and over gets you little. The Steal button is dim
then. The ball is easy to take from somebody who stands around with it or is out of breath. That includes you: the opponents look for
exactly that, so keep moving. After a try that failed, and after losing the ball, a word or two of chalk in front of the hoop say why. Three of four steals land in your hands at once. The others knock the
ball up in front of you, and you go after it. A loose ball within arm's reach is yours, even with
your knees already bent for a jump. For a taller player that arm is longer.

**Height and weight:** they matter as they do in life, for you too.

| | Height | Weight | What it means |
| --- | --: | --: | --- |
| You | 1.92 m | 88 kg | The usual size, and all your timing is made for it |
| Tymko | 1.86 m | 68 kg | Light: a shoulder sends them far, and they stop and turn quickly |
| Vasyl | 1.88 m | 94 kg | Strong shoulders and sure hands, but slow to start and to turn, soon tired, and hardly any jump: no dunks, few blocks |
| Marko | 1.70 m | 69 kg | The smallest, with the best jump of all: a good 1.3 m off a run, enough to dunk. The reach stays short, so blocks need a good moment |
| Lesia | 1.80 m | 70 kg | Gone before you have turned, and a low dribble that is hard to steal. Too short to dunk, and your shot goes over their hands more easily |
| Halyna | 1.78 m | 95 kg | Short and heavy, with the strongest legs of all: shoves everybody off their spot. Slow, hardly a jump, and no dunks |
| Zlata | 1.76 m | 69 kg | The quickest hands, back sooner after a miss, and legs that do not tire. Little spring: no dunks, few blocks |
| Ihor | 2.08 m | 92 kg | The tallest, with the highest hands of all, and slim for it. Slow to start and to turn, and hardly a jump: at that height it is not needed |
| Ostap | 2.02 m | 116 kg | High hands for blocks and rebounds, and hardly to be pushed. But they need more room to stop and turn, tire sooner, and their dribble bounces higher |

**Who and how hard:** everybody plays in their own way, and you choose how hard they play it.

| | Floor | Style | Good at | Can be beaten |
| --- | --: | --- | --- | --- |
| Tymko | 2 | Show-off | Fancy dunks, long arms, fake stops | Easy to push, goes for fakes |
| Vasyl | 3 | Old lefty | Left-handed, and rather goes past you on that side. Fakes a shot in front of you about every other time, floaters, shoulders | Slow, and hardly jumps. Stay down on the fake: whoever does wins clearly more often |
| Marko | 5 | High flyer | Dunks at 1.70 m, in many ways. Backs out to the middle behind the arc first, for a run-up | Bites on fakes, short arms, and whoever does not follow them out but waits in front of the hoop takes the dunk away |
| Lesia | 6 | Sharpshooter | Quick, sure hands, step-backs, steals. Sprints to the left wing, stops hard and mostly shoots from outside | Never dunks, shorter arms. Whoever runs to the left wing with them and jumps at the stop blocks many of those |
| Halyna | 7 | Trolley driver | Strong legs: hard to push, and shoves others off their spot. A way of playing of their own comes later | Slow to start and to turn, hardly jumps, no dunks |
| Zlata | 8 | Ball hawk | Steals from anybody who is careless, in-and-outs, euro steps | Low jump, no dunks, few blocks |
| Ihor | 9 | Goalkeeper | Kept goal in handball. Waits at the hoop with arms and legs wide and blocks the most shots of all | Stays near the hoop, so shots from outside are open. Once you have made a few of those Ihor comes out, later on Easy than on Hard, stands too close to you there and is slow to get home. After a basket from inside Ihor goes back. So change between the two. Likes to throw from far out as well, and misses many |
| Ostap | 11 | The wall | Blocks, rebounds, spins | Turns slowly, tires soon |

Everybody painted something of their own on the court. You see it as a game begins, until play wears it away.
Once you have beaten somebody, at any level, a small one stays beside the court for good.

When your crossover makes them stumble, their shoes scrape the paint off the court. The streaks stay until the game is over.

Easy, Medium and Hard change how fast they see things, how well they judge them and how steady
their hands are. Their body, their moves and their favorites stay the same, so a hard Tymko is
still Tymko. Nobody gets faster, taller or luckier.

**On defense:** stay between them and the hoop. The ring under you fills when a jump
from where you are would smother their shot. When to jump you read off the shooter.
Only in practice does the ring turn white when they go up. After a dunk of theirs the game
says what was missing.

**Guarding help:** near the ball handler your push works from where they are, so you
run along with them instead of past them. A light push is enough to keep up, a run at them
ends at arm's length, and your direction bends by at most 35 degrees. With no push it does
nothing, except on guard: while you hold Guard your feet go back with them, and to the side, back between them and the hoop.
They are a moment late, like eyes, and believe a fake and the old way of a crossover, so whoever steers well still guards
far better. A push the other way wins. A hard push against their run switches it off for as long as you keep at it.
The opponent has nothing like it. **Settings** turn it off, also in the middle of a game.

**Practice:** the button below Play opens the parts of practice. **Shooting** and **Defense** are rounds of eleven tries;
**Dribbling** opens the open game with the practice bot below until it has rounds of its own. In Shooting you shoot eleven times, one place after the other, and only have to press and let go. The circle that closes in on you stays on
the court as the mark of that try: larger than your ring was too early, smaller was too late, and one in time has the size of the
ring and is filled in yellow. It is the moment that counts there, not whether the ball goes in. After the last one you see from
above what they add up to, with how many were in time.

In **Defense** the practice bot takes the eleven shots, and you stand in front of it: hold Guard and let go as its feet leave
the ground. On the first four a circle closes in around its feet. After that there is none, and some shots begin with a fake.
The marks mean the same, a fake that fooled you is a large one, and never letting go is a small one.

In **Dribbling** you send the practice bot the wrong way, eleven times: push firmly to one side, wait until it goes along, and
press Cross. It falls for every Cross from 0.2 to 0.5 seconds after the push. Neighbors fall for the same thing less often. Every
try is one bend of a chalk snake that grows toward the hoop, out to the side you pushed to: short was too early, long was too
late, and one that fooled the bot has yellow stripes. After the last one the snake gets its head.

**Try it** in How to play, on the pages without a round of their own, starts an open game against a bot that is far easier than anybody from the block.
There is no clock, no winner and no end, so try things out for as long as you like. Only here the Cross button shows the
beat: a ring closes in on it while the ball is on its way down between the legs, and it lights up when a crossover would be on
the beat. With a keyboard a small Q does the same.

## Rules

- A basket from inside the arc is worth 1, from outside 2. The first to 11 wins, even by one point.
- The row of boxes in front of a neighbor offers other games, swiped or tapped: first to 5, or with baskets that count 2 and 3:
  first to 20, 30 or 50, or 1, 2.5 or 4 minutes on the clock. The clock runs only while the ball is in play. A shot in the air
  when it runs out still counts, and after a tie the next basket wins.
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
npm run sim            # 100 games against everybody on every level, and the shot table
npm run sim -- 500     # more games, steadier numbers
```

With the values as they are:

| Jump shots that go in (1200 per number) | 3 m | 4.5 m | 5.8 m | 7 m | 8.5 m |
| --- | --: | --: | --: | --: | --: |
| At the very top, open | 77% | 67% | 55% | 43% | 30% |
| 0.05 s late, still perfect, open | 64% | 51% | 41% | 34% | 24% |
| 0.09 s early, open | 49% | 33% | 27% | 22% | 18% |
| 0.09 s late, open | 43% | 32% | 23% | 19% | 14% |
| 0.18 s early, open | 24% | 16% | 12% | 11% | 9% |
| 0.18 s late, open | 11% | 7% | 4% | 3% | 2% |
| At the very top, contested | 64% | 53% | 42% | 34% | 25% |
| At the very top, smothered | 51% | 38% | 29% | 24% | 19% |
| 0.09 s late, contested | 39% | 28% | 22% | 18% | 13% |

The arc is 6.75 m from the hoop.

| Scripted player of fixed skill wins against (500 games per number) | Easy | Medium | Hard |
| --- | --: | --: | --: |
| Tymko | 91% | 69% | 50% |
| Vasyl | 87% | 50% | 25% |
| Marko | 91% | 61% | 42% |
| Lesia | 88% | 52% | 39% |
| Halyna | 95% | 66% | 35% |
| Zlata | 83% | 48% | 30% |
| Ihor | 88% | 41% | 16% |
| Ostap | 95% | 47% | 18% |

All these games finished, in 2.6 minutes each on average. This player never fakes, never uses the shoulder and picks no dribble move on purpose.

The opponent presses the same inputs as you, plays by the same rules and sees you only after
its reaction time. Two things make one harder than another: how quickly they notice, decide and
time a shot (`OPPONENT`, moved up and down by `LADDER` for the other levels), and the height,
weight and talent of their body (`BUILDS`). Speed, jump,
reach and strength all follow from that body in one place, `src/sim/body.ts`.

## Tests

```sh
npm test               # rules, physics, movement, shooting, opponent, camera, figures and more than 1000 full games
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
| `src/ui/` | Title, How to play, settings, display during play, pause and results |
| `src/offline.ts` | Brings the installed game up to date |
| `src/app.ts` | Connects the parts and runs the clock |
| `tests/`, `tools/` | Tests, the scripted test player and the balance report |

The simulation never touches the screen, so whole games run in a fraction of a
second in the tests, and the same seed and inputs always give the same game.

The typeface is [Anybody](https://github.com/Etcetera-Type-Co/Anybody) by Etcetera
Type Company, under the SIL Open Font License.

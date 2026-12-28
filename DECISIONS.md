# Decisions

What the game does where the brief left a detail open. The numbers behind these
are in [`src/config.ts`](src/config.ts).

## Setting

- The game is called Eleven Floors. The court lies between two eleven-floor
  blocks: yours on the left, the neighbor's on the right. Every point lights a
  floor. Points beyond 11 light lamps on the roof.
- The opponents are neighbors who come down to play: Tymko from floor 2 (Easy),
  Lesia from floor 6 (Medium) and Ostap from floor 11 (Hard).

## Rules

- You get the first ball. In a rematch, whoever lost gets it.
- Ring height, arc and width are those of a real court. The far line is 11 m from
  the hoop.
- A basket before the take-back does not count and gives the ball away.
- An offensive rebound needs no take-back. The shot clock starts again only if the
  shot touched the rim.
- The clock waits while a shot is in the air, so a shot that left in time counts.
- A ball that nobody reaches for 7 seconds goes back to the offense.
- The next play starts only after the ball has come down.

## Shooting

- Holding Space too long lets the ball go just before landing: a very late shot.
- Letting go of a dunk early turns it into a layup.
- Stamina never changes your aim. It limits sprinting, and a dunk needs a little.
- After a jump shot the shooter watches the ball for 0.4 s before chasing it.
- Shooters cannot catch their own shot unless it has hit something.
- A ball from behind the board cannot go through it.

## Defense

- A shot can be blocked in the shooter's hands or on its way up, never once it is
  dropping. While it is still in the hands, it cannot be blocked from behind.
- A blocked ball can fly off in any direction, but never through the shooter, who
  needs 0.6 s before going for it. A blocker next to a line tends to keep it in.
- A steal depends on reach, angle and how exposed the ball is. Six of ten are
  clean, the others knock the ball loose for both.
- A missed steal leaves you off balance for 0.7 s.
- Q cuts back against the way you are going. Standing still, it goes toward your
  free hand. A defender who still runs the old way 0.4 s later loses their balance
  and slides on. This works for you and against you.
- The opponent slowly learns what you keep doing. It comes closer to a shooter,
  stays looser on a driver, and is harder to fool with a second crossover.

## Movement and contact

- Someone standing still holds their ground. Running into a defender costs you
  your stride for a moment.
- Running into someone who has the ball in the air does not move them.
- Nobody can be shoved over a line. With the ball, your feet stop at a line unless
  you keep running at it. Whoever catches the ball in the air above the court
  lands on it.
- The dribbler turns their body between the ball and a close defender, and changes
  hands without a key.
- When play starts, the ball is safe in both hands until your first step, for at
  most 1.2 s.

## Keys

- A held Space waits for a landing or a crossover to finish. A tap right after a
  catch is ignored, so a jump for the rebound never becomes a shot.
- E and Q still count when pressed a moment too early.
- Keys go by their place on the keyboard, so other layouts work too.
- Whatever you still hold after a pause carries on.
- Tab, a right-click and Shift+Esc do not take you out of a running game.

## Phones

- Upright and sideways both work, and the game goes on when you turn the phone.
- The stick stands wherever the left thumb lands, so you never have to look for it.
  A short pull walks, a longer one runs, and past the ring you sprint.
- The right thumb gets whichever button is nearer, so there is no miss between them.
- Two buttons are enough, because their names change with the ball: Shoot and Cross
  with it, Jump and Steal without it. The small one does what it said when you
  touched it, even if the ball changes hands in that moment.
- In a tall window the camera comes closer and looks lower, so the players are not
  tiny and stay above the thumbs. The stamina hangs below your score.
- After the last basket the results ignore the thumbs for 0.9 s, so a late jump
  does not start a rematch.
- A tablet with a keyboard shows the controls for whatever you used last.

## Screens

- The game pauses itself when its window loses focus.
- Difficulty and sound on or off are remembered.
- Messages stand beside the shot clock, so they do not cover a flying ball.
- A player or a ball hidden behind a body shows through it.
- After the game the winner walks to the middle, in front of their lit block.
- A slow computer draws fewer pixels, and gets them back when it can.
- If your system asks for less motion, the camera does not kick or drift.

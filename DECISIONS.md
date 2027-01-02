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

- Street games are often won by two. This one was too, until it felt like an extra rule: now the
  first to 11 wins, and 10:10 is a real last basket.
- What a game is played for is one small set of values, `GameRules` in `src/sim/rules.ts`: points for
  each basket, points to win, seconds on the clock. Another mode is another set.
- Games to any number of points fill the same eleven floors, and the top floor is for the winner. With a clock
  every floor is worth one basket from inside, or two in games of more than two minutes: otherwise the roof runs out of lamps.
- Every game brings its own count: 1 and 2 to 5 or 11 points, 2 and 3 to 20, 30 or 50 and with a clock.
  All of them are one list, `GAMES` in `src/config.ts`. To 20 takes as long as to 11: ten baskets instead of eleven.
- After a tie at the end of the clock, whoever did not have the first ball of the game gets it, and the
  next basket wins. The shot clock never shows more than what is left of the game.
- With 14 seconds left and one long shot behind, the neighbors go looking for that long shot.
- An opponent who is behind late in a game with a clock shoots from outside, and one who is ahead lets time run.
- With less than 0.7 s left a new play would be over before a shot, so the game ends there. The message says
  when a shot came too late.
- Longer games give luck less room, so Ostap wins more of them than of games to 11.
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
- One tap is enough for a dunk. It waits on a sprint from up to 3.6 m until you are close
  enough. Before, letting go turned it into a layup, although the button said Dunk.
- When somebody steps in the way after the tap, the ball goes up as a layup by itself, a bit
  worse than one you time.
- After the tap the run goes on without the stick, because the thumb now picks the dunk. So a tap on Dunk
  cannot be taken back any more by turning away: pulling back gives a reverse dunk.
- To lay it up instead, stop sprinting. The button says which one you get.
- Perfect means within 0.05 s of the top, and for a jump shot it is only a word: you shot well. The chance falls smoothly
  with timing, distance and the defender, without a step at the edge of perfect or at the arc, and a hand in the face
  bothers a perfect shot as much as any other. Before, a perfect one from inside was next to sure, and that felt like a
  switch and not like basketball.
- How high the curve is: open and at the very top 77, 66 and 45 in 100 from 3, 4.5 and 7 m. That is above what good players
  make in real games, because no thumb hits the very top every time. Bad timing costs more than it does in real life,
  or timing would hardly matter.
- Layups, floaters and hooks keep their step for now.
- The results count dunks, layups, shots from mid-range and shots from outside on their own.
- Stamina never changes your aim. It limits sprinting, and a dunk needs a little.
- After a jump shot the shooter watches the ball for 0.4 s before chasing it.
- Shooters cannot catch their own shot unless it has hit something.
- A ball from behind the board cannot go through it.

## Defense

- A shot can be blocked in the shooter's hands or on its way up, never once it is
  dropping. The hand goes for the ball by itself, but not through the shooter's body.
- A jump at a shooter you face carries you toward them, unless you pull away.
- Shots start with a longer bend of the knees, so there is time to see them coming.
  Jumping before that is too early.
- A blocked ball flies off to one side. The shooter lands off balance and needs 0.6 s
  before going for it, the blocker 0.4 s, and it flies more to the blocker's side.
  A blocker next to a line tends to keep it in.
- Nobody dunks through somebody. With a defender on their feet in the way it becomes a
  layup, and a dunker who is kept too far away hits the ring.
- A hand in the face counts more the closer it is, and less with your feet on the
  ground. Chasing from behind bothers a layup a little, a jump shot and a dunk hardly.
  Before, one dunk in four with somebody jumping behind it hit the ring.
- The big button held against somebody who has the ball is "Guard". The arms do the rest, and take a quarter of a second to
  change over. Wide while they dribble or drive: whoever goes past or across within 1.6 m loses up to 35% of their speed, and
  your feet keep a normal run. High once they stop, hold the ball or seem to shoot: the shot is bothered a little more even
  without a jump, and the feet do .7 of a run. Let go as they go up, or at a fake, and you jump, sooner from high arms because
  the knees are loaded. Let go with nothing in the air and the arms only come down. A tap, or a press once they are going up,
  is a jump as before.
- What beats wide arms: going back, a spin, a shoulder, a stop with a quick shot, and a crossover on the beat, which makes them
  miss for .6 s. A crossover off the beat is slowed like a run. Wide arms never steal: strong stealing was taken out on purpose.
- With a thumb of .38 s that always holds it, 120 games each, people got past in 56/73/65% of the possessions instead of
  67/75/72% (Tymko on Easy, Lesia on Medium, Ostap on Hard), and wins went from 50/33/15% to 76/53/27%. A thumb of .26 s gains
  far more, 95 of 100 against Lesia: mostly from the jump, hardly from the arms. Open until difficulties are set.
- Opponents press the same button by the same rule, a quarter of the times you come near them in range. With half, beginners
  would have paid for it: up to 16 points of wins. They only begin while you really have the ball and are not going up, because
  that press would be a jump they had not decided on.
- A layup at full speed that is let go a little late no longer comes up under the ring: the body is held back .6 m in front
  of it. Let go nearer than .55 m, 1 of 120 perfect ones went in, from farther out about 93%. It hit those hardest who live
  off layups: the scripted player's wins against Zlata on Medium went from 65 to 47% (200 games).
- A blocked ball looks for a way past both bodies. It went through the blocker's own head in about one block in a hundred.
- The ring under you is filled where a jump would smother a shot, and goes dark once it is too late for one. In
  practice it also turns white when they go up and a jump would still reach the ball, in every try and for good: the owner wants it
  so, although the circle goes after the fourth try. In a game nothing lights up at their
  shot any more, neither the ring nor the button: the owner found that it gives away too much. The ring says nothing about
  steals, which are over before anybody could react to a light.
- A jump at a shot counts for more than it did, for the neighbor too. In return Lesia, on
  Medium, stands a step farther off and jumps a little less often.
- Guarding help is on at the start. It does nothing while your thumb rests, once you
  are beaten, or for a loose ball, and it leaves reading a crossover to you. Push hard
  against their run for a moment and it lets go.
- On guard your feet move by themselves: straight back when they come on, and sideways, back between them and the hoop. The
  owner asked for the sideways part, because a thumb is not exact enough, then found the whole too strong after a few games and
  wanted between half and two thirds of it, "so that some thumb movement is still required". It is half of the sideways part (at
  most 40% of a run) and two thirds of the way back (47%). Cutting only the sideways part changed nothing for a thumb that
  just holds Guard. Now moving it pays: on Easy, Medium and Hard a simulated slow thumb that steers wins 89, 51 and
  26% of the games, one that only holds Guard 83, 43 and 24, over 300 each. Both get passed more often than before: on Medium in 50% of the
  attacks instead of about 35.
- Other limits of it: only while Guard is held, 0.28 s late like the rebound help, and a push the other way wins. For 0.42 s after a
  crossover the feet go on the old way unless the thumb has read it, because without that you tripped over crossovers half as
  often. Running back by itself once you are passed was tried and changed nothing.
- Zlata is harder than their level since fast layups go in, and that is accepted until the levels get a step of their own.
- One press on Rebound is enough. It cannot see where a ball goes until 0.28 s after it
  came off the ring, leaves a ball alone that goes out off the neighbor, and ends when you
  pull away for 0.3 s. Before the shot gets there it takes the far side of the hoop, or
  you choose the place with the stick. The press never turns into a shot.
- After your own block or poke you run to the ball without a press: the thumb still pushes the way
  it did on defense, and turning it around cost the ball. Pull away for 0.6 s to call it off.
- A press at their shot, or while a shot is still in the air, asks for the rebound as well: whoever
  went up to block it had pressed too early for the Rebound button and stood there watching.
- A thumb is never exact. Without any press, a push that points within about 70 degrees of the
  place where the ball comes down runs right to it. It does not jump, so the button still pays.
  Before that, a player who only steered got one in ten misses from Ostap's jump shots.
- The neighbors go up for a few more rebounds than before. They have no such button.
- A steal depends on reach, angle and how exposed the ball is. Three of four are
  clean. The others knock the ball up and a little toward the thief, who is nearly always first to it. It
  used to be hit so low that it lay almost dead on the ground.
- Loose balls are picked up from .78 m away, for both players. Farther than an arm the ball would jump into
  the hands by itself, so it stops there. The one who lost it needs a moment longer than the thief.
- Taking the ball away was the easiest way to win, and after a first cut it still was: pressing the button over and over got
  3.5 steals a game from Ostap. Now, for both players: a dribbler who minds the ball holds on to it more often than not
  although a hand gets there; after a hand came for it they mind it even more for two seconds, so a second try right away is
  worth little; and the ball is easy to take from somebody who dribbles on one spot for a second or two, or is out of breath.
  The same presses get about half a steal a game now, from anybody.
- Between moves the opponents back off instead of dribbling right in front of your hands.
- The opponents see these chances, too. When the ball is open and near they step up on the side where it is, leave
  the straight line to the hoop for it, and take it: a little less than one steal a game from somebody who keeps moving, two from somebody who
  often stops to think. Whoever only stands there in front of Lesia or Ostap loses it within five seconds in more than two of five cases.
  Around somebody who stands still they dare to go farther. Without that, a better defender stood so close that the ball was out of
  reach behind the dribbler, and standing around was safest on Hard.
  They never go past you for it, and not while you are on your way in: a steal that fails must not leave the hoop open.
- How well somebody minds the ball decides whether they hold on to it, not how close the defender stands. Before, a reach right after
  the check met a ball that nobody was minding yet, and pressing in the rhythm of the button still paid.
- Nobody reaches in the first third of a second after the check.
- "You ran it into their hands" is only said when you really ran at them. Caught while running away it says so.
- Every try that fails says why: too far away, still up in their hand, their body in the way, or they were ready for it. The reason for
  a ball you lost stays for 2.2 s, and the word about their shot right after it does not push it out.
- A fancy dribble is only a little easier to steal than a plain one, and players begin one only with the defender out of reach.
- A missed steal leaves you off balance for 0.7 s, or 0.5 s if you got as far as the
  ball. A ball in both hands cannot be stolen, and reaching for it does nothing.
- Q cuts back against the way you are going. Standing still, it goes toward your
  free hand. A defender who still runs the old way 0.4 s later loses their balance
  and slides on. This works for you and against you.
- The opponent slowly learns what you keep doing. It comes closer to a shooter,
  stays looser on a driver, and is harder to fool with a second crossover. It jumps at
  a shot a moment after it sees it, as people do.
- Opponents jump at shots they can reach on purpose. How many blocks that makes depends on who it is: Ostap about two a game
  on Hard, more than one on Medium and two in three games on Easy, everybody else fewer. What beats a
  shot blocker is a fake, so there is one: a tap on Shoot that ends before the take-off. A press
  that short used to be a hopeless shot.
- Whoever goes up at a fake is committed: that jump cannot block the shot after it and bothers it less.
  The same goes for you. Without this, the late jump at the fake came just in time for the real shot.
- An opponent sees through a fake with a chance that depends on the level, and that grows when you fake a lot.

## Movement and contact

- The shoulder shares the small button with the crossover, because there is no room for a third
  button under the thumb. The stick decides: straight into a defender within arm's length it is a shoulder,
  any other way a crossover. The button says which.
- The dribble moves share that button too. The stick says what you want anyway: at them, away from them, or
  neither. The shoulder waits until you have leaned on them for 0.15 s, so that brushing past does not start one. The direction counts from the defender if they stand between you and the hoop, and from the hoop if not.
- What the button says holds a little longer than it takes to appear, so a thumb that shakes does not change the move.
  A word that only changes because the players moved stays for at least 0.4 s if that move would still work, and a press in the
  0.2 s after a change gives the move that could be read before. A word that was there for less than 0.12 s does not count.
- A step back goes straight away from the defender if the stick no longer pulls away when it begins.
- A spin goes away from the hand with the ball, unless the stick leans clearly to the other side.
  A clear pull away beats the shoulder at once.
- A dribble move beats somebody the same way a crossover does: whoever still goes the wrong way a moment later
  stumbles. A defender who reads it loses nothing but a step.
- Off the floor the ball is never faster than it came down. After a low move the next bounce ends lower and the one after
  that brings the ball back up, so the hand never seems to pull it up through the air.
- Everybody has one shooting hand, for now the right one: jump shots and floaters go up with it, whichever hand dribbled.
  Layups and dunks go with the hand that has the ball, or with the one away from the baseline.
- A jump shot is shot with one hand: the other one only steadies the ball from the side, lets go when the shooting arm
  begins to push, and waits bent beside the face. Before this both hands stayed on the ball to the top, which looked like a
  push with two hands. Only the picture; the way of the ball, the timing and the chances are as they were.
- A crossover within 0.36 s after the ball has come up from between the legs, from behind the back or out of an in-and-out is
  on the beat. Until the time to read a crossover is over, the defender's legs push up to 55% less hard the right way:
  about 0.2 s for somebody who slides along, 0.07 s from a stand, next to nothing with set feet. Every time makes the
  next one weaker for a while. A fancy dribble without a crossover does nothing at all, and a short message says when it worked.
- A firm push to the side out of a slow dribble, with a defender within 3 m, is a first step: shoulders and weight go that way at once.
  Nothing in it knows whether it is meant, so nobody can see it either. Cross within half a second cuts back the other way,
  also when the thumb has let go by then (no fake stop then), but no longer once they really run the other way.
- Cross cuts away from the push also when both come in the same moment. It used to go by speed, and there was none yet, so about
  one in four went toward the push. It does not wait for the step: a press never waits.
- A shoulder fake only costs a defender something if they go along with the step, by how fast they go. Whoever stays loses nothing, and
  a little drift does not count. Eyes and legs are late, so it counts until the time to read the crossover is over.
  That is the same for both players, and it works like a crossover on the beat: heavy legs until the time to read it is over.
- Opponents believe a first step in 80 to 95 % of cases, by level. Every fake makes them more careful, every step that was meant less so.
  A careful one goes that way with only a fifth of its push for 0.34 s: little to make up for after a fake, but late for a real drive.
- A crossover toward the side that has the ball already keeps it in the same hand, in and out. It used to jump to the other hand for a moment.
- The light for the beat exists only in practice. Against the neighbors it would play the game for you. There the defender also
  never gets wary of it, so that you can try it again and again.
- The ring under you gets thick once your feet are set, after 0.16 s without moving, but only while the other one has the ball.
- The opponents do it too: Tymko hardly ever, Ostap most. Both players can take the ball a little earlier out of a fancy dribble.
- A press of Shoot during a step back or a hesitation waits for the feet and then goes straight into the shot.
- Opponents step back only against a defender who backs up, and drive past one who then comes flying.
- A loose ball is run down where it will be, bounces included, by you with the Rebound button and by the
  opponents. The weaker ones judge the path a little worse and sometimes start late.
- A finger that the browser loses never blocks a button or the stick for good: the next one takes over.
- There are no fouls, so a shoulder needs another price: stamina, a pause of about a second, and set feet
  beat it. Both players have the same shoulder and the same way to stop it.
- The first step answers at once. Full speed, a stop and a turn each take a moment
  more, so bodies have weight. The same goes for both players.
- Nobody steers in the air. A body mostly keeps the turn it took along from the
  ground, and after a layup it flies on past the hoop.
- The last step before a layup or a dunk bends toward the rim. A dunker brakes into
  the ring and hangs there, 0.12 to 0.42 s: the faster they came, the longer the swing.
- A short pull away from the hoop is a step back, and you keep facing the rim. Run
  away from it for longer than 0.2 s and you turn your back to it.
- Turning around is braked harder than letting go of the stick, so a change of mind
  costs less time than a stop.
- Bodies give a little before they stop each other. So does the fence. Someone who
  stands still holds their ground, and running into them costs you your stride for a
  moment. Two who push at each other are stuck until one of them goes around.
- Feet stop 1.9 m beside the side lines, however far out the fence there stands. That is for the full court lying across: only a loose
  ball rolls on to a farther fence, and the game stays the same.
- Running into someone who has the ball in the air does not move them.
- Nobody can be shoved over a line. With the ball you stop a step in front of a line
  unless you keep running at it, and so do a crossover and the run into a jump shot.
  Whoever catches the ball in the air above the court lands on it.
- After the whistle nobody stops on the spot. The legs run out over the line, then the
  player turns and strolls back.
- The dribbler turns their body between the ball and a close defender, and changes
  hands without a key.
- When play starts, the ball is safe in both hands until your first step, for at
  most 1.2 s.
- A pass or a loose ball is carried around the body, never through it. After the
  whistle the ball bounces off players. During play the hands decide who gets it.
- The game itself moves bodies, not feet. Feet, leans and swinging arms are drawn on
  top of that. A foot stays where it was planted, and footsteps, squeaks and dust
  come from the feet you see.

## Finishes near the hoop

- No new button: the stick picks a floater, a euro step or a reverse, and the big button says which.
- A pull-up from farther out stays a jump shot, and a tap on Floater is a fake. Steering around somebody stays a
  layup: a euro step takes a clear push to the side with room for two steps, and none leads behind the board.
- The reverse comes up only where it pays: from 3 m or farther. Closer in, a layup is there sooner.
- They only come up when a defender is close enough to matter. A dunk always goes before them.
- Most thumbs leave the stick just before they press. For 0.35 s after that a sprint still counts as the
  dunk it was, and goes on for one more step. Before, the dunk was gone after 0.05 s. A layup stays for 0.2 s only,
  because a pull-up jump shot begins the same way. The opponents get the same.
- All three count as layups on the results screen.
- A floater leaves the hand before the top of a normal jump, so it is hard to block, and scatters a little more.
- A euro step takes the longest. It beats whoever jumps at the first step; whoever waits for the second can still
  get it. A jump during the steps goes for the straight way, because nobody can know where the second step ends.
- Nobody blocks a ball through the ring and the net any more, whatever the shot was.
- Lesia likes the floater and the reverse, Ostap the euro step, Tymko rarely does any of them.

## Height and weight

- Everybody has a height, a weight and a few talents (`BUILDS`), and speed, jump, reach, strength and breath
  follow from them by one formula for all. You are of the usual size, 1.92 m and 88 kg, so your own
  timing did not change.
- Taller means higher hands for a shot, a block, a rebound and a dunk, and longer arms. In return the ball
  bounces higher and is easier to steal.
- Heavier means harder to push and a stronger shoulder. In return it takes longer to start, stop and turn,
  a jump gets less high for the same talent, and a sprint costs more breath.
- Top speeds differ by 5% at most. In life it is more, but defense in this game lives from two players
  who run about equally fast. Weight shows in starting and stopping instead.
- The same move with only the body changed: against a usual defender a jump by somebody of 1.70 m stops half of the shots tried,
  one by somebody of 2.12 m nine of ten. A shoulder from Ostap sends you back about two meters, yours sends them back less than
  one, and Tymko 1.8. Feet that are set hold, but against somebody much stronger they give a step.
- Somebody stronger who leans on you moves you, even with your feet set, but then more slowly. Somebody weaker does not.
- Dunking takes a hand well above the ring. Lesia does not get there, so they lay the ball up.
- A hand that gets above the ball bothers a shot more, and one that stays below it bothers it less, by a quarter at most.
- A figure is drawn by scaling the whole body. The mover then sees the world in lengths of that body,
  so hands, feet and ball still meet at any height. Longer arms are drawn longer.

## Who you play, and how hard

- The person and the level are two choices. The level stays when you pick somebody else.
- Everybody is tuned on one level of their own: Tymko on Easy, Vasyl, Marko, Lesia, Halyna, Zlata and Ihor on Medium, Ostap on Hard. The other two
  levels follow from it. Whoever already played keeps the level of the person they played last.
- A level is a step on one ladder of skill (`LADDER` in `src/config.ts`): how fast they see, how well they judge, how
  steady they shoot, how often they see a chance. Somebody who is better or worse at one of these than their level stays so
  by the same factor on another one: Lesia shoots better than others on every level, Ostap worse.
- What somebody is known for has to be true on every level. At first Tymko blocked more shots than Ostap on Easy and Medium,
  because a slower eye costs a blocker most. Now Ostap keeps most of their eye for a shot on every level, and Tymko makes up
  their mind later. `tests/support/season.ts` checks on every level that Ihor blocks the most, Ostap comes second, and Zlata steals the most.
- The body, the moves and the favorites do not change. I tried a fitter body on Hard as well: it moved the win rate by no
  more than a few points, so the simpler and more honest rule stayed.
- So the same level is not equally hard for everybody. On Hard, Ihor and Ostap are the hardest, because of what the body adds. Ostap does not have to be the toughest of all.
- Nobody sees anything sooner than 0.17 s, about as fast as people do.
- Vasyl is the first left-hander: every play starts with the ball in the hand somebody shoots with (this holds for everybody), and
  `strongSide` makes them rather go past you on that side, about two times in three. That is a look, not a weakness: a test defender who waits on that side wins no more
  often, because they see it and change sides, and even with the side fixed a defender off the line leaves the shot open.
  Fakes are the other half (`fakeShare`, `fakesFrom`): from farther away than others, because the jump is too low to shoot over a hand.
  The scripted player of the balance check goes up at about six fakes in ten. Somebody who stays down wins about 7 points more on Medium
  than the table says.
- Ihor is not a basketball player but a handball goalkeeper. A tall slim shot blocker was the plan, and a second Ostap would have been
  dull. So Ihor does what a goalkeeper does: stays within about 3.5 m of the hoop (`staysWithin`), jumps with arms and legs spread, and throws
  from far out (`longShots`), because their goal is empty anyway. That leaves the shot from outside open, and it is the way to beat them:
  the scripted player wins clearly more often when it mostly shoots from outside than in its usual way.
  After a few of your shots from out there Ihor comes out by up to 1.4 m more on Medium (`comesOut` times `learning`),
  0.35 m on Easy and 2.5 m on Hard.
- `longShots` stays small: at first Ihor threw from outside in two of three plays and made one in seven, and most of a game was misses.
- With a perfect moment for every jump Ihor blocked eight shots a game, and nobody could score inside. So they jump a little late, and leap low.
- New neighbors are looks, body and motion first. How they play, what they are good and bad at and how hard they are is one step for everybody, later.
- Halyna drives a trolleybus: work gloves, reflective straps, glasses pushed up into the hair. After a win they turn a huge steering wheel.
- A way of playing for Halyna is built and switched off (`posts` in `BUILDS`, `src/sim/post.ts`): back to the basket, a push with every bounce,
  a hook over the shoulder, and a fall if you step away in the middle of a push. `tests/back-to-basket.test.ts` keeps it working. Open: how often
  the fall may happen. A test defender who tries for it every time gets about five a game.
- Zlata lives from quick hands (`hands` in `BUILDS`): whoever minds the ball holds on to it less often against them, and they can
  reach again sooner after a miss. For everybody else that number changes nothing. They wait for a real chance, so somebody
  who only stands there with the ball loses it within five seconds six times out of ten, on every level.
- Marko is 1.70 m and dunks. With their arms that takes a jump of about 1.3 m off a run and 0.9 m from a stand. That is the edge of what the best small
  dunkers do, so `spring` in `BUILDS` goes above 1 for them alone. The rest pays for it: short reach, not much endurance, and an
  eagerness to jump that a fake punishes. Their dunks can be blocked by somebody who waits in front of the hoop and jumps early.
  After such a block Marko, like everybody who dunks, lays the next ones up more often.
- The title is a hopscotch in chalk, seen from straight above: a box for every one of the eleven floors, so there is room for three more
  neighbors. The boxes show floor and painting; the name is on Play and on the neighbor's own page. A tap on a box opens that page, where
  they stand in their box. Play is in the same place on both. Yellow means chosen or go.
  The level is circled by hand: the owner liked that better than boxes.
- The title explains nothing. How to play has a page of its own, and Install the game is in the settings.
- Every page around a game is chalk on the ground, seen from above, and answers one question. The yellow slab, the row of choices
  and the hook that leads back lie in the same place on all of them (`src/ui/page.ts`). If something does not fit, it gets a page
  of its own and not a smaller size.
- How to play is eleven drawings with a sentence or two each, one for every floor (`src/ui/lessons.ts`). The ball rolls along the
  dots to the one that is open. Opened from a pause it leads back to the same game.
- The kind of game is chosen where you choose whom to play: a row of hopscotch boxes on the ground in front of them, squares for points
  and rings for minutes. The yellow one is your game, and Play says it in words. Any swipe moves at least one box and a quick one up to
  three more, a tap takes the box under it, so no thumb has to be exact. The list may grow (`GAMES`), the row only gets longer.
- Settings are only what can be on or off: a box each, with a drawing. What is on is yellow and has a tick.
- The pause shows the players from straight above, exactly as they stood, and four choices. The help and the switches that were
  there are in How to play and Settings, one tap away. After Resume nobody moves until the camera is back, about half a second.
- The results keep the score as a yard does: a stroke for every point, the fifth across the other four. Everything that was
  counted has a page of its own, as "3 of 5". The winner stands on the left, so Rematch lies where Play is.
- The chalk of the title is drawn on the page, not on the ground: from straight above that looks the same, and it stays a real button.
  Only the ground, the ball and the box somebody stands in belong to the yard (`src/render/title-yard.ts`). The layout is in
  `src/ui/hopscotch.ts`, and `tests/title.test.ts` checks it on 15 window sizes.
- Every neighbor you have beaten lights a window in the letters of the name.

## How they look

- You and the neighbors are sculpted finer than the crowd (`fine` in `outfits.ts`), with rounded
  muscles, folds in the cloth, a nose, lips and eyelids, single fingers and laces.
- Proportions are those of real people, 1.92 m tall before each one is brought to their own height. `tests/fine-figure.test.ts` measures neck,
  shoulders, arms, knees and calves in centimeters and compares them with what people have.
- Everyone has a build of their own: Tymko is a thin teenager, Marko short and springy, Lesia an athlete with narrower
  shoulders and softer features, Ostap broad and heavy. Height and thickness come from the same
  meters and kilograms that the rules use, so what you see is what you play against.
- The finer figure runs through the same rings as the simple one. Joints, reach, grip on the ball and
  the outline behind another player are the same, so nothing about the game changes.
- It is still painted and made in code: no pictures, no scans, no outside models. Strokes of slightly
  different color stay visible, and paint gathers in the hollows.

## How they move

- No motion capture and no video of real players. The numbers come from published
  measurements of players and from coaching breakdowns: how long a jump shot loads, where
  the ball is set, which foot a layup leaves from, how a body swings on a ring.
- With nobody near, the dribble is high, loose and a little uneven. With a defender there
  it is low and quick, on the far side of the body.
- Fancy dribbles come by themselves in short routines with plain bounces in between, each character with their own. They
  need room (from about 1 m to a defender on), stop when somebody comes closer, and never come in a sprint. On a jog the ball comes up
  higher, because the body is up. The feet go apart before a ball that goes through the legs.
- Three layups: laid up on the run, rolled in past an arm, and up off both feet from a
  standstill. Three dunks: one hand, two hands, and a windmill, which needs top speed and
  a beaten defender. Where several fit they take turns. None of them
  gives a bonus.
- Three more dunks are picked with the stick after the press: tomahawk, reverse and 360. They are only for show:
  same way to the ring, same chance. Ostap likes the tomahawk, Lesia the 360, Tymko the reverse.
- With the defender beaten at top speed, every other dunk is one of the four big ones, also without the stick.
- During a dunk the camera comes 2.6 m closer, as long as both players stay in the picture. Not with reduced motion.
- Celebrations are only the picture: the game never waits for them and no button starts them. A small
  one follows an own basket; a big one follows a dunk, an outside shot or a basket right after the
  defender lost their balance; another one follows defense that ended the play (the shot clock ran out,
  or a blocked ball went over the line). They last 1.3 to 3 seconds, take turns, and end the moment play
  goes on or the ball is in their hands. After a dunk they walk on right away, so then nobody picks one that
  needs both feet. After the last basket the winner does one after the other for as
  long as the results are on screen; on an upright phone the camera turns a little further to them, so wide
  arms fit in. All of them are in `motion/shows.ts`, and who does which in `style.ts`.
- Half of the wins are celebrated with the ball. The winner fetches it, dribbles it back near the middle, and then: Zlata spins
  it on a fingertip, Marko puts a foot on it, Vasyl sits down on it, Halyna drives a lap with it as a steering wheel,
  Ihor kicks it over the fence, Ostap holds it up in one hand, and you, Tymko and Lesia throw it up. Who does what is in
  `PRIZES`. The practice bot throws it up as well.
- The ball is really fetched, carried and kicked by the rules' side of the game, not only drawn, so it never jumps from the
  corner into somebody's hands. It has its own dice, so no score and no shot depends on it.
- While somebody celebrates with the ball the camera after the game stands farther back, so the feet and the ball are in the picture.
- You, Tymko, Lesia and Ostap each run, rest, stop and celebrate in their own way. This is
  only drawn. The numbers behind all four bodies are the same.
- Between plays the ball handler dribbles to the mark and picks the ball up there.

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
  with it, Jump and Steal without it, Rebound while nobody has it. The small one does what it said when you
  touched it, even if the ball changes hands in that moment.
- In a tall window the camera comes closer and looks lower, so the players are not
  tiny and stay above the thumbs.
- The buttons stay plain and round, with a word and no picture.
- The big one turns red while a press would be a dunk. White is for a press. It stays ochre while you hold it on defense, and does not light up when they shoot: the owner found that it gives away too much.
- On defense the big one says Guard, and Jump once they go up. A fake gets the same word as a shot, or the button would give it away.
  While the ball is loose it only gets a light edge, and turns white once you are on your way to the ball.
- The small button rests for 0.3 s when the ball changes hands, so a second tap on
  Steal does not turn into a crossover.
- A palm that rests on the left half does not hold the stick: the next finger takes
  it. Close to the edge of the screen a shorter pull is enough to sprint.
- After the last basket the results ignore the thumbs for 0.9 s, so a late jump
  does not start a rematch.
- A tablet with a keyboard shows the controls for whatever you used last.

## As an app

- The game always starts from its copy on the device, even with a connection. So it opens
  at once, and a weak signal can never leave it half loaded.
- A new version arrives in the background. The title reloads by itself to show it; during a
  game it waits until you are back on the title.
- A version is stored whole or not at all. Checksums turn down a mix of two.
- It fills the whole screen on Android. iPhones keep the bar with the clock.
- It turns with the phone and does not insist on sideways.
- "Install the game" shows only where the browser can do it, and not in the app itself. It lies
  below the switches in the settings.
- The icon is the two blocks as an 11, chalked on the court, with the ball in front. The game draws it itself
  (`tools/lab/icon.cjs`). The app opens with the same picture on the same ground, so there is no dark page before the title.
- A phone or browser without 3D says so, instead of opening for ever.
- Back pauses a running game instead of closing it, because a thumb near the edge of the
  screen makes that swipe by accident. From the pause it goes to the title, and from the
  title it leaves.

## Screens

- The game pauses itself when its window loses focus.
- Who you play, how hard, the kind of game, sound and Guarding help are remembered.
- What can be drawn in the yard is drawn there: words in chalk, numbers on the scoreboard. The upper edge only keeps Pause and one line that
  says why something happened: that is too long for the court.
- Pause is two strokes of chalk without a box around them.
- Stamina is only the ring under you: the owner found a bar as well too much. It empties toward both sides, because in whole
  games on a phone held sideways its front was below the edge of the screen 6 to 11 % of the time, and the sides never were.
  Out of breath the whole ring beats in bright red until you can sprint again.
- Scores and clock stand together on the backboard: an old electronic scoreboard, yours on the left, theirs on the
  right. You look there when you shoot, and the clock never left the picture in tests. Drab metal, rust and dull lamps
  of one color; a faded stripe of paint under each score says whose it is. Its lamps get dim but never go out, because
  then an eight would read as a six. A new score blinks, and so does the clock in its last four seconds. The lit floors
  show the score as well: points past the eleventh floor light a lamp on the roof each.
- When the page after a game comes up, the scoreboard goes dark. That page has the score in big numbers, and the edge of
  the picture cut the ones on the board in half. With the next game it lights up again.
- Every word during a game is chalk on the court: on the glass are only Pause and the buttons. A reason has no room for a
  sentence there, so it is the word itself: "Too close" and not "Stolen", which can be seen. How to play has the sentences.
- Nothing says in words that the ball has to go out after a rebound: the arc lights up, and How to play explains it.
- The calls lie in front of the hoop. Near you, they slid out of the picture or under the thumbs, because the camera runs
  along to the hoop: in played games on a phone held sideways a call could be read for about half of its first 1.2 seconds, in front of the
  hoop for more than 80 %.
- If the ball was loose after they stole it, "Loose ball" comes first, and the reason once they have it.
- "Loose ball" lies on the court like the words for your shot, larger and near the ball. That you were blocked can be
  seen, but not always that the ball is still in play.
- One small word for your own shot lies on the court instead: its timing, or the name of the dunk. Up there it covered
  your own lit block, far from where you look. It lies on the side with more room, off the thumbs and never behind the
  fence. It is always the worn white of the court lines, under the same light and shadows, so that it belongs to the floor
  and does not call for attention. How closely a shot was guarded can be seen, and practice is where the timing is learned.
- Each neighbor's painting says who they are without a word: Tymko a podium with three first places, Marko a grasshopper,
  Lesia a thread through a needle, Zlata a magpie with the ball, Ostap a wardrobe, Vasyl two left house shoes, Ihor an
  octopus in goal, Halyna a trolleybus from behind. It lies beside the paint, because in the middle both players stand in front of it. It is gone soon
  after play begins, so that the words for your shots have the floor to themselves.
- The small ones beside the court show whom you have beaten. The level does not matter.
- A stumble after your crossover scrapes a streak into the paint, as long as they slide, and it stays for the game. Only
  yours count, so the court remembers your best moves. The streaks are pale: dark ones looked like shadows.
- The circle for the timing is only there in practice, and it fades. On Easy it would teach the circle, which is gone on Medium.
- In Shooting practice the circle that closed in on you stays on the court as the mark of that try, and moves up to the one before.
  It says early or late and how much, without a word or a number, and all eleven can be compared at a glance. After the
  third try the words early, perfect and late stay away, because by then the marks say it.
- A mark counts the moment and not the basket: a perfect release may miss, and that is no reason to change anything.
- You are walked from place to place, and only Shoot does something there. The stick and the small button are dim, and the
  scoreboard is dark, because nothing is counted.
- The row bends a little, and the next place is dotted, so that nobody takes the circles for lines of the court. The dots
  come once the ball is gone: before that, nobody knows how large the mark in between will be.
- In Dribbling practice the tries are a snake and not a third row of circles: what counts there is how long you go one way before you cut
  back, and a bend shows exactly that. It lies where you ran. An early press is not called wrong ("Wait longer"), because against a
  neighbor it sometimes works. The end says how often the bot really went the wrong way, and that neighbors do so less often.
- In Defense practice the circle closes in on the shooter's feet and not on the ring under you. From the middle of the court they
  hide you and your ring, and their feet are what you have to watch in a game. It helps with the first four tries only, or
  you would learn the circle. A circle that springs open again would give every fake away.
- Defense practice says Hold Guard and Let go in chalk at the shooter's feet, until one try was in time. That letting go is the
  block is what nobody guessed.
- The end of a round says how many were in time, and that big is early and small is late. Helpers who
  looked at it fresh did not understand it without words. The lines of the court nearly go, so that only the row is there.
- At the end the row gets feet and a face. The head is a circle of its own, because the last try may be too small for a face.
- A player or a ball hidden behind a body shows through it, as a dark shade. In the color of the shirt it mixed with
  the shirt in front, and nobody could tell who was who.
- Only a dunk of theirs says what your defense was missing. After every shot it was too much to read.
- After the game the winner walks to the middle, in front of their lit block.
- All numbers is the court itself with a mark for every shot, where it was let go: filled if it went in, an empty ring if it
  missed. As a table it was sixteen numbers that could belong to any game. Marks at the hoop push each other aside, but never
  across the arc. What a place cannot show stays in words: dunks, perfect releases, rebounds, steals, blocks.
- A slow computer draws fewer pixels, and gets them back when it can.
- When the ball changes hands the camera swings over gently instead of at once. On
  defense it stands higher and more to the side, so you do not hide the ball handler.
- The pause shows, very small, how many pictures per second the last stretch of play had,
  and how far the sharpness was lowered to get there.
- If your system asks for less motion, the camera does not kick or drift.
- With a defender close the ball bounces lower and quicker (0.65 m and 0.45 s instead of 0.70 m and 0.47 s). Quicker still
  would have made it easier to take the ball from somebody who stands there: the hand meets it more often.
- A spin, a step back or a hesitation that begins in the middle of a bounce lets that bounce come back to the hand first,
  instead of pulling the ball up from wherever it is. The button answers as fast as before.
- In a round of shooting practice only Shoot is awake, and you are walked from place to place. Moving would change the kind of
  shot and with it the right moment, and a resting thumb drifts. The game itself sees to that, so no key gets around it. The
  basket keeps its usual chances: practice shows whether the release was good, not that it goes in.
- Zlata has 3 cm more leg, Lesia 4, and as much less trunk (`legs` in `STYLES`, on the body of 1.92 m), at the same height and reach: the
  picture changes, the rules do not. In a deep crouch the hips still get as low as anybody's, so a slap on the floor reaches it.
- The women's bodies in `shape/woman.ts` follow measured people, not the eye. The chest is fullest at 71 % of the height without a
  sports bra; ours wear one, so it sits at about 73 %. A jersey hangs from there to the waistband instead of clinging.
- In a round of Defense practice letting go is good from .25 s before their feet leave the ground until .165 s after: measured, that is
  exactly when a jump gets to the ball, so that no blocked shot is called late. The first time you let go counts, not the jump, since whoever is
  much too early does not jump at all. Three of the seven tries without a circle begin with a fake, and the shot comes at least 1.1 s after
  it: any sooner, and the right answer to the shot would still count as a jump at the fake.
- Marko is the most muscular, by the owner's word, and of three builds (gymnast, sprinter, wrestler) they picked the gymnast: shoulders, arms
  and back over a narrow waist. `shape/man.ts` builds a strong man's body from a few values. The jersey is tucked in, or it hides the back.
- Ostap is a weightlifter: thick everywhere, a strong belly, the tank hanging over it. You are a fit all-rounder, less than Marko. Only Marko
  tucks the shirt in, so the three are told apart from behind too.
- The ball seen through a body keeps its orange and shows its seams, turning as the real one does. As a flat orange disk it was taken for a
  stain on the yellow shirt. The owner picked it over a ball in chalk lines.
- In a round of Dribbling practice the dummy goes along with every firm push, and falls for each Cross that comes 0.2 to 0.5 s after it, and
  for no other. In a game the same moment is only a chance, 20 to 68 % by person on Medium. Practice teaches the moment, so there a dice roll
  would only teach that it does not matter. Only a push to the side counts, from 70 % of the stick on, as in a game.
- There it stands half a step to the side, on the side that is not asked for, and the camera stands higher and farther back. Straight in front
  of you it was hidden behind your back at the very moment you have to watch it, and the higher camera alone changed little. In this round it
  also swings less after you, because the words lie on the ground.
- The player got a friendly face, Marko a grin with a small beard on the chin, Ihor a full red beard: three men who are handsome in three ways.
  The owner picked each from three. Marko's flat top and Ihor's knot stayed, they are how one knows them from far away.
- Marko's face is painted lighter in the middle than the rest of the skin. At dusk it was one dark tone, and nobody could read it.
- Halyna, Vasyl, Tymko and Ostap kept their faces but got the finer eyes of the others, each their own: Halyna's
  a little sleepy and without make-up, one of Vasyl's half shut from taking aim, one brow of Tymko's already up, and a scar
  through one of Ostap's. The top of the skull under thick hair is left out to pay for it.
- Who loses their feet after a crossover shows it in their own way, and it comes from what they are. Ostap: a big step that cannot stop. Zlata:
  one foot far out, nearly sitting, with a hand on the ground. Vasyl: head and shoulders go without the feet. Tymko: long legs cross, the arms row
  for balance. Marko: two hops on one leg. Lesia: one full turn, and back. Halyna: both heels into the ground and both hands on the wheel. Ihor:
  the whole body goes for the wrong corner of a goal. Only the picture: how long the legs are heavy stays in the rules. Only the player still falls
  the way everybody did.
- A shoe stays where it comes down, and the body goes over it. In the first version the shoes went along under the body, 1.5 to 3 m each
  time, and the owner saw it at once: nobody slides that much.
- That big picture is for feet that are lost for more than 0.3 s, once or twice a game. Whoever was only caught, or went along with a fake, goes
  the wrong way with head and chest, and the steps and the guard stay: with the big one every time, everybody looked easy to fool.
- The sun shines from behind you, not from behind the houses as before: there it showed only the dark side of everything. A game
  starts at the time on the phone, and the light moves on five hours with the score of whoever leads (or with the clock). A game begun
  from nine in the evening until one runs on until sunrise at six instead: the owner chose it, because five hours of night all look the same. From seven on a game
  already lasts a little longer, so that no minute makes two kinds of game. In the
  evening the shadow of the houses climbs the towers, and when it has covered the court, the lamp comes on. The phone's clock is read
  before a game and not during it, so the light never jumps. Summer or winter makes no difference: the sun of this yard always goes
  down at the same hour. `DAYLIGHT` in `src/config.ts` can pin the hour of the start and holds how many hours pass.
- Between the last sun on the court and the lamp the shade is lit more than it would be outdoors, and warmer. Measured, lines and
  jerseys would sink into the court there. No hour may read worse than the old fixed dusk (`tools/lab/yard/readable.cjs`).
- The basic court has the colors of the first version, the owner's choice: olive with brown patches, as on the opening picture. It got
  them from a lamp so warm that gray-green paint looked olive. The light has the color of the hour now, so the warmth is in the
  paint (`src/render/court/courts.ts`). Other courts come as choices.
- Behind a page of chalk the ground looks the same at every hour: the opening picture goes over into the title without a change, and
  the chalk always reads alike. In a game the same paint lies in the light of the hour.
- No hand takes a ball while any part of it is over the ring, as in real rules, and nobody reaches for one through the net. Hands pull a ball in
  from up to 0.8 m away, which is fine for a loose ball. At the ring they pulled it down through the hoop, and the basket did not count.
- A town stands around the yard, laid out as real ones are (the first one was only rows of houses behind the towers, and a picture from
  the sky showed it). It is written down as a plan, streets first: a long street up to a cinema, an old winding road that is older than
  everything and crosses it all, houses bent around yards, each with its ways to the doors, and small houses where the old road climbs.
  The ground with all streets is one painted map, the houses are one mesh with windows drawn by the shader, both made from the same
  plan. `tests/town.test.ts` holds the plan to its rules: no house on a road, no footpath through a house,
  no street that ends in the grass, nothing taller than the towers allow. The middle behind the ring stays pale and calm.
- The court lies inside the town, a little off its middle. Behind the camera the town goes on over a boulevard and a park to a river
  (`town/around.ts`). In play no camera looks there, so that part is a mesh of its own, drawn only while the camera comes down from the
  sky, and play costs what it did before. The test walks through everything that play leaves out and asks whether a camera could see
  it, from the places and angles measured in whole games (`tools/lab/yard/looks.cjs`). `tools/lab/yard/sky.cjs` draws it all as a map.
- A game begins with the camera coming down from the sky (`arrival.ts`, `way-down.ts`): the page goes under in a cloud, the camera falls
  out of it above the clouds, through another one, and down over the town to the court. It takes about four and a half seconds, and a rematch
  takes a shorter way of two and a half. A touch or a key skips the rest and is no press in the game. Practice, a pause and whoever asked
  for less motion stay on the ground. The rules wait until the camera is nearly down: no clock, no stamina, the same first ball.
  The buttons and Pause come back just before that. Pausing up there cuts to the court, because the pages hide what the air shows.
- The clouds of that way are the one thing here that is not painted: the owner wants them as real as can be, and the camera to go through
  them. So they are a volume, and the shader walks through it along every line of sight (`clouds.ts`). The sky during a game keeps its drawn clouds. They are
  worked out in a small picture of 200 lines, where nobody sees a difference in something that soft, and in fewer lines yet on a phone that
  falls behind. Nothing is loaded for them: the phone works out their shape behind the title.
- Nobody sees the town being built inside the first cloud. Usually it stands long before; a phone that needs more than three seconds more goes
  straight to the court that one time. While everything is white, no picture is drawn twice, so the phone has all its time for building.
- The country around the town has fields, woods and the roads that leave it, until the haze takes them. Without it the town lay on a
  round green plate.
- The town is built in small portions behind the title, which looks straight down. Built at once, it kept the first picture waiting
  almost a second longer on a slow machine. While it grows, the game does not judge how fast the phone draws: those frames do more
  than draw, and the picture would turn coarse for the first game.
- In morning mist the town fades with the towers, so that nothing farther away is clearer than something near.
- The near light draws its shadows into a picture made here instead of the library's own. With one channel of color instead of four
  it takes 12 MB less memory and there is less to write in every frame; nobody reads that color. Not one pixel looks different
  (`tools/lab/yard/shadow-proof.cjs`, `memory.cjs`).
- Marko gives a dunk away: they back out to the middle behind the arc, stand there for a moment and then come straight down the lane. It is
  the run-up a dunk needs under the same rules (`runUp`), not a sign for the player. Whoever waits in front of the hoop instead of following
  them out turns nearly all of those dunks into layups. On Hard it happens about half as often as on Easy, but it stays.
  Marko may notice you waiting there and stop for a jump shot instead, seldom on Easy and nearly always on Hard.
- Ihor comes out after baskets you MADE from outside, and no longer after shots you only took (`drawnOut`; replaces the line on `learning`
  above for them): about three on Easy, two on Medium, one or two on Hard. One from inside sends them back by as much. So you can see
  why they move. Out there Ihor stands too
  close and backs up facing the ball, as a goalkeeper does, so it is easy to get past. Without this, shooting from outside all game was the
  best way to beat them, on Hard most of all. Now changing is: out after a basket from outside, in after one from inside.
- Lesia gives the outside shot away with the feet: a sprint to the left wing, a hard stop, and then mostly a quick shot, since nobody shoots well
  on the run. In the air or too close to them at the stop, you may get a step back first, seldom on Easy. The owner chose it instead of a charge at
  you with a step back, which was tried four ways: a simulated thumb never backs away, and every charge made a driver of Lesia. The pause after
  the stop is as long as the feet need to show it (about 0.4 s on Easy, 0.25 on Hard).
- Neighbors fall for fewer crossovers, and fewer the harder the level; Medium used to be worse than Easy. Every one they see makes them wise for a
  while: they believe the next one less and go along to the side less hard, which is also the price, since a straight drive is then better against
  them. The rules of stumbling are untouched, so yours is as it was.

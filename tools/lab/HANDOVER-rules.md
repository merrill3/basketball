# Handover: rules

Written 2 January, at the freeze, on the combined version 00c3ad7. For whoever goes on with the owner's three points about the rules
and the shot fake. What the owner decided stands in `CLAUDE.md`; this page says what is measured, half done and open.

Nothing in the game has changed from this branch yet, only tools in `tools/lab/`.

## The owner's three points, in their words

1. "Players shoot form behind the backboard rn. Smhw it isn't counted as out of bounds."
2. "I said I wanted timed modes to be 2/3 in scoring instead of 1/2. It wasn't addressed"
3. "Realistic pump fake animations. It doesn't need its own button, pressing shoot shortly works already. Also, added to game
   mechanics if it hasn't been already, albeit checking in with the other sessions for possible error that could arise"

## Point 2: done in the combined version

Played on an imitated phone in a game on the clock: 2 inside, 3 from outside. It was 1 and 2 in the live version 49ed3d5, which is what the
owner saw. Open, as a question to them some time: the neighbor's page never says what a basket counts.

## Point 1: found and measured, nothing built

Two different shots. 200 games for each neighbor and level, against the scripted player (`tools/lab/behind.ts`):

- **A, a jump shot from behind the glass.** No rule stops it. Neighbors 0.5 to 17 in 100 games, the scripted player 1.5 to 34; 3 of 698
  went in, 482 hit the back of the board, 444 came within 2 s of a rebound.
- **B, a layup that takes off from under or behind it.** Tymko 1.0 to 2.4 a game, Marko 0.3 to 0.6, everybody else 0.2 or less. 27 to 31 % go
  in, other layups of theirs 60 to 75 %. The cause is `driveIn` in `src/sim/opponent.ts`: who dunks presses only once they have run under the ring.

The owner was shown a picture of the two and answered on 2 January: **"Both, but mostly A"**.

Open, the next question to them: what happens to somebody who shoots from behind the glass? Out, and the other one's ball, as in a real game
(Rules would pick that); or Shoot does nothing there; or the player steps out first and lays it up. Build nothing for A before they answer.

Agreed with Traits: they mend B themselves, as a step of its own with numbers before and after. For A they teach the neighbors to carry the
ball out to the side first. Rules pushes the rule, tells them the exact condition and the commit, and both go to the
orchestrator together. Reverse layups must stay possible.

## Point 3: the shot fake, half done

The owner to Bodies on 2 January: "go ahead with the pump fake". The plan they had been told: about half a second instead of a
third, the ball going up as in a real shot, the body drawn to match.

**The rules half is in `tools/lab/fake-rules.patch`**, made on 756340f. On a branch with the newest `claude/audit`:
`git apply --3way tools/lab/fake-rules.patch`, and delete the patch in the commit that brings it in. What it does:

- A fake goes on along the way of the shot it began as, at the same pace, so the two look the same until the ball comes down, however
  short the press. Measured from the press, you from a stand: at 1.86 m after 0.33 s, there until 0.43, down at 0.60. The fake itself, from
  letting go, is 0.44 to 0.58 s.
- `SHOT.fake = { height, shown, down }` replaces `fakeTime` and `fakeHeight`. `PlayerState.fakedOf` is the time from the first bend to the top of
  that shot. `fakeShows()` in `src/sim/shooting.ts` is the one place that says how long a fake reads as a shot: until the ball begins to come down.
  Before, it was half of the fake. The game, the ring in practice and the neighbors use it (one line in `src/sim/opponent.ts`, Traits agreed).
- The one line in How to play the orchestrator agreed to: "Baskets light the floors of your block."
- Tests. New: a fake looks exactly like a shot until the ball comes down. It found the ball jumping 20 cm forward halfway up, now mended.
  Changed: `hand-moves`, "starts anew after a fake", presses Cross later, because the fake ends later. `finish-choice` counts 40 games instead of
  15 for the euro step; the floor is the same.

With the patch the whole suite passes (858, 1 skipped) and the typecheck is clean. **Rates are not measured yet.**

**Still to do, in this order:**

1. In the view, let `shotProgress` go on during a fake from where the shot was, and stand still where the ball stops going up. `shotKind` stays null.
   Bodies asked for it and draws from it. Check `src/render/guard.ts`, which reads `shotProgress`.
2. Push, and write Bodies the commit. Their half is on their branch (a227a94, inside 37be69f) and still draws by shares of the old
   length; they rewrite it. Neither half goes into the combined version alone.
3. Measure before and after, each neighbor and level on its own line, 200 games or more: `your-fakes.ts` (yours against them), `their-fakes.ts`
   with the thumb `guard` and the scripted player, wins. Traits' reference is their 2826dad. Vasyl and Lesia in any case: shot fakes are to be
   what Vasyl is best at, so their points after a fake, blocks and steals must not get clearly worse. If bites or wins move noticeably, ask Traits first.
4. Tell Traits from when a person can tell a fake from a shot (when the ball begins to come down, 0.27 to 0.41 s after letting go). Neighbors
   decide whether they read it in the first moment they see it, which the picture no longer shows. Traits moves that themselves.
5. Look at Defense practice and at `HANDS_UP.fooled` (0.5 s) by hand. Their tests pass, but both were set for the shorter fake.

**Numbers with the old fake** (300 attacks each): from 4.8 m neighbors jump at 13 % (Halyna, Hard) to 69 % (Marko, Easy) of first fakes, from outside
the arc Ihor and, on Easy, Marko never. Blocks on a shot right after a fake: Marko on Medium 18 to 5 %, Lesia on Hard 46 to 27 %. A simulated slow thumb
on Guard jumps at 72 to 79 % of Vasyl's fakes; it beats Vasyl on Hard in 29 % of games, without their fakes in 42 %.

## Finds, for the owner or the list, not changed

- Dribbling on after a fake is allowed without limit. In real basketball that can be a double dribble. A question for the owner.
- Close to the hoop a short press is a layup, so there is no fake there.
- A press on Cross during a fake is lost, as before. With the longer fake that window is longer.
- `finish-choice`: over 160 seeds a picked reverse comes out in 32 % of cases, before the patch and with it 34 %. The floor in the test is 35 %; it
  passes only with its 15 seeds. For Traits.

## Not tested

No real thumb and no real phone. The patch has only been looked at as numbers: no picture of the game with it has been made.

# Handover: bodies

Written 2 January, at the freeze before a release ("Freeze, then release. We'll start again later", the owner). For whoever goes on
with how the people look and move. What the owner decided stands in `CLAUDE.md`. `HANDOVER-characters.md` still holds for the
skeleton, the crowd, what is fragile, and moving `main`; this page only has what came after it.

## Where it stands

- Finished, combined and tested: everything up to 685cb6a. Faces, bodies and finer eyes as the owner picked them, a reaction of
  their own for all eight when they are fooled, shoes that stay where they come down, and the one-handed jump shot.
- Judged by the owner: Lesia's reaction ("looks natural now") and the jump shot ("shot looks right"). Not judged: the reactions of the other
  seven. Zlata no longer slides, which changed an idea the owner had said yes to; they were told and have not answered.
- **Half done: the shot fake.** a227a94 and later on `claude/brave-franklin-srm6fq`, not in the combined version. Do not
  combine it without the other half.

## The shot fake: how to go on

The owner said "go ahead with the pump fake". Rules does how long it takes and the way of the ball, bodies draw the rest.

1. Rules' half lies as a patch on `claude/rules` 1737bb1, `tools/lab/fake-rules.patch`, described in `HANDOVER-rules.md`: `SHOT.fake = { height: 1.86, shown: 0.12, down: 0.17 }` instead of
   `fakeTime` and `fakeHeight`. On the way up the ball goes along the real shot (`JUMPER`) at its own pace, however short the press, so
   the fake itself lasts about 0.44 to 0.58 s. I asked for `shotProgress` in the view to go on during a fake, and to stand still where the ball
   stops going up; that is not in the patch yet and stands first on Rules' list.
2. Then change `src/render/characters/motion/shot-fake.ts`: a227a94 still works with shares of the length (0.33 up, shown until 0.59), and those
   no longer fit. With `left = actionLength - actionTime` the ball comes down while `left < down` and is shown while
   `left < shown + down`. Before that the dip, the hands and the eyes should be those of `JUMPER` at `shotProgress`, and only the legs hold back.
3. What is to be seen: knees bent throughout, feet down, heels up a little, eyes on the rim and then back to the defender, a stop at the forehead,
   a hard pull down, low for the next step. `STANCES.show` and `STANCES.loaded`.
4. Add the test below to `tests/figure.test.ts`. It passed with a draft of a longer fake. With the old 0.3 s it fails by less than a
   centimeter, because the ball outruns the hands.
5. Open with the owner: a small touch of their own per neighbor (bodies ask, once the plain fake can be seen), and dribbling on after a fake, which is a
   double dribble in real basketball (Rules asks).

```ts
  it('fake a shot with the hands of a shot and the legs of none', () => {
    // Pressed hardly at all, and until just before the jump.
    for (const press of [0.03, 0.08, 0.13]) {
      const game = liveGame({ me: [0, 6.5], foe: [-6, 1] });
      const standing = bodies[0].size * 0.16;
      let pictures = 0;
      let loose = 0;
      let straight = 0;
      let lifted = 0;
      film(game, 1.6, [(t) => ({ shoot: t > 0.7 && t < 0.7 + press }), nothing], ([me], view) => {
        const v = view.players[0];
        if (v.action !== 'fake') return;
        pictures++;
        const ball = new Vector3(view.ball.x, view.ball.y, view.ball.z);
        for (const side of SIDES) {
          // After the dribble the second hand needs a moment to get there.
          if (v.actionTime > 0.12) loose = Math.max(loose, me.palm(side).distanceTo(ball));
          const [hip, knee, ankle] = (['thigh', 'shin', 'foot'] as const).map((part) => me.at(limbBone(side, part)));
          lifted = Math.max(lifted, ankle.y);
          straight = Math.max(straight, (hip.sub(knee).angleTo(ankle.sub(knee)) * 180) / Math.PI);
        }
      });
      expect(pictures, `${press}`).toBeGreaterThan(10);
      expect(loose, `${press}`).toBeLessThan(0.2);
      expect(straight, `${press}`).toBeLessThan(140);
      expect(lifted, `${press}`).toBeLessThan(standing);
    }
  });

```

## How being fooled is drawn

`motion/fooled.ts`, one picture per neighbor, named in `style.ts`. Nothing goes back into the rules.

- Small or large: only a stumble longer than `TRIPS` (0.3 s) shows the large one. Everything else takes only head and chest along, and the steps
  and the guard stay. At most one large picture in `ONCE` seconds.
- The shoes live in the world: `place` moves them, and they let go only when the body is too far away.
- Measure with `npx tsx tools/lab/slides.ts <person> [games] [beat|plain] [first seed]`: centimeters slid, and how many reactions show.
  About 5 cm per reaction is the same as without any.
- `TURNS_OVER` in `hands.ts` limits how fast a guarding hand turns over. Never for a hand on the ball: dribbling needs a faster wrist.

## The jump shot

The helping hand lets go at `LET_GO.jumper` in `hands.ts`, and then waits where `STANCES.peak`, `followThrough` and `late` put the left hand.
Which hand shoots is in the rules (`HANDLES`); only one person shoots with the left.

## Known, and left alone

- A guarding hand can sweep through the chest of a shooter from about 0.7 m, also without any reaction.
- A stumble still scrapes long streaks into the paint (`src/render/court/scuffs.ts`), although the shoes no longer slide. The owner should see it first.
- The player's own figure shows nothing of its own when fooled.
- Small signs before a move, for Marko (a rise onto the toes) and Ihor (hands on the knees), were never put to the owner.
- No room for new parts on Halyna and Tymko: a body may have 22,000 triangles, and they are nearly there.
- Never tested: a real phone, and how long a picture takes there. The bodies have about as many triangles as in the live version of 31 December, and
  moving one takes about the same time in Node (0.021 to 0.023 ms).

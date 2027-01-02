import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA, RULES } from '../src/config.ts';
import { Arrival, pacing } from '../src/render/arrival.ts';
import { EYES, LANDS, lookDown, SEES, wayDown } from '../src/render/way-down.ts';
import { IN_SIGHT } from '../src/render/world/town.ts';
import { wholeTown } from '../src/render/world/town/around.ts';
import { buildTown, FLOOR, Shapes } from '../src/render/world/town/build.ts';
import type { At } from '../src/render/world/town/plan.ts';
import { inside, outline } from '../src/render/world/town/plan.ts';

const DT = 1 / 60;
/** Where a game may begin: behind you or behind the neighbor, whoever has the ball first, and a little to the side. */
const ENDS = [LANDS, new Vector3(1, 3.8, 15), new Vector3(-1, 6.2, 23)];

/** Flies as the game does: the rig puts the camera to where the game wants it, and then the arrival moves it. */
function fly(again: boolean, { ready = (): boolean => true, touch = Infinity } = {}) {
  const arrival = new Arrival();
  const camera = new PerspectiveCamera(50, 780 / 360, 0.1, 600);
  let page = true;
  let hid = 0;
  arrival.begin(camera, again, () => { page = false; hid++; });
  const frames: { at: Vector3; turn: Vector3; left: number; time: number; fog: boolean }[] = [];
  const end = new PerspectiveCamera();
  let time = 0;
  for (; arrival.on && time < 20; ) {
    time += DT;
    if (time >= touch) { arrival.hurry(); touch = Infinity; }
    camera.position.copy(page ? new Vector3(0, 9, 6) : LANDS);
    camera.lookAt(page ? new Vector3(0, 0, 6) : SEES);
    camera.updateMatrixWorld();
    end.copy(camera);
    arrival.update(camera, DT, ready());
    frames.push({ at: camera.position.clone(), turn: camera.getWorldDirection(new Vector3()), left: arrival.left, time, fog: arrival.clouds.mesh.visible });
  }
  return { frames, hid, seconds: time, end };
}

describe('the way down from the sky', () => {
  it('ends exactly where the game begins', () => {
    for (const end of ENDS) {
      expect(wayDown(1, 0, end, new Vector3()).distanceTo(end)).toBeLessThan(1e-6);
      expect(lookDown(1, SEES, new Vector3()).distanceTo(SEES)).toBeLessThan(1e-6);
    }
    expect([pacing(0), pacing(1)]).toEqual([0, 1]);
    for (const again of [false, true]) {
      const { frames, end } = fly(again);
      const last = frames[frames.length - 1];
      expect(last.at.distanceTo(end.position)).toBe(0);
      expect(last.turn.distanceTo(end.getWorldDirection(new Vector3()))).toBeLessThan(1e-9);
      expect(last.left).toBe(0);
    }
  });

  it('only goes down, without a jump, and lands softly', () => {
    for (const again of [false, true]) {
      const way = fly(again).frames.filter(({ at }) => at.y > 10.5 || at.distanceTo(LANDS) < 10).filter(({ at }) => at.z > 7);
      const steps = way.slice(1).map(({ at }, i) => at.distanceTo(way[i].at));
      way.slice(1).forEach(({ at }, i) => expect(at.y).toBeLessThanOrEqual(way[i].at.y + 1e-9));
      // No step differs much from the one before, and the last ones are centimeters.
      steps.slice(1).forEach((step, i) => expect(Math.abs(step - steps[i])).toBeLessThan(1.2));
      expect(Math.max(...steps.slice(-4))).toBeLessThan(0.25);
      way.slice(1).forEach(({ turn }, i) => expect(turn.angleTo(way[i].turn)).toBeLessThan(0.06));
    }
  });

  it('does not take long, and a new game right after the last takes less', () => {
    expect(fly(false).seconds).toBeLessThan(5);
    expect(fly(true).seconds).toBeLessThan(3);
  });

  it('counts down to the landing, so the first play begins as early as after any other way', () => {
    for (const again of [false, true]) {
      const { frames, seconds } = fly(again);
      for (const { left, time } of frames) expect(Math.abs(left - (seconds - time))).toBeLessThan(DT * 3.5);
      // The rules begin that much before the landing and wait for the same time. Then the camera stands.
      const begins = frames.find(({ left }) => left <= RULES.checkMinTime)!;
      expect(begins.time + RULES.checkMinTime).toBeGreaterThanOrEqual(seconds - DT * 2.5);
    }
  });

  it('changes the picture once, and only inside a cloud', () => {
    for (const again of [false, true]) {
      const { frames, hid } = fly(again);
      expect(hid).toBe(1);
      const jump = frames.findIndex(({ at }, i) => i > 0 && at.distanceTo(frames[i - 1].at) > 100);
      expect(frames[jump].time).toBeGreaterThanOrEqual(CAMERA.sky.into);
      expect(frames[jump].fog && frames[jump - 1].fog).toBe(true);
    }
  });

  it('is cut short by a touch', () => {
    for (const again of [false, true]) for (const touch of [0.35, 0.6, 1, 1.6, 2]) {
      const { seconds } = fly(again, { touch });
      expect(seconds).toBeLessThan(Math.max(touch, CAMERA.sky.into) + CAMERA.sky.hurry + DT * 4);
    }
    // The same thumb twice is no touch.
    expect(fly(false, { touch: 0.1 }).seconds).toBeCloseTo(fly(false).seconds, 5);
  });

  it('waits in the cloud for a town that is not built yet, but not forever', () => {
    let asked = 0;
    const late = fly(false, { ready: () => ++asked > 60 });
    expect(late.seconds).toBeGreaterThan(fly(false).seconds + 0.4);
    const never = fly(false, { ready: () => false });
    expect(never.seconds).toBeLessThan(CAMERA.sky.into + CAMERA.sky.patience + CAMERA.sky.hurry + DT * 4);
    // Then there is nothing to fly over, and the camera does not.
    expect(Math.max(...never.frames.map(({ at }) => at.y))).toBeLessThan(20);
  });

  it('leaves the camera alone once it has landed', () => {
    const arrival = new Arrival();
    const camera = new PerspectiveCamera();
    camera.position.copy(LANDS);
    const before = camera.projectionMatrix.clone();
    arrival.update(camera, DT, true);
    expect(arrival.on || arrival.clouds.mesh.visible).toBe(false);
    expect(camera.position.equals(LANDS) && camera.projectionMatrix.equals(before)).toBe(true);
  });

  const WHOLE = wholeTown(IN_SIGHT);

  it('flies over every roof and every tree', () => {
    const roofs = WHOLE.houses.map((h) => {
      const { left, right } = outline(h);
      const ring: At[] = [...left, ...[...right].reverse()];
      return { ring, top: Math.max(...ring.map((q) => WHOLE.hill(...q))) + h.floors * FLOOR + (h.roof === undefined ? 1 : 3) };
    });
    // Our two old blocks belong to the yard, not to the plan.
    roofs.push({ ring: [[-28, -9], [-40, -9], [-40, -45], [-28, -45]], top: 21 }, { ring: [[28, -24], [40, -24], [40, -55], [28, -55]], top: 21 });
    for (const end of ENDS) for (let gone = 0; gone <= 1; gone += 0.002) {
      const { x, y, z } = wayDown(gone, 0, end, new Vector3());
      const round: At[] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [x + 2 * Math.cos(i * 0.785), z + 2 * Math.sin(i * 0.785)]);
      for (const { ring, top } of roofs) if (round.some((q) => inside(ring, q))) expect(y, `over the roof at ${ring[0].map(Math.round)}`).toBeGreaterThan(top + 3);
      for (const { at, size, flat } of WHOLE.trees) if (!flat && Math.hypot(at[0] - x, at[1] - z) < size + 1) expect(y, `over the tree at ${at.map(Math.round)}`).toBeGreaterThan(WHOLE.hill(...at) + size * 2.5 + 1);
    }
  });

  it('adds no more than the phone can take', () => {
    // Everything together has to stay under 209,000 triangles. Low above the yard the crowd and the court are in the picture already,
    // and without the part that only shows from the sky that is at most 179,000.
    const around = new Shapes(EYES);
    buildTown(IN_SIGHT, WHOLE, around);
    expect(around.position.length / 9).toBeLessThan(21000);
  });
});

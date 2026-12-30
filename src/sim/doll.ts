import { FIRST_STEP, ROUND } from '../config.ts';
import { acrossAxis, acrossOf } from './first-step.ts';
import { STEP } from './game.ts';
import type { Asks, PlayerInput, PlayerState, Try } from './types.ts';
import { idleInput } from './types.ts';
import type { Vec3 } from './vec.ts';
import { clamp01, flatDistance } from './vec.ts';

type Place = Pick<Vec3, 'x' | 'z'>;

const { good, late, gap, aside, goes, sees, back, soft, touch } = ROUND.dribbling;
/** Seconds after the push at which a Cross is just right. */
const BEST = (good[0] + good[1]) / 2;

/**
 * Where it stands when you are here, after so many tries: between you and the hoop, but not straight in front of you, where
 * you would cover it. Right and left take turns, right first, and it leaves the way of this turn open.
 */
export function standsAt(at: Place, tries: number): Place {
  const d = Math.max(0.1, Math.hypot(at.x, at.z));
  const share = 1 - gap / d;
  const over = (tries % 2 ? aside : -aside) / d;
  return { x: at.x * share + at.z * over, z: at.z * share - at.x * over };
}

/**
 * Who defends in Dribbling practice, and what of your thumb counts there. It goes along with every firm push, only not at
 * once, and so it falls for each Cross that comes in time and for no other.
 */
export class Doll {
  asks: Asks | null = null;
  /** You have pressed Cross in this try, or it is too late for that, for so many seconds. Null before. */
  since: number | null = null;
  /** The push of this try: which way, where, and for how many seconds by now. */
  private push: { side: 1 | -1; x: number; z: number; time: number } | null = null;
  /** The thumb has let go since the try before. A stick that is still held from there is no push. */
  private rested = true;
  private softFor = 0;
  private falls = false;
  private tries = 0;
  private readonly thumb = idleInput();
  private readonly feet = idleInput();

  /** The ball is in play for the next try. */
  begin(tries: number): void {
    this.tries = tries;
    this.since = this.push = null;
    this.falls = false;
    this.softFor = 0;
    this.asks = 'side';
  }

  /** Looks at the stick, also between two tries. */
  watch(input: PlayerInput): void {
    if (Math.hypot(input.moveX, input.moveZ) <= FIRST_STEP.firm) this.rested = true;
  }

  /** What counts of your input: a firm push to one side, and Cross. */
  count(input: PlayerInput, me: PlayerState, foe: PlayerState): PlayerInput {
    const { thumb } = this;
    thumb.moveX = thumb.moveZ = 0;
    thumb.crossover = this.since === null && input.crossover;
    if (this.since !== null) return thumb;
    const axis = acrossAxis(me);
    const across = acrossOf(input, axis);
    const pushed = Math.abs(across) > FIRST_STEP.aside ? Math.hypot(input.moveX, input.moveZ) : 0;
    if (!this.push) {
      if (pushed <= FIRST_STEP.firm && Math.abs(across) > touch) this.softFor += STEP;
      if (this.softFor > soft) this.asks = 'farther';
      // After a Cross out of turn they come to rest first. The push then counts from there.
      const ready = this.rested && me.action === 'free' && me.sinceSlow === 0 && me.stepRest <= 0 && flatDistance(me.pos, foe.pos) < FIRST_STEP.near;
      if (pushed <= FIRST_STEP.firm || !ready) return thumb;
    }
    thumb.moveX = axis.x * Math.sign(across) * pushed;
    thumb.moveZ = axis.z * Math.sign(across) * pushed;
    return thumb;
  }

  /** What the legs do. */
  play(me: PlayerState, foe: PlayerState): PlayerInput {
    const { feet, push, since } = this;
    const along = push !== null && (since === null ? push.time >= goes && push.time < good[1] : this.falls && since < back);
    if (along) {
      const axis = acrossAxis(foe);
      feet.moveX = axis.x * push.side;
      feet.moveZ = axis.z * push.side;
      return feet;
    }
    // Before the push is seen, and before a Cross is, they stand.
    const waits = push !== null && (since === null ? push.time < goes : !this.falls && since < sees);
    const spot = standsAt(me.pos, this.tries);
    const x = spot.x - foe.pos.x;
    const z = spot.z - foe.pos.z;
    const left = Math.hypot(x, z);
    const pace = waits || left < 0.15 ? 0 : clamp01(left) / left;
    feet.moveX = x * pace;
    feet.moveZ = z * pace;
    return feet;
  }

  /** After both have moved: `crossed` says that you have begun a Cross. Returns the try in the step in which it is decided. */
  judge(me: PlayerState, stepped: boolean, crossed: boolean): Try | null {
    if (this.since !== null) {
      this.since += STEP;
      return null;
    }
    if (this.push) this.push.time += STEP;
    else if (stepped && me.stepSide !== 0) {
      this.push = { side: me.stepSide > 0 ? 1 : -1, x: me.pos.x, z: me.pos.z, time: 0 };
      this.rested = false;
      this.asks = 'cross';
    }
    const { push } = this;
    if (!push || (!crossed && push.time < late)) return null;
    this.since = 0;
    this.asks = null;
    this.falls = crossed && push.time >= good[0] - 1e-9 && push.time < good[1] - 1e-9;
    return { x: push.x, z: push.z, side: push.side, off: push.time - BEST, good: this.falls, progress: push.time / BEST };
  }
}

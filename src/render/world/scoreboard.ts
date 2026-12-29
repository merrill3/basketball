import type { PersonId } from '../../config.ts';
import { Rng } from '../../sim/rng.ts';
import { floorsFor } from '../../sim/rules.ts';
import { lerp } from '../../sim/vec.ts';
import { NEIGHBORS } from '../../people.ts';
import type { Shot } from '../stage.ts';
import type { GameView } from '../view.ts';
import type { Lamps } from './lamps.ts';
import { LOOKOUTS } from './lookouts.ts';
import type { Tower } from './tower.ts';
import { TOWER } from './tower.ts';

/** Seconds in which the windows of a new floor come on, and how much later the second floor of a two follows. */
const SPREAD = 0.45;
const NEXT_FLOOR = 0.3;
/** However many floors come on at once, the last one starts no later than this. */
const PATIENCE = 0.5;
/** Share of windows that flicker first, like old tubes, and for how long. */
const NERVOUS = 0.38;
const FLICKER = 0.3;
/** For a new game the floors go out from the top, this many seconds apart. */
const SWEEP = 0.05;
/** Brightness of the neighbors' windows on the title screen: the chosen one and the others. */
const CHOSEN = 1;
const WAITING = 0.5;
/** New light starts too bright by this share and calms down in this many seconds. */
const FLASH = { extra: 0.22, time: 0.7 };
/** The winner's wave: brightness between the crests and on them, and its speed at first and later on, in radians per second. */
const WAVE = { low: 0.66, high: 1.22, fast: 6.5, slow: 1.9, settle: 2.5 };

/** One window or roof lamp on its way to being on or off. */
class Bulb {
  readonly lamp: number;
  private goal = 0;
  private level = 0;
  private wait = 0;
  private flicker = 0;
  private flash = 0;

  constructor(lamp: number) {
    this.lamp = lamp;
  }

  get brightness(): number {
    return this.level * (1 + FLASH.extra * this.flash);
  }

  turn(goal: number, wait: number, flicker = 0): void {
    if (goal === this.goal) return;
    if (goal > this.goal) this.flash = 1;
    this.goal = goal;
    this.wait = wait;
    this.flicker = flicker;
  }

  step(dt: number): void {
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    if (this.flicker > 0) {
      this.flicker -= dt;
      this.level = this.flicker > 0 && this.flicker % 0.13 < 0.07 ? this.goal * 0.12 : this.goal;
      return;
    }
    this.flash = Math.max(0, this.flash - dt / FLASH.time);
    // On in a blink, off a little softer.
    const reach = dt / (this.goal > this.level ? 0.06 : 0.14);
    const gap = this.goal - this.level;
    this.level = Math.abs(gap) <= reach ? this.goal : this.level + Math.sign(gap) * reach;
  }
}

/** One block and the floors it shows. */
class Block {
  readonly floors: Bulb[][];
  private readonly roof: Bulb[];
  private shown = 0;
  private wave = 0;
  private party = 0;

  constructor(tower: Tower) {
    this.floors = tower.windows.map((row) => row.map((lamp) => new Bulb(lamp)));
    this.roof = tower.roof.map((lamp) => new Bulb(lamp));
  }

  show(floors: number, rng: Rng): void {
    if (floors > this.shown) {
      const gap = Math.min(NEXT_FLOOR, PATIENCE / (floors - this.shown));
      for (let p = this.shown; p < floors; p++) this.light(p, (p - this.shown) * gap, rng);
    } else if (floors < this.shown) {
      for (let p = floors; p < this.shown; p++) {
        const wait = (this.shown - 1 - p) * SWEEP;
        for (const bulb of this.at(p)) bulb.turn(0, wait);
      }
    }
    this.shown = floors;
  }

  /** The bulbs of one floor from the ground up. After the eleventh, one lamp on the roof each. */
  private at(floor: number): readonly Bulb[] {
    if (floor < TOWER.floors) return this.floors[floor];
    const over = floor - TOWER.floors;
    return over < this.roof.length ? [this.roof[over]] : [];
  }

  private light(floor: number, wait: number, rng: Rng): void {
    const bulbs = this.at(floor);
    // One after another, but not in a tidy row: people do not live in one.
    const first = Math.floor(rng.next() * bulbs.length);
    bulbs.forEach((bulb, i) => {
      const turn = ((i * 2 + first) % bulbs.length) / bulbs.length;
      bulb.turn(1, wait + turn * SPREAD + rng.range(0, 0.05), rng.chance(NERVOUS) ? FLICKER : 0);
    });
  }

  update(lamps: Lamps, won: boolean, dt: number): void {
    this.party = won ? this.party + dt : 0;
    const speed = WAVE.slow + (WAVE.fast - WAVE.slow) * Math.exp(-this.party / WAVE.settle);
    this.wave = won ? this.wave + speed * dt : 0;
    // The wave runs from the bottom up, and comes in gently.
    const joy = Math.min(1, this.party / 0.6);
    for (let k = 0; k < this.floors.length; k++) {
      const row = this.floors[k];
      for (let i = 0; i < row.length; i++) {
        row[i].step(dt);
        const crest = 0.5 + 0.5 * Math.sin(k * 0.62 + i * 0.3 - this.wave);
        lamps.set(row[i].lamp, row[i].brightness * lerp(1, lerp(WAVE.low, WAVE.high, crest), joy));
      }
    }
    for (let i = 0; i < this.roof.length; i++) {
      const bulb = this.roof[i];
      bulb.step(dt);
      const chase = (0.5 + 0.5 * Math.sin(i * 0.9 - this.wave * 1.4)) ** 2;
      lamps.set(bulb.lamp, Math.max(bulb.brightness, chase * joy));
    }
  }
}

/** Turns the score into lit floors, and shows the neighbors' windows on the title screen. */
export class Scoreboard {
  private readonly lamps: Lamps;
  private readonly blocks: [Block, Block];
  private readonly rng = new Rng(77);
  private person: PersonId = 'lesia';
  private title = false;

  constructor(lamps: Lamps, yours: Tower, theirs: Tower) {
    this.lamps = lamps;
    this.blocks = [new Block(yours), new Block(theirs)];
  }

  setOpponent(person: PersonId): void {
    this.person = person;
  }

  setShot(shot: Shot): void {
    const title = shot === 'title';
    if (this.title && !title) for (const person of NEIGHBORS) this.windowOf(person).turn(0, 0);
    this.title = title;
  }

  private windowOf(person: PersonId): Bulb {
    const { floor, bay } = LOOKOUTS[person];
    return this.blocks[1].floors[floor - 1][bay];
  }

  update(view: GameView, dt: number): void {
    const { title } = this;
    this.blocks[0].show(title ? 0 : floorsFor(view.score[0], view.rules), this.rng);
    this.blocks[1].show(title ? 0 : floorsFor(view.score[1], view.rules), this.rng);
    // After the points of the last game went out, only the neighbors' own windows stay.
    if (title) for (const person of NEIGHBORS) this.windowOf(person).turn(person === this.person ? CHOSEN : WAITING, 0);
    this.blocks[0].update(this.lamps, !title && view.winner === 0, dt);
    this.blocks[1].update(this.lamps, !title && view.winner === 1, dt);
  }
}

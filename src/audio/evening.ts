import { Rng } from '../sim/rng.ts';
import type { Bank } from './bank.ts';
import type { Deck } from './deck.ts';
import type { Bed } from './mixer.ts';
import { gainOf } from './mixer.ts';
import { LEVEL, YARD } from './tuning.ts';

const BEDS = ['air', 'road', 'crickets'] as const;

/** The yard at dusk: air, a far road, crickets, and now and then a dog or a tram. */
export class Evening {
  private readonly deck: Deck;
  private readonly bank: Bank;
  private readonly rng = new Rng(19);
  private readonly beds = { air: [] as Bed[], road: [] as Bed[], crickets: [] as Bed[] };
  private untilFar = YARD.firstFar;

  constructor(deck: Deck, bank: Bank) {
    this.deck = deck;
    this.bank = bank;
  }

  update(dt: number, inGame: boolean): void {
    const shift = inGame ? YARD.inGame : 0;
    for (const name of BEDS) {
      const beds = this.beds[name];
      const made = this.bank.all(name);
      if (beds.length < made.length) beds.push(this.deck.mixer.bed(made[beds.length], 'yard'));
      for (const bed of beds) bed.set(gainOf(LEVEL[name] + shift), 12000, 1.5);
    }
    this.untilFar -= dt;
    if (this.untilFar > 0) return;
    this.untilFar = this.rng.range(YARD.far[0], YARD.far[1]);
    const name = this.rng.chance(0.6) ? 'dog' : 'tram';
    this.deck.play(name, LEVEL[name] + shift, {
      x: this.rng.range(-9, 9),
      dull: name === 'dog' ? 1900 : 1500,
      bus: 'yard',
    });
  }
}

import type { GameView } from '../render/view.ts';
import type { GameEvent, PlayerId } from '../sim/types.ts';
import { floorsFor } from '../sim/rules.ts';
import { clamp01, lerp } from '../sim/vec.ts';
import type { Agenda } from './agenda.ts';
import type { Deck } from './deck.ts';
import { HITS, LEVEL, LIGHTS, SIGNALS } from './tuning.ts';

type Bounce = Extract<GameEvent, { type: 'bounce' }>;

/** Twice the speed is a good deal louder, but never without end. */
const force = (speed: number, normal: number): number =>
  Math.max(HITS.softest, Math.min(HITS.loudest, 20 * Math.log10(Math.max(0.05, speed) / normal)));

/** Gives every event of the game its sound. */
export class PlayByPlay {
  private readonly deck: Deck;
  private readonly agenda: Agenda;
  private clock = 0;
  private readonly lastHit: Record<Bounce['surface'], { at: number; speed: number }> = {
    floor: { at: -9, speed: 0 },
    rim: { at: -9, speed: 0 },
    board: { at: -9, speed: 0 },
    fence: { at: -9, speed: 0 },
    pole: { at: -9, speed: 0 },
  };

  constructor(deck: Deck, agenda: Agenda) {
    this.deck = deck;
    this.agenda = agenda;
  }

  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    this.clock += dt;
    for (const e of events) this.react(e, view, events);
  }

  private react(e: GameEvent, view: GameView, events: readonly GameEvent[]): void {
    const { deck } = this;
    switch (e.type) {
      case 'dribble': {
        const { speed } = view.players[e.player];
        // Sprinters pound the ball harder.
        if (e.low) deck.play('crossover', LEVEL.crossover, { x: e.x, z: e.z, rate: 1.05 });
        else deck.play('dribble', LEVEL.dribble + lerp(-1, 1.5, clamp01(speed / 6)), { x: e.x, z: e.z });
        break;
      }
      case 'bounce':
        this.bounce(e);
        break;
      case 'net':
        this.net(e.speed, view, events);
        break;
      case 'shot':
        if (e.shot.kind === 'dunk' && !e.shot.blocked) deck.play('dunk', LEVEL.dunk);
        break;
      case 'score':
        {
          const now = floorsFor(view.score[e.player], view.rules);
          this.lightFloors(e.player, now - floorsFor(view.score[e.player] - e.points, view.rules), now, view.winner !== null);
        }
        break;
      case 'block':
        deck.play('block', LEVEL.block, { x: e.x, z: e.z });
        break;
      case 'steal':
        this.at(e.player, view, 'steal', LEVEL.steal, 1.08);
        break;
      case 'touch':
        this.at(e.player, view, 'steal', LEVEL.touch, 1.2);
        break;
      case 'reach':
        this.at(e.player, view, 'reach', LEVEL.reach);
        break;
      case 'bump':
        this.at(e.player, view, 'bump', LEVEL.bump + force(e.speed, 4));
        break;
      case 'shoulder':
        this.at(e.player, view, 'bump', LEVEL.bump + (e.held ? 3 : 5), e.held ? 0.9 : 1);
        break;
      case 'rebound':
        this.at(e.player, view, 'catch', LEVEL.catch + 2);
        break;
      case 'pickup':
        this.at(e.player, view, 'catch', LEVEL.catch);
        break;
      case 'jump':
        this.at(e.player, view, 'takeOff', LEVEL.takeOff);
        break;
      case 'land':
        this.at(e.player, view, 'landing', LEVEL.landing + force(e.speed, 4.2), lerp(1.12, 0.95, clamp01((e.speed - 2.5) / 2.5)));
        break;
      case 'stumble':
        this.at(e.player, view, 'scuffle', LEVEL.scuffle, lerp(1.15, 0.95, clamp01(e.length / 0.6)));
        break;
      case 'clockTick':
        // Each tick is a little higher and louder than the one before.
        deck.play('tick', LEVEL.tick + (4 - e.seconds) * 1.2, { rate: 1 + (4 - e.seconds) * SIGNALS.tickRise });
        break;
      case 'violation':
        if (e.kind === 'shotClock') deck.play('horn', LEVEL.horn, { x: SIGNALS.hornX, dull: SIGNALS.hornTreble, bus: 'yard' });
        else deck.play('whistle', LEVEL.whistle, { x: SIGNALS.whistleX, dull: SIGNALS.whistleTreble, bus: 'yard' });
        break;
      case 'timeUp':
        deck.play('horn', LEVEL.horn, { x: SIGNALS.hornX, dull: SIGNALS.hornTreble, bus: 'yard' });
        break;
      case 'over':
        if (e.winner === null) break;
        deck.play(e.winner === 0 ? 'lastWhistleWon' : 'lastWhistleLost', LEVEL.lastWhistle, {
          x: SIGNALS.whistleX,
          dull: SIGNALS.whistleTreble,
          bus: 'yard',
        });
        break;
      default:
        break;
    }
  }

  private at(player: PlayerId, view: GameView, name: Parameters<Deck['play']>[0], level: number, rate = 1): void {
    const { x, z } = view.players[player];
    this.deck.play(name, level, { x, z, rate });
  }

  private bounce(e: Bounce): void {
    const last = this.lastHit[e.surface];
    // A ball wedged between ring and board can touch both many times within one blink.
    if (this.clock - last.at < HITS.apart && e.speed < last.speed * 1.4) return;
    last.at = this.clock;
    last.speed = e.speed;
    const { deck } = this;
    const { x, z, speed } = e;
    switch (e.surface) {
      case 'floor': {
        const hard = speed > 4.5;
        deck.play(hard ? 'drop' : 'tap', LEVEL.floor + force(speed, 7.5), { x, z, rate: hard ? 1 : lerp(1.08, 1, speed / 4.5) });
        break;
      }
      case 'rim': {
        const hard = speed > HITS.hardRim;
        // Slow hits wake up fewer of the high tones.
        const dull = lerp(3200, 18000, clamp01(speed / 5));
        deck.play(hard ? 'rim' : 'rimSoft', LEVEL.rim + force(speed, 5), { x: x * 3, dull });
        break;
      }
      case 'board':
        deck.play(speed > 2 ? 'board' : 'boardSoft', LEVEL.board + force(speed, 4.5), { x, dull: lerp(2600, 14000, clamp01(speed / 5)) });
        break;
      case 'pole':
        deck.play('pole', LEVEL.pole + force(speed, 4), { x, z });
        break;
      case 'fence':
        deck.play('fence', LEVEL.fence + force(speed, 5), { x, z });
        break;
    }
  }

  /** The best sound in the game gets room: everything else steps back for a moment. */
  private net(speed: number, view: GameView, events: readonly GameEvent[]): void {
    const { deck } = this;
    const score = events.find((e) => e.type === 'score');
    const dunked = score?.shot.kind === 'dunk';
    const strength = Math.max(-6, force(speed, 5));
    if (view.winner !== null) {
      // The last basket falls in slow motion while everyone holds their breath.
      deck.play('lastSwish', LEVEL.cleanNet);
      deck.mixer.duck('crowd', -16, 0.34, 0.2);
    } else if (score?.clean && !dunked) {
      deck.play('swish', LEVEL.cleanNet + strength);
      deck.mixer.duck('crowd', -9, 0.2, 0.25);
    } else {
      // A slow ball drags through the cords, a dunked one is shot through them.
      deck.play('rattledIn', LEVEL.net + strength + (dunked ? -3 : 0), { rate: dunked ? 1.2 : lerp(0.84, 1.04, clamp01(speed / 6)) });
      deck.mixer.duck('crowd', -5, 0.12, 0.25);
    }
  }

  /** One clunk for every new floor, a little higher each time. Yours are on the left, the neighbor's on the right. */
  /** One click for every floor that comes on, up to `top`. */
  private lightFloors(player: PlayerId, floors: number, top: number, won: boolean): void {
    const x = player === 0 ? -LIGHTS.x : LIGHTS.x;
    for (let i = 0; i < floors; i++) {
      const rate = 2 ** (((Math.min(top, LIGHTS.highest) - floors + i) * LIGHTS.climb) / 12);
      this.agenda.add((won ? LIGHTS.last.first : LIGHTS.first) + i * LIGHTS.gap, () => {
        this.deck.play('light', LEVEL.light, { x, rate });
        if (won && i === floors - 1) this.deck.play('light', LEVEL.light + LIGHTS.last.louder, { x, rate: LIGHTS.last.rate });
      });
    }
  }
}

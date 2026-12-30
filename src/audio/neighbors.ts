import { BALL, HOOP, SIM } from '../config.ts';
import type { BallView, GameView } from '../render/view.ts';
import { Rng } from '../sim/rng.ts';
import type { GameEvent, PlayerId, ShotFlight } from '../sim/types.ts';
import { clamp01, lerp, smooth } from '../sim/vec.ts';
import type { Agenda } from './agenda.ts';
import type { Bank } from './bank.ts';
import type { Deck } from './deck.ts';
import type { Bed, Voice } from './mixer.ts';
import { gainOf } from './mixer.ts';
import { CROWD, LEVEL } from './tuning.ts';

type Shout = 'cheer' | 'polite' | 'lastCheer' | 'claps' | 'lastClaps' | 'groan' | 'wow';

/** The people along the fence: talk that rises and falls with the game, and what they shout when something happens. */
export class Neighbors {
  private readonly deck: Deck;
  private readonly bank: Bank;
  private readonly agenda: Agenda;
  private readonly rng = new Rng(77);
  private calm: Bed[] = [];
  private excited: Bed | null = null;
  private tension = 0;
  private untilLone = 6;
  /** The shot everyone is watching, how often it hit the ring, and the breath they hold for it. */
  private flight: ShotFlight | null = null;
  private rattles = 0;
  private hope: Voice | null = null;

  constructor(deck: Deck, bank: Bank, agenda: Agenda) {
    this.deck = deck;
    this.bank = bank;
    this.agenda = agenda;
  }

  /** Nobody has come down yet: the title screen belongs to the yard. */
  away(): void {
    for (const bed of this.calm) bed.set(0, CROWD.calmTreble, 1.2);
    this.excited?.set(0, CROWD.calmTreble, 1.2);
    this.flight = null;
    this.tension = 0;
  }

  update(view: GameView, events: readonly GameEvent[], dt: number): void {
    this.arrive();
    for (const e of events) this.react(e, view);
    this.watchShot(view);

    const want = tensionOf(view);
    this.tension += (want - this.tension) * (1 - Math.exp((-3 * dt) / (want > this.tension ? CROWD.rise : CROWD.fall)));
    const t = this.tension;
    const treble = lerp(CROWD.calmTreble, CROWD.tenseTreble, t);
    for (const bed of this.calm) bed.set(gainOf(LEVEL.murmur + CROWD.swell * t), treble, 0.25);
    this.excited?.set(gainOf(LEVEL.excited) * smooth((t - 0.25) / 0.6), treble, 0.25);

    this.untilLone -= dt;
    if (this.untilLone < 0 && t < 0.4) {
      this.untilLone = this.rng.range(CROWD.lone[0], CROWD.lone[1]);
      this.deck.play('lone', LEVEL.lone, { x: this.rng.range(-8, 8), dull: 5000, bus: 'crowd' });
    }
  }

  /** The beds start as soon as they are made. */
  private arrive(): void {
    const calm = this.bank.all('murmur');
    if (this.calm.length < calm.length) this.calm.push(this.deck.mixer.bed(calm[this.calm.length], 'crowd'));
    if (!this.excited) {
      const [excited] = this.bank.all('excited');
      if (excited) this.excited = this.deck.mixer.bed(excited, 'crowd');
    }
  }

  private react(e: GameEvent, view: GameView): void {
    switch (e.type) {
      case 'shot':
        if (e.shot.kind === 'dunk') break;
        this.flight = e.shot;
        this.rattles = 0;
        if (e.shot.distance > CROWD.hopeFrom && !e.shot.blocked) this.holdBreath(view);
        break;
      case 'bounce':
        if (e.surface === 'rim') this.rattles++;
        break;
      case 'score':
        this.cheer(e, view);
        break;
      case 'block':
        this.letGo();
        this.shout('wow', LEVEL.wow, CROWD.missDelay, e.player);
        if (e.player === 0) this.shout('polite', LEVEL.polite + 3, 0.35, e.player);
        break;
      case 'steal':
        this.shout('polite', LEVEL.polite + (e.player === 0 ? 0 : -5), CROWD.delay, e.player);
        break;
      case 'stumble':
        if (e.cause === 'crossover') this.shout('wow', LEVEL.wow - 2, CROWD.missDelay, e.player === 0 ? 1 : 0);
        break;
      case 'violation':
        this.letGo();
        break;
      case 'over':
        // The whistle sets off a second wave. After a round of practice there is none.
        if (e.winner !== null) this.shout('cheer', LEVEL.cheer + (e.winner === 0 ? 3 : -2), 0.5, e.winner);
        break;
      default:
        break;
    }
  }

  /** `side` is whose people it comes from: yours stand on the left, the neighbor's on the right. */
  private shout(name: Shout, level: number, delay: number, side: PlayerId): void {
    const x = side === 0 ? -CROWD.side : CROWD.side;
    this.agenda.add(delay, () => this.deck.play(name, level, { x, bus: 'crowd' }));
  }

  /** The "ooh" climbs so that it peaks when the ball gets to the ring. */
  private holdBreath(view: GameView): void {
    const from = Math.max(0, CROWD.hopePeak - untilRing(view.ball));
    this.hope = this.deck.play('hope', LEVEL.hope, { from, bus: 'crowd' });
  }

  private letGo(): void {
    this.hope?.stop(0.12);
    this.hope = null;
    this.flight = null;
  }

  /** Follows the ball until it is clear that it stays out. */
  private watchShot(view: GameView): void {
    const { flight } = this;
    const { ball } = view;
    if (!flight || ball.inNet) return;
    const touched = flight.touchedRim || flight.touchedBoard;
    const flying = ball.shot === flight && ball.owner === null;
    // An air ball has to come down first, but a bad bounce off the ring is plain to see at once.
    if (flying && (touched ? canDrop(ball) : ball.vy > 0 || ball.y > HOOP.rimHeight)) return;
    const missed = !flight.blocked && view.phase === 'live';
    this.letGo();
    if (!missed) return;
    // The closer it was, the louder. Yours hurt more.
    const level = LEVEL.groan + (touched ? Math.min(0, -5 + this.rattles * 2.5) : -9) + (flight.shooter === 0 ? 0 : -3);
    this.shout('groan', level, CROWD.missDelay, flight.shooter);
  }

  private cheer(e: Extract<GameEvent, { type: 'score' }>, view: GameView): void {
    this.letGo();
    if (view.winner !== null) {
      // Their people are as happy as yours would be, but it is their joy, not yours: a little quieter.
      const share = e.player === 0 ? 0 : -4;
      this.shout('cheer', LEVEL.cheer + 3 + share, CROWD.lastDelay, e.player);
      this.shout('lastCheer', LEVEL.lastCheer + share, CROWD.lastDelay, e.player);
      this.shout('lastClaps', LEVEL.claps + 7 + share, CROWD.lastDelay + 0.3, e.player);
      if (e.player === 1) this.shout('groan', LEVEL.groan, CROWD.lastDelay, 0);
      return;
    }
    let joy = e.player === 0 ? 0.55 : 0.22;
    if (e.shot.outside) joy += 0.2;
    if (e.shot.kind === 'dunk') joy += 0.28;
    if (e.clean) joy += 0.05;
    joy = clamp01(joy);
    if (joy > 0.5) this.shout('cheer', LEVEL.cheer + lerp(-6, 2, (joy - 0.5) / 0.5), CROWD.delay, e.player);
    else this.shout('polite', LEVEL.polite + lerp(-3, 2, joy / 0.5), CROWD.delay + 0.08, e.player);
    this.shout('claps', LEVEL.claps + lerp(-4, 4, joy), CROWD.delay + 0.25, e.player);
  }
}

/** Seconds until the ball falls past the height of the ring, or -1 if it does not get up there. */
function untilRing(ball: BallView): number {
  const lift = ball.vy * ball.vy + 2 * SIM.gravity * (ball.y - HOOP.rimHeight);
  return lift < 0 ? -1 : (ball.vy + Math.sqrt(lift)) / SIM.gravity;
}

/** Whether a shot can still go in: it comes down on the ring, or hits the board first. */
function canDrop(ball: BallView): boolean {
  const t = untilRing(ball);
  if (t < 0) return false;
  const x = ball.x + ball.vx * t;
  const z = ball.z + ball.vz * t;
  const offBoard = z < HOOP.boardFaceZ + BALL.radius && Math.abs(x) < HOOP.boardHalfWidth;
  return offBoard || Math.hypot(x, z) < HOOP.rimRadius + BALL.radius * 1.5;
}

/** How much there is to look at right now, from 0 to 1. */
function tensionOf(view: GameView): number {
  if (view.phase === 'over') return 0.35;
  if (view.phase !== 'live') return 0.12;
  const { ball } = view;
  if (ball.shot && ball.owner === null && !ball.shot.blocked) return 0.9;
  const lead = view.players[view.offense];
  const reach = Math.max(0.5, Math.hypot(lead.x, lead.z));
  const drive = -(lead.vx * lead.x + lead.vz * lead.z) / reach;
  let t = 0.12;
  t += 0.35 * clamp01(1 - (Math.hypot(ball.x, ball.z) - 1.5) / 6);
  t += 0.35 * clamp01((drive - 2.2) / 3.5);
  if (view.shotClock < 4) t += 0.2;
  // Close to eleven every point counts.
  if (Math.max(view.score[0], view.score[1]) >= 9) t += 0.12;
  return clamp01(t);
}

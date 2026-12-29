import { describe, expect, it } from 'vitest';
import { FLAIR, GAME_LENGTHS, OPPONENT, SCORING, SHOULDER } from '../src/config.ts';
import { ViewBuffer } from '../src/render/view.ts';
import type { Game } from '../src/sim/game.ts';
import { STEP } from '../src/sim/game.ts';
import { Opponent } from '../src/sim/opponent.ts';
import { isPractice, practiceRules, rulesOf } from '../src/sim/rules.ts';
import { scriptedMatch } from '../tools/match.ts';
import { find, has, liveGame, play } from './support/court.ts';

const rules = practiceRules('1-2');
/** You with the ball, the bot in front of you. */
const facing = (seed = 1, gap = 1.6): Game => liveGame({ seed, me: [0, 8], foe: [0, 8 - gap], rules });

describe('practice', () => {
  it('has no clock, no winner and the scoring you chose', () => {
    for (const scoring of SCORING) {
      expect(isPractice(practiceRules(scoring))).toBe(true);
      expect(practiceRules(scoring)).toMatchObject({ inside: +scoring[0], outside: +scoring[2] });
      for (const length of GAME_LENGTHS) expect(isPractice(rulesOf(length, scoring))).toBe(false);
    }
    const game = facing();
    const seen = play(game, 40);
    expect(has(seen, 'violation')).toBe(false);
    expect(has(seen, 'clockTick')).toBe(false);
    expect(game.ball.owner).toBe(0);
    game.score[0] = 60;
    play(game, 1);
    expect(game.phase).toBe('live');
  });

  it('the bot leaves the ball alone, and still finishes what it starts', () => {
    let shots = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const game = facing(seed);
      const bot = new Opponent(1, 'bot', seed);
      const seen = play(game, 20, () => ({}), (g) => bot.update(g));
      expect(has(seen, 'steal')).toBe(false);
      expect(game.ball.owner).toBe(0);

      const theirs = liveGame({ seed, offense: 1, me: [6, 9], foe: [0, 7.7], rules });
      const again = new Opponent(1, 'bot', seed);
      if (has(play(theirs, 12, () => ({}), (g) => again.update(g)), 'shot')) shots++;
    }
    expect(shots).toBe(4);
  });

  it('the bot is far easier than anybody from the block', () => {
    const lost = (level: 'bot' | 'tymko'): number => {
      let points = 0;
      for (let seed = 1; seed <= 16; seed++) points += scriptedMatch(seed, OPPONENT[level]).score[1];
      return points;
    };
    expect(lost('bot')).toBeLessThan(0.65 * lost('tymko'));
  });
});

describe('the light on Cross', () => {
  it('comes with a warning, and a crossover under it catches the defender', () => {
    let lit = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const game = facing(seed);
      let warning = 0;
      let last = 0;
      play(game, 12, () => ({}), () => ({}), () => {
        const beat = game.beatOf(0);
        if (beat === 1) return true;
        if (beat > 0) {
          expect(beat).toBeGreaterThanOrEqual(warning ? last : 0);
          warning += STEP;
        } else warning = 0;
        last = beat;
        return false;
      });
      expect(game.beatOf(0)).toBe(1);
      expect(warning).toBeGreaterThan(0.1);
      // Even a little late.
      play(game, FLAIR.beat * 0.6);
      expect(game.beatOf(0)).toBe(1);
      const seen = play(game, 0.1, (_, i) => ({ moveX: 1, crossover: i < 3 }));
      expect(find(seen, 'crossover')?.caught ?? 0).toBeGreaterThan(0);
      expect(game.beatOf(0)).toBe(0);
      expect(game.players[1].wary).toBe(0);
      lit++;
    }
    expect(lit).toBe(6);
  });

  it('stays dark when a crossover would catch nobody, or the button does something else', () => {
    const far = facing(1, 5);
    const near = facing(1);
    const theirs = liveGame({ offense: 1, me: [0, 6], foe: [0, 7.7], rules });
    for (const game of [far, theirs]) {
      play(game, 8, () => ({}), () => ({}), () => {
        expect(game.beatOf(0)).toBe(0);
        return false;
      });
    }
    play(near, 6, () => ({ moveZ: 1, sprint: true }), () => ({}), () => {
      if (near.handMove(0) !== 'cross') expect(near.beatOf(0)).toBe(0);
      return false;
    });
  });
});

describe('the ring that says your feet are set', () => {
  it('goes by the same time as the shoulder', () => {
    const game = liveGame({ offense: 1, me: [0, 5], foe: [0, 7.7], rules });
    const buffer = new ViewBuffer(game);
    const shows = (): boolean => {
      buffer.capture(game);
      buffer.capture(game);
      return buffer.sample(1).players[0].feetSet;
    };
    play(game, 0.3, () => ({ moveX: 1 }));
    expect(shows()).toBe(false);
    play(game, 1);
    expect(game.players[0].setFor).toBeGreaterThanOrEqual(SHOULDER.setAfter);
    expect(shows()).toBe(true);
    play(game, 0.2, () => ({ moveX: 1 }));
    expect(shows()).toBe(false);
  });
});

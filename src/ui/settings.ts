import { GAMES } from '../config.ts';
import type { GameName } from '../sim/rules.ts';
import { rulesOf } from '../sim/rules.ts';
import { byId, make } from './dom.ts';
import type { Rect, TitlePlan } from './hopscotch.ts';
import { Board, drawPoints, halfCourt } from './lessons.ts';
import type { Points } from './lessons.ts';
import { drawArrow, drawRow, drawSlab, Piece, pieceOf, SMALL } from './page.ts';

interface Group {
  label: string;
  names: GameName[];
  words: string[];
  pieces: Piece[];
}

/** What is played for: numbers to put a ring around, next to a court that shows what a basket counts. */
export class SettingsPage {
  private readonly art = pieceOf('settings-art');
  private readonly back = pieceOf('settings-back');
  private readonly done = pieceOf('settings-done');
  private readonly labels = pieceOf('games-labels');
  private readonly sound = pieceOf('sound');
  private readonly guarding = pieceOf('guarding');
  private readonly install = pieceOf('install');
  private readonly groups: Group[];

  /** Every kind of game comes from the list in src/config.ts, whatever is in it. */
  constructor(chosen: GameName, choose: (name: GameName) => void) {
    const group = (label: string, inPoints: boolean): Group => {
      const names = GAMES.map(({ name }) => name).filter((name) => (rulesOf(name).seconds === null) === inPoints);
      const words = names.map((name) => String(inPoints ? rulesOf(name).target : rulesOf(name).seconds! / 60));
      const unit = inPoints ? 'points' : 'minutes';
      return { label, names, words, pieces: names.map((name, i) => this.option(name, `${words[i]} ${unit}`, name === chosen, choose)) };
    };
    this.groups = [group('Points to win', true), group('Or minutes on the clock', false)].filter(({ names }) => names.length > 0);
  }

  private option(name: GameName, words: string, on: boolean, choose: (name: GameName) => void): Piece {
    const label = make('label', 'choice', words);
    const piece = new Piece(label);
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'game';
    input.checked = on;
    input.addEventListener('change', () => {
      if (input.checked) choose(name);
    });
    label.prepend(input);
    byId('games').append(label);
    return piece;
  }

  /** On the drawn court, off the numbers. */
  ball({ art }: TitlePlan): { x: number; y: number } {
    const size = Math.min(art.w / 360, art.h / 260);
    return { x: art.x + art.w / 2 - 112 * size, y: art.y + art.h / 2 + 88 * size };
  }

  draw(plan: TitlePlan, points: Points, game: GameName, sound: boolean, guarding: boolean, running: boolean): void {
    const { art, words } = plan;
    this.art.draw(plan, art, 90, [points.inside, points.outside].join(), (s) => {
      const board = new Board(s, art.w, art.h, points);
      board.them(halfCourt);
      drawPoints(board);
    });
    drawArrow(this.back, plan, plan.back, 60, false, true);

    const each = words.h / this.groups.length;
    const small = each < 72;
    const size = small ? 14 : 17;
    const high = Math.min(small ? 46 : 52, each - size - 4);
    this.labels.draw(plan, words, 91, '', (s) => this.groups.forEach(({ label }, i) => s.word(label, 0, i * each + size - 3, size, { ...SMALL, most: words.w })));
    this.groups.forEach(({ names, words: numbers, pieces }, i) => {
      // As far apart in every row, so that they stand below each other.
      const most = Math.max(...this.groups.map((group) => group.names.length));
      const at: Rect = { x: words.x, y: words.y + i * each + size + 6, w: (words.w * names.length) / most, h: high };
      drawRow(pieces, numbers, plan, at, 92 + 10 * i, { chosen: names.indexOf(game), size: small ? 21 : 26, even: true });
    });

    const { target } = rulesOf(game);
    const how = running ? 'Counts from your next game' : target === null ? 'After a tie, the next basket wins' : `First to ${target}, even by one point`;
    drawSlab(this.done, plan, 'Done', how);
    const rest: [Piece, string, boolean | null][] = [[this.sound, 'Sound', sound], [this.guarding, 'Guarding help', guarding]];
    // Only where the browser can do it: src/ui/install.ts.
    if (!this.install.el.hidden) rest.push([this.install, 'Install', null]);
    drawRow(rest.map(([piece]) => piece), rest.map(([, word]) => word), plan, plan.row, 110, { ticks: rest.map(([, , on]) => on) });
    this.sound.el.setAttribute('aria-pressed', String(sound));
    this.guarding.el.setAttribute('aria-pressed', String(guarding));
  }
}


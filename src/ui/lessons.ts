import type { Figure, Point } from '../render/court/chalk-pen.ts';
import type { ChalkPen } from '../render/court/chalk-pen.ts';
import type { ChalkSheet } from '../render/court/chalk-sheet.ts';
import { CHALK, YELLOW } from '../render/court/chalk-sheet.ts';
import type { Drill } from './drills.ts';

/** The same words for thumbs and for keys, or one for each. */
type Words = string | { touch: string; keys: string };

export interface Lesson {
  /** Which of CHAPTERS it belongs to. */
  chapter: number;
  name: string;
  say: Words;
  /** Something smaller that is also good to know. */
  also?: Words;
  /** The part of practice that is made for it. Everything else is tried in an open game with the practice bot. */
  drill?: Drill;
  draw(b: Board): void;
}

export const CHAPTERS = ['Attack', 'Defend', 'Points'];

/** What a basket counts, and what ends the game. */
export interface Points {
  inside: number;
  outside: number;
  goal: string;
}

/** The size that every sketch is drawn for, in units. */
const WIDE = 360;
const HIGH = 260;

/** A patch of ground for one sketch: you in yellow, everybody else in white. */
export class Board {
  readonly points: Points;
  private readonly sheet: ChalkSheet;
  private readonly size: number;
  private readonly left: number;
  private readonly top: number;

  constructor(sheet: ChalkSheet, width: number, height: number, points: Points) {
    this.sheet = sheet;
    this.points = points;
    this.size = Math.min(width / WIDE, height / HIGH);
    this.left = (width - WIDE * this.size) / 2;
    this.top = (height - HIGH * this.size) / 2;
  }

  you(draw: (pen: ChalkPen) => void): void {
    this.sheet.sketch(this.left, this.top, this.size, YELLOW, draw);
  }

  them(draw: (pen: ChalkPen) => void): void {
    this.sheet.sketch(this.left, this.top, this.size, CHALK, draw);
  }

  word(text: string, x: number, y: number, size = 17, { mine = false, most = WIDE, heavy = false, left = false } = {}): void {
    const { size: s } = this;
    this.sheet.word(text, this.left + x * s, this.top + y * s, size * s, {
      color: mine ? YELLOW : CHALK, align: left ? 'left' : 'center', most: most * s, wild: 0.6,
      ...(heavy ? { weight: 900 } : { weight: 700, stretch: 'semi-expanded' as const }),
    });
  }

  box(x: number, y: number, w: number, h: number): void {
    const { size: s } = this;
    this.sheet.box(this.left + x * s, this.top + y * s, w * s, h * s, 3);
  }
}

/* People, from the side. They look to the right. */

const DIP: Figure = {
  head: [9, -76], neck: [5, -64], hip: [-6, -36],
  arms: [[[17, -52], [23, -66]], [[13, -49], [18, -62]]], legs: [[[10, -20], [0, 0]], [[3, -18], [-9, 0]]],
};
export const TOP: Figure = {
  head: [2, -92], neck: [0, -79], hip: [-2, -47],
  arms: [[[14, -92], [9, -113]], [[9, -96], [13, -116]]], legs: [[[1, -24], [-6, -3]], [[5, -25], [3, -4]]],
};
const LANDED: Figure = {
  head: [5, -84], neck: [2, -71], hip: [-4, -41],
  arms: [[[14, -84], [28, -91]], [[10, -56], [17, -45]]], legs: [[[8, -21], [2, 0]], [[1, -20], [-8, 0]]],
};
export const RUN: Figure = {
  head: [14, -87], neck: [9, -75], hip: [-3, -45],
  arms: [[[18, -60], [31, -66]], [[-5, -64], [-14, -50]]], legs: [[[16, -33], [13, -9]], [[-10, -23], [-29, -14]]],
};
export const GUARDS: Figure = {
  head: [0, -76], neck: [0, -63], hip: [0, -35],
  arms: [[[20, -61], [36, -72]], [[-20, -61], [-36, -72]]], legs: [[[15, -21], [16, 0]], [[-15, -21], [-20, 0]]],
};
export const BLOCKS: Figure = {
  head: [0, -92], neck: [0, -79], hip: [2, -47],
  arms: [[[-9, -98], [-13, -121]], [[8, -96], [4, -119]]], legs: [[[6, -24], [12, -4]], [[-2, -24], [3, -2]]],
};
const REACHES: Figure = {
  head: [16, -68], neck: [9, -58], hip: [-7, -36],
  arms: [[[27, -49], [46, -40]], [[-2, -44], [-12, -34]]], legs: [[[14, -23], [18, 0]], [[-12, -17], [-28, 0]]],
};
const DUNKS: Figure = {
  head: [4, -88], neck: [-1, -76], hip: [-10, -47],
  arms: [[[10, -94], [22, -112]], [[-14, -66], [-22, -53]]], legs: [[[6, -36], [-4, -16]], [[-19, -28], [-37, -20]]],
};
const WALK: Figure = {
  head: [4, -91], neck: [2, -78], hip: [-1, -46],
  arms: [[[10, -64], [17, -52]], [[-7, -63], [-10, -48]]], legs: [[[7, -24], [10, 0]], [[-3, -23], [-14, -2]]],
};
const SHOVED: Figure = {
  head: [16, -80], neck: [11, -69], hip: [0, -41],
  arms: [[[-3, -72], [-14, -84]], [[24, -58], [36, -66]]], legs: [[[-13, -25], [-25, -9]], [[8, -21], [10, 0]]],
};
/** Turns somebody around. */
const flip = ({ head, neck, hip, arms, legs }: Figure): Figure => {
  const m = ([x, y]: Point): Point => [-x, y];
  return { head: m(head), neck: m(neck), hip: m(hip), arms: [[m(arms[0][0]), m(arms[0][1])], [m(arms[1][0]), m(arms[1][1])]], legs: [[m(legs[0][0]), m(legs[0][1])], [m(legs[1][0]), m(legs[1][1])]] };
};

/* Things, from the side and from above. */

/** The ring under you. What is left of it stays at both sides, as in the game: see ground-shader.ts. */
function under(p: ChalkPen, x: number, y: number, width: number, left = 1): void {
  if (left === 1) return p.ring(x, y, 40, 11, width);
  for (const side of [-1, 1]) {
    p.stroke(Array.from({ length: 9 }, (_, i): Point => {
      const turn = (i / 4 - 1) * (Math.PI / 2) * left;
      return [x + side * 40 * Math.cos(turn), y + 11 * Math.sin(turn)];
    }), width);
  }
}

const ground = (y: number) => (p: ChalkPen): void => p.stroke([[8, y], [110, y + 1.5], [230, y - 1], [352, y + 1]], 3.4);

/** Pole, board, ring and net, with the ring at the left of the board. */
export function hoop(p: ChalkPen, x: number, y: number, size: number, foot: number): void {
  const s = size / 100;
  p.stroke([[x + 58 * s, y + 6 * s], [x + 58 * s, foot]], 5.4 * s, { sharp: true });
  p.stroke([[x + 42 * s, y - 52 * s], [x + 42 * s, y + 8 * s]], 6 * s, { sharp: true });
  p.stroke([[x + 42 * s, y - 6 * s], [x + 58 * s, y + 6 * s]], 4 * s, { sharp: true });
  p.ring(x, y, 30 * s, 6 * s, 4.6 * s);
  for (const [a, b] of [[-28, -16], [-12, 5], [10, -6], [28, 16]]) p.stroke([[x + a * s, y + 6 * s], [x + b * s, y + 40 * s]], 2.6 * s, { sharp: true });
}

/** Them, seen from above, as on a coach's board. You are the ring that you stand in. */
const cross = (p: ChalkPen, x: number, y: number, r = 9): void => {
  p.stroke([[x - r, y - r], [x + r, y + r]], 5.4);
  p.stroke([[x + r, y - r], [x - r, y + r]], 5.4);
};
const spot = (p: ChalkPen, x: number, y: number, r = 11, width = 4.6): void => p.ring(x, y, r, r, width);

/** The stick, with the thumb pushed this way. */
function stick(b: Board, x: number, y: number, r: number, [dx, dy]: Point): void {
  b.them((p) => p.ring(x, y, r, r, 3.6));
  b.you((p) => p.dot(x + dx * r, y + dy * r, r * 0.42));
}

/** Half a court from above, with the hoop at the top. */
export function halfCourt(p: ChalkPen): void {
  p.stroke([[18, 14], [130, 13], [250, 15], [342, 13]], 5);
  p.stroke([[18, 14], [17, 120], [18, 252]], 4);
  p.stroke([[342, 13], [343, 130], [341, 252]], 4);
  p.stroke([[134, 14], [133, 60], [134, 104], [180, 105], [226, 104], [227, 60], [226, 14]], 4, { sharp: true });
  p.stroke([[52, 14], [52, 60], [66, 112], [104, 158], [152, 181], [208, 181], [256, 158], [294, 112], [308, 60], [308, 14]], 5);
  p.ring(180, 32, 9, 9, 3.6);
  p.stroke([[160, 21], [200, 21]], 4.4);
}

/** What a lesson says to somebody with these controls. The last one has no words of its own: they depend on the kind of game. */
export function wordsOf(words: Words, controls: keyof Exclude<Words, string>, { inside, outside, goal }: Points): string {
  const said = typeof words === 'string' ? words : words[controls];
  return said || `${goal}. Inside the arc a basket counts ${inside}, from outside ${outside}.`;
}

/** Eleven, one for each floor. */
export const LESSONS: readonly Lesson[] = [
  {
    chapter: 0,
    name: 'Move',
    say: { touch: 'Put your left thumb down anywhere and push. Push far to sprint.', keys: 'W, A, S and D move you. Hold Shift to sprint.' },
    also: 'Sprinting empties the ring under you. Red means out of breath.',
    draw(b) {
      stick(b, 66, 64, 40, [0.45, 0]);
      stick(b, 66, 188, 40, [1.15, 0]);
      b.word('Walk', 136, 72, 20, { left: true });
      b.word('Sprint', 136, 196, 20, { left: true });
      b.you((p) => {
        under(p, 292, 110, 5);
        p.figure(292, 109, 96, WALK);
        under(p, 292, 236, 5, 0.4);
        p.figure(294, 233, 96, RUN);
      });
    },
  },
  {
    chapter: 0,
    name: 'Shoot',
    drill: 'shooting',
    say: { touch: 'Hold Shoot, let go at the top of your jump. A quick tap only fakes.', keys: 'Hold Space, let go at the top of your jump. A quick tap only fakes.' },
    also: 'In practice a circle helps.',
    draw(b) {
      b.them((p) => {
        ground(214)(p);
        p.figure(62, 212, 116, DIP);
        p.ball(92, 130, 11);
        p.figure(298, 212, 116, LANDED);
        p.stroke([[88, 116], [118, 62], [150, 34]], 3, { dash: 7 });
        p.stroke([[222, 60], [262, 90], [288, 108]], 3, { dash: 7 });
      });
      b.you((p) => {
        p.figure(178, 166, 116, TOP);
        p.ball(196, 22, 11.5);
        p.arrow([[212, 18], [238, 8], [268, 6]], 4);
      });
      b.word('Hold', 62, 244, 20);
      b.word('Let go', 180, 244, 22, { mine: true, heavy: true });
    },
  },
  {
    chapter: 0,
    name: 'Cross',
    drill: 'dribbling',
    say: { touch: 'Tap Cross to change hands. The stick turns it into another move.', keys: 'Press Q to change hands. The way you push turns it into another move.' },
    also: 'Push one way, then tap it, and now and then they run on.',
    draw(b) {
      const cells: [string, string, number, number][] = [['Spin', 'push at them', 0, 0], ['Step back', 'pull away', 184, 0], ['Fake stop', 'let go on the run', 0, 134], ['Shoulder', 'body to body', 184, 134]];
      for (const [name, how, x, y] of cells) {
        b.box(x + 2, y + 2, 172, 122);
        b.word(name, x + 88, y + 92, 17, { heavy: true, most: 156 });
        b.word(how, x + 88, y + 112, 15, { mine: true, most: 156 });
      }
      b.them((p) => {
        cross(p, 92, 44);
        cross(p, 284, 40);
        cross(p, 136, 176);
        p.arrow([[106, 158], [122, 154], [148, 156]], 3.4);
        cross(p, 288, 174);
        p.arrow([[304, 174], [322, 174], [340, 174]], 3.4);
      });
      b.you((p) => {
        spot(p, 30, 44);
        p.arrow([[44, 44], [62, 46], [72, 66], [98, 70], [122, 58], [152, 38]], 4.4);
        spot(p, 262, 42);
        p.arrow([[248, 42], [230, 42], [204, 42]], 4.4);
        p.stroke([[16, 176], [62, 176]], 3.6, { dash: 9 });
        spot(p, 84, 176);
        p.stroke([[106, 162], [106, 190]], 5);
        spot(p, 266, 174);
        p.stroke([[204, 174], [248, 174]], 4.4);
      });
    },
  },
  {
    chapter: 0,
    name: 'Lay up',
    say: { touch: 'Near the hoop, hold Lay up and let go as you do for a shot. Somebody in the way?', keys: 'Near the hoop, hold Space and let go as you do for a shot. Somebody in the way?' },
    draw(b) {
      for (const [x, name, how] of [[0, 'Floater', 'let go of the stick'], [184, 'Euro step', 'push aside']] as const) {
        b.box(x + 2, 4, 172, 250);
        b.word(name, x + 88, 218, 19, { heavy: true, most: 156 });
        b.word(how, x + 88, 240, 15.5, { mine: true, most: 160 });
      }
      b.them((p) => {
        hoop(p, 126, 74, 44, 190);
        p.stroke([[12, 191], [90, 190], [164, 191]], 3);
        p.figure(88, 176, 78, flip(BLOCKS));
        p.ring(270, 32, 9, 9, 3.6);
        p.stroke([[250, 20], [290, 20]], 4.4);
        cross(p, 254, 100, 10);
      });
      b.you((p) => {
        p.figure(36, 180, 76, TOP);
        p.stroke([[46, 80], [62, 40], [92, 22], [116, 36], [124, 60]], 3.6, { dash: 7 });
        p.ball(46, 88, 7.5);
        spot(p, 270, 184);
        p.arrow([[262, 170], [232, 154], [214, 140], [236, 130], [292, 126], [306, 108], [300, 78], [284, 48]], 4.4);
      });
    },
  },
  {
    chapter: 0,
    name: 'Dunk',
    say: { touch: 'Sprint at the hoop and tap when the button turns red. Then the stick picks the dunk.', keys: 'Sprint at the hoop and tap Space. Then the way you push picks the dunk.' },
    draw(b) {
      b.them((p) => {
        hoop(p, 236, 58, 84, 156);
        p.stroke([[10, 156], [140, 155], [350, 156]], 3.4);
        p.stroke([[24, 146], [62, 134], [96, 116]], 3, { dash: 8 });
        p.stroke([[20, 128], [50, 118], [76, 104]], 3, { dash: 8 });
      });
      b.you((p) => {
        p.figure(180, 142, 100, DUNKS);
        p.ball(208, 22, 12);
      });
      const picks: [string, number, Point][] = [['360', 62, [0.95, 0]], ['Reverse', 180, [0, 0.95]], ['Tomahawk', 298, [0, 0]]];
      for (const [name, x, push] of picks) {
        stick(b, x, 192, 22, push);
        b.word(name, x, 246, 14, { heavy: true, most: 112 });
      }
    },
  },
  {
    chapter: 1,
    name: 'Guard',
    drill: 'defense',
    say: { touch: 'Hold Guard to stay with them. Let go when they shoot, and you jump.', keys: 'Hold Space to stay with them. Let go when they shoot, and you jump.' },
    also: 'Your feet drift back between them and the hoop.',
    draw(b) {
      b.them((p) => {
        ground(214)(p);
        p.figure(38, 212, 104, RUN);
        p.stroke([[70, 146], [72, 176], [71, 200]], 2.8, { dash: 5 });
        p.ball(71, 202, 9.5);
        p.figure(236, 180, 104, TOP);
        p.ball(249, 50, 10.5);
      });
      b.you((p) => {
        p.figure(128, 212, 104, GUARDS);
        p.figure(312, 178, 104, BLOCKS);
        p.arrow([[336, 206], [340, 190], [340, 164]], 3.6);
      });
      b.word('Hold', 92, 244, 20);
      b.word('Let go', 276, 244, 22, { mine: true, heavy: true });
    },
  },
  {
    chapter: 1,
    name: 'Stand firm',
    say: 'Stand still until your ring gets thick. Then a shoulder cannot move you.',
    draw(b) {
      for (const [x, firm] of [[0, false], [184, true]] as const) {
        b.them((p) => p.figure(x + 34, 178, 112, RUN));
        b.you((p) => {
          under(p, x + 112, 180, firm ? 13 : 4.5);
          p.figure(x + (firm ? 112 : 116), 179, 112, firm ? GUARDS : SHOVED);
        });
      }
      b.word('Moving', 84, 232, 20);
      b.word('Standing still', 270, 232, 20, { mine: true, most: 170 });
    },
  },
  {
    chapter: 1,
    name: 'Steal',
    say: { touch: 'Tap Steal while the ball is in reach. A miss leaves you off balance.', keys: 'Press E while the ball is in reach. A miss leaves you off balance.' },
    draw(b) {
      b.them((p) => {
        ground(232)(p);
        p.figure(248, 230, 150, flip(RUN));
        p.stroke([[202, 136], [196, 160]], 3, { dash: 5 });
        p.stroke([[190, 190], [192, 214]], 3, { dash: 5 });
      });
      b.you((p) => {
        p.figure(98, 230, 150, REACHES);
        p.ball(190, 172, 14);
      });
    },
  },
  {
    chapter: 1,
    name: 'Rebound',
    say: { touch: 'A shot missed? One tap on Rebound sends you after the ball.', keys: 'A shot missed? One tap on Space sends you after the ball.' },
    also: 'That is Rebound help. Settings turn it off.',
    draw(b) {
      b.them((p) => {
        ground(238)(p);
        hoop(p, 262, 74, 104, 238);
        p.stroke([[250, 60], [222, 34], [190, 40], [172, 70]], 3.4, { dash: 7 });
      });
      b.you((p) => {
        p.ball(168, 90, 14);
        p.figure(66, 236, 124, RUN);
        p.arrow([[100, 176], [130, 150], [152, 118]], 4.4);
      });
    },
  },
  {
    chapter: 2,
    name: 'Take it back',
    say: 'After their miss or a steal, go out past the glowing arc before you shoot.',
    draw(b) {
      b.them((p) => {
        halfCourt(p);
        cross(p, 214, 92, 10);
      });
      b.you((p) => {
        spot(p, 152, 66, 12);
        p.arrow([[146, 84], [128, 132], [136, 176], [170, 222]], 5.4);
        p.arrow([[196, 226], [214, 190], [216, 150]], 4, { dash: 8 });
      });
    },
  },
  {
    chapter: 2,
    name: 'Points',
    say: '',
    also: 'Every point lights a floor of your block.',
    draw(b) {
      b.them(halfCourt);
      drawPoints(b);
    },
  },
];

/** What a basket counts, written where you would stand for it. */
export function drawPoints(b: Board): void {
  b.word(String(b.points.inside), 180, 90, 50, { mine: true, heavy: true });
  b.word(String(b.points.outside), 180, 238, 50, { mine: true, heavy: true });
}

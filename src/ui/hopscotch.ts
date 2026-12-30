/**
 * Where everything stands on the title: a hopscotch with a box for every floor, Play, a row of three
 * smaller boxes, and the name. Measured in units of about one pixel on a phone, so that a bigger
 * screen gets the same picture, larger. No page in here, so that it can be tested.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What a phone keeps for its notch, round corners and home bar. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface TitlePlan {
  /** CSS pixels per unit. */
  unit: number;
  /** The window, in units. */
  width: number;
  height: number;
  upright: boolean;
  /** One box for every floor, the first at index 0. */
  boxes: Rect[];
  play: Rect;
  /** Three choices in a row: on the title, and the levels on the page of a neighbor. */
  row: Rect;
  /** Left end and foot of the lower word of the name, and the size of its letters. */
  name: { x: number; y: number; size: number };
  /** Between the boxes and the row lies nothing, so the far line of the court goes here. */
  line: number;
  /** Where the ball lies in the box of whoever is chosen, from its right and upper edge. */
  ball: { right: number; top: number };
  /** The page of one neighbor: where they stand, and where the words about them go. */
  person: { x: number; head: number; feet: number };
  words: Rect;
  back: Rect;
  before: Rect;
  after: Rect;
  /** How to play: a drawing, and the strip below it that leads from one to the next. */
  art: Rect;
  pager: Rect;
  /** All numbers: the court with every shot on it. */
  floor: Rect;
  /** The row as wide as the page, for more choices than fit below Play. */
  wideRow: Rect;
  /** The pause: a word above Resume, and the part that is left to the players. */
  paused: Rect;
  free: Rect;
  /** Practice: a large box for every part of it, side by side or one above the other. */
  parts: Rect[];
}

/** Floors that share a hop, as chalked on every sidewalk. */
const HOPS = [[1], [2], [3], [4, 5], [6], [7, 8], [9], [10, 11]] as const;
/** The windows this was drawn for: a phone on its side, and an upright one. */
const SIDE = { width: 844, height: 390 };
const UP = { width: 390, height: 740 };
/** A phone draws it at this size, whatever its screen. Only from here on things grow. */
const GROWS_FROM = 1.12;
/** The least size of anything to press. */
const THUMB = 46;
/** Practice has three parts, with this much ground between their boxes. */
const PARTS = 3;
const BETWEEN = 12;

/** That many boxes in the place of the parts of practice, or in what is left of it above the row. */
export function divide({ parts, row, upright }: TitlePlan, count: number, aboveRow: boolean): Rect[] {
  const [first] = parts;
  const last = parts[parts.length - 1];
  const wide = last.x + last.w - first.x;
  const high = (aboveRow ? row.y - BETWEEN : last.y + last.h) - first.y;
  const w = upright ? wide : (wide + BETWEEN) / count - BETWEEN;
  const h = upright ? (high + BETWEEN) / count - BETWEEN : high;
  return Array.from({ length: count }, (_, i) => ({ x: first.x + (upright ? 0 : i * (w + BETWEEN)), y: first.y + (upright ? i * (h + BETWEEN) : 0), w, h }));
}

export function planTitle(windowWidth: number, windowHeight: number, insets: Insets): TitlePlan {
  const upright = windowHeight > windowWidth;
  const drawn = upright ? UP : SIDE;
  const fits = Math.min(windowWidth / drawn.width, windowHeight / drawn.height);
  const unit = Math.max(1, fits / GROWS_FROM);
  const width = windowWidth / unit;
  const height = windowHeight / unit;
  const inside: Insets = {
    top: insets.top / unit,
    right: insets.right / unit,
    bottom: insets.bottom / unit,
    left: insets.left / unit,
  };
  return { unit, width, height, upright, ...(upright ? uprightPlan : sidePlan)(width, height, inside) };
}

type Places = Omit<TitlePlan, 'unit' | 'width' | 'height' | 'upright'>;

function sidePlan(width: number, height: number, inside: Insets): Places {
  const margin = Math.round(width * 0.0213);
  const left = Math.max(margin, inside.left);
  const right = width - Math.max(margin, inside.right);
  const room = height - inside.top - inside.bottom;
  const w = (right - left) / HOPS.length;
  const h = Math.min(w * 1.15, (room - 188) / 2);
  // Whatever is left over on a higher screen goes above and below.
  const top = inside.top + 10 + Math.max(0, (room - 188 - 2 * h) / 2);
  const boxes: Rect[] = [];
  HOPS.forEach((hop, i) => {
    hop.forEach((_, k) => boxes.push({ x: left + i * w, y: top + (hop.length > 1 ? k : 0.5) * h, w, h }));
  });
  const wide = Math.max(230, (340 * (right - left)) / 808);
  const play = { x: right - wide, y: top + 2 * h + 14, w: wide, h: 84 };
  const row = { x: play.x, y: play.y + 100, w: wide, h: THUMB };
  const middle = (left + play.x) / 2;
  const reach = Math.min(182, (play.x - left) * 0.4);
  // Beside the hook that leads back.
  const art = left + Math.min(44, width * 0.05);
  const part = (right - art - 2 * BETWEEN) / PARTS;
  const partTop = inside.top + 16;
  return {
    boxes,
    play,
    row,
    name: { x: left + 6, y: play.y + 86, size: Math.min(63, (play.x - left - 30) / 6.45) },
    line: play.y + 92,
    ball: { right: 19, top: 20 },
    person: { x: middle, head: 0, feet: 0 },
    words: { x: play.x + 2, y: inside.top + 16, w: wide - 4, h: play.y - inside.top - 24 },
    back: { x: Math.max(0, left - 8), y: inside.top + 4, w: 60, h: 58 },
    before: { x: middle - reach - 30, y: height * 0.47 - 38, w: 60, h: 76 },
    after: { x: middle + reach - 30, y: height * 0.47 - 38, w: 60, h: 76 },
    art: { x: art, y: inside.top + 12, w: play.x - 22 - art, h: row.y - 22 - inside.top - 12 },
    pager: { x: art, y: row.y, w: play.x - 22 - art, h: THUMB },
    floor: { x: left + 44, y: inside.top + 12, w: play.x - 22 - left - 44, h: row.y + THUMB - inside.top - 12 },
    wideRow: { x: left, y: row.y, w: right - left, h: THUMB },
    paused: { x: play.x + 2, y: inside.top + 16, w: wide - 4, h: play.y - inside.top - 24 },
    free: { x: inside.left, y: inside.top, w: play.x - inside.left, h: row.y - inside.top - 8 },
    parts: Array.from({ length: PARTS }, (_, i) => ({ x: art + i * (part + BETWEEN), y: partTop, w: part, h: row.y + THUMB - partTop })),
  };
}

function uprightPlan(width: number, height: number, inside: Insets): Places {
  const small = width < 350 || height < 620;
  const margin = small ? 12 : 18;
  const wide = width - 2 * margin;
  const size = Math.min((wide - 4) / 6.42, height * (small ? 0.072 : 0.085));
  const foot = inside.top + (small ? 10 : 26) + 1.6 * size;
  const between = small ? 8 : 14;
  const row = { x: margin, y: height - Math.max(small ? 8 : 18, inside.bottom) - (small ? THUMB : 50), w: wide, h: small ? THUMB : 50 };
  const high = small ? 62 : 84;
  const play = { x: margin - 2, y: row.y - between - high, w: wide + 4, h: high };
  const top = foot + (small ? 8 : 16);
  const h = (play.y - between - top) / HOPS.length;
  const w = wide / 2;
  const boxes: Rect[] = [];
  // The first floor is at the bottom.
  HOPS.forEach((hop, i) => {
    hop.forEach((_, k) => boxes.push({ x: margin + (hop.length > 1 ? k : 0.5) * w, y: top + (HOPS.length - 1 - i) * h, w, h }));
  });
  const words = small ? 142 : 186;
  const partTop = inside.top + (small ? 56 : 66);
  const part = (row.y + row.h - partTop - 2 * BETWEEN) / PARTS;
  return {
    boxes,
    play,
    row,
    name: { x: margin + 2, y: foot, size },
    line: play.y - between / 2,
    ball: { right: 20, top: h / 2 },
    person: { x: width / 2, head: inside.top + height * (small ? 0.03 : 0.05), feet: play.y - words - 10 },
    words: { x: margin + 2, y: play.y - words, w: wide - 4, h: words - 8 },
    back: { x: Math.max(0, margin - 14), y: inside.top + 8, w: 60, h: 58 },
    before: { x: Math.max(0, margin - 14), y: inside.top + height * 0.2 - 38, w: 60, h: 76 },
    after: { x: Math.min(width - 60, width - margin - 46), y: inside.top + height * 0.2 - 38, w: 60, h: 76 },
    art: { x: margin, y: inside.top + (small ? 48 : 58), w: wide, h: play.y - words - inside.top - (small ? 48 : 58) - 60 },
    pager: { x: margin, y: play.y - words - 54, w: wide, h: THUMB },
    floor: { x: margin, y: inside.top + (small ? 48 : 58), w: wide, h: play.y - words - inside.top - (small ? 48 : 58) - 14 },
    wideRow: row,
    paused: { x: margin + 2, y: play.y - 84, w: wide - 4, h: 76 },
    free: { x: 0, y: inside.top, w: width, h: play.y - 92 - inside.top },
    parts: Array.from({ length: PARTS }, (_, i) => ({ x: margin, y: partTop + i * (part + BETWEEN), w: wide, h: part })),
  };
}

import { Rng } from '../sim/rng.ts';

/** What a button does right now. Each has its own picture and word. */
export type Move = 'shoot' | 'layup' | 'dunk' | 'jump' | 'rebound' | 'cross' | 'steal';

export const WORDS: Record<Move, string> = {
  shoot: 'Shoot',
  layup: 'Lay up',
  dunk: 'Dunk',
  jump: 'Jump',
  rebound: 'Rebound',
  cross: 'Cross',
  steal: 'Steal',
};

const ball = (x: number, y: number, r: number): string => {
  const s = r * 0.72;
  return `<circle class="ink" cx="${x}" cy="${y}" r="${r}"/><path class="cut" d="M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}M${x - s} ${y - s}Q${x} ${y} ${x - s} ${y + s}M${x + s} ${y - s}Q${x} ${y} ${x + s} ${y + s}"/>`;
};
const hoop = (y: number): string =>
  `<path class="ink" d="M-19 ${y}H19V${y + 4.5}H-19Z"/><path class="line" d="M-15 ${y + 5}L-8 ${y + 18}H8L15 ${y + 5}M-15 ${y + 5}L2 ${y + 18}M15 ${y + 5}L-2 ${y + 18}M0 ${y + 5}L-8 ${y + 18}M0 ${y + 5}L8 ${y + 18}"/>`;
/** A right hand seen from its back, fingers up, cut from as few planes as the hands of the players. */
const HAND =
  '<path class="ink" d="M-9 -1L-10 -13L-6 -14L-4.4 -4L-4.6 -18L-.4 -18.6L.2 -4.4L1.6 -17L5.6 -16.4L4.8 -3.6L7.4 -12.6L11 -11.4L9 3L4.6 11H-5L-9.4 7L-17 -1L-14 -4Z"/>';

/** Drawn around the middle of the button, in hundredths of its size. */
const PICTURES: Record<Move, string> = {
  shoot: `${ball(0, -15, 9.5)}${hoop(-1)}`,
  layup: `<path class="line wide" d="M-20 -22H20V8H-20Z"/><path class="line" d="M-7 -8H7V3H-7Z"/>${ball(12, -4, 9.5)}`,
  dunk: `<path class="ink" d="M-21 -21L-12 -20L-15 -12ZM21 -21L12 -20L15 -12ZM-3 -28L3 -28L0 -18Z"/>${ball(0, -6, 10)}${hoop(-1)}`,
  jump: `<g transform="translate(1 -6)">${HAND}</g><path class="ink" d="M-20 15L0 8L20 15V20L0 13L-20 20Z"/>`,
  rebound: `<g transform="translate(-15 4) rotate(24) scale(-.8 .8)">${HAND}</g><g transform="translate(15 4) rotate(-24) scale(.8)">${HAND}</g>${ball(0, -17, 9.5)}`,
  cross: `<path class="line wide" d="M-19 -15L-3 11L10 -8"/><path class="ink" d="M4 -12L18 -20L16 -3Z"/>${ball(-19, -15, 8)}`,
  steal: `<g transform="translate(-6 3) rotate(52)">${HAND}</g>${ball(16, -11, 9)}`,
};

const point = (angle: number, r: number): string => `${(Math.sin(angle) * r).toFixed(1)} ${(-Math.cos(angle) * r).toFixed(1)}`;

/** A ring of flat facets. The low sun stands to the upper right, as on the court. */
function facets(rng: Rng, name: string, count: number, inner: number, outer: number, tilt: number): string {
  const corners = Array.from({ length: count }, (_, i) => ((i + rng.range(-0.22, 0.22)) / count) * Math.PI * 2);
  return corners
    .map((from, i) => {
      const to = i + 1 < count ? corners[i + 1] : corners[0] + Math.PI * 2;
      const light = Math.cos((from + to) / 2 - 0.75) * tilt + rng.range(-0.05, 0.05);
      const shade = light > 0 ? `fill:#fff3d6;opacity:${light.toFixed(2)}` : `fill:#1c1310;opacity:${(-light).toFixed(2)}`;
      const d = `M${point(from, inner)}L${point(from, outer)}L${point(to, outer)}L${point(to, inner)}Z`;
      return `<path class="${name}" d="${d}"/><path style="${shade}" d="${d}"/>`;
    })
    .join('');
}

/** Every resident has pressed these: chips along the edge, and a corner that somebody held a lighter to. */
function wear(rng: Rng): string {
  let out = '';
  for (let i = 0; i < 4; i++) {
    const at = rng.range(2.4, 4.7);
    out += `<path class="chip" d="M${point(at, 40.5)}L${point(at + 0.09, 36.5 + rng.range(0, 2))}L${point(at + rng.range(0.14, 0.24), 40.5)}Z"/>`;
  }
  return `${out}<path class="burn" d="M${point(4.95, 40.5)}L${point(5.02, 35)}L${point(5.2, 33.5)}L${point(5.3, 36.5)}L${point(5.45, 40.5)}Z"/>`;
}

/** The button of an old elevator: a steel collar, a gap that lights up, and a cap that goes down under the thumb. */
export function knob(seed: number): string {
  const rng = new Rng(seed);
  return `<svg viewBox="-50 -50 100 100" aria-hidden="true">
    ${facets(rng, 'steel', 14, 42, 49, 0.5)}
    <circle class="gap" r="43"/>
    <g class="cap">${facets(rng, 'side', 11, 33, 40.5, 0.42)}<circle class="top" r="34.5"/>${wear(rng)}<g class="picture"></g></g>
  </svg><span></span>`;
}

/** The stick from the same workshop: a thin collar on the ground, and what the thumb pushes. */
export function stick(seed: number): string {
  const rng = new Rng(seed);
  return `<svg class="base" viewBox="-50 -50 100 100"><circle class="floor" r="47"/>${facets(rng, 'steel', 16, 46.5, 50, 0.4)}</svg>
  <svg class="thumb" viewBox="-50 -50 100 100">${facets(rng, 'side', 10, 35, 50, 0.45)}<circle class="top" r="37"/></svg>`;
}

export const pictureOf = (move: Move): string => PICTURES[move];

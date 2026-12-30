import { CHALK, ChalkSheet, YELLOW } from '../render/court/chalk-sheet.ts';
import { byId } from './dom.ts';

/** Pixels in a CSS pixel: sharp on every phone, and drawn only once. */
const SHARP = 3;

function draw(into: HTMLElement, width: number, height: number, seed: number, paint: (sheet: ChalkSheet) => void): void {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  paint(new ChalkSheet(canvas, width, height, SHARP, seed));
  into.prepend(canvas);
}

/** The two things that stay in the corners during a game: two strokes for Pause, and the line for stamina. */
export function drawCorners(): void {
  draw(byId('pause'), 52, 46, 3, (s) => {
    for (const x of [21, 33]) s.line([[x, 13], [x + 0.6, 33]], 6.5, { rubs: 0.2, rough: 0.8 });
  });
  const along = [[4, 8], [44, 7.2], [88, 8.6], [124, 7.6]] as const;
  draw(byId('stamina-track'), 128, 16, 5, (s) => s.line(along, 5, { color: CHALK, alpha: 0.42, rubs: 0.5 }));
  draw(byId('stamina-fill'), 128, 16, 7, (s) => {
    s.line(along, 10, { color: YELLOW, rubs: 0.12, rough: 1.2 });
    s.line(along, 8, { color: YELLOW, rubs: 0.3 });
  });
}

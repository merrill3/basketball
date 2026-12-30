import { Rng } from '../../sim/rng.ts';

/** The handwriting of the yard: the words on the court and the score are written with it. */
const FONT = "'Anybody Variable', Arial, sans-serif";

/** So that the first word is not written in another font. */
export const loadLetters = (): Promise<unknown> => document.fonts?.load(`800 100px ${FONT}`) ?? Promise.resolve();

/** Side of the square of grain, in pixels. It repeats without a seam. */
const GRAIN = 256;
let grain: HTMLCanvasElement | null = null;

/** Where the ground is too low for the chalk to reach. */
function grainOf(): HTMLCanvasElement {
  if (grain) return grain;
  grain = document.createElement('canvas');
  grain.width = grain.height = GRAIN;
  const ink = grain.getContext('2d')!;
  const dots = ink.createImageData(GRAIN, GRAIN);
  const rng = new Rng(11);
  for (let i = 3; i < dots.data.length; i += 4) {
    const n = rng.next();
    dots.data[i] = n < 0.45 ? 0 : Math.round(255 * (n - 0.45) * 1.8);
  }
  ink.putImageData(dots, 0, 0);
  return grain;
}

/** Lays the grain over what is there and takes the chalk away under it. */
function rub(ink: CanvasRenderingContext2D, size: number, strength: number, rng: Rng): void {
  const step = GRAIN * size;
  ink.globalAlpha = strength;
  for (let y = -rng.range(0, step); y < ink.canvas.height; y += step) {
    for (let x = -rng.range(0, step); x < ink.canvas.width; x += step) ink.drawImage(grainOf(), x, y, step, step);
  }
  ink.globalAlpha = 1;
}

/**
 * Writes in chalk across the whole canvas: soft at the edges, with dust around the letters, and the
 * grain of the ground showing through. `size` is the height of the letters, `base` where they stand.
 * Every further line stands `size` lower. `fresh` chalk is sharper, narrower and less worn, for what has to be read from far away.
 */
export function writeInChalk(ink: CanvasRenderingContext2D, word: string, size: number, base: number, color: string, rng: Rng, fresh = false): void {
  const worn = fresh ? 0.45 : 1;
  const { width, height } = ink.canvas;
  const lines = word.toUpperCase().split('\n');
  ink.globalCompositeOperation = 'source-over';
  ink.clearRect(0, 0, width, height);
  ink.textAlign = 'center';
  ink.textBaseline = 'alphabetic';
  const set = (px: number): void => {
    ink.font = `800 ${px}px ${FONT}`;
    if ('fontStretch' in ink) ink.fontStretch = fresh ? 'normal' : 'ultra-expanded';
  };
  set(size);
  const room = width - size * 0.3;
  const wide = Math.max(...lines.map((line) => ink.measureText(line).width));
  if (wide > room) set((size * room) / wide);

  // Only the shadow of the letters falls on the canvas. Filters would do the same, but Safari has none.
  const away = width * 2;
  ink.fillStyle = color;
  ink.shadowColor = color;
  ink.shadowOffsetX = away;
  for (const [blur, alpha] of [[0.15, 0.4], [0.05, 1], [0.03, 1]] as const) {
    ink.shadowBlur = size * blur * worn;
    ink.globalAlpha = alpha;
    lines.forEach((line, i) => ink.fillText(line, width / 2 - away, base + i * size));
  }
  ink.shadowColor = 'transparent';
  ink.shadowBlur = 0;
  ink.shadowOffsetX = 0;
  ink.globalAlpha = 1;

  ink.globalCompositeOperation = 'destination-out';
  // Strokes of the hand: thin gaps, all leaning the same way.
  ink.strokeStyle = '#000';
  ink.lineCap = 'round';
  for (let x = -height; x < width + height; x += size * rng.range(0.05, 0.13)) {
    ink.lineWidth = size * rng.range(0.008, 0.024);
    ink.globalAlpha = rng.range(0.1, 0.35) * worn;
    ink.beginPath();
    ink.moveTo(x, height);
    ink.lineTo(x + height * rng.range(0.5, 0.62), 0);
    ink.stroke();
  }
  rub(ink, size / 110, 0.55 * worn, rng);
  rub(ink, size / 45, 0.3 * worn, rng);
  ink.globalCompositeOperation = 'source-over';
}

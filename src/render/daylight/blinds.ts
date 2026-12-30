import { CanvasTexture, LinearFilter, MathUtils } from 'three';
import { Rng } from '../../sim/rng.ts';
import { LAMP_OFF, LAMP_ON } from './moods.ts';
import { sun } from './sunlit.ts';

/** Meters from the middle of the court to the edge of the picture, and its size in pixels. */
export const REACH = 25;
const SIZE = 512;
const PER = SIZE / (2 * REACH);
/** What gets through where a shadow falls: about a fifth of the sun. */
const SHADE = '#7c7c7c';
/** Poplars along the drive behind us: how far right as the sun looks, height, half the width. Their shadows are longer than the court. */
const POPLARS = [[-15.5, 19, 1.1], [-11.6, 17, 1.0], [-8.1, 12.5, 0.8], [5.4, 16.5, 1.05], [8.7, 20, 1.25], [13.8, 18, 1.1]];
/** On the roof of the house behind us: how far right, width, height. The thin ones are aerials. */
const ROOF = [[-14, 1.2, 1.7], [-6.2, 1.1, 1.6], [-5.9, 0.07, 4.2], [-2.4, 0.9, 1.2], [3.3, 1.2, 1.7], [9.4, 0.07, 3.6], [11.2, 1.1, 1.6]];

/** What stands between the sun and the court, drawn as the sun sees it. */
export class Blinds {
  readonly picture: CanvasTexture;
  private readonly ink: CanvasRenderingContext2D;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    this.ink = canvas.getContext('2d')!;
    this.picture = new CanvasTexture(canvas);
    this.picture.colorSpace = 'srgb';
    this.picture.generateMipmaps = false;
    this.picture.minFilter = LinearFilter;
  }

  /** `bare` leaves the court without any shadow of trees and houses. */
  draw(hour: number, bare: boolean): void {
    const { ink } = this;
    ink.filter = 'none';
    ink.fillStyle = '#fff';
    ink.fillRect(0, 0, SIZE, SIZE);
    this.picture.needsUpdate = true;
    if (bare) return;
    // Not black, and with a soft edge: the players keep their own shadows in there, and no shape looks like paint.
    ink.fillStyle = SHADE;
    ink.filter = 'blur(4px)';
    const rise = sun.at.value.y;
    const across = (side: number): number => SIZE / 2 + side * PER;
    /** `back` meters behind the middle of the court (negative: toward the sun), and so high above the ground. */
    const down = (back: number, up = 0): number => SIZE / 2 - (back * rise + up * Math.sqrt(1 - rise * rise)) * PER;

    const rng = new Rng(7);
    for (const [side, tall, wide] of POPLARS) {
      ink.beginPath();
      for (const flank of [1, -1]) {
        for (let i = 0; i <= 26; i++) {
          const k = flank > 0 ? i / 26 : 1 - i / 26;
          const half = wide * Math.sin(Math.PI * Math.min(1, 0.12 + k * 0.88)) ** 0.8 * rng.range(0.72, 1.2);
          ink.lineTo(across(side + flank * half), down(-34, k * tall));
        }
      }
      ink.fill();
    }

    // The edge of the roof crosses the court in the evening, and the other way in the morning.
    if (hour <= 17 && hour >= 8) return;
    const edge = hour > 17 ? MathUtils.lerp(-19, 21, Math.min(1, (hour - 17) / (LAMP_ON - 17))) : MathUtils.lerp(21, -19, (hour - LAMP_OFF) / (8 - LAMP_OFF));
    ink.fillRect(0, down(edge), SIZE, SIZE);
    for (const [side, wide, up] of ROOF) {
      ink.fillRect(across(side - wide / 2), down(edge, up), wide * PER, SIZE);
      if (wide < 0.1) for (let i = 0; i < 4; i++) ink.fillRect(across(side - 0.55 + i * 0.09), down(edge, up - 0.15 - i * 0.34), (1.1 - i * 0.18) * PER, 0.07 * PER);
    }
  }
}

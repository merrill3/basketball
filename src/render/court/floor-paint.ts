import type { Material } from 'three';
import { CanvasTexture, MeshLambertMaterial, SRGBColorSpace } from 'three';
import type { Rng } from '../../sim/rng.ts';
import { sun } from '../daylight/sunlit.ts';
import { PALETTE } from '../palette.ts';

const evenly: Material['onBeforeCompile'] = (shader) => {
  shader.uniforms.even = sun.even;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 even;')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= even;');
};

/** Behind a page the ground looks the same at every hour, and so has what is painted on it. A copy of a material needs it again. */
export function asOnTheGround<T extends Material>(material: T): T {
  material.onBeforeCompile = evenly;
  return material;
}

/** Something painted on the ground: the same paint as the lines, under the same light and shadows. */
export function floorPaint(canvas: HTMLCanvasElement): { texture: CanvasTexture; material: MeshLambertMaterial } {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return { texture, material: asOnTheGround(new MeshLambertMaterial({ map: texture, color: PALETTE.lines, transparent: true, depthWrite: false })) };
}

/** Worn like the lines: thin in broad patches where people walk, with small chips missing. */
export function wear(ink: CanvasRenderingContext2D, rng: Rng): void {
  const { width, height } = ink.canvas;
  const area = (width * height) / (1024 * 288);
  ink.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 16 * area; i++) {
    const x = rng.range(0, width);
    const y = rng.range(0, height);
    const size = rng.range(50, 130);
    const patch = ink.createRadialGradient(x, y, 0, x, y, size);
    patch.addColorStop(0, `rgb(0 0 0 / ${rng.range(0.25, 0.5)})`);
    patch.addColorStop(1, 'rgb(0 0 0 / 0%)');
    ink.fillStyle = patch;
    ink.fillRect(x - size, y - size, size * 2, size * 2);
  }
  ink.fillStyle = '#000';
  for (let i = 0; i < 260 * area; i++) {
    const x = rng.range(0, width);
    const y = rng.range(0, height);
    const size = rng.range(2, 7);
    // A flake with three or four corners, longer than it is high.
    ink.beginPath();
    ink.moveTo(x - size * rng.range(0.5, 1.3), y + size * rng.range(-0.4, 0.4));
    ink.lineTo(x + size * rng.range(-0.4, 0.4), y - size * rng.range(0.3, 0.7));
    ink.lineTo(x + size * rng.range(0.5, 1.3), y + size * rng.range(-0.4, 0.4));
    if (rng.chance(0.6)) ink.lineTo(x + size * rng.range(-0.4, 0.4), y + size * rng.range(0.3, 0.7));
    ink.fill();
  }
  ink.globalCompositeOperation = 'source-over';
}

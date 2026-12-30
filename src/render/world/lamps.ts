import { DataTexture, MeshLambertMaterial } from 'three';

/** Room for every window and lamp of the yard that can change. */
const ROOM = 512;
/** 1 is an ordinary evening. For a moment a lamp can burn a little brighter than that. */
const BRIGHTEST = 1.25;
/** The lamp that never shines, for walls far from any light. */
export const NO_LAMP = 0;

/**
 * All windows and lamps that go on and off while the game runs. Each is one dot
 * of a tiny picture: its color and how bright it is. Every corner of a wall
 * names one lamp and the share of its light that lands there, so a window also
 * lights its frame, its sill and the balcony above, and all of them follow one number.
 */
export class Lamps {
  /** The house style (see lowpoly.ts), plus the light of the lamps. */
  readonly material = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private readonly dots = new Uint8Array(ROOM * 4);
  private readonly picture = new DataTexture(this.dots, ROOM, 1);
  private used = 1;
  /** Stands for the sky in the puddles. */
  puddles = 0;
  /** Lamps at doors and in the kiosk, and how bright they are at night. */
  private readonly dusk: [lamp: number, bright: number][] = [];

  constructor() {
    this.picture.needsUpdate = true;
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.lamps = { value: this.picture };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 lamp;\nuniform sampler2D lamps;\nvarying vec4 vShine;\nvarying float vGlass;')
        .replace(
          '#include <fog_vertex>',
          `#include <fog_vertex>
          vec4 dot4 = texelFetch(lamps, ivec2(int(lamp.x + 0.5), 0), 0);
          vShine = vec4(dot4.rgb, dot4.a * ${BRIGHTEST.toFixed(3)} * lamp.y);
          // Only glass takes the full light of the lamp behind it.
          vGlass = step(0.8, lamp.y);`,
        );
      // After the fog, so light comes through the haze. More than a full share burns toward white.
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vShine;\nvarying float vGlass;')
        .replace(
          '#include <fog_fragment>',
          `#include <fog_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vShine.rgb, min(vShine.a, 1.0)) + max(vShine.a - 1.0, 0.0);`,
        );
    };
  }

  /** A new lamp, dark until someone turns it on. */
  add(color: number): number {
    if (this.used >= ROOM) throw new Error('no room for more lamps');
    const lamp = this.used++;
    this.color(lamp, color);
    return lamp;
  }

  color(lamp: number, color: number): void {
    this.dots[lamp * 4] = color >> 16;
    this.dots[lamp * 4 + 1] = (color >> 8) & 255;
    this.dots[lamp * 4 + 2] = color & 255;
    this.picture.needsUpdate = true;
  }

  /** Brightness from 0 to BRIGHTEST. */
  set(lamp: number, brightness: number): void {
    const value = Math.round(Math.min(1, Math.max(0, brightness / BRIGHTEST)) * 255);
    if (this.dots[lamp * 4 + 3] === value) return;
    this.dots[lamp * 4 + 3] = value;
    this.picture.needsUpdate = true;
  }

  /** A lamp that waits for the evening, and how bright it is then. */
  atDusk(lamp: number, bright: number): void {
    this.dusk.push([lamp, bright]);
  }

  /** How far the evening lamps are turned up, 0..1. */
  dim(share: number): void {
    for (const [lamp, bright] of this.dusk) this.set(lamp, bright * share);
  }
}

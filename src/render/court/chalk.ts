import type { Camera } from 'three';
import { CanvasTexture, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import { COURT, FEEL } from '../../config.ts';
import { isBeyondArc } from '../../sim/court.ts';
import { Rng } from '../../sim/rng.ts';
import type { GameEvent } from '../../sim/types.ts';
import { clamp, clamp01 } from '../../sim/vec.ts';
import { PALETTE } from '../palette.ts';
import { floorWord } from '../shot-note.ts';
import type { GameView } from '../view.ts';
import { FREE_THROW_CIRCLE } from './ground-shader.ts';

const WIDE = 1024;
const TALL = 288;
const LETTERS = 250;
/** How much of the court it covers. */
const COVERS = 0.72;
const FONT = "'Anybody Variable', Arial, sans-serif";
/** Just above the ground. */
const LIFT = 0.012;
const COMES = 0.1;
const FADES = 0.5;
/** Width on the screen, as a share of its height and in pixels. */
const SHARE = 0.36;
const SIZE = [120, 250] as const;
/** Height on the screen for that width, and how far the letters may be stretched along the court for it. */
const FLAT = 0.28;
const STRETCH = 2.4;
/** The room that the thumbs take in the lower corners, in pixels. */
const THUMBS = { left: 165, right: 195, up: 190 };
/** Free space between the feet and the word, in meters. */
const BESIDE = 0.75;
/** What it costs to lie on a line along the whole word, in pixels, and at how many places that is looked at. */
const CROSSED = 130;
const ACROSS = 8;

interface Place {
  x: number;
  z: number;
}

/** Which side of every court line a spot is on. Where two spots differ, a line runs between them. */
function areaAt({ x, z }: Place): number {
  const key = Math.abs(x) < COURT.keyHalfWidth && z < COURT.freeThrowZ;
  const circle = z > COURT.freeThrowZ && Math.hypot(x, z - COURT.freeThrowZ) < FREE_THROW_CIRCLE;
  const court = Math.abs(x) < COURT.halfWidth && z > COURT.baselineZ && z < COURT.topZ;
  return (key ? 1 : 0) + (circle ? 2 : 0) + (isBeyondArc(x, z) ? 4 : 0) + (court ? 8 : 0);
}

/** Where a dunker comes down. */
const LANDING: Place = { x: 0, z: 0.7 };

/**
 * Early, perfect or late beside you right after your shot, or the name of your dunk near
 * the hoop. It lies there like the old lines: the same paint, light and shadows. The letters
 * are as tall as road markings, so that they read from the low camera. Players stand on them.
 */
export class Chalk {
  readonly mesh: Mesh;
  private readonly canvas = document.createElement('canvas');
  private readonly ink: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  private readonly material: MeshLambertMaterial;
  private readonly rng = new Rng(5);
  private left = 0;
  private time = 0;
  private readonly point = new Vector3();

  constructor() {
    this.canvas.width = WIDE;
    this.canvas.height = TALL;
    this.ink = this.canvas.getContext('2d')!;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.material = new MeshLambertMaterial({ map: this.texture, color: PALETTE.lines, transparent: true, depthWrite: false });
    const plane = new PlaneGeometry(1, 1);
    plane.rotateX(-Math.PI / 2);
    this.mesh = new Mesh(plane, this.material);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    // So that the first word is not written in another font.
    void document.fonts?.load(`800 100px ${FONT}`);
  }

  /** After the camera has moved. `dt` is game time. `width` and `height` are those of the page. */
  update(view: GameView, events: readonly GameEvent[], camera: Camera, yaw: number, width: number, height: number, dt: number): void {
    // Another game has begun.
    if (view.time < this.time) this.left = 0;
    this.time = view.time;
    this.left = Math.max(0, this.left - dt);
    for (const e of events) {
      // A block says enough by itself.
      if (e.type !== 'shot' || e.player !== 0 || e.shot.blocked) continue;
      this.write(floorWord(e.shot));
      this.place(e.shot.kind === 'dunk' ? LANDING : view.players[0], view, camera, yaw, width, height);
      this.left = FEEL.feedbackTime;
    }
    this.mesh.visible = this.left > 0;
    this.material.opacity = COVERS * clamp01(this.left / FADES) * clamp01((FEEL.feedbackTime - this.left) / COMES);
  }

  private onScreen(x: number, z: number, camera: Camera, width: number, height: number): { x: number; y: number } {
    this.point.set(x, LIFT, z).project(camera);
    return { x: ((this.point.x + 1) / 2) * width, y: ((1 - this.point.y) / 2) * height };
  }

  /** Beside the feet, where there is most room for it: off the other player, off the thumbs and inside the picture. */
  private place(feet: Place, view: GameView, camera: Camera, yaw: number, width: number, height: number): void {
    const foe = view.players[1];
    const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    const away = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    const at = (sideways: number, up: number): Place => ({
      x: feet.x + right.x * sideways + away.x * up,
      z: feet.z + right.z * sideways + away.z * up,
    });
    const screen = (p: Place): { x: number; y: number } => this.onScreen(p.x, p.z, camera, width, height);
    const a = screen(at(-0.5, 0));
    const b = screen(at(0.5, 0));
    const c = screen(at(0, 0.4));
    const d = screen(at(0, -0.4));
    const across = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
    const along = Math.max(1, Math.abs(d.y - c.y) / 0.8);
    const full = clamp(height * SHARE, ...SIZE);

    let least = Infinity;
    for (const size of [1, 0.82]) {
      const wide = (full * size) / across;
      const tall = Math.min(wide * STRETCH, (full * size * FLAT) / along);
      for (const side of [-1, 1]) {
        for (const up of [-0.6, -0.3, 0, 0.35, 0.8, 1.2]) {
          const middle = side * (BESIDE + wide / 2);
          const near = screen(at(middle, up * tall - tall / 2));
          const top = screen(at(middle, up * tall + tall / 2));
          const x0 = near.x - (full * size) / 2;
          const x1 = near.x + (full * size) / 2;
          let cost = (1 - size) * 150 + Math.abs(up) * 70;
          cost += 3 * (Math.max(0, 8 - x0) + Math.max(0, x1 - width + 8) + Math.max(0, near.y - height + 14));
          if (near.y > height - THUMBS.up) cost += Math.max(0, THUMBS.left - x0) + Math.max(0, x1 - width + THUMBS.right);
          // Behind the mesh of the fence, or under the people beside the court, nobody can read it.
          for (const end of [-1, 1]) {
            const edge = at(middle + (end * wide) / 2, up * tall + tall / 2);
            cost += 200 * (Math.max(0, COURT.baselineZ + 0.2 - edge.z) + Math.max(0, Math.abs(edge.x) - COURT.halfWidth));
          }
          // A line of the same white would strike the word through.
          cost += CROSSED * this.crossed((sideways, higher) => at(middle + sideways * wide, (up + higher) * tall));
          const them = screen(foe);
          if (them.x > x0 - 15 && them.x < x1 + 15 && them.y > top.y - 10) cost += 60;
          if (cost >= least) continue;
          least = cost;
          const spot = at(middle, up * tall);
          this.mesh.position.set(spot.x, LIFT, spot.z);
          this.mesh.scale.set(wide, 1, tall);
        }
      }
    }
    this.mesh.rotation.y = yaw;
  }

  /** How much of the word lies on a court line, from 0 to 1. `at` takes shares of its width and height. */
  private crossed(at: (sideways: number, up: number) => Place): number {
    let hits = 0;
    for (let i = 0; i < ACROSS; i++) {
      const sideways = (i + 0.5) / ACROSS - 0.5;
      let before = areaAt(at(sideways, -0.4));
      for (const up of [-0.2, 0, 0.2, 0.4]) {
        const area = areaAt(at(sideways, up));
        if (area === before) continue;
        before = area;
        hits++;
        break;
      }
    }
    return hits / ACROSS;
  }

  /** One word in the paint of the court lines. */
  private write(word: string): void {
    const { ink } = this;
    ink.globalCompositeOperation = 'source-over';
    ink.clearRect(0, 0, WIDE, TALL);
    ink.textAlign = 'center';
    ink.textBaseline = 'alphabetic';
    // The material gives the color. White here keeps the edges of the letters clean.
    ink.fillStyle = '#fff';
    const text = word.toUpperCase();
    const set = (px: number): void => {
      ink.font = `800 ${px}px ${FONT}`;
      if ('fontStretch' in ink) ink.fontStretch = 'ultra-expanded';
    };
    set(LETTERS);
    const room = WIDE - 40;
    const width = ink.measureText(text).width;
    if (width > room) set((LETTERS * room) / width);
    ink.fillText(text, WIDE / 2, TALL - 45);
    this.wear();
    this.texture.needsUpdate = true;
  }

  /** Worn like the lines: thin in broad patches where people walk, with small chips missing. */
  private wear(): void {
    const { ink, rng } = this;
    ink.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 16; i++) {
      const x = rng.range(0, WIDE);
      const y = rng.range(0, TALL);
      const size = rng.range(50, 130);
      const patch = ink.createRadialGradient(x, y, 0, x, y, size);
      patch.addColorStop(0, `rgb(0 0 0 / ${rng.range(0.25, 0.5)})`);
      patch.addColorStop(1, 'rgb(0 0 0 / 0%)');
      ink.fillStyle = patch;
      ink.fillRect(x - size, y - size, size * 2, size * 2);
    }
    ink.fillStyle = '#000';
    for (let i = 0; i < 260; i++) {
      const size = rng.range(2, 8);
      ink.fillRect(rng.range(0, WIDE), rng.range(0, TALL), size * rng.range(1, 2.5), size);
    }
  }
}

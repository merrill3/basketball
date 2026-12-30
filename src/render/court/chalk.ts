import type { Camera } from 'three';
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import { COURT, FEEL } from '../../config.ts';
import { Rng } from '../../sim/rng.ts';
import type { GameEvent } from '../../sim/types.ts';
import { clamp, clamp01 } from '../../sim/vec.ts';
import type { ShotNote } from '../shot-note.ts';
import { hasTiming, noteOf } from '../shot-note.ts';
import type { GameView } from '../view.ts';

const WIDE = 1024;
const TALL = 512;
const CHALK = '#f3ead6';
const YOURS = '#ffcf6b';
const FONT = "'Anybody Variable', Arial, sans-serif";
/** Just above the ground. */
const LIFT = 0.012;
const FADES = 0.3;
/** Width on the screen, as a share of its height and in pixels. */
const SHARE = 0.6;
const SIZE = [200, 420] as const;
/** Height on the screen for that width, and how far the letters may be stretched along the court for it. */
const FLAT = 0.46;
const STRETCH = 2.4;
/** The room that the thumbs take in the lower corners, in pixels. */
const THUMBS = { left: 165, right: 195, up: 190 };
/** Free space between the feet and the word, in meters. */
const BESIDE = 0.75;

interface Place {
  x: number;
  z: number;
}

/**
 * Early, perfect or late, chalked on the court beside you right after your shot, as
 * tall as road markings are, so that it reads from the low camera. Players stand on it.
 */
export class Chalk {
  readonly mesh: Mesh;
  private readonly canvas = document.createElement('canvas');
  private readonly ink: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  private readonly material: MeshBasicMaterial;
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
    this.material = new MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false, fog: false, toneMapped: false });
    const plane = new PlaneGeometry(1, 1);
    plane.rotateX(-Math.PI / 2);
    this.mesh = new Mesh(plane, this.material);
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    // So that the first word is not written in another font.
    void document.fonts?.load(`900 100px ${FONT}`);
  }

  /** After the camera has moved. `dt` is game time. `width` and `height` are those of the page. */
  update(view: GameView, events: readonly GameEvent[], camera: Camera, yaw: number, width: number, height: number, dt: number): void {
    // Another game has begun.
    if (view.time < this.time) this.left = 0;
    this.time = view.time;
    this.left = Math.max(0, this.left - dt);
    for (const e of events) {
      if (e.type !== 'shot' || e.player !== 0 || !hasTiming(e.shot)) continue;
      this.write(noteOf(e.shot));
      this.place(view, camera, yaw, width, height);
      this.left = FEEL.feedbackTime;
    }
    this.mesh.visible = this.left > 0;
    this.material.opacity = 0.96 * clamp01(this.left / FADES);
  }

  private onScreen(x: number, z: number, camera: Camera, width: number, height: number): { x: number; y: number } {
    this.point.set(x, LIFT, z).project(camera);
    return { x: ((this.point.x + 1) / 2) * width, y: ((1 - this.point.y) / 2) * height };
  }

  /** Beside your feet, where there is most room for it: off the other player, off the thumbs and inside the picture. */
  private place(view: GameView, camera: Camera, yaw: number, width: number, height: number): void {
    const [you, foe] = view.players;
    const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    const away = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    const at = (sideways: number, up: number): Place => ({
      x: you.x + right.x * sideways + away.x * up,
      z: you.z + right.z * sideways + away.z * up,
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
        for (const up of [-0.3, 0, 0.35, 0.8]) {
          const middle = side * (BESIDE + wide / 2);
          const near = screen(at(middle, up * tall - tall / 2));
          const top = screen(at(middle, up * tall + tall / 2));
          const x0 = near.x - (full * size) / 2;
          const x1 = near.x + (full * size) / 2;
          let cost = (1 - size) * 150 + Math.abs(up) * 70;
          cost += 3 * (Math.max(0, 8 - x0) + Math.max(0, x1 - width + 8) + Math.max(0, near.y - height + 14));
          if (near.y > height - THUMBS.up) cost += Math.max(0, THUMBS.left - x0) + Math.max(0, x1 - width + THUMBS.right);
          // Behind the mesh of the fence nobody can read it.
          cost += Math.max(0, COURT.baselineZ + 0.2 - at(middle, up * tall + tall / 2).z) * 200;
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

  private write(note: ShotNote): void {
    const { ink } = this;
    ink.globalCompositeOperation = 'source-over';
    ink.clearRect(0, 0, WIDE, TALL);
    const color = note.word === 'Perfect' ? YOURS : CHALK;
    ink.textAlign = 'center';
    ink.textBaseline = 'alphabetic';
    ink.fillStyle = color;
    ink.lineJoin = 'round';
    this.line(note.word.toUpperCase(), 205, 250, 900);

    // The scale: the box in the middle is perfect, the cross is where you let go.
    const y = 290;
    const reach = WIDE * 0.42;
    const middle = WIDE / 2;
    ink.strokeStyle = color;
    ink.lineWidth = 16;
    ink.beginPath();
    ink.moveTo(middle - reach, y);
    ink.lineTo(middle + reach, y);
    ink.stroke();
    ink.fillStyle = YOURS;
    ink.fillRect(middle - note.zone * reach, y - 24, 2 * note.zone * reach, 48);
    const mark = middle + note.at * (reach - 20);
    ink.strokeStyle = '#2b211c';
    ink.lineWidth = 44;
    ink.beginPath();
    ink.moveTo(mark, y - 58);
    ink.lineTo(mark, y + 58);
    ink.stroke();
    ink.strokeStyle = CHALK;
    ink.lineWidth = 26;
    ink.stroke();

    ink.fillStyle = CHALK;
    if (note.why) this.line(note.why, 465, 118, 800);
    this.wear();
    this.texture.needsUpdate = true;
  }

  /** One line of text, as big as fits, with a dark edge so that it reads on paint and on lines. */
  private line(text: string, y: number, size: number, weight: number): void {
    const { ink } = this;
    const set = (px: number): void => {
      ink.font = `${weight} ${px}px ${FONT}`;
      if ('fontStretch' in ink) ink.fontStretch = weight > 850 ? 'ultra-expanded' : 'normal';
    };
    set(size);
    const room = WIDE - 60;
    const width = ink.measureText(text).width;
    if (width > room) set((size * room) / width);
    ink.strokeStyle = 'rgb(43 33 28 / 75%)';
    ink.lineWidth = 18;
    ink.strokeText(text, WIDE / 2, y);
    ink.fillText(text, WIDE / 2, y);
  }

  /** Chalk skips over rough asphalt. */
  private wear(): void {
    const { ink, rng } = this;
    ink.globalCompositeOperation = 'destination-out';
    ink.fillStyle = '#000';
    for (let i = 0; i < 200; i++) {
      const size = rng.range(3, 9);
      ink.fillRect(rng.range(0, WIDE), rng.range(0, TALL), size * rng.range(1, 2.5), size);
    }
  }
}

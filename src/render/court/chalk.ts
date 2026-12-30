import type { Camera, CanvasTexture, MeshLambertMaterial } from 'three';
import { Group, Mesh, PlaneGeometry, Vector3 } from 'three';
import { COURT, FEEL } from '../../config.ts';
import { isBeyondArc } from '../../sim/court.ts';
import { Rng } from '../../sim/rng.ts';
import type { GameEvent } from '../../sim/types.ts';
import { clamp, clamp01 } from '../../sim/vec.ts';
import { LooseBall } from '../loose.ts';
import type { Call } from '../stage.ts';
import { crossHint, crossWord, floorWord, guardHint, tryWord } from '../shot-note.ts';
import type { GameView } from '../view.ts';
import { groundOf } from './bends.ts';
import { loadLetters, writeInChalk } from './chalk-letters.ts';
import { floorPaint } from './floor-paint.ts';
import { FREE_THROW_CIRCLE } from './ground-shader.ts';

const WIDE = 1024;
const TALL = 288;
const LETTERS = 250;
/** How much of the court it covers. */
const COVERS = 0.85;
/** Just above the ground. */
const LIFT = 0.012;
const COMES = 0.1;
const FADES = 0.5;
/** Width on the screen, as a share of its height and in pixels. */
const SHARE = 0.36;
const SIZE = [120, 250] as const;
/** On an upright phone the width of the picture sets the limit. */
const NARROW = 0.42;
/** Height on the screen for that width, and how far the letters may be stretched along the court for it. */
const FLAT = 0.28;
const STRETCH = 2.4;
/** The room that the thumbs take in the lower corners, in pixels. */
const THUMBS = { left: 165, right: 195, up: 190 };
/** How much larger the warning is than the other words: it has to reach you while you look elsewhere. */
const WARNING = 1.1;
/** The camera comes down for a rebound: so far from the lower edge the warning stays in the picture, in pixels. */
const LOW = 80;
/** And so far from the sides on an upright phone, where a turn takes it out sooner, as a share of the width. */
const TURNS = 0.2;
/** In Dribbling practice the camera comes after you to the side: so much farther from the sides of the picture and from the thumbs, in pixels. */
const SWINGS = 45;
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

/** Pixels in a meter, across the picture and up it. */
interface Scale {
  across: number;
  along: number;
}

/** Meters to the right of a spot and away from the camera. */
const around =
  ({ x, z }: Place, yaw: number) =>
  (right: number, away: number): Place => ({
    x: x + Math.cos(yaw) * right - Math.sin(yaw) * away,
    z: z - Math.sin(yaw) * right - Math.cos(yaw) * away,
  });

/** A round piece of a drawing on the court, in meters. */
type Round = Place & { r: number };

/** Steps outward to get past a drawing, or back in over it, where an upright phone has no room beside it. In meters. */
const OUTWARD = [0, 0.25, 0.5, 0.75, 1, 1.25, -0.25, -0.5, -0.75, -1, -1.25, -1.5, -1.75, -2, -2.25] as const;
/** So much ground stays free between a word and a drawing, in meters, and what a meter over it costs. */
const APART = 0.12;
const OVER = 900;

/** So much of a line's height is paper without chalk, above and below the letters. */
const BLANK = 0.4;

/** What it costs a word there that it lies on a drawing. */
function covers(spot: Place, yaw: number, wide: number, tall: number, drawn: readonly Round[]): number {
  let deepest = 0;
  for (const { x, z, r } of drawn) {
    const [dx, dz] = [x - spot.x, z - spot.z];
    const right = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) - wide / 2;
    const away = Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) - tall / 2;
    const gap = Math.hypot(Math.max(0, right), Math.max(0, away)) + Math.min(0, Math.max(right, away));
    deepest = Math.max(deepest, r + APART - gap);
  }
  return OVER * deepest;
}

/** How wide a word is on the screen, in pixels. */
const widthIn = ({ width, height }: Picture): number => Math.min(clamp(height * SHARE, ...SIZE), width * NARROW);

/** So many letters still read well side by side: two lines lie far apart on the court, and the camera may cut off the lower one. */
const ONE_LINE = 11;
/** Width of a call on one line for each of its letters, as a share of that of a warning, and the least and the most of it. */
const EACH = 0.125;
const SIDE_BY_SIDE = [0.85, 1.35] as const;

/** One line, or two of about the same length. */
function inTwo(text: string): string {
  if (text.length <= ONE_LINE) return text;
  const words = text.split(' ');
  let best = text;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const longest = (each: string): number => Math.max(...each.split('\n').map((line) => line.length));
    if (longest(lines.join('\n')) < longest(best)) best = lines.join('\n');
  }
  return best;
}

/** A hint has to be there at once, or the moment is over: seconds. */
const HINTS = 0.05;
/** So many tries in a round of practice also get a word. */
const EXPLAINED = 3;

/** Where a dunker comes down. */
const LANDING: Place = { x: 0, z: 0.7 };
/**
 * The calls lie around here, in front of the hoop. Beside your feet they slid out of the picture: after a steal
 * the camera runs to the hoop with the ball, but the hoop stays in the picture.
 */
const IN_FRONT: Place = { x: 0, z: 2.4 };
/** A call must be read at once: a pixel of it under the thumbs costs so much. */
const CLEAR = 4;

/** A box on the screen, in pixels. */
interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The camera, and the size of the page. */
interface Picture {
  camera: Camera;
  yaw: number;
  width: number;
  height: number;
}

/**
 * One word at a time, in chalk on the court, under its light and shadows. The letters are as tall
 * as road markings, so that they read from the low camera. Players stand on them.
 */
class FloorWord {
  readonly mesh: Mesh;
  private readonly ink: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  private readonly material: MeshLambertMaterial;
  private readonly rng = new Rng(5);
  private readonly point = new Vector3();
  /** The picture is about to change: the ball is on its way, or changes hands. */
  private moves = false;
  /** So many pixels the picture may still move to the side. */
  private swings = 0;
  /** What a pixel under the thumbs costs. */
  private clear = 1;
  /** What the best spot so far costs. */
  private least = Infinity;

  /** How many the word is written in, and how long it is. */
  private lines = 1;
  private letters = 1;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = WIDE;
    canvas.height = TALL;
    this.ink = canvas.getContext('2d')!;
    ({ texture: this.texture, material: this.material } = floorPaint(canvas));
    const plane = new PlaneGeometry(1, 1);
    plane.rotateX(-Math.PI / 2);
    this.mesh = new Mesh(plane, this.material);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
  }

  /** From 0, gone, to 1. */
  show(strength: number): void {
    this.mesh.visible = strength > 0;
    this.material.opacity = COVERS * strength;
  }

  private onScreen({ x, z }: Place, { camera, width, height }: Picture): { x: number; y: number } {
    this.point.set(x, LIFT, z).project(camera);
    return { x: ((this.point.x + 1) / 2) * width, y: ((1 - this.point.y) / 2) * height };
  }

  /** Beside the feet, where there is most room for it: off the others, off the thumbs and inside the picture. Or only on one side, 1 for the right. Farther out if a drawing lies there. */
  placeBeside(feet: Place, others: readonly Place[], picture: Picture, only?: 1 | -1, drawn: readonly Round[] = []): void {
    const at = around(feet, picture.yaw);
    const scale = this.scaleAt(feet, picture);
    this.least = Infinity;
    this.moves = false;
    this.swings = drawn.length ? SWINGS : 0;
    this.clear = drawn.length ? 2 * CLEAR : 1;
    for (const size of [1, 0.82]) {
      const full = widthIn(picture) * size;
      const { wide, tall } = this.sized(full, scale);
      for (const side of only ? [only] : [-1, 1]) {
        for (const up of [-0.6, -0.3, 0, 0.35, 0.8, 1.2]) {
          for (const out of drawn.length ? OUTWARD : [0]) {
            const spot = at(side * (BESIDE + out + wide / 2), up * tall);
            const cost = (1 - size) * 150 + Math.abs(up) * 70 + Math.abs(out) * 40 + covers(spot, picture.yaw, wide, tall - (tall / this.lines) * BLANK, drawn);
            this.consider(spot, wide, tall, full, cost, others, [], picture);
          }
        }
      }
    }
    this.mesh.rotation.y = picture.yaw;
  }

  /** The best spot around another, also in front of it: upright phones have little room beside it. */
  placeNear(middle: Place, others: readonly Place[], taken: readonly Box[], picture: Picture, clear = 1): void {
    const at = around(middle, picture.yaw);
    // A single short word would be as tall as two at the same width.
    const full = widthIn(picture) * WARNING * (this.lines > 1 ? 1 : clamp(this.letters * EACH, ...SIDE_BY_SIDE));
    this.moves = true;
    this.swings = 0;
    this.clear = clear;
    this.least = Infinity;
    for (const sideways of [-3.5, -2.5, -1.2, 0, 1.2, 2.5, 3.5]) {
      for (const up of [1.5, 0, -1.5, -2.5, -3.5, -4.5]) {
        const spot = at(sideways, up);
        // It can lie much nearer to the camera than the middle.
        const { wide, tall } = this.sized(full, this.scaleAt(spot, picture));
        this.consider(spot, wide, tall, full, 12 * Math.hypot(sideways, up), others, taken, picture);
      }
    }
    this.mesh.rotation.y = picture.yaw;
  }

  /** Pixels in a meter there, across the picture and up it. */
  private scaleAt(spot: Place, picture: Picture): Scale {
    const at = around(spot, picture.yaw);
    const a = this.onScreen(at(-0.5, 0), picture);
    const b = this.onScreen(at(0.5, 0), picture);
    const c = this.onScreen(at(0, 0.4), picture);
    const d = this.onScreen(at(0, -0.4), picture);
    return { across: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), along: Math.max(1, Math.abs(d.y - c.y) / 0.8) };
  }

  /** In meters, for that width in pixels. */
  private sized(full: number, { across, along }: Scale): { wide: number; tall: number } {
    const wide = full / across;
    return { wide, tall: this.lines * Math.min(wide * STRETCH, (full * FLAT) / along) };
  }

  /** Lies there if no spot before was better. */
  private consider(
    spot: Place,
    wide: number,
    tall: number,
    full: number,
    cost: number,
    others: readonly Place[],
    taken: readonly Box[],
    picture: Picture,
  ): void {
    const { yaw, width, height } = picture;
    const at = around(spot, yaw);
    const near = this.onScreen(at(0, -tall / 2), picture);
    const top = this.onScreen(at(0, tall / 2), picture);
    const x0 = near.x - full / 2;
    const x1 = near.x + full / 2;
    // The camera still turns and comes down after the ball.
    const aside = !this.moves ? 8 + this.swings : width < height ? width * TURNS : 30;
    const low = this.moves ? LOW : 14;
    cost += 3 * (Math.max(0, aside - x0) + Math.max(0, x1 - width + aside) + Math.max(0, near.y - height + low));
    if (near.y > height - THUMBS.up) cost += this.clear * (Math.max(0, THUMBS.left + this.swings - x0) + Math.max(0, x1 - width + THUMBS.right + this.swings));
    // Behind the mesh of the fence, or under the people beside the court, nobody can read it.
    for (const end of [-1, 1]) {
      const edge = at((end * wide) / 2, tall / 2);
      cost += 200 * (Math.max(0, COURT.baselineZ + 0.2 - edge.z) + Math.max(0, Math.abs(edge.x) - COURT.halfWidth));
    }
    // A line of the same white would strike the word through.
    cost += CROSSED * this.crossed((sideways, up) => at(sideways * wide, up * tall));
    for (const other of others) {
      const them = this.onScreen(other, picture);
      if (them.x > x0 - 15 && them.x < x1 + 15 && them.y > top.y - 10) cost += 60;
    }
    for (const box of taken) if (x0 < box.right && x1 > box.left && top.y < box.bottom && near.y > box.top) cost += 2000;
    if (cost >= this.least) return;
    this.least = cost;
    this.mesh.position.set(spot.x, LIFT, spot.z);
    this.mesh.scale.set(wide, 1, tall);
  }

  /** Where it lies on the screen now. The camera may have turned since it was written. */
  boxIn(picture: Picture): Box {
    const { position, scale, rotation } = this.mesh;
    const at = around(position, rotation.y);
    const corners = [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].map((z) => this.onScreen(at(x * scale.x, z * scale.z), picture)));
    const xs = corners.map((corner) => corner.x);
    const ys = corners.map((corner) => corner.y);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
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

  write(word: string): void {
    this.lines = word.split('\n').length;
    this.letters = word.length;
    const tall = TALL + (this.lines - 1) * LETTERS;
    if (this.ink.canvas.height !== tall) {
      this.ink.canvas.height = tall;
      // The graphics card keeps the size of the first picture.
      this.texture.dispose();
    }
    // The material gives the color.
    writeInChalk(this.ink, word, LETTERS, TALL - 55, '#fff', this.rng);
    this.texture.needsUpdate = true;
  }
}

/**
 * What the court tells you: early, perfect or late beside you right after your shot, the name of
 * your dunk near the hoop, short calls in front of the hoop, and "Loose ball" where nobody has it.
 */
export class Chalk {
  readonly group = new Group();
  private readonly note = new FloorWord();
  private readonly warning = new FloorWord();
  private readonly call = new FloorWord();
  /** What to do next, only in Defense and Dribbling practice. */
  private readonly hint = new FloorWord();
  private hinted: string | null = null;
  private hints = 0;
  /** You have let go, and the ball still flies: nothing to say before the next try. */
  private counted = false;
  private readonly ball = new LooseBall();
  private left = 0;
  private time = 0;
  /** How much of the warning can be seen. */
  private loose = 0;
  private callLeft = 0;
  private callTime = 1;
  private called: Call | null = null;
  /** Why you lost the ball that is loose now. */
  private why: Call | null = null;
  private wasLoose = false;

  constructor() {
    this.group.add(this.note.mesh, this.call.mesh, this.warning.mesh, this.hint.mesh);
    const prepare = (): void => this.warning.write('Loose\nball');
    prepare();
    void loadLetters().then(prepare);
  }

  /** A short call like "Stolen", written with the next picture. */
  say(call: Call): void {
    this.called = call;
    this.why = call.why ? call : null;
  }

  /** After the camera has moved. `dt` is game time. `width` and `height` are those of the page. */
  update(view: GameView, events: readonly GameEvent[], camera: Camera, yaw: number, width: number, height: number, dt: number): void {
    const picture: Picture = { camera, yaw, width, height };
    // Another game has begun.
    if (view.time < this.time) {
      this.left = this.loose = this.callLeft = 0;
      this.why = null;
    }
    this.time = view.time;
    this.left = Math.max(0, this.left - dt);
    // The other two parts are about what the bot does, so their words lie at its feet.
    const part = view.round?.part;
    const snake = part === 'dribbling' ? groundOf(view.round!.tries) : [];
    const byBot = part === 'defense' || part === 'dribbling';
    for (const e of events) {
      if (byBot && e.type === 'tried' && view.round!.tries.length <= EXPLAINED) {
        this.callLeft = this.loose = 0;
        const [you, bot] = view.players;
        if (part === 'dribbling') {
          this.note.write(crossWord(e.try));
          // You come back from the side you pushed to, so the word lies there. Without a Cross you are still out there, near
          // the thumb, and it lies past the middle.
          const back = events.some((each) => each.type === 'crossover' && each.player === 0);
          const side = back ? e.try.side : e.try.side === 1 ? -1 : 1;
          this.note.placeBeside({ x: 0, z: you.z }, [you, bot], picture, side, snake);
        } else {
          this.note.write(tryWord(e.try));
          this.note.placeBeside(bot, [you], picture);
        }
        this.left = FEEL.feedbackTime;
      }
      // A block says enough by itself.
      if (e.type !== 'shot' || e.player !== 0 || e.shot.blocked) continue;
      // In a round of practice the marks say it, once you have seen what they mean.
      if (view.round && view.round.tries.length > EXPLAINED) continue;
      this.callLeft = this.loose = 0;
      this.note.write(floorWord(e.shot));
      this.note.placeBeside(e.shot.kind === 'dunk' ? LANDING : view.players[0], [view.players[1]], picture);
      this.left = FEEL.feedbackTime;
    }
    this.counted = view.phase === 'live' && (this.counted || events.some((e) => e.type === 'tried'));
    const hint = this.counted ? null : (guardHint(view) ?? crossHint(view));
    if (hint && hint !== this.hinted) {
      this.left = this.hints = 0;
      this.hint.write(hint);
      const [you, bot] = view.players;
      // "Go right" and "Farther" lie on the side that was asked for, and "Cross" on the one that it takes you to.
      const asked = view.round!.tries.length % 2 ? -1 : 1;
      const side = part !== 'dribbling' ? undefined : hint === 'Cross' ? (you.wantX > 0 ? -1 : 1) : asked;
      // The bot of Dribbling stands a little aside, and the word would lie on your shoes.
      this.hint.placeBeside(side ? { x: you.x, z: bot.z } : bot, [you], picture, side, snake);
    }
    this.hinted = hint;
    // It is gone at once when you did it, so that the word for the try has the place to itself.
    this.hints = hint ? clamp01(this.hints + dt / HINTS) : 0;
    this.hint.show(this.hints);
    this.note.show(clamp01(this.left / FADES) * clamp01((FEEL.feedbackTime - this.left) / COMES));

    // One word at a time beside the note: a ball that is loose matters more than any call.
    const loose = this.ball.watch(view, dt) && view.ball.owner === null;
    this.callLeft = loose ? 0 : Math.max(0, this.callLeft - dt);
    const taken = this.note.mesh.visible ? [this.note.boxIn(picture)] : [];
    if (this.wasLoose && !loose) {
      if (view.ball.owner === 1 && view.phase === 'live') this.called ??= this.why;
      this.why = null;
    }
    if (this.called && !loose) {
      this.loose = 0;
      this.call.write(inTwo(this.called.word));
      this.call.placeNear(IN_FRONT, view.players, taken, picture, CLEAR);
      this.callLeft = this.callTime = this.called.seconds;
    }
    this.called = null;
    this.call.show(clamp01(this.callLeft / FADES) * clamp01((this.callTime - this.callLeft) / COMES));

    if (loose && !this.wasLoose) {
      const { x, z } = view.ball;
      const inside = { x: clamp(x, -COURT.halfWidth, COURT.halfWidth), z: clamp(z, COURT.baselineZ, COURT.topZ) };
      this.warning.placeNear(inside, view.players, taken, picture);
      this.loose = 0;
    }
    this.wasLoose = loose;
    this.loose = clamp01(this.loose + (loose ? dt / COMES : -dt / FADES));
    this.warning.show(this.loose);
  }
}

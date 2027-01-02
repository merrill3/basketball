import type { Scene } from 'three';
import { CanvasTexture, Color, DirectionalLight, Fog, HemisphereLight, MathUtils, SpotLight } from 'three';
import { Blinds, REACH } from './blinds.ts';
import type { Mood } from './moods.ts';
import { LAMP_ON, lampOn, moodAt, sunAt } from './moods.ts';
import { pool } from './pool.ts';
import { shadowPicture } from './shadow-picture.ts';
import { LAMP_AT, MIDDLE, sun } from './sunlit.ts';

/** From this many meters away the near light plays the sun. */
const FAR_AWAY = 70;
/** What the lamp at strength 1 adds in the middle of the court, and all light there at five in the afternoon. */
const LAMP_ON_COURT = 1.7;
const LAMP_COLOR = 0xffe0bc;
/**
 * The light on the ground behind a page of chalk, at every hour: in it the title has the colors of the picture that the
 * app opens with (`#595537` in `src/ui/pages.css` and the manifest).
 */
export const PAGE_LIGHT = new Color(1.049, 0.903, 0.81);
const AFTERNOON = 2.45;
/** From above the haze lets one see about this far over the country, in meters, and a little farther from higher up. The land goes on behind it. */
const SEES_LAND = 1300;
/** Hours that have to pass before the light is worked out again, and before the sky gets new colors, which costs more. */
const STEP = 0.0075;
const SKY_STEP = 0.03;

/** No wider than the court needs: a wider cone makes the shadows coarse, and dots appear on skin. */
const LAMP_ANGLE = 0.72;
/** Pixels along each side of the shadow picture. */
const SHADOW = 2048;
const SHADE = new Color(0xd6c6b4);
const bright = (c: Color): number => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const part = new Color();

/**
 * How much the court lies in open shade, 0..1: the houses' shadow is on it, and the lamp is off or still weak. The
 * bright sky lights it then, and the sunlit walls take out the blue, or lines and players would sink into the court.
 */
const openShade = (hour: number): number => {
  const { smoothstep } = MathUtils;
  return hour > 12 ? smoothstep(hour, 17.1, 17.85) * (1 - smoothstep(hour, LAMP_ON, 19.5)) : smoothstep(hour, 5.8, 7) * (1 - smoothstep(hour, 7.45, 7.95));
};

/** All light in the yard. The near light is the sun as long as it reaches the court, then the lamp. */
export class Daylight {
  private readonly around = new HemisphereLight(0xffffff, 0xffffff, 1);
  private readonly front = new DirectionalLight(0xffffff, 0);
  private readonly near = new SpotLight(0xffffff, 1, 0, 1, 0.3, 1);
  readonly fog = new Fog(0xffffff, 45, 330);
  private readonly background = new Color();
  private readonly blinds = new Blinds();
  /** What white paint on open ground shows at this hour. */
  private readonly floor = new Color(1, 1, 1);
  /** Made before the first game: it takes too long for the middle of one. */
  readonly pool: CanvasTexture;
  private shown = -1;
  private told = -1;
  private bare = false;
  /** From where to where the haze thickens on the ground, and how high above it the camera is, in meters. */
  private readonly reach: [number, number] = [45, 330];
  private height = 0;
  private readonly listeners: ((mood: Mood, hour: number) => void)[] = [];

  constructor(scene: Scene) {
    const { near, around, front } = this;
    near.castShadow = true;
    near.shadow.mapSize.set(SHADOW, SHADOW);
    near.shadow.map = shadowPicture(SHADOW);
    near.shadow.radius = 1.5;
    near.target.position.copy(MIDDLE);
    front.position.set(6, 5, 14);
    this.pool = pool(LAMP_AT, LAMP_ANGLE);
    scene.fog = this.fog;
    scene.background = this.background;
    scene.add(near, near.target, around, front, front.target);
  }

  onChange(listener: (mood: Mood, hour: number) => void): void {
    this.listeners.push(listener);
    if (this.shown >= 0) listener(moodAt(this.shown), this.shown);
  }

  /** How much of a page of chalk the ground is, 0..1. Call it after `set`. */
  page(share: number): void {
    const { r, g, b } = this.floor;
    sun.even.value.setScalar(1).lerp(part.setRGB(PAGE_LIGHT.r / r, PAGE_LIGHT.g / g, PAGE_LIGHT.b / b), share);
  }

  /** `hour` is 0..24, `towers` the height of the shadow on the towers in meters. `bare` keeps long shadows off a page. */
  set(hour: number, towers: number, bare: boolean): void {
    sun.line.value.x = towers;
    if (Math.abs(hour - this.shown) < STEP && bare === this.bare) return;
    this.shown = hour;
    this.bare = bare;
    const m = moodAt(hour);
    sunAt(hour, sun.at.value);
    sun.light.value.set(m.sun).multiplyScalar(m.sunK);
    sun.line.value.y = m.line;
    sun.lit.value.set(m.cloudLit);
    sun.shade.value.set(m.cloudShade);
    sun.stars.value = m.stars;

    const { around, front, fog } = this;
    around.color.set(m.above);
    around.groundColor.set(m.below);
    const shade = bare ? 0 : openShade(hour);
    around.color.lerp(SHADE, 0.75 * shade);
    around.intensity = m.aroundK * (1 + 0.75 * shade);
    front.color.set(m.front);
    front.color.lerp(SHADE, shade);
    front.intensity = m.frontK + 1.5 * shade;
    const lamp = lampOn(hour);
    sun.lampShare.value = lamp ? 1 : 0;
    const direct = lamp ? LAMP_ON_COURT * m.lamp : m.sunK * sun.at.value.y * m.court;
    sun.glare.value = (around.intensity * bright(around.color) + direct) / AFTERNOON;
    // A page has no shade of houses: the sun reaches all of it.
    this.floor.set(lamp ? LAMP_COLOR : m.sun).multiplyScalar(lamp || !bare ? direct : m.sunK * sun.at.value.y)
      .add(part.copy(around.color).multiplyScalar(around.intensity))
      .add(part.copy(front.color).multiplyScalar((front.intensity * front.position.y) / front.position.length()))
      .multiplyScalar(1 / Math.PI);
    if (lamp) this.lamplight(m);
    else this.sunlight(m, hour, bare);

    fog.color.set(m.haze);
    this.reach[0] = m.near;
    this.reach[1] = m.far;
    this.rise(this.height);
    this.background.set(m.haze);
    if (Math.abs(hour - this.told) < SKY_STEP) return;
    this.told = hour;
    for (const tell of this.listeners) tell(m, hour);
  }

  /** From high above one looks through the haze down to the ground, less so in mist, and it closes where the land ends, in clear air too. */
  rise(height: number): Fog {
    const { fog, reach: [near, far] } = this;
    this.height = height;
    fog.near = near + height * (0.6 + 0.4 * MathUtils.smoothstep(far, 240, 420));
    fog.far = MathUtils.lerp(far, Math.min(far + 1.7 * height, SEES_LAND + 1.05 * height), MathUtils.smoothstep(height, 0, 60));
    return fog;
  }

  private sunlight(m: Mood, hour: number, bare: boolean): void {
    const { near } = this;
    near.position.copy(sun.at.value).multiplyScalar(FAR_AWAY).add(MIDDLE);
    near.angle = Math.atan(REACH / FAR_AWAY);
    near.penumbra = 0.12;
    near.color.set(m.sun);
    near.intensity = m.sunK * FAR_AWAY;
    near.shadow.camera.near = FAR_AWAY - 38;
    near.shadow.camera.far = FAR_AWAY + 38;
    near.shadow.bias = -0.0006;
    near.shadow.normalBias = 0.03;
    this.blinds.draw(hour, bare);
    near.map = this.blinds.picture;
  }

  private lamplight(m: Mood): void {
    const { near } = this;
    near.position.copy(LAMP_AT);
    near.angle = LAMP_ANGLE;
    near.penumbra = 0.2;
    near.color.set(LAMP_COLOR);
    near.intensity = 104 * m.lamp;
    near.shadow.camera.near = 4;
    near.shadow.camera.far = 42;
    near.shadow.bias = -0.0004;
    near.shadow.normalBias = 0.06;
    near.map = this.pool;
  }
}

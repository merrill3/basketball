import { Color, MathUtils, Vector3 } from 'three';

/** Heights above the horizon, in degrees, at which a mood names the color of the sky. */
export const HEIGHTS = [0, 3, 7, 12, 19, 30, 50, 90];

/** Everything that light does at one hour. Strengths have no unit: 1 is what the drawing library calls 1. */
export interface Mood {
  /** Sunlight, its strength, and how much of it reaches the court (0 behind the houses). */
  sun: number; sunK: number; court: number;
  /** Strength of the lamp at the court. */
  lamp: number;
  /** Light from the sky and back from the ground, and both together. */
  above: number; below: number; aroundK: number;
  /** A weak light from behind the camera, so faces turned to you keep their shape. */
  front: number; frontK: number;
  /** The sky at each of `HEIGHTS`. */
  sky: number[];
  /** Haze, from where to where it thickens in meters, and what the far city looks like through it. */
  haze: number; near: number; far: number; city: number;
  cloudLit: number; cloudShade: number;
  /** How clearly the stars show, 0..1, the color of the moon, and its height in degrees. */
  stars: number; moon: number; moonUp: number;
  /** Share of the windows in the side blocks with somebody at home. */
  homes: number;
  /** Height of the houses' shadow over the middle of the court, in meters. */
  line: number;
  /** Brightness of the wire mesh. */
  wire: number;
}

/** From five in the afternoon (0) to ten at night (1). */
const EVENING: [number, Mood][] = [
  [0, { sun: 0xffd296, sunK: 4.4, court: 1, lamp: 0, above: 0x9fbbe4, below: 0x8f7a60, aroundK: 1.7, front: 0xaebfd8, frontK: 0.3,
    sky: [0xf0e6d0, 0xe0e2d8, 0xc3d6dc, 0xa3c4d5, 0x85b0cb, 0x6c9cbf, 0x5788b1, 0x4875a2], haze: 0xe6dcc6, near: 60, far: 700, city: 0xc9bdb0,
    cloudLit: 0xfff0d2, cloudShade: 0xa9b4c8, stars: 0, moon: 0xffe6c0, moonUp: -7, homes: 0.03, line: -7, wire: 1.35 }],
  [0.3, { sun: 0xffb064, sunK: 4.2, court: 0, lamp: 0.82, above: 0x94aada, below: 0x8f7762, aroundK: 1.55, front: 0xb0aab0, frontK: 0.3,
    sky: [0xbcb0c0, 0xdcbdbd, 0xecc9b2, 0xdccbc2, 0xb1bccb, 0x88a5c8, 0x688bb6, 0x4f73a4], haze: 0xcdb9b6, near: 50, far: 560, city: 0xb09aa6,
    cloudLit: 0xffd9a4, cloudShade: 0xa39bb8, stars: 0, moon: 0xffdcb0, moonUp: -3, homes: 0.1, line: 7, wire: 1.15 }],
  [0.6, { sun: 0xff8f55, sunK: 4, court: 0, lamp: 1.65, above: 0x8a9ad0, below: 0x937463, aroundK: 1.5, front: 0xc9ae9c, frontK: 0.5,
    sky: [0x7a7ea6, 0xa98ca6, 0xe09f98, 0xd8a5a8, 0xa99bba, 0x7988b6, 0x566da0, 0x40588e], haze: 0x9c8ea6, near: 45, far: 450, city: 0x7f7698,
    cloudLit: 0xffb487, cloudShade: 0x8a80a8, stars: 0, moon: 0xffe0b4, moonUp: 4.4, homes: 0.2, line: 25, wire: 0.95 }],
  [0.85, { sun: 0xff6f40, sunK: 3.7, court: 0, lamp: 1.7, above: 0x6b7fc0, below: 0x8e6d58, aroundK: 1.36, front: 0xd0ab8e, frontK: 0.5,
    sky: [0x525e8e, 0x696696, 0x96749e, 0xa480a6, 0x8077aa, 0x5a669f, 0x3f508c, 0x2e3f79], haze: 0x686a92, near: 45, far: 420, city: 0x565b86,
    cloudLit: 0xf29078, cloudShade: 0x666494, stars: 0.35, moon: 0xffeecb, moonUp: 8.2, homes: 0.27, line: 36, wire: 0.8 }],
  [1, { sun: 0xff5a34, sunK: 0, court: 0, lamp: 2.25, above: 0x5f76bc, below: 0x8a6a52, aroundK: 1.3, front: 0xd9b48e, frontK: 0.6,
    sky: [0x43548a, 0x405186, 0x3a4a7e, 0x334175, 0x2b386a, 0x243060, 0x1d2854, 0x192247], haze: 0x435280, near: 45, far: 420, city: 0x343f6c,
    cloudLit: 0x6d7cb4, cloudShade: 0x3f4b7c, stars: 1, moon: 0xfff5dc, moonUp: 10.4, homes: 0.32, line: 60, wire: 0.7 }],
];

const NOON: Mood = { sun: 0xfff1d6, sunK: 3.3, court: 1, lamp: 0, above: 0xb4d0ee, below: 0xa98c6a, aroundK: 1.75, front: 0xffe8cc, frontK: 0.6,
  sky: [0xeef0e4, 0xdbe8e4, 0xbfdce2, 0x9fcadb, 0x82b9d4, 0x6ba8cb, 0x5595c0, 0x4585b4], haze: 0xe4e7dc, near: 90, far: 950, city: 0xcfd3cb,
  cloudLit: 0xffffff, cloudShade: 0xb4c6d6, stars: 0, moon: 0xffffff, moonUp: -20, homes: 0, line: -80, wire: 1.6 };


/** The hours before the evening. The sun comes up behind us on the right, and by day it stands high. */
const DAWN: [number, Mood][] = [
  [4.6, { sun: 0xff7a5a, sunK: 0, court: 0, lamp: 2.1, above: 0x6478bc, below: 0x8a6a52, aroundK: 1.3, front: 0xd9b48e, frontK: 0.6,
    sky: [0x6a6c98, 0x5d6696, 0x4a588c, 0x3e4d82, 0x334276, 0x2a386a, 0x22305e, 0x1b2750], haze: 0x56628e, near: 40, far: 380, city: 0x3f4a76,
    cloudLit: 0x8084b4, cloudShade: 0x465282, stars: 0.7, moon: 0xfff5dc, moonUp: 5, homes: 0.2, line: 60, wire: 0.75 }],
  [5.6, { sun: 0xffb8a0, sunK: 3.4, court: 0, lamp: 1.2, above: 0xa3bcd8, below: 0x8a7a6c, aroundK: 1.6, front: 0xc2bcb8, frontK: 0.4,
    sky: [0xf4d8c0, 0xe6dcd0, 0xccd8d8, 0xb0cdd6, 0x94bbd0, 0x78a4c4, 0x5c8ab2, 0x4774a0], haze: 0xc6d2d4, near: 18, far: 235, city: 0xaebcc4,
    cloudLit: 0xffd9c4, cloudShade: 0xa4b6c8, stars: 0, moon: 0xffffff, moonUp: 4, homes: 0.07, line: 34, wire: 1.05 }],
  [6.8, { sun: 0xffc08c, sunK: 4, court: 0, lamp: 0.5, above: 0x9fb4dc, below: 0x78706a, aroundK: 1.62, front: 0x9caed0, frontK: 0.3,
    sky: [0xfbe2b8, 0xf2dcc0, 0xd8d6cc, 0xb4cad6, 0x92b6d2, 0x74a0c6, 0x5a8ab6, 0x4677a6], haze: 0xddd8cc, near: 24, far: 300, city: 0xc0b4ae,
    cloudLit: 0xffe2bc, cloudShade: 0xacb0c8, stars: 0, moon: 0xffffff, moonUp: -8, homes: 0.12, line: 8, wire: 1.2 }],
  [8, { sun: 0xffe0b0, sunK: 4.3, court: 1, lamp: 0, above: 0xa9c6ea, below: 0x8f806a, aroundK: 1.7, front: 0xe2d6c8, frontK: 1.25,
    sky: [0xf6ecd2, 0xe6e8dc, 0xc6dce2, 0xa4cadc, 0x86b8d6, 0x6ca4cb, 0x5690bf, 0x447fb0], haze: 0xe8e4d4, near: 45, far: 560, city: 0xd0c8bc,
    cloudLit: 0xfff6e0, cloudShade: 0xb0bed0, stars: 0, moon: 0xffffff, moonUp: -20, homes: 0.03, line: -7, wire: 1.4 }],
  [12.5, { ...NOON, line: -60 }],
  [15, { ...NOON, sun: 0xffeac4, above: 0xaacaea, line: -40 }],
];
/** Every light of one day and night, by the clock. The evening runs from five to ten. */
const DAY: [number, Mood][] = [...DAWN, ...EVENING.map(([p, m]): [number, Mood] => [17 + 5 * p, m]),
  // Two in the night: the town sleeps, the moon has climbed, and the court keeps as much light as at ten.
  [26, { ...EVENING[EVENING.length - 1][1], homes: 0.07, moonUp: 11, city: 0x2c3560,
    sky: [0x3a4a80, 0x364678, 0x31406f, 0x2a3866, 0x24305c, 0x1e2854, 0x182149, 0x141b3d] }],
  [28.6, { ...DAWN[0][1] }]];
/** Where the sun stands, by the clock. While it is down it goes around to the other side, slowly: clouds and moonlit walls follow it. */
const COURSE: [number, [number, number, number]][] = [[0, [-0.23, 0.36, 0.69]], [4.6, [0.66, 0.36, 0.66]], [8, [0.66, 0.36, 0.66]], [12.5, [0.22, 0.84, 0.5]], [15, [-0.3, 0.66, 0.62]], [17, [-0.62, 0.36, 0.7]], [22, [-0.62, 0.36, 0.7]], [24, [-0.23, 0.36, 0.69]]];

/** The time on this phone, in hours, 0..24. */
export function phoneHour(at = new Date()): number {
  return at.getHours() + at.getMinutes() / 60 + at.getSeconds() / 3600;
}

/** When the sun has left the whole court in the evening, and when it is back in the morning. */
export const LAMP_ON = 18.2;
export const LAMP_OFF = 7.2;
export const lampOn = (hour: number): boolean => hour > LAMP_ON || hour < LAMP_OFF;

/** How bright the front of the cinema is lit: until the last film is over, at midnight. */
export const filmOn = (hour: number): number => (hour < 12 ? 0 : 1 - MathUtils.smoothstep(hour, 23.6, 24));

/** How much of the towers lies in the shade: 0 all sun, 1 none. */
export const shadeOf = (hour: number): number => (hour >= 17 ? Math.min(1, (hour - 17) / 5) : hour < 4.6 ? 1 : hour < 8 ? 1 - (hour - 4.6) / 3.4 : 0);

const from = new Color();
const to = new Color();
const mixed = (a: number, b: number, k: number): number => from.set(a).lerp(to.set(b), k).getHex();
const COLORS: readonly (keyof Mood)[] = ['sun', 'above', 'below', 'front', 'haze', 'city', 'cloudLit', 'cloudShade', 'moon'];

/** The two entries around an hour, and how far it is between them. */
function around<T>(list: readonly (readonly [number, T])[], hour: number): [T, T, number] {
  let i = 1;
  while (i < list.length - 1 && hour > list[i][0]) i++;
  const [t0, a] = list[i - 1];
  const [t1, b] = list[i];
  return [a, b, MathUtils.clamp((hour - t0) / (t1 - t0), 0, 1)];
}

/** The light at an hour of the day, 0..24. */
export function moodAt(hour: number): Mood {
  const [a, b, k] = around(DAY, hour < DAY[0][0] ? hour + 24 : hour);
  const out: Record<string, number | number[]> = {};
  for (const key of Object.keys(a) as (keyof Mood)[]) {
    const [p, q] = [a[key], b[key]];
    if (Array.isArray(p)) out[key] = p.map((c, i) => mixed(c, (q as number[])[i], k));
    else out[key] = COLORS.includes(key) ? mixed(p, q as number, k) : MathUtils.lerp(p, q as number, k);
  }
  return out as unknown as Mood;
}

const end = new Vector3();
/** Direction toward the sun at an hour of the day. */
export function sunAt(hour: number, out: Vector3): Vector3 {
  const [a, b, k] = around(COURSE, hour);
  return out.set(...a).lerp(end.set(...b), k).normalize();
}

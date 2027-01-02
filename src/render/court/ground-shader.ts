import { COURT } from '../../config.ts';
import { PAINT_TOOLS } from './paint-shader.ts';
import { BARE } from './wear.ts';

/** Width of the painted lines. */
const LINE = 0.06;
/** Paint comes off in flakes about this big: from the lines, and from the wide areas. */
const LINE_FLAKE = 0.085;
const PAINT_FLAKE = 0.3;
/** Share of a line that is missing on good paint, and where most feet have been. */
const LINE_GONE = [0.06, 0.4];
/** Paint is faded above this much wear. No two flakes agree on that: they differ by up to the second number. */
const PAINT_FADED = 0.41;
const PAINT_SPREAD = 0.3;
/** Radius of the half circle at the free-throw line. */
export const FREE_THROW_CIRCLE = 1.8;
/** The ring under you: radius and half its width. */
export const RING = 0.47;
export const RING_HALF = 0.02;
/** How much larger the circle for the timing is as you leave the ground, and how small it gets when you hold the ball too long. */
const CLOSES = 1.2;
const SMALLEST = 0.14;
const LARGEST = RING + CLOSES;
/** Its radius along a jump: 0 as the shot starts, 1 at the top, where it meets the ring. */
export const closingAt = (progress: number): number => Math.min(LARGEST, Math.max(SMALLEST, RING + CLOSES * (1 - progress)));

/** The arc turns into a straight line here, exactly as the rule does. */
export const STRAIGHT_UNTIL = Math.sqrt(COURT.arcRadius ** 2 - COURT.cornerX ** 2);

const n = (v: number): string => v.toFixed(5);

/*
 * The ground's drawing rules. The mesh brings flat facets of light and shade;
 * everything that has to stay sharp is worked out here for every pixel: paint
 * and lines with their chips, the take-back light, the stamina ring, and the
 * soft shadows where feet and ball meet the ground.
 */

export const VERTEX_HEAD = /* glsl */ `
#include <common>
attribute float patchShade;
varying vec2 vSpot;
varying float vPatchShade;
`;

export const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
vSpot = position.xz;
vPatchShade = patchShade;
`;

export const FRAGMENT_HEAD = /* glsl */ `
#include <common>
varying vec2 vSpot;
// Brightness of the repair patch here. 0 where there is none.
varying float vPatchShade;

// How worn every spot is, and where that map lies: its corner, then 1 / its size.
uniform sampler2D wearMap;
uniform vec4 wearArea;
uniform vec3 courtPaint;
uniform vec3 keyPaint;
uniform vec3 asphalt;
uniform vec3 chalk;
uniform vec3 chalkWorn;
uniform vec3 even;
// For both players and the ball: spot, radius and strength of the soft shadow.
uniform vec4 contacts[3];
// Spot, share of the ring that is left, and how clearly it shows.
uniform vec4 stamina;
uniform vec3 staminaColor;
// Half the width of that ring.
uniform float ringHalf;
// How much light lies on the ground, 1 is late afternoon.
uniform float glare;
// Chalk circles that close in: where a loose ball comes down, and on you while you go up for a shot in practice.
// Spot, size, and how clearly it shows.
uniform vec4 circles[2];
// How strongly the empty part of the ring glows.
uniform float gasping;
// How well you cover the neighbor: the inside of the ring fills with light.
uniform float covering;
uniform vec3 takeBackColor;
// Strength of the steady light, then the flash: where it began, how far it got, how strong it is.
uniform vec4 takeBack;

const float HALF = ${n(LINE / 2)};
const float WIDTH = ${n(COURT.halfWidth)};
const float BASE = ${n(COURT.baselineZ)};
const float TOP = ${n(COURT.topZ)};
const float KEY = ${n(COURT.keyHalfWidth)};
const float FREE_THROW = ${n(COURT.freeThrowZ)};
const float CIRCLE = ${n(FREE_THROW_CIRCLE)};
const float ARC = ${n(COURT.arcRadius)};
const float CORNER = ${n(COURT.cornerX)};
const float STRAIGHT_UNTIL = ${n(STRAIGHT_UNTIL)};
const float RING = ${n(RING)};

${PAINT_TOOLS}
float wearAt(vec2 spot) {
  return texture2D(wearMap, (spot - wearArea.xy) * wearArea.zw).r;
}

// How much court paint is left on a flake: 1 sound, 0.5 faded, 0 gone.
float paintOn(vec3 flake) {
  float worn = wearAt(flake.xy) + (flake.z - 0.5) * ${n(PAINT_SPREAD)};
  return worn > ${n(BARE)} ? 0.0 : worn > ${n(PAINT_FADED)} ? 0.5 : 1.0;
}
`;

export const FRAGMENT_COLOR = /* glsl */ `
#include <color_fragment>
vec3 markLight = vec3(0.0);
{
  // Size of this pixel on the ground, across the court and along it.
  vec2 stepX = dFdx(vSpot);
  vec2 stepY = dFdy(vSpot);
  vec2 px = abs(stepX) + abs(stepY);
  float widest = max(px.x, px.y);
  float x = abs(vSpot.x);
  float z = vSpot.y;

  float worn = wearAt(vSpot);
  float paint = 1.0;
  if (vPatchShade > 0.0) {
    paint = 0.0;
  } else if (worn > ${n(PAINT_FADED - PAINT_SPREAD)}) {
    Flakes f = flakesAt(vSpot, ${n(PAINT_FLAKE)}, widest);
    paint = mix(paintOn(f.here), paintOn(f.next), f.share);
  }
  float inKey = inside(x - KEY, px.x) * inside(z - FREE_THROW, px.y) * inside(BASE - z, px.y);
  vec3 bare = asphalt * (vPatchShade > 0.0 ? vPatchShade : 1.0);
  diffuseColor.rgb *= mix(bare, mix(courtPaint, keyPaint, inKey), paint);

  float past = inside(BASE - 2.0 * HALF - z, px.y) * inside(z - TOP - 2.0 * HALF, px.y);
  float lines = stripe(x - WIDTH - HALF, HALF, px.x) * past;
  float across = max(stripe(z - BASE + HALF, HALF, px.y), stripe(z - TOP - HALF, HALF, px.y));
  lines = max(lines, across * inside(x - WIDTH - 2.0 * HALF, px.x));

  lines = max(lines, stripe(x - KEY + HALF, HALF, px.x) * inside(z - FREE_THROW, px.y) * inside(BASE - z, px.y));
  lines = max(lines, stripe(z - FREE_THROW + HALF, HALF, px.y) * inside(x - KEY, px.x));
  // Short marks along the key, where players line up.
  float mark = clamp(floor((z - 0.3) / 0.85 + 0.5), 0.0, 3.0) * 0.85 + 0.3;
  lines = max(lines, stripe(z - mark, HALF, px.y) * inside(KEY - x, px.x) * inside(x - KEY - 0.12, px.x));

  vec2 toCircle = vec2(vSpot.x, z - FREE_THROW + HALF);
  float circle = length(toCircle);
  vec2 outward = toCircle / max(circle, 0.001);
  float circlePx = abs(dot(stepX, outward)) + abs(dot(stepY, outward));
  lines = max(lines, stripe(circle - CIRCLE + HALF, HALF, circlePx) * inside(FREE_THROW - z, px.y));

  // The outer edge of the arc is the rule.
  float away = length(vSpot);
  outward = vSpot / max(away, 0.001);
  bool bent = z > STRAIGHT_UNTIL;
  float arcSide = (bent ? away - ARC : x - CORNER) + HALF;
  float arcPx = bent ? abs(dot(stepX, outward)) + abs(dot(stepY, outward)) : px.x;
  float onCourt = inside(BASE - z, px.y);
  lines = max(lines, stripe(arcSide, HALF, arcPx) * onCourt);

  float kept = 1.0;
  if (lines > 0.0) {
    // The first number is where the line is gone, the second where it is worn thin.
    vec2 limits = vec2(mix(${n(LINE_GONE[0])}, ${n(LINE_GONE[1])}, smoothstep(0.2, 0.75, worn)));
    limits.y += 0.28;
    Flakes f = flakesAt(vSpot, ${n(LINE_FLAKE)}, widest);
    vec2 left = mix(step(limits, f.here.zz), step(limits, f.next.zz), f.share);
    // Too far away to see single flakes: use their average.
    left = mix(left, 1.0 - limits, smoothstep(0.35, 1.1, widest / ${n(LINE_FLAKE)}));
    kept = left.x;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(chalkWorn, chalk, left.y), lines * left.x);
  }
  diffuseColor.rgb *= even;

  if (takeBack.x + takeBack.w > 0.0 && abs(arcSide) < 0.9) {
    // Meters along the line from its top. Grows to the right.
    float along = bent
      ? ARC * atan(vSpot.x, z)
      : sign(vSpot.x) * (ARC * ${n(Math.atan2(COURT.cornerX, STRAIGHT_UNTIL))} + STRAIGHT_UNTIL - z);
    float behind = takeBack.z - abs(along - takeBack.y);
    float flash = takeBack.w * smoothstep(3.2, 0.0, behind) * inside(-behind, 0.25);
    float lit = takeBack.x + flash;
    float wide = stripe(arcSide, HALF * 1.4, arcPx) * mix(1.0, kept, 0.35) * onCourt;
    float halo = exp(-abs(arcSide) / 0.16) * 0.2 * onCourt;
    // The line changes its paint first, then it glows. On chalk a glow alone would only look pale.
    diffuseColor.rgb = mix(diffuseColor.rgb, takeBackColor, wide * min(1.0, lit * 3.0));
    markLight += takeBackColor * (wide + halo) * lit;
  }

  if (covering > 0.0) {
    float disc = 1.0 - smoothstep(RING - 0.03, RING, length(vSpot - stamina.xy));
    markLight += staminaColor * disc * covering;
  }

  for (int i = 0; i < 2; i++) {
    vec4 ring = circles[i];
    float off = length(vSpot - ring.xy);
    if (ring.w > 0.0 && abs(off - ring.z) < 0.25) {
      vec2 out2 = (vSpot - ring.xy) / max(0.001, off);
      float px = abs(dot(stepX, out2)) + abs(dot(stepY, out2));
      float mark = min(1.0, stripe(off - ring.z, max(0.03, 0.8 * px), px)) * ring.w;
      // A dark bed under it, and more light of its own when the ground is bright.
      diffuseColor.rgb *= 1.0 - 0.34 * (1.0 - smoothstep(0.03, 0.1, abs(off - ring.z))) * ring.w;
      diffuseColor.rgb *= 1.0 - 0.8 * mark;
      markLight += chalk * mark * 0.95 * clamp(glare, 1.0, 1.4);
    }
  }

  vec2 fromYou = vSpot - stamina.xy;
  float ringAway = length(fromYou);
  if (stamina.w > 0.0 && abs(ringAway - RING) < 0.25) {
    outward = fromYou / ringAway;
    float ringPx = abs(dot(stepX, outward)) + abs(dot(stepY, outward));
    vec2 sideways = vec2(-outward.y, outward.x);
    float sidePx = abs(dot(stepX, sideways)) + abs(dot(stepY, sideways));
    float band = min(1.0, stripe(ringAway - RING, max(ringHalf, 0.6 * ringPx), ringPx)) * stamina.w;
    // It empties toward both sides. The far side is behind your legs, and the near one can be below the edge of the screen.
    float left = inside((abs(abs(atan(fromYou.x, fromYou.y)) - 0.5 * PI) - 0.5 * PI * stamina.z) * RING, sidePx);
    // The same here: at noon and under the lamp the ring would drown.
    diffuseColor.rgb *= 1.0 - 0.42 * (1.0 - smoothstep(ringHalf, ringHalf + 0.075, abs(ringAway - RING))) * stamina.w;
    diffuseColor.rgb *= 1.0 - band * mix(0.45, 0.9, left);
    markLight += staminaColor * band * max(left, gasping) * clamp(glare, 1.0, 1.7);
  }
}
`;

export const FRAGMENT_LIGHT = /* glsl */ `
#include <emissivemap_fragment>
totalEmissiveRadiance += markLight;
`;

export const FRAGMENT_SHADE = /* glsl */ `
#include <aomap_fragment>
for (int i = 0; i < 3; i++) {
  float shade = 1.0 - contacts[i].w * smoothstep(1.0, 0.3, distance(vSpot, contacts[i].xy) / contacts[i].z);
  reflectedLight.directDiffuse *= shade;
  reflectedLight.indirectDiffuse *= shade;
}
`;

/**
 * Shader tools for old paint, shared by the ground and the backboard. Both
 * work out for every pixel how much of it a line or a flake covers, so edges
 * stay sharp up close and never crawl or flicker in the distance.
 */
export const PAINT_TOOLS = /* glsl */ `
// Share of a pixel that a line covers. d is the distance from its middle.
float stripe(float d, float halfWidth, float px) {
  return (clamp(d + 0.5 * px, -halfWidth, halfWidth) - clamp(d - 0.5 * px, -halfWidth, halfWidth)) / px;
}

// 1 where d is below zero, 0 above, with a border one pixel wide.
float inside(float d, float px) {
  return clamp(0.5 - d / px, 0.0, 1.0);
}

vec2 scramble(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.xx + p.yz) * p.zy);
}

// Old paint comes off in flakes with straight sides. This finds the flake a spot
// lies on and the one next to it: where its middle is, and a number of its own.
struct Flakes {
  vec3 here;
  vec3 next;
  // Share of this pixel that belongs to the next flake.
  float share;
};

Flakes flakesAt(vec2 spot, float size, float px) {
  vec2 q = spot / size;
  vec2 cell = floor(q);
  vec2 first = vec2(9.0);
  vec2 second = vec2(9.0);
  float firstValue = 0.0;
  float secondValue = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 c = cell + vec2(float(i), float(j));
      vec2 at = c + 0.1 + 0.8 * scramble(c) - q;
      float value = scramble(c + 71.0).x;
      if (dot(at, at) < dot(first, first)) {
        second = first;
        secondValue = firstValue;
        first = at;
        firstValue = value;
      } else if (dot(at, at) < dot(second, second)) {
        second = at;
        secondValue = value;
      }
    }
  }
  float border = dot(0.5 * (first + second), normalize(second - first)) * size;
  return Flakes(
    vec3(spot + first * size, firstValue),
    vec3(spot + second * size, secondValue),
    0.5 - min(border / px, 0.5)
  );
}
`;

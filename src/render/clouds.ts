import type { PerspectiveCamera, WebGLRenderer } from 'three';
import { BufferAttribute, BufferGeometry, Color, CustomBlending, GLSL3, LinearFilter, MathUtils, Matrix3, Mesh, NoBlending, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, RepeatWrapping, RGFormat, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector3, Vector4, WebGL3DRenderTarget, WebGLRenderTarget } from 'three';
import { sun } from './daylight/sunlit.ts';

/** The clouds are cut out of one block of noise that fits to itself on all sides: so many points along each edge. */
const BLOCK = 96;
/** Meters that the block covers, first for the big shapes, then for what eats into their edges, then for the wisps close by. */
const SHAPE = 1150;
const EDGE = 262;
const WISP = 71;

const FULL_SCREEN = /* glsl */ `
  out vec2 at;
  void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Layer by layer: big round heaps in red, small round lumps in green. */
const BAKE = /* glsl */ `
  in vec2 at; uniform float layer; out vec4 result;
  uvec3 mixed(uvec3 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    v ^= v >> 16u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    return v;
  }
  vec3 dice(vec3 cell, float period) { return vec3(mixed(uvec3(mod(cell, period)) + uvec3(uint(period) * 7u, 11u, 5u)) >> 8u) / 16777215.0; }
  float perlin(vec3 p, float period) {
    vec3 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float v[8];
    for (int k = 0; k < 8; k++) { vec3 c = vec3(k & 1, (k >> 1) & 1, k >> 2); v[k] = dot(dice(i + c, period) * 2.0 - 1.0, f - c); }
    return mix(mix(mix(v[0], v[1], u.x), mix(v[2], v[3], u.x), u.y), mix(mix(v[4], v[5], u.x), mix(v[6], v[7], u.x), u.y), u.z);
  }
  /** 1 in the middle of a lump, 0 between them. */
  float lumps(vec3 p, float period) {
    vec3 i = floor(p), f = p - i;
    float near = 1.0;
    for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) {
      vec3 c = vec3(x, y, z), d = c + dice(i + c, period) - f;
      near = min(near, dot(d, d));
    }
    return 1.0 - sqrt(near);
  }
  float heap(vec3 p, float n) { return lumps(p * n, n) * 0.625 + lumps(p * n * 2.0, n * 2.0) * 0.25 + lumps(p * n * 4.0, n * 4.0) * 0.125; }
  void main() {
    vec3 p = vec3(at, layer);
    float soft = 0.0, strong = 1.0, n = 4.0;
    for (int k = 0; k < 5; k++) { soft += strong * perlin(p * n, n); strong *= 0.55; n *= 2.0; }
    soft = clamp(0.5 + soft * 0.62, 0.0, 1.0);
    float round = heap(p, 4.0);
    result = vec4(clamp((soft - (round - 1.0) * -0.35) / 0.65 * 0.55 + round * 0.55, 0.0, 1.0), heap(p, 6.0), 0.0, 1.0);
  }`;

/** One ray for each pixel, through the layer of clouds. */
const MARCH = /* glsl */ `
  in vec2 at; out vec4 result;
  uniform highp sampler3D block;
  uniform vec3 eye; uniform mat3 turn; uniform vec2 lens; uniform vec2 layer; uniform vec2 drift; uniform vec4 heap;
  uniform float cover; uniform float flip; uniform float sunny; uniform float glow;
  uniform vec3 sunAt; uniform vec3 lit; uniform vec3 shade; uniform vec3 haze;

  /** What a meter of cloud takes away from the light. */
  const float THICK = 0.06;
  /** Shreds hang below the bottom, this share of the whole depth. */
  const float TORN = 0.4;

  float fit(float v, float a, float b) { return clamp((v - a) / (b - a), 0.0, 1.0); }

  /** How much water hangs at a place, 0..1, and with what shows only from nearby. */
  float water(vec3 p, bool close) {
    vec3 q = p + vec3(drift.x, 0.0, drift.y);
    float h = (p.y - layer.x) / (layer.y - layer.x);
    float big = texture(block, q / ${SHAPE.toFixed(1)}).r;
    float w = -1.0;
    if (cover > 0.0 && h > -TORN && h < 1.0) {
      float wide = texture(block, vec3(q.x / 3100.0, 0.37, q.z / 3100.0)).r;
      // Flat below, round above, and not every heap grows to the same height.
      float top = mix(0.4, 1.0, fit(wide, 0.35, 0.65));
      float need = mix(1.0 - cover, 1.0, pow(fit(h, 0.1, top * 1.05), 1.6));
      w = big + (wide - 0.5) * 0.22 - need;
    }
    w = max(w, (big - 0.5) * 0.8 + 0.9 * (1.0 - distance(p, heap.xyz) / heap.w) - 0.12);
    if (w <= -0.02) return 0.0;
    // Lumps upon lumps, as on a cauliflower. At the bottom they turn into torn threads.
    float lump = texture(block, q / ${EDGE.toFixed(1)}).g;
    float small = close ? texture(block, q / ${WISP.toFixed(1)}).g : 0.55;
    float round = fit(lump, 0.32, 0.74) * 0.68 + fit(small, 0.3, 0.76) * 0.32;
    w -= mix(1.0 - round, round, 1.0 - fit(h, 0.02, 0.16)) * 0.4 * (1.0 - fit(w, 0.0, 0.5));
    // Lower yet it tears into shreds, and whoever falls out of it sees the ground between them first.
    w -= (1.0 - fit(lump, 0.36, 0.56)) * 0.9 * smoothstep(0.25, -TORN * 0.5, h) + 0.5 * smoothstep(-TORN * 0.6, -TORN, h);
    return fit(w, 0.0, 0.1);
  }

  float lobe(float c, float g) { float k = 1.0 + g * g - 2.0 * g * c; return (1.0 - g * g) / (k * sqrt(k)); }

  void main() {
    vec3 ray = normalize(turn * vec3((at * 2.0 - 1.0) * lens, -1.0));
    float low = min(layer.x - TORN * (layer.y - layer.x), heap.y - heap.w), high = max(layer.y, heap.y + heap.w);
    float a = (low - eye.y) / ray.y, b = (high - eye.y) / ray.y;
    float from = max(0.0, min(a, b)), to = min(max(a, b), 2000.0);
    vec3 light = vec3(0.0);
    float through = 1.0, seen = 0.0, weight = 0.0;
    if (to > from) {
      float c = dot(ray, sunAt);
      // Light goes on forward through a thin edge, and a little of it comes back.
      float ahead = mix(lobe(c, 0.72), lobe(c, -0.18), 0.55);
      float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + flip);
      float t = from + noise * 10.0;
      // Empty air goes by in long strides. At a cloud it takes one back, and looks for the edge in small steps.
      int near = 0;
      bool asked = false;
      float tau = 0.0;
      for (int i = 0; i < 90; i++) {
        if (t > to || through < 0.03) break;
        float fine = 3.5 + t * 0.006, broad = 14.0 + t * 0.03;
        vec3 p = eye + ray * t;
        float w = water(p, t < 1100.0);
        if (near == 0) {
          if (w <= 0.0) { t += broad; continue; }
          near = 9;
          if (i > 0) { t = max(from, t - broad + fine * noise); continue; }
        }
        if (w <= 0.0) { near--; t += fine; continue; }
        near = 9;
        // Every other step asks how much cloud lies toward the sun.
        if (asked) asked = false; else {
          asked = true;
          float s = 8.0;
          tau = 0.0;
          vec3 q = p;
          for (int k = 0; k < 3; k++) { q += sunAt * s; tau += water(q, false) * s; s *= 2.6; }
          tau *= THICK * 2.2;
        }
        // Once scattered, a few times, and many times: the deeper, the more of it comes from all sides.
        float bounce = 1.5 * exp(-tau) * ahead + 0.38 * exp(-0.35 * tau) + 0.13 * exp(-0.05 * tau);
        float h = fit(p.y, layer.x, layer.y);
        // The side away from the sun has the light of the sky, and folds between the lumps get less of it.
        vec3 color = lit * bounce * sunny + shade * vec3(0.84, 0.98, 1.16) * mix(0.25, 0.7, h) * mix(1.25, 0.45, w);
        // At night the lamps of the town shine on them from below.
        color += vec3(0.07, 0.042, 0.022) * glow * (1.0 - h) * (1.0 - h);
        // Right in front of the eye a cloud is bright: the light in it comes from everywhere.
        color = mix(color, lit * sunny * 1.4 + shade * 0.14, exp(-t / 60.0));
        float kept = exp(-THICK * w * fine);
        light += through * (1.0 - kept) * color;
        seen += through * (1.0 - kept) * t; weight += through * (1.0 - kept);
        through *= kept;
        t += fine;
      }
    }
    float alpha = 1.0 - through;
    vec3 color = alpha > 0.001 ? light / alpha : lit;
    color = mix(color, haze, smoothstep(500.0, 1900.0, seen / max(weight, 0.001)) * 0.85);
    color = pow(1.0 - exp(-color * 1.1), vec3(1.0 / 2.2));
    result = vec4(color, 1.0) * clamp(alpha * 1.035, 0.0, 1.0);
  }`;

/** The grain of the rays is even in every three by three pixels, so their average takes it out. Four reads between pixels are that average. */
const CALM = /* glsl */ `
  in vec2 at; uniform sampler2D picture; uniform vec2 pixel; out vec4 result;
  void main() {
    vec4 c = vec4(0.0);
    for (int i = 0; i < 4; i++) c += texture(picture, at + (vec2(i & 1, i >> 1) * 2.0 - 1.0) * pixel * 0.6667);
    result = c * 0.25;
  }`;

const LAY = /* glsl */ `
  in vec2 at; uniform sampler2D picture; out vec4 result;
  void main() {
    vec4 c = texture(picture, at);
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    result = c + vec4(vec3(grain / 255.0), 0.0) * c.a;
  }`;

const UP = new Vector3(0, 1, 0);
const ahead = new Vector3();
/** In radians, between the sun and straight behind the camera. */
const BESIDE = 1.05;
const MOONLIT = new Color(0x7484b2);

const screen = (): BufferGeometry => new BufferGeometry()
  .setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  .setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));

const picture = (): WebGLRenderTarget => new WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, colorSpace: NoColorSpace, generateMipmaps: false });

/**
 * Real-looking clouds to fall through, on the way down from the sky. There is no picture of a cloud: for every pixel a ray goes through a block
 * of noise and gathers water and sunlight, with the light of the hour. That happens on a small picture of its own, which is then laid over the
 * other one, and only while there is a cloud to see.
 */
export class Clouds {
  /** Lies over the whole picture. */
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly block = new WebGL3DRenderTarget(BLOCK, BLOCK, BLOCK, { format: RGFormat, type: UnsignedByteType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: false });
  private readonly rough = picture();
  private readonly calm = picture();
  private readonly bake = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: FULL_SCREEN, fragmentShader: BAKE, uniforms: { layer: { value: 0 } }, depthTest: false, depthWrite: false, blending: NoBlending });
  readonly march: ShaderMaterial;
  private readonly soften = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: FULL_SCREEN, fragmentShader: CALM, uniforms: { picture: { value: this.rough.texture }, pixel: { value: new Vector2() } }, depthTest: false, depthWrite: false, blending: NoBlending });
  private readonly stage = new Scene();
  private readonly still = new OrthographicCamera();
  private state: 'new' | 'waits' | 'bakes' | 'done' = 'new';
  private baked = 0;

  constructor() {
    this.block.texture.wrapR = RepeatWrapping;
    this.march = new ShaderMaterial({
      name: 'clouds', glslVersion: GLSL3, vertexShader: FULL_SCREEN, fragmentShader: MARCH, depthTest: false, depthWrite: false, blending: NoBlending,
      uniforms: {
        block: { value: this.block.texture }, eye: { value: new Vector3() }, turn: { value: new Matrix3() }, lens: { value: new Vector2() }, layer: { value: new Vector2(440, 740) },
        heap: { value: new Vector4(0, 0, 0, 1) }, drift: { value: new Vector2() }, cover: { value: 0.56 }, flip: { value: 0 },
        sunAt: { value: new Vector3() }, lit: { value: new Color() }, shade: sun.shade, sunny: { value: 1 }, glow: { value: 0 }, haze: { value: new Vector3() },
      },
    });
    this.mesh = new Mesh(screen(), new ShaderMaterial({
      name: 'clouds over the picture', glslVersion: GLSL3, vertexShader: FULL_SCREEN, fragmentShader: LAY, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: { picture: { value: this.calm.texture } },
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1e6;
    this.mesh.visible = false;
    for (const material of [this.bake, this.march, this.soften]) {
      const quad = new Mesh(screen(), material);
      quad.frustumCulled = false;
      this.stage.add(quad);
    }
  }

  /** The phone took the graphics card away for a while, and the block went with it. */
  lost(): void { this.state = 'new'; this.baked = 0; }

  /** Gets everything ready on the side: first the programs, without waiting for them, then the block, a few layers at a time. */
  make(renderer: WebGLRenderer): void {
    if (this.state === 'done') return;
    if (this.state === 'new') {
      this.state = 'waits';
      renderer.setRenderTarget(this.calm);
      const programs = renderer.compileAsync(this.stage, this.still);
      renderer.setRenderTarget(null);
      programs.then(() => { if (this.state === 'waits') this.state = 'bakes'; }, () => {});
    } else if (this.state === 'bakes') this.bakeOn(renderer, 4);
  }

  /** Somebody needs them now. */
  finish(renderer: WebGLRenderer): void { if (this.state !== 'done') this.bakeOn(renderer, BLOCK); }

  private bakeOn(renderer: WebGLRenderer, layers: number): void {
    for (let i = 0; i < layers && this.baked < BLOCK; i++) {
      this.bake.uniforms.layer.value = (this.baked + 0.5) / BLOCK;
      this.run(renderer, this.bake, this.block, this.baked++);
    }
    renderer.setRenderTarget(null);
    if (this.baked === BLOCK) this.state = 'done';
  }

  /** With the sun right behind the camera a cloud has no shaded side, and no shape. So it shines on them at least a little from the side. */
  private fromTheSide(camera: PerspectiveCamera): void {
    const { x, z } = sun.at.value;
    camera.getWorldDirection(ahead);
    const behind = Math.atan2(-ahead.z, -ahead.x);
    const off = MathUtils.euclideanModulo(Math.atan2(z, x) - behind + Math.PI, 2 * Math.PI) - Math.PI;
    const wanted = Math.abs(off) < BESIDE ? (off < 0 ? -BESIDE : BESIDE) : off;
    this.march.uniforms.sunAt.value.copy(sun.at.value).applyAxisAngle(UP, off - wanted).normalize();
  }

  /** One of the three programs fills a whole picture. */
  private run(renderer: WebGLRenderer, which: ShaderMaterial, on: WebGLRenderTarget, layer = 0): void {
    for (const material of [this.bake, this.march, this.soften]) material.visible = material === which;
    renderer.setRenderTarget(on, layer);
    renderer.render(this.stage, this.still);
  }

  /** Paints them as seen from `eye` with the turn and the lens of `camera`, in so many lines on a phone held sideways, and as many pixels on any other. */
  render(renderer: WebGLRenderer, camera: PerspectiveCamera, eye: Vector3, haze: Color, sideways: number): void {
    const lines = Math.round(sideways * Math.sqrt(2.1667 / camera.aspect));
    const wide = Math.round(lines * camera.aspect);
    if (this.calm.width !== wide || this.calm.height !== lines) for (const one of [this.rough, this.calm]) one.setSize(wide, lines);
    const u = this.march.uniforms;
    u.eye.value.copy(eye);
    u.turn.value.setFromMatrix4(camera.matrixWorld);
    const high = Math.tan((camera.fov * Math.PI) / 360);
    u.lens.value.set(high * camera.aspect, high);
    u.haze.value.set(haze.r, haze.g, haze.b);
    // The grain falls elsewhere in every picture, so the eye does not see it.
    u.flip.value = (u.flip.value + 0.618) % 1;
    const { r, g, b } = sun.light.value;
    const day = MathUtils.smoothstep(r + g + b, 0, 3);
    const night = MathUtils.smoothstep(sun.stars.value, 0.3, 0.7);
    // The drawn clouds stay pink long after the sun is gone. These would shine brighter than the town with all its lamps.
    u.sunny.value = (0.45 + 0.55 * day) * (1 - 0.4 * night);
    u.lit.value.copy(sun.lit.value).lerp(MOONLIT, 0.85 * night);
    u.glow.value = night;
    this.fromTheSide(camera);
    this.soften.uniforms.pixel.value.set(1 / wide, 1 / lines);
    this.run(renderer, this.march, this.rough);
    this.run(renderer, this.soften, this.calm);
    renderer.setRenderTarget(null);
  }
}

import { Color, ShaderChunk, Vector2, Vector3 } from 'three';
import type { Material } from 'three';

/** Where the lamp at the court hangs, outside the side fence. Its pole stands in the yard at the same spot. */
export const LAMP_AT = { x: -16.9, y: 12.6, z: 5.2 };
/** The middle of the light on the court. */
export const MIDDLE = new Vector3(0.6, 0, 3.6);
/** The houses' shadow gets lower by so much per meter away from the sun. */
const FALLS = 0.315;
/** Beyond this z the shadow climbs as on the towers. No house stands across it, or the light would break in the middle of a wall. */
const BEHIND = -115;

/** What every sunlit material reads. `Daylight` writes it. */
export const sun = {
  at: { value: new Vector3(0, 1, 0) },
  light: { value: new Color() },
  /** Height of the houses' shadow in meters: on the towers, and over the middle of the court. */
  line: { value: new Vector2(-99, -99) },
  /** 1 while the lamp is on. */
  lampShare: { value: 0 },
  /** How much light lies on the court. 1 is late afternoon, when the marks on it read best. */
  glare: { value: 1 },
  /** Behind a page of chalk this takes the color of the hour out of the ground and of everything painted on it. In play it is white. */
  even: { value: new Color(1, 1, 1) },
  /** Clouds: lit side, shaded side. */
  lit: { value: new Color() },
  shade: { value: new Color() },
  /** How many stars show, 0..1. */
  stars: { value: 0 },
};

/** Far from the court the near light has no say. */
const NO_SPOT = ShaderChunk.lights_fragment_begin.replace('#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0');
/** The lamp fades out on its way over the yard. */
const LAMP_FADES = ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', `getSpotLightInfo( spotLight, geometryPosition, directLight );\n directLight.color *= lampShare * (1.0 - smoothstep(24.0, 42.0, length(vPlace.xz - vec2(${LAMP_AT.x.toFixed(1)}, ${LAMP_AT.z.toFixed(1)}))));`);

/**
 * Sunlight for everything far from the court: one direction, no shadow map, and a
 * line above which the sun still shines. `ground` also takes the lamp's light and shadows, and the `town` stands on
 * a hill, where the shadow is as high as over the court.
 */
export function underTheSun(material: Material, kind: 'far' | 'ground' | 'town', extra = ''): void {
  const before = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    Object.assign(shader.uniforms, { sunAt: sun.at, sunLight: sun.light, shadowLine: sun.line, lampShare: sun.lampShare });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;\nuniform vec3 sunAt;\nuniform vec3 sunLight;\nuniform vec2 shadowLine;\nuniform float lampShare;')
      .replace('#include <lights_fragment_begin>', kind === 'ground' ? LAMP_FADES : NO_SPOT)
      .replace('#include <lights_fragment_end>', /* glsl */ `
        #include <lights_fragment_end>
        float sunLine = ${kind === 'town' ? 'shadowLine.y + 2.0' : `vPlace.z < ${BEHIND.toFixed(1)} ? shadowLine.x : shadowLine.y - ${FALLS} * dot(vPlace.xz - vec2(${MIDDLE.x}, ${MIDDLE.z}), -normalize(sunAt.xz))`};
        // On a wall the shadow ends in a line, and on a slope seen from the sky it runs out.
        float edge = ${kind === 'town' ? '0.5 + 9.0 * smoothstep(0.85, 0.98, dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz))' : '0.5'};
        float sunny = smoothstep(sunLine - edge, sunLine + edge, vPlace.y);
        float faces = max(dot(normal, (viewMatrix * vec4(sunAt, 0.0)).xyz), 0.0);
        reflectedLight.directDiffuse += faces * sunny * sunLight * BRDF_Lambert(diffuseColor.rgb);
        ${extra}`);
  };
  material.customProgramCacheKey = () => `${material.name}:${kind}`;
}

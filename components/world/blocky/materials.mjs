// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/materials.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Materials for the blocky sample. Block faces use three's Lambert lighting, patched to read the colour and
// the per-corner data baked by the mesher (corner shading, lantern light, glow). No textures anywhere.

import * as THREE from 'three';

export function createMaterials() {
  // One set of uniforms shared by every block material, so a single write changes them all.
  const shared = {
    uWarm: { value: new THREE.Color(0xffb04e) },
    uCool: { value: new THREE.Color(0x6fe0f2) },
    uBlockGain: { value: 0 },
    uEmissiveGain: { value: 1 },
    uTime: { value: 0 },
    uWet: { value: 0 },
    uWind: { value: 0.5 },
    // Golden wave: xy = origin (x, z) in metres, z = radius, w = strength.
    uWave: { value: new THREE.Vector4(0, 0, -100, 0) },
  };

  const VERT_PARS = /* glsl */ `
    varying vec3 vBColor;
    varying vec4 vData;
    varying vec3 vWPos;
    uniform float uTime;
    uniform float uWind;
    #ifdef BIT
      attribute vec4 aBit; // sway at the cube's bottom, sway at its top, warm light, cool light
    #else
      attribute vec3 aColor;
      attribute vec4 aData;
    #endif
  `;

  const VERT_BEGIN = /* glsl */ `
    #ifdef BIT
      vBColor = vec3(1.0);
      vData = vec4(0.92 + 0.08 * (position.y + 0.5), aBit.z, aBit.w, 0.0);
    #else
      vBColor = aColor;
      vData = aData;
    #endif
  `;

  // Runs after three has placed the vertex; bits bend with the wind in world space so a stem and the
  // flower head standing on it move together.
  const VERT_WORLD = /* glsl */ `
    vec4 bWorld = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      bWorld = instanceMatrix * bWorld;
    #endif
    bWorld = modelMatrix * bWorld;
    #ifdef BIT
      vec2 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
      float weight = mix(aBit.x, aBit.y, position.y + 0.5);
      float gust = sin(root.x * 0.33 - uTime * 1.25) * 0.5 + 0.5;
      float phase = root.x * 1.7 + root.y * 2.3;
      vec2 push = vec2(sin(uTime * 1.9 + phase), cos(uTime * 1.5 + phase * 1.3) * 0.5);
      bWorld.xz += push * weight * (0.02 + 0.06 * gust) * (0.35 + uWind);
      mvPosition = viewMatrix * bWorld;
      gl_Position = projectionMatrix * mvPosition;
    #endif
    vWPos = bWorld.xyz;
  `;

  const FRAG_PARS = /* glsl */ `
    uniform vec3 uWarm;
    uniform vec3 uCool;
    uniform float uBlockGain;
    uniform float uEmissiveGain;
    uniform float uWet;
    uniform vec4 uWave;
    varying vec3 vBColor;
    varying vec4 vData;
    varying vec3 vWPos;
  `;

  const FRAG_MAP = /* glsl */ `
    diffuseColor.rgb *= vBColor * mix(1.0, 0.8, uWet);
  `;

  const FRAG_LIGHT = /* glsl */ `
    float bAo = vData.x;
    reflectedLight.indirectDiffuse *= bAo;
    reflectedLight.directDiffuse *= mix(1.0, bAo, 0.45);
    vec3 bLamp = (uWarm * vData.y * vData.y + uCool * vData.z * vData.z) * uBlockGain;
    reflectedLight.indirectDiffuse += diffuseColor.rgb * bLamp;
    totalEmissiveRadiance += diffuseColor.rgb * vData.w * uEmissiveGain;
    float bRing = uWave.w * smoothstep(3.5, 0.0, abs(length(vWPos.xz - uWave.xy) - uWave.z));
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.7, 0.26) * bRing * 2.2;
  `;

  function patch(material, { bit = false } = {}) {
    material.defines = material.defines || {};
    if (bit) material.defines.BIT = '';
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BEGIN}`)
        .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_WORLD}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
        .replace('#include <map_fragment>', FRAG_MAP)
        .replace('#include <aomap_fragment>', `${FRAG_LIGHT}\n#include <aomap_fragment>`);
    };
    material.customProgramCacheKey = () => `blocky2-${bit ? 'bit' : 'block'}-${material.transparent}`;
    return material;
  }

  const block = patch(new THREE.MeshLambertMaterial());
  const glass = patch(new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
  const bit = patch(new THREE.MeshLambertMaterial(), { bit: true });

  // Water: every block of it is one of three blues, shuffled a few times a second; falls streak downward.
  const water = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color(0x2f7a99) },
        uShallow: { value: new THREE.Color(0x4f9fc0) },
        uFoam: { value: new THREE.Color(0xeaf7fb) },
        uLight: { value: new THREE.Color(1, 1, 1) },
        uGlow: { value: 0 },
        uFadeY: { value: new THREE.Vector2(-1000, -999) },
        uCell: { value: 2 }, // blocks per metre
      },
    ]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      uniform vec3 uLight;
      uniform float uGlow;
      uniform vec2 uFadeY;
      uniform float uCell;
      varying vec3 vW;
      varying vec3 vN;
      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      void main() {
        bool falling = abs(vN.y) < 0.5;
        vec3 col;
        float alpha;
        if (falling) {
          // Half-block streaks sliding down, some of them white.
          vec2 cell = vec2(floor((vW.x + vW.z) * uCell * 2.0), floor((vW.y + uTime * 5.0) * uCell));
          float n = hash(cell);
          float lane = hash(vec2(cell.x, 3.0));
          col = mix(uShallow, uFoam, step(0.62 - lane * 0.25, n));
          alpha = 0.92;
        } else {
          float t = floor(uTime * 3.0);
          vec2 cell = floor(vW.xz * uCell);
          float n = hash(cell + t * 0.37);
          float m = hash(cell * 1.7 + floor(uTime * 1.3));
          col = mix(uDeep, uShallow, step(0.45, m));
          col = mix(col, uFoam, step(0.93, n) * 0.6);
          alpha = 0.88;
        }
        col *= uLight;
        col += uFoam * uGlow * 0.06;
        alpha *= smoothstep(uFadeY.x, uFadeY.y, vW.y);
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
  });

  return { shared, block, glass, bit, water };
}

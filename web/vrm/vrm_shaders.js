// WebGL2 VRM Skinned Shadow, MToon, Outline & Afterimage Ghost Shaders

// ---- WebGL2 Skinned Shaders (Shadow + MToon Anime + Crisp Thin Ink Outline) ----
const SKIN_GLSL = `
uniform sampler2D uBoneTex;
mat4 fetchBone(int j) {
  return mat4(
    texelFetch(uBoneTex, ivec2(0, j), 0),
    texelFetch(uBoneTex, ivec2(1, j), 0),
    texelFetch(uBoneTex, ivec2(2, j), 0),
    texelFetch(uBoneTex, ivec2(3, j), 0)
  );
}
mat4 computeSkinMat(vec4 joints, vec4 weights) {
  float wSum = weights.x + weights.y + weights.z + weights.w;
  if (wSum < 0.0001) return mat4(1.0);
  vec4 w = weights / wSum;
  return fetchBone(int(joints.x + 0.5)) * w.x
       + fetchBone(int(joints.y + 0.5)) * w.y
       + fetchBone(int(joints.z + 0.5)) * w.z
       + fetchBone(int(joints.w + 0.5)) * w.w;
}
`;

export const VRM_SHADOW_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec4 aJoints;
layout(location = 4) in vec4 aWeights;

uniform mat4 uLightVP;
uniform mat4 uModel;
uniform float uSkinned;
${SKIN_GLSL}

out vec2 vUv;
void main() {
  mat4 sm = (uSkinned > 0.5) ? computeSkinMat(aJoints, aWeights) : mat4(1.0);
  vec4 wp = uModel * (sm * vec4(aPos, 1.0));
  vUv = aUv;
  gl_Position = uLightVP * wp;
}
`;

export const VRM_SHADOW_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uBaseTex;
uniform float uAlphaCutoff;
void main() {
  if (uAlphaCutoff > 0.001) {
    if (texture(uBaseTex, vUv).a < uAlphaCutoff) discard;
  }
}
`;

export const VRM_OUTLINE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec4 aJoints;
layout(location = 4) in vec4 aWeights;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform vec3 uCamPos;
uniform float uSkinned;
uniform float uOutlineWidth;
${SKIN_GLSL}

out vec2 vUv;
out float vCamDist;

void main() {
  mat4 sm = (uSkinned > 0.5) ? computeSkinMat(aJoints, aWeights) : mat4(1.0);
  vec4 lp = sm * vec4(aPos, 1.0);
  vec3 ln = normalize(mat3(sm) * aNormal);
  vec4 wp = uModel * lp;
  vec3 wn = normalize(mat3(uModel) * ln);
  float d = length(uCamPos - wp.xyz);
  float thick = uOutlineWidth * clamp(d * 0.34, 0.55, 2.2);
  wp.xyz += wn * thick;
  vUv = aUv;
  vCamDist = d;
  gl_Position = uViewProj * wp;
}
`;

export const VRM_OUTLINE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in float vCamDist;
out vec4 fragColor;

uniform sampler2D uBaseTex;
uniform vec4 uBaseColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uAlphaCutoff;
uniform float uMatType; // 0=cloth/body, 1=face/skin, 2=hair

void main() {
  vec4 tex = texture(uBaseTex, vUv);
  if (uAlphaCutoff > 0.001 && tex.a < uAlphaCutoff) discard;
  vec3 col = pow(max(tex.rgb * uBaseColor.rgb, vec3(0.0)), vec3(2.0));
  vec3 ink = (uMatType > 0.5 && uMatType < 1.5)
    ? mix(vec3(0.16, 0.085, 0.08), col * 0.32, 0.35)
    : mix(vec3(0.015, 0.018, 0.025), col * 0.26, 0.58);
  float fogF = clamp(1.0 - exp(-vCamDist * uFogDensity * 0.72), 0.0, 0.90);
  fragColor = vec4(mix(ink, uFogColor, fogF), 1.0);
}
`;

export const VRM_MAIN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec4 aJoints;
layout(location = 4) in vec4 aWeights;

uniform mat4 uViewProj;
uniform mat4 uLightVP;
uniform mat4 uModel;
uniform float uSkinned;
${SKIN_GLSL}

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUv;
out vec4 vShadowCoord;

void main() {
  mat4 sm = (uSkinned > 0.5) ? computeSkinMat(aJoints, aWeights) : mat4(1.0);
  vec4 lp = sm * vec4(aPos, 1.0);
  vec3 ln = normalize(mat3(sm) * aNormal);
  vec4 wp = uModel * lp;
  mat3 m = mat3(uModel);
  vec3 wn = normalize(m * (ln / max(vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])), vec3(1e-5))));
  vWorldPos = wp.xyz;
  vNormal = wn;
  vUv = aUv;
  vShadowCoord = uLightVP * vec4(wp.xyz + wn * 0.12, 1.0);
  gl_Position = uViewProj * wp;
}
`;

export const VRM_MAIN_FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;

in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;
in vec4 vShadowCoord;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uTime;
uniform sampler2DShadow uShadowMap;
uniform sampler2D uBaseTex;
uniform sampler2D uShadeTex;
uniform sampler2D uSilkNormal;
uniform sampler2D uSilkWeave;
uniform float uHasSilk;

uniform vec4 uBaseColor;
uniform vec3 uShadeColor;
uniform vec3 uEmissive;
uniform float uAlphaCutoff;
uniform float uAlphaMode;   // 0=OPAQUE, 1=MASK, 2=BLEND
uniform float uMatType;     // 0=cloth/body, 1=face/skin, 2=hair, 3=eye/brow/lash, 4=eyeHighlight
uniform float uHitFlash;
uniform vec3 uTintColor;

uniform int uLightCount;
uniform vec4 uLightPosRad[8];
uniform vec4 uLightColInt[8];

float sampleShadow(vec4 sc, float ndotl) {
  vec3 proj = sc.xyz / max(sc.w, 0.0001) * 0.5 + 0.5;
  if (proj.x <= 0.01 || proj.x >= 0.99 || proj.y <= 0.01 || proj.y >= 0.99 || proj.z > 0.995) return 1.0;
  float bias = mix(0.0018, 0.0005, clamp(ndotl, 0.0, 1.0));
  float z = proj.z - bias;
  float texel = 1.35 / float(textureSize(uShadowMap, 0).x);
  float s = 0.0;
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      s += texture(uShadowMap, vec3(proj.xy + vec2(float(dx), float(dy)) * texel, z));
    }
  }
  float sh = s / 9.0;
  float edge = max(abs(proj.x - 0.5), abs(proj.y - 0.5));
  return mix(sh, 1.0, smoothstep(0.42, 0.49, edge));
}

void main() {
  vec4 tex = texture(uBaseTex, vUv);
  float alpha = tex.a * uBaseColor.a;
  if (uAlphaMode > 0.5 && uAlphaMode < 1.5 && alpha < uAlphaCutoff) discard;
  if (uAlphaMode > 1.5 && alpha < 0.02) discard;

  vec3 litTex = pow(max(tex.rgb * uBaseColor.rgb, vec3(0.0)), vec3(2.15));
  vec3 shTex = pow(max(texture(uShadeTex, vUv).rgb * uShadeColor, vec3(0.0)), vec3(2.15));
  // Per-instance outfit & hair tinting for canonical NPCs & Rival Bosses (preserves pure anime skin & eyes!)
  vec3 instTint = (uMatType < 0.5)
    ? uTintColor
    : (uMatType > 1.5 && uMatType < 2.5)
      ? mix(vec3(1.0), uTintColor, 0.55)
      : vec3(1.0);
  litTex *= instTint;
  shTex *= instTint;

  vec3 N = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(uSunDir);
  float ndotv = max(dot(N, V), 0.001);
  float ndotl = dot(N, L);
  float shadow = sampleShadow(vShadowCoord, max(ndotl, 0.0));

  // Gentle camera-assist key keeps anime faces clean & radiant at any orbit angle!
  vec3 Lkey = normalize(L * 0.78 + normalize(vec3(V.x, max(V.y, 0.25), V.z)) * 0.22);
  float kDot = dot(N, Lkey);

  // Calibrated twilight-friendly MToon irradiance (crisp anime contrast under ACES!)
  vec3 keyLight = mix(vec3(1.0, 0.94, 0.88), uSunColor, 0.45) * 0.88;
  vec3 ambLight = mix(uSkyHorizon * 0.42, uSkyZenith * 0.54 + vec3(0.18, 0.17, 0.20), 0.50);
  vec3 envIrrad = ambLight * 0.45 + keyLight * 0.78;

  vec3 col;
  if (uMatType > 3.5) {
    // 4. EyeHighlight — crisp sparkling anime catchlights!
    col = litTex * 1.45;
  } else if (uMatType > 2.5) {
    // 3. EyeIris, EyeWhite, Eyeline, Eyelash, Brow — clean radiant anime eye shading (never muddy!)
    float eLit = smoothstep(-0.65, 0.20, kDot) * (0.82 + 0.18 * shadow);
    vec3 eCol = mix(shTex * 0.86, litTex, eLit);
    vec3 H = normalize(Lkey + V);
    float eyeSp = pow(max(dot(N, H), 0.0), 64.0) * 0.28;
    col = eCol * envIrrad + keyLight * eyeSp + uEmissive * 0.95;
  } else if (uMatType > 1.5) {
    // 2. Hair — 2-band MToon anime cel shading + silky Kajiya-Kay-inspired anisotropic halo + dusk rim!
    float hCel = smoothstep(-0.22, 0.22, kDot) * (0.62 + 0.38 * shadow);
    vec3 hBase = mix(shTex * 0.72, litTex, hCel);
    vec3 H = normalize(Lkey + V);
    vec3 upT = normalize(vec3(0.0, -1.0, 0.0) - N * (-N.y) + vec3(0.0002, 0.0, 0.0002));
    float sinTH = sqrt(max(0.0, 1.0 - pow(clamp(dot(upT, H), -1.0, 1.0), 2.0)));
    float halo = pow(sinTH, 36.0) * 0.22 * (0.45 + 0.55 * shadow);
    float rim = pow(1.0 - ndotv, 3.4) * (0.35 + 0.65 * shadow);
    col = hBase * envIrrad + mix(litTex + vec3(0.25), uSunColor, 0.45) * halo + uSunColor * rim * 0.24 + uEmissive;
  } else if (uMatType > 0.5) {
    // 1. Face & Skin — clean Genshin/MToon soft anime cel shading (rosy shadow tint, ZERO mannequin blotches!)
    float fCel = smoothstep(-0.42, 0.26, kDot) * (0.76 + 0.24 * shadow);
    vec3 warmSh = min(shTex, litTex * vec3(0.84, 0.68, 0.66));
    vec3 fBase = mix(warmSh, litTex, fCel);
    float rim = pow(1.0 - ndotv, 3.8) * smoothstep(-0.25, 0.55, ndotl) * (0.4 + 0.6 * shadow);
    col = fBase * envIrrad + uSunColor * rim * 0.22 + uEmissive;
  } else {
    // 0. Cloth / Robes / Armor / Boots — MToon 2-band cel shading + bloodshot 5-harness anisotropic silk weave sheen!
    vec3 clothN = N;
    float silkAo = 1.0;
    float silkAniso = 0.0;
    float silkRough = 0.34;
    if (uHasSilk > 0.5) {
      float camDist = length(uCamPos - vWorldPos);
      float weaveFade = smoothstep(16.0, 2.5, camDist);
      vec2 wUv = vUv * 22.0;
      vec3 sn = texture(uSilkNormal, wUv).rgb * 2.0 - 1.0;
      vec4 sw = texture(uSilkWeave, wUv); // R=roughness, G=sheen, B=warp(0..1), A=inter-yarn AO
      vec3 upAxis = abs(N.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
      vec3 T = normalize(cross(upAxis, N));
      vec3 B = cross(N, T);
      clothN = normalize(N + (T * sn.x + B * sn.y) * 0.22 * weaveFade);
      silkAo = mix(1.0, 0.84 + 0.16 * sw.a, weaveFade);
      silkRough = mix(0.36, sw.r, weaveFade);
      // Directional micro-cylinder warp/weft silk luster (inspired by bloodshot cloth_microcyl)
      vec3 Hw = normalize(Lkey + V);
      vec3 yarnDir = normalize(mix(T, B, sw.b));
      float sinYH = sqrt(max(0.0, 1.0 - pow(clamp(dot(yarnDir, Hw), -1.0, 1.0), 2.0)));
      silkAniso = pow(sinYH, mix(14.0, 34.0, 1.0 - silkRough)) * sw.g * (0.32 + 0.68 * shadow) * weaveFade;
    }
    float cDot = dot(clothN, Lkey);
    float cCel = smoothstep(-0.24, 0.24, cDot) * (0.52 + 0.48 * shadow);
    vec3 cBase = mix(shTex * 0.68, litTex, cCel) * silkAo;
    vec3 H = normalize(Lkey + V);
    float ndotvC = max(dot(clothN, V), 0.001);
    float sheen = pow(1.0 - ndotvC, 3.0) * (0.35 + 0.65 * shadow);
    float spec = pow(max(dot(clothN, H), 0.0), mix(18.0, 38.0, 1.0 - silkRough)) * 0.16 * (0.4 + 0.6 * shadow);
    vec3 silkLuster = mix(litTex * 1.15 + vec3(0.08), uSunColor, 0.45) * (silkAniso * 0.24 + sheen * 0.26);
    col = cBase * envIrrad + uSunColor * spec + silkLuster + uEmissive;
  }

  // Soft dynamic world point-light bounce (lanterns, sword wheel, blood moon)
  float pGain = (uMatType > 0.5 && uMatType < 3.5) ? 0.16 : 0.36;
  for (int i = 0; i < 8; i++) {
    if (i >= uLightCount) break;
    vec3 toL = uLightPosRad[i].xyz - vWorldPos;
    float d = length(toL);
    float r = uLightPosRad[i].w;
    if (d < r) {
      float f = clamp(1.0 - d / r, 0.0, 1.0);
      float att = f * f * uLightColInt[i].w;
      float ld = max(dot(N, toL / max(d, 0.001)), 0.0) * 0.7 + 0.3;
      col += litTex * uLightColInt[i].rgb * ld * att * pGain;
    }
  }

  if (uHitFlash > 0.5) {
    col = mix(col, vec3(1.6, 0.95, 0.60), 0.58);
  }

  float dist = length(uCamPos - vWorldPos);
  float fogF = clamp(1.0 - exp(-dist * uFogDensity * 0.72), 0.0, 0.90);
  fragColor = vec4(mix(col, uFogColor, fogF), uAlphaMode > 1.5 ? alpha : 1.0);
}
`;

// Wind-Thunder Blink & Execution Translucent Afterimage Ghost Shader (雷遁殘影分身)
export const VRM_GHOST_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform sampler2D uBaseTex;
uniform float uAlphaCutoff;
uniform float uAlphaMode;
uniform vec3 uGhostColor;
uniform float uGhostAlpha;
uniform float uTime;

void main() {
  vec4 tex = texture(uBaseTex, vUv);
  if (uAlphaMode > 0.5 && tex.a < max(uAlphaCutoff, 0.12)) discard;
  vec3 N = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 V = normalize(uCamPos - vWorldPos);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.15);
  float scan = 0.82 + 0.18 * sin(vWorldPos.y * 22.0 - uTime * 14.0);
  float rimGlow = (0.28 + 1.45 * fres) * scan;
  vec3 col = uGhostColor * rimGlow;
  fragColor = vec4(col * uGhostAlpha, uGhostAlpha * (0.35 + 0.65 * fres));
}
`;

export function compileSh(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`VRM shader error: ${gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}
export function linkProg(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compileSh(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compileSh(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(`VRM link error: ${gl.getProgramInfoLog(p)}`);
  }
  return p;
}

// ---- GLTF Binary Accessor Decoder (supports dense, interleaved & sparse!) ----

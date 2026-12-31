// Native WebGL2 glTF 2.0 / VRM (0.x & 1.0) Skinned Anime Character Engine
// Zero external dependencies — integrates directly into XianxiaRenderer's 2048x2048 shadow map,
// 4x MSAA Linear HDR pipeline, Bloom, SSAO, and golden-dusk Xianxia atmosphere!
//
// Features:
//  - Binary GLB / VRM 0.x / VRM 1.0 parser (supports up to 256 joints via RGBA32F bone texture)
//  - Dense & sparse morph-target expression blending (blink, angry, sorrow, joy)
//  - MToon / Genshin-style 2-band anime shading + golden sunset rim + crisp thin ink outlines
//  - Procedural VRM Humanoid animation (idle, run, sword-seal cast, flight surf, seated lotus meditation, enemies)
//  - SpringBone secondary hair & cloth wind/flight sway
//  - Runtime Xianxia palette restyling for built-in CC0 models (untouched for user-dropped custom VRMs!)
//  - Bone-parented 3D Xianxia accessory attachments (head crown, waist pouch & sword, cape, soul banner, blood flame)

const MAX_JOINTS = 256;

// ---- Fast Column-Major Mat4 & Quaternion Helpers ----
function mat4Identity(out) {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}

function mat4Mul(a, b, out) {
  for (let col = 0; col < 4; col++) {
    const c = col * 4;
    const b0 = b[c], b1 = b[c + 1], b2 = b[c + 2], b3 = b[c + 3];
    out[c]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[c + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[c + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4FromTRS(t, q, s, out) {
  const x = q[0], y = q[1], z = q[2], w = q[3];
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  const sx = s[0], sy = s[1], sz = s[2];
  out[0] = (1 - (yy + zz)) * sx;
  out[1] = (xy + wz) * sx;
  out[2] = (xz - wy) * sx;
  out[3] = 0;
  out[4] = (xy - wz) * sy;
  out[5] = (1 - (xx + zz)) * sy;
  out[6] = (yz + wx) * sy;
  out[7] = 0;
  out[8] = (xz + wy) * sz;
  out[9] = (yz - wx) * sz;
  out[10] = (1 - (xx + yy)) * sz;
  out[11] = 0;
  out[12] = t[0];
  out[13] = t[1];
  out[14] = t[2];
  out[15] = 1;
  return out;
}

// Euler XYZ -> Quaternion [x, y, z, w]
function quatFromEuler(rx, ry, rz, out) {
  const cx = Math.cos(rx * 0.5), sx = Math.sin(rx * 0.5);
  const cy = Math.cos(ry * 0.5), sy = Math.sin(ry * 0.5);
  const cz = Math.cos(rz * 0.5), sz = Math.sin(rz * 0.5);
  out[0] = sx * cy * cz + cx * sy * sz;
  out[1] = cx * sy * cz - sx * cy * sz;
  out[2] = cx * cy * sz + sx * sy * cz;
  out[3] = cx * cy * cz - sx * sy * sz;
  return out;
}

function quatMul(a, b, out) {
  const ax = a[0], ay = a[1], az = a[2], aw = a[3];
  const bx = b[0], by = b[1], bz = b[2], bw = b[3];
  out[0] = ax * bw + aw * bx + ay * bz - az * by;
  out[1] = ay * bw + aw * by + az * bx - ax * bz;
  out[2] = az * bw + aw * bz + ax * by - ay * bx;
  out[3] = aw * bw - ax * bx - ay * by - az * bz;
  return out;
}

// Shortest-arc Quaternion Slerp (smoothly interpolates bone rotations across stances with ZERO snapping!)
function quatSlerp(a, b, t, out) {
  let ax = a[0], ay = a[1], az = a[2], aw = a[3];
  let bx = b[0], by = b[1], bz = b[2], bw = b[3];
  let dot = ax * bx + ay * by + az * bz + aw * bw;
  if (dot < 0) {
    dot = -dot;
    bx = -bx; by = -by; bz = -bz; bw = -bw;
  }
  let s0, s1;
  if (dot > 0.9994) {
    s0 = 1.0 - t;
    s1 = t;
  } else {
    const omega = Math.acos(Math.min(1.0, dot));
    const invSin = 1.0 / Math.sin(omega);
    s0 = Math.sin((1.0 - t) * omega) * invSin;
    s1 = Math.sin(t * omega) * invSin;
  }
  let ox = s0 * ax + s1 * bx;
  let oy = s0 * ay + s1 * by;
  let oz = s0 * az + s1 * bz;
  let ow = s0 * aw + s1 * bw;
  const invLen = 1.0 / (Math.hypot(ox, oy, oz, ow) || 1.0);
  out[0] = ox * invLen;
  out[1] = oy * invLen;
  out[2] = oz * invLen;
  out[3] = ow * invLen;
  return out;
}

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

const VRM_SHADOW_VS = `#version 300 es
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

const VRM_SHADOW_FS = `#version 300 es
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

const VRM_OUTLINE_VS = `#version 300 es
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

const VRM_OUTLINE_FS = `#version 300 es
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

const VRM_MAIN_VS = `#version 300 es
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

const VRM_MAIN_FS = `#version 300 es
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
const VRM_GHOST_FS = `#version 300 es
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

function compileSh(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`VRM shader error: ${gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}
function linkProg(gl, vs, fs) {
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
const COMP_ARRAY = {
  5120: Int8Array, 5121: Uint8Array, 5122: Int16Array,
  5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array,
};
const COMP_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function decodeAccessor(json, binBuf, accIdx, forceFloat = false) {
  const acc = json.accessors[accIdx];
  const nComps = TYPE_COMPS[acc.type];
  const count = acc.count;
  const total = count * nComps;
  const Ctor = forceFloat ? Float32Array : COMP_ARRAY[acc.componentType];
  const out = new Ctor(total);

  if (acc.bufferView !== undefined) {
    const bv = json.bufferViews[acc.bufferView];
    const baseOff = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const elemBytes = COMP_BYTES[acc.componentType];
    const tightStride = elemBytes * nComps;
    const stride = bv.byteStride || tightStride;
    const SrcCtor = COMP_ARRAY[acc.componentType];
    const normDiv = acc.normalized
      ? (acc.componentType === 5121 ? 255 : acc.componentType === 5123 ? 65535 : acc.componentType === 5120 ? 127 : 32767)
      : 1;

    if (stride === tightStride && !acc.normalized && (Ctor === SrcCtor)) {
      out.set(new SrcCtor(binBuf, baseOff, total));
    } else {
      const dv = new DataView(binBuf);
      for (let i = 0; i < count; i++) {
        const ro = baseOff + i * stride;
        for (let k = 0; k < nComps; k++) {
          const o = ro + k * elemBytes;
          let v = 0;
          if (acc.componentType === 5126) v = dv.getFloat32(o, true);
          else if (acc.componentType === 5123) v = dv.getUint16(o, true);
          else if (acc.componentType === 5121) v = dv.getUint8(o);
          else if (acc.componentType === 5125) v = dv.getUint32(o, true);
          else if (acc.componentType === 5122) v = dv.getInt16(o, true);
          else if (acc.componentType === 5120) v = dv.getInt8(o);
          out[i * nComps + k] = normDiv > 1 ? v / normDiv : v;
        }
      }
    }
  }

  // Apply glTF sparse override if present (common for VRM facial morph targets!)
  if (acc.sparse) {
    const sp = acc.sparse;
    const ibv = json.bufferViews[sp.indices.bufferView];
    const vbv = json.bufferViews[sp.values.bufferView];
    const iOff = (ibv.byteOffset || 0) + (sp.indices.byteOffset || 0);
    const vOff = (vbv.byteOffset || 0) + (sp.values.byteOffset || 0);
    const IdxCtor = COMP_ARRAY[sp.indices.componentType];
    const ValCtor = COMP_ARRAY[acc.componentType];
    const idxs = new IdxCtor(binBuf, iOff, sp.count);
    const vals = new ValCtor(binBuf, vOff, sp.count * nComps);
    for (let i = 0; i < sp.count; i++) {
      const dst = idxs[i] * nComps;
      for (let k = 0; k < nComps; k++) out[dst + k] = vals[i * nComps + k];
    }
  }
  return out;
}

// ---- Runtime Xianxia Palette Restyling (Built-In CC0 Defaults Only; Custom VRMs Untouched!) ----
function restyleTextureCanvas(bmp, matName, preset) {
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  const g = c.getContext("2d");
  g.drawImage(bmp, 0, 0);
  if (!preset) return c;

  const nm = (matName || "").toLowerCase();
  const isCloth = nm.includes("tops") || nm.includes("bottom") || nm.includes("cloth") || nm.includes("shoe") || nm.includes("accessory");
  const isHair = nm.includes("hair");
  const isIris = nm.includes("eyeiris");
  const isFace = nm.includes("face_00_skin") || nm.includes("body_00_skin");
  if (!isCloth && !isHair && !isIris && !isFace) return c;

  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const len = d.length;

  if (preset === "han_li") {
    // Han Li (韓立 · 黃楓谷青衫): Smooth deep Yellow Maple Valley Azure-Jade silk tunic, ink-jade trousers & boots,
    // lustrous ink-black hair & resolute obsidian-amber cultivator eyes (100% smooth, ZERO threshold blotches!).
    if (nm.includes("tops")) {
      for (let i = 0; i < len; i += 4) {
        const a = d[i + 3];
        if (a < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
        // Smooth rich azure-jade silk curve preserving every hand-painted crease & fold!
        const t = Math.pow(Math.max(0.02, lum), 1.05);
        d[i] = Math.min(255, Math.round((0.04 + t * 0.17) * 255));
        d[i + 1] = Math.min(255, Math.round((0.14 + t * 0.36) * 255));
        d[i + 2] = Math.min(255, Math.round((0.15 + t * 0.34) * 255));
      }
      g.putImageData(img, 0, 0);
      return c;
    } else if (nm.includes("bottom") || nm.includes("shoe")) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.round((0.03 + lum * 0.12) * 255);
        d[i + 1] = Math.round((0.06 + lum * 0.18) * 255);
        d[i + 2] = Math.round((0.08 + lum * 0.21) * 255);
      }
    } else if (isHair) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        d[i] = Math.round(d[i] * 0.58);
        d[i + 1] = Math.round(d[i + 1] * 0.64);
        d[i + 2] = Math.round(Math.min(255, d[i + 2] * 0.74));
      }
    } else if (isIris) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
        if (b > r + 0.08) {
          d[i] = Math.min(255, Math.round((0.18 + lum * 0.72) * 255));
          d[i + 1] = Math.min(255, Math.round((0.14 + lum * 0.56) * 255));
          d[i + 2] = Math.min(255, Math.round((0.08 + lum * 0.34) * 255));
        }
      }
    }
  } else if (preset === "rival") {
    // Rival Sword-Saint (天南論劍對手 · 赤玄雲袍): Imperial obsidian-crimson silk tunic, indigo trousers,
    // silver-slate cultivator hair & blazing violet-gold eyes — crisp visual contrast against Han Li's azure-jade!
    if (nm.includes("tops")) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        const t = Math.pow(Math.max(0.02, lum), 1.05);
        d[i] = Math.min(255, Math.round((0.14 + t * 0.44) * 255));
        d[i + 1] = Math.min(255, Math.round((0.04 + t * 0.14) * 255));
        d[i + 2] = Math.min(255, Math.round((0.08 + t * 0.22) * 255));
      }
      g.putImageData(img, 0, 0);
      return c;
    } else if (nm.includes("bottom") || nm.includes("shoe")) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.round((0.05 + lum * 0.14) * 255);
        d[i + 1] = Math.round((0.04 + lum * 0.10) * 255);
        d[i + 2] = Math.round((0.09 + lum * 0.20) * 255);
      }
    } else if (isHair) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        d[i] = Math.min(255, Math.round(d[i] * 0.78 + 34));
        d[i + 1] = Math.min(255, Math.round(d[i + 1] * 0.80 + 36));
        d[i + 2] = Math.min(255, Math.round(d[i + 2] * 0.90 + 48));
      }
    } else if (isIris) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.36 + lum * 0.60) * 255));
        d[i + 1] = Math.min(255, Math.round((0.12 + lum * 0.36) * 255));
        d[i + 2] = Math.min(255, Math.round((0.40 + lum * 0.55) * 255));
      }
    }
  } else if (preset === "nangong") {
    // 南宮婉 (Nangong Wan · Masked Moon Sect): Radiant lotus-white & rose-crimson silk robes,
    // silky dark ink-chestnut hair, warm porcelain skin, and luminous warm amber-jade eyes!
    if (isCloth) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
        if (lum > 0.56) {
          // Lotus-ivory silk with soft warm rose sheen
          d[i] = Math.min(255, Math.round((0.86 + (lum - 0.56) * 0.30) * 255));
          d[i + 1] = Math.min(255, Math.round((0.76 + (lum - 0.56) * 0.36) * 255));
          d[i + 2] = Math.min(255, Math.round((0.78 + (lum - 0.56) * 0.34) * 255));
        } else {
          // Masked-Moon royal crimson-rose sash & trim
          const t = lum / 0.56;
          d[i] = Math.min(255, Math.round((0.36 + t * 0.54) * 255));
          d[i + 1] = Math.min(255, Math.round((0.10 + t * 0.28) * 255));
          d[i + 2] = Math.min(255, Math.round((0.18 + t * 0.32) * 255));
        }
      }
    } else if (isHair) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.08 + lum * 0.26) * 255));
        d[i + 1] = Math.min(255, Math.round((0.06 + lum * 0.20) * 255));
        d[i + 2] = Math.min(255, Math.round((0.09 + lum * 0.24) * 255));
      }
    } else if (isIris) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.34 + lum * 0.58) * 255));
        d[i + 1] = Math.min(255, Math.round((0.20 + lum * 0.44) * 255));
        d[i + 2] = Math.min(255, Math.round((0.12 + lum * 0.28) * 255));
      }
    }
  } else if (preset === "elder") {
    // 黃楓坊市執事 (Yellow Maple Pavilion Elder): Wise slate-indigo & imperial gold robes, silver-grey hair!
    if (nm.includes("tops")) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        const t = Math.pow(Math.max(0.02, lum), 1.05);
        d[i] = Math.min(255, Math.round((0.16 + t * 0.36) * 255));
        d[i + 1] = Math.min(255, Math.round((0.18 + t * 0.36) * 255));
        d[i + 2] = Math.min(255, Math.round((0.26 + t * 0.38) * 255));
      }
      g.putImageData(img, 0, 0);
      return c;
    } else if (nm.includes("bottom") || nm.includes("shoe")) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.round((0.08 + lum * 0.16) * 255);
        d[i + 1] = Math.round((0.08 + lum * 0.16) * 255);
        d[i + 2] = Math.round((0.12 + lum * 0.22) * 255);
      }
    } else if (isHair) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.52 + lum * 0.38) * 255));
        d[i + 1] = Math.min(255, Math.round((0.54 + lum * 0.38) * 255));
        d[i + 2] = Math.min(255, Math.round((0.58 + lum * 0.38) * 255));
      }
    }
  } else if (preset === "blood_cult") {
    // Blood-Cult Sorcerer (血禁妖修 · Vita base): Obsidian-Crimson Robes, Blazing Red Eyes, Cinnabar Cheek Runes!
    if (isCloth) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
        const accent = Math.max(0, Math.min(1, (Math.max(gr, b) - r - 0.06) * 4.5));
        const dr = (0.08 + lum * 0.34) * (1 - accent) + (0.72 + lum * 0.28) * accent;
        const dg = (0.03 + lum * 0.08) * (1 - accent) + (0.14 + lum * 0.24) * accent;
        const db = (0.05 + lum * 0.10) * (1 - accent) + (0.08 + lum * 0.10) * accent;
        d[i] = Math.min(255, Math.round(dr * 255));
        d[i + 1] = Math.min(255, Math.round(dg * 255));
        d[i + 2] = Math.min(255, Math.round(db * 255));
      }
    } else if (isIris) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.28 + lum * 0.72) * 255));
        d[i + 1] = Math.min(255, Math.round(Math.pow(lum, 1.6) * 0.45 * 255));
        d[i + 2] = Math.min(255, Math.round(Math.pow(lum, 2.2) * 0.18 * 255));
      }
    } else if (isFace) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        if (gr > r + 0.08 || b > r + 0.08) {
          const m = Math.max(gr, b);
          d[i] = Math.min(255, Math.round((0.58 + m * 0.40) * 255));
          d[i + 1] = Math.round(m * 0.14 * 255);
          d[i + 2] = Math.round(m * 0.14 * 255);
        } else {
          d[i] = Math.round(d[i] * 0.94);
          d[i + 1] = Math.round(d[i + 1] * 0.90);
          d[i + 2] = Math.round(d[i + 2] * 0.92);
        }
      }
    } else if (isHair) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        if (gr > r + 0.10 || b > r + 0.12) {
          const m = Math.max(gr, b);
          d[i] = Math.min(255, Math.round((0.62 + m * 0.36) * 255));
          d[i + 1] = Math.round(m * 0.18 * 255);
          d[i + 2] = Math.round(m * 0.14 * 255);
        }
      }
    }
  } else if (preset === "wraith") {
    // Drowned-Bride Wraith (幽魂水魅 · Shino base): Moonlit Porcelain Skin, Spectral Cyan Eyes, Ethereal Mist-Silk Robe!
    if (isCloth) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        // Blend pale & dark fabrics into a cohesive abyssal-teal & moonlit-mist spectral silk garment
        const hi = Math.max(0, Math.min(1, (lum - 0.50) / 0.36));
        const s = hi * hi * (3 - 2 * hi);
        const dr = (0.04 + lum * 0.16) * (1 - s) + (0.42 + lum * 0.24) * s;
        const dg = (0.14 + lum * 0.34) * (1 - s) + (0.64 + lum * 0.24) * s;
        const db = (0.20 + lum * 0.42) * (1 - s) + (0.72 + lum * 0.22) * s;
        d[i] = Math.min(255, Math.round(dr * 255));
        d[i + 1] = Math.min(255, Math.round(dg * 255));
        d[i + 2] = Math.min(255, Math.round(db * 255));
      }
    } else if (isIris) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.10 + lum * 0.40) * 255));
        d[i + 1] = Math.min(255, Math.round((0.36 + lum * 0.64) * 255));
        d[i + 2] = Math.min(255, Math.round((0.38 + lum * 0.62) * 255));
      }
    } else if (isFace) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        d[i] = Math.round(d[i] * 0.90);
        d[i + 1] = Math.min(255, Math.round(d[i + 1] * 0.96));
        d[i + 2] = Math.min(255, Math.round(d[i + 2] * 1.03));
      }
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function classifyMaterial(name, alphaMode) {
  const n = (name || "").toLowerCase();
  if (n.includes("eyehighlight")) return { matType: 4, sortOrder: 60, outline: false };
  if (n.includes("faceeyelash")) return { matType: 3, sortOrder: 50, outline: false };
  if (n.includes("faceeyeline")) return { matType: 3, sortOrder: 45, outline: false };
  if (n.includes("facebrow")) return { matType: 3, sortOrder: 55, outline: false };
  if (n.includes("eyeextra")) return { matType: 3, sortOrder: 42, outline: false };
  if (n.includes("eyeiris") || n.includes("eyewhite") || n.includes("facemouth")) {
    return { matType: 3, sortOrder: 10, outline: false };
  }
  if (n.includes("hairback")) return { matType: 2, sortOrder: 30, outline: false };
  if (n.includes("hair")) return { matType: 2, sortOrder: 15, outline: true };
  if (n.includes("face") || n.includes("skin")) return { matType: 1, sortOrder: 5, outline: true };
  return { matType: 0, sortOrder: alphaMode === 2 ? 35 : 0, outline: alphaMode !== 2 };
}

// Auto-map common humanoid bone names for non-VRM rigged GLBs as fallback
function autoMapHumanoidBones(nodes) {
  const map = {};
  const rules = [
    ["hips", /(^|[_:\s])(hips|pelvis|mixamorig:?hips)$/i],
    ["spine", /(^|[_:\s])(spine|spine0?1|mixamorig:?spine)$/i],
    ["chest", /(^|[_:\s])(chest|spine1|spine0?2|mixamorig:?spine1)$/i],
    ["upperChest", /(^|[_:\s])(upperchest|spine2|spine0?3|mixamorig:?spine2)$/i],
    ["neck", /(^|[_:\s])(neck|mixamorig:?neck)$/i],
    ["head", /(^|[_:\s])(head|mixamorig:?head)$/i],
    ["leftShoulder", /(l|left)[_.\s:-]*(shoulder|clavicle)/i],
    ["rightShoulder", /(r|right)[_.\s:-]*(shoulder|clavicle)/i],
    ["leftUpperArm", /(l|left)[_.\s:-]*(upperarm|arm|upper_arm)$/i],
    ["rightUpperArm", /(r|right)[_.\s:-]*(upperarm|arm|upper_arm)$/i],
    ["leftLowerArm", /(l|left)[_.\s:-]*(lowerarm|forearm|lower_arm)$/i],
    ["rightLowerArm", /(r|right)[_.\s:-]*(lowerarm|forearm|lower_arm)$/i],
    ["leftHand", /(l|left)[_.\s:-]*(hand|wrist)$/i],
    ["rightHand", /(r|right)[_.\s:-]*(hand|wrist)$/i],
    ["leftUpperLeg", /(l|left)[_.\s:-]*(upperleg|upleg|thigh|upper_leg)$/i],
    ["rightUpperLeg", /(r|right)[_.\s:-]*(upperleg|upleg|thigh|upper_leg)$/i],
    ["leftLowerLeg", /(l|left)[_.\s:-]*(lowerleg|leg|shin|calf|lower_leg)$/i],
    ["rightLowerLeg", /(r|right)[_.\s:-]*(lowerleg|leg|shin|calf|lower_leg)$/i],
    ["leftFoot", /(l|left)[_.\s:-]*(foot|ankle)$/i],
    ["rightFoot", /(r|right)[_.\s:-]*(foot|ankle)$/i],
  ];
  for (let i = 0; i < nodes.length; i++) {
    const nm = nodes[i].name || "";
    for (const [key, rx] of rules) {
      if (map[key] === undefined && rx.test(nm)) map[key] = i;
    }
  }
  return map;
}

export class VrmCharacterEngine {
  constructor(gl) {
    this.gl = gl;
    this.shadowProg = linkProg(gl, VRM_SHADOW_VS, VRM_SHADOW_FS);
    this.outlineProg = linkProg(gl, VRM_OUTLINE_VS, VRM_OUTLINE_FS);
    this.mainProg = linkProg(gl, VRM_MAIN_VS, VRM_MAIN_FS);
    this.ghostProg = linkProg(gl, VRM_MAIN_VS, VRM_GHOST_FS);

    const loc = (p, names) => Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)]));
    this.shU = loc(this.shadowProg, ["uLightVP", "uModel", "uSkinned", "uBoneTex", "uBaseTex", "uAlphaCutoff"]);
    this.olU = loc(this.outlineProg, [
      "uViewProj", "uModel", "uCamPos", "uSkinned", "uBoneTex", "uOutlineWidth",
      "uBaseTex", "uBaseColor", "uFogColor", "uFogDensity", "uAlphaCutoff", "uMatType",
    ]);
    this.mnU = loc(this.mainProg, [
      "uViewProj", "uLightVP", "uModel", "uSkinned", "uBoneTex",
      "uCamPos", "uSunDir", "uSunColor", "uSkyZenith", "uSkyHorizon", "uFogColor", "uFogDensity", "uTime",
      "uShadowMap", "uBaseTex", "uShadeTex", "uSilkNormal", "uSilkWeave", "uHasSilk",
      "uBaseColor", "uShadeColor", "uEmissive",
      "uAlphaCutoff", "uAlphaMode", "uMatType", "uHitFlash", "uLightCount", "uLightPosRad", "uLightColInt",
    ]);
    this.ghU = loc(this.ghostProg, [
      "uViewProj", "uLightVP", "uModel", "uSkinned", "uBoneTex",
      "uCamPos", "uBaseTex", "uAlphaCutoff", "uAlphaMode", "uGhostColor", "uGhostAlpha", "uTime",
    ]);

    // Reusable RGBA32F bone texture for Wind-Thunder Blink Afterimage clones (zero per-frame alloc!)
    this._ghostBoneTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this._ghostBoneTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 4, MAX_JOINTS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // 1x1 white fallback texture
    this.whiteTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.whiteTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    // Active loaded slots: han_li, rival (P2P peer), blood_cult, wraith, nangong (NPC), elder (NPC)
    this.slots = { han_li: null, rival: null, blood_cult: null, wraith: null, nangong: null, elder: null };
    this.accessoryEnabled = { han_li: true, rival: true, blood_cult: true, wraith: true, nangong: true, elder: true };
    this.customMeta = { han_li: null, rival: null, blood_cult: null, wraith: null, nangong: null, elder: null };

    // Scratch math buffers (zero per-frame GC!)
    this._qTmp1 = new Float32Array(4);
    this._qTmp2 = new Float32Array(4);
    this._mTmp1 = new Float32Array(16);
    this._mTmp2 = new Float32Array(16);
    this._mWorldRoot = new Float32Array(16);
    this._mAcc = new Float32Array(16);
    this._mOff = new Float32Array(16);
  }

  async loadSlotFromUrl(slot, url, restylePreset = null) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Failed to fetch ${url} (${resp.status})`);
    const buf = await resp.arrayBuffer();
    return this.loadSlotFromBuffer(slot, buf, restylePreset, url.split("/").pop(), false);
  }

  async loadSlotFromBuffer(slot, arrayBuffer, restylePreset = null, label = "Custom.vrm", isCustom = true) {
    const model = await this._parseVrm(arrayBuffer, restylePreset);
    // Clean up old GPU resources if replacing
    if (this.slots[slot]) this._disposeModel(this.slots[slot]);
    this.slots[slot] = model;
    this.customMeta[slot] = { label, isCustom, title: model.title || label };
    return model;
  }

  _disposeModel(m) {
    const gl = this.gl;
    for (const tex of m.textures) if (tex && tex !== this.whiteTex) gl.deleteTexture(tex);
    for (const sk of m.skins) if (sk.boneTex) gl.deleteTexture(sk.boneTex);
    for (const pr of m.primitives) {
      if (pr.vao) gl.deleteVertexArray(pr.vao);
      for (const b of pr.buffers) gl.deleteBuffer(b);
    }
  }

  async _parseVrm(arrayBuffer, restylePreset) {
    const dv = new DataView(arrayBuffer);
    if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("Not a valid binary .vrm / .glb file");
    const jLen = dv.getUint32(12, true);
    const json = JSON.parse(new TextDecoder("utf-8").decode(new Uint8Array(arrayBuffer, 20, jLen)));
    const binOff = 20 + jLen + 8;
    const binLen = dv.getUint32(20 + jLen, true);
    const binBuf = arrayBuffer.slice(binOff, binOff + binLen);

    const vrm0 = json.extensions?.VRM || null;
    const vrm1 = json.extensions?.VRMC_vrm || null;
    const isVrm0 = Boolean(vrm0 && !vrm1);
    const title = vrm0?.meta?.title || vrm1?.meta?.name || "Anime Avatar";

    // 1. Decode all embedded images to ImageBitmap
    const rawBitmaps = [];
    for (const imgDef of json.images || []) {
      if (imgDef.bufferView === undefined) { rawBitmaps.push(null); continue; }
      const bv = json.bufferViews[imgDef.bufferView];
      const slice = new Uint8Array(binBuf, bv.byteOffset || 0, bv.byteLength);
      const blob = new Blob([slice], { type: imgDef.mimeType || "image/png" });
      try {
        rawBitmaps.push(await createImageBitmap(blob));
      } catch {
        // Fallback for older mobile WebViews lacking createImageBitmap(Blob)
        try {
          const url = URL.createObjectURL(blob);
          const img = await new Promise((res, rej) => {
            const el = new Image();
            el.onload = () => res(el);
            el.onerror = rej;
            el.src = url;
          });
          URL.revokeObjectURL(url);
          rawBitmaps.push(img);
        } catch {
          rawBitmaps.push(null);
        }
      }
    }

    // 2. Build materials & upload restyled (or untouched custom) WebGL2 textures
    const gl = this.gl;
    const textures = [];
    const uploadTex = (src, matName, isBase) => {
      if (!src) return this.whiteTex;
      const canvas = isBase && restylePreset ? restyleTextureCanvas(src, matName, restylePreset) : src;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4));
      textures.push(tex);
      return tex;
    };

    const mtoonProps = vrm0?.materialProperties || [];
    const materials = (json.materials || []).map((gm, idx) => {
      const mp = mtoonProps[idx] || {};
      const mtoon1 = gm.extensions?.VRMC_materials_mtoon || null;
      const pbr = gm.pbrMetallicRoughness || {};
      const texIdx = pbr.baseColorTexture?.index ?? mp.textureProperties?._MainTex ?? -1;
      const shTexIdx = mp.textureProperties?._ShadeTexture ?? mtoon1?.shadeMultiplyTexture?.index ?? texIdx;
      const imgIdx = texIdx >= 0 ? json.textures?.[texIdx]?.source : -1;
      const shImgIdx = shTexIdx >= 0 ? json.textures?.[shTexIdx]?.source : imgIdx;
      const baseTex = uploadTex(imgIdx >= 0 ? rawBitmaps[imgIdx] : null, gm.name, true);
      const shadeTex = shImgIdx === imgIdx ? baseTex : uploadTex(shImgIdx >= 0 ? rawBitmaps[shImgIdx] : null, gm.name, true);

      const alphaStr = gm.alphaMode || "OPAQUE";
      const alphaMode = alphaStr === "BLEND" ? 2 : (alphaStr === "MASK" ? 1 : 0);
      const cls = classifyMaterial(gm.name, alphaMode);

      // Honor VRM 0.x MToon _Color FIRST (many VRoid hair/cloth materials use a white texture tinted by _Color!)
      const baseCol = mp.vectorProperties?._Color || pbr.baseColorFactor || [1, 1, 1, 1];
      const shColRaw = mp.vectorProperties?._ShadeColor || mtoon1?.shadeColorFactor || [0.82, 0.78, 0.84];
      const shCol = [shColRaw[0], shColRaw[1], shColRaw[2]];
      if (restylePreset === "han_li" && cls.matType === 0) {
        shCol[0] = 0.68; shCol[1] = 0.80; shCol[2] = 0.84;
      } else if (restylePreset === "rival" && cls.matType === 0) {
        shCol[0] = 0.78; shCol[1] = 0.54; shCol[2] = 0.68;
      } else if (restylePreset === "blood_cult" && cls.matType === 0) {
        shCol[0] = 0.82; shCol[1] = 0.58; shCol[2] = 0.62;
      } else if (restylePreset === "wraith" && cls.matType === 0) {
        shCol[0] = 0.68; shCol[1] = 0.82; shCol[2] = 0.88;
      } else if (restylePreset === "nangong" && cls.matType === 0) {
        shCol[0] = 0.88; shCol[1] = 0.72; shCol[2] = 0.78;
      } else if (restylePreset === "elder" && cls.matType === 0) {
        shCol[0] = 0.74; shCol[1] = 0.76; shCol[2] = 0.86;
      }
      const emissive = gm.emissiveFactor ? [...gm.emissiveFactor] : [0, 0, 0];
      // Add subtle spectral/demonic glow on restyled enemy & rival eyes
      if (restylePreset === "rival" && (gm.name || "").toLowerCase().includes("eyeiris")) {
        emissive[0] = Math.max(emissive[0], 0.34); emissive[1] = Math.max(emissive[1], 0.14); emissive[2] = Math.max(emissive[2], 0.42);
      } else if (restylePreset === "blood_cult" && (gm.name || "").toLowerCase().includes("eyeiris")) {
        emissive[0] = Math.max(emissive[0], 0.55); emissive[1] = Math.max(emissive[1], 0.12);
      } else if (restylePreset === "wraith" && (gm.name || "").toLowerCase().includes("eyeiris")) {
        emissive[1] = Math.max(emissive[1], 0.45); emissive[2] = Math.max(emissive[2], 0.48);
      }

      const cullMode = mp.floatProperties?._CullMode;
      const doubleSided = gm.doubleSided || cullMode === 0 || cls.matType === 2;
      const cutoff = gm.alphaCutoff ?? mp.floatProperties?._Cutoff ?? 0.5;
      const outlineWidth = cls.matType === 1 ? 0.0011 : (cls.matType === 2 ? 0.0017 : 0.0020);

      return {
        name: gm.name || `mat_${idx}`,
        baseTex,
        shadeTex,
        baseColor: [baseCol[0], baseCol[1], baseCol[2], baseCol[3] ?? 1.0],
        shadeColor: [shCol[0], shCol[1], shCol[2]],
        emissive,
        alphaMode,
        alphaCutoff: alphaMode === 1 ? cutoff : 0.0,
        doubleSided,
        matType: cls.matType,
        sortOrder: cls.sortOrder,
        outline: cls.outline,
        outlineWidth,
      };
    });
    for (const bmp of rawBitmaps) if (bmp && bmp.close) bmp.close();

    // 3. Build Scene Graph Nodes
    const nodes = (json.nodes || []).map((gn, idx) => ({
      idx,
      name: gn.name || `node_${idx}`,
      children: gn.children ? [...gn.children] : [],
      parent: -1,
      bindT: gn.translation ? new Float32Array(gn.translation) : new Float32Array([0, 0, 0]),
      bindR: gn.rotation ? new Float32Array(gn.rotation) : new Float32Array([0, 0, 0, 1]),
      bindS: gn.scale ? new Float32Array(gn.scale) : new Float32Array([1, 1, 1]),
      animT: new Float32Array(3),
      animR: new Float32Array([0, 0, 0, 1]),
      localMat: new Float32Array(16),
      worldMat: new Float32Array(16),
      mesh: gn.mesh ?? -1,
      skin: gn.skin ?? -1,
    }));
    for (const n of nodes) {
      for (const ch of n.children) if (nodes[ch]) nodes[ch].parent = n.idx;
    }
    const rootNodes = nodes.filter((n) => n.parent === -1).map((n) => n.idx);

    // 4. Parse Skins & Allocate RGBA32F Bone Textures (supports up to 256 joints!)
    const skins = (json.skins || []).map((gs) => {
      const joints = gs.joints || [];
      const ibmFlat = gs.inverseBindMatrices !== undefined
        ? decodeAccessor(json, binBuf, gs.inverseBindMatrices, true)
        : null;
      const ibms = joints.map((_, i) => {
        const m = new Float32Array(16);
        if (ibmFlat) m.set(ibmFlat.subarray(i * 16, i * 16 + 16));
        else mat4Identity(m);
        return m;
      });
      const boneData = new Float32Array(MAX_JOINTS * 16);
      for (let i = 0; i < MAX_JOINTS; i++) {
        boneData[i * 16] = boneData[i * 16 + 5] = boneData[i * 16 + 10] = boneData[i * 16 + 15] = 1;
      }
      const boneTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, boneTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, MAX_JOINTS, 0, gl.RGBA, gl.FLOAT, boneData);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return { joints, ibms, boneData, boneTex };
    });

    // 5. Extract Facial Expression Morph Bindings (blink, angry, sorrow, joy)
    const exprBindings = { blink: [], angry: [], sorrow: [], joy: [] };
    if (vrm0?.blendShapeMaster?.blendShapeGroups) {
      for (const g of vrm0.blendShapeMaster.blendShapeGroups) {
        const nm = (g.presetName || g.name || "").toLowerCase();
        const key = nm === "blink" ? "blink" : nm === "angry" ? "angry" : nm === "sorrow" ? "sorrow" : nm === "joy" ? "joy" : null;
        if (key && g.binds) {
          for (const b of g.binds) exprBindings[key].push({ mesh: b.mesh, targetIdx: b.index, weight: (b.weight ?? 100) / 100 });
        }
      }
    } else if (vrm1?.expressions?.preset) {
      const map1 = { blink: "blink", angry: "angry", sad: "sorrow", happy: "joy" };
      for (const [k1, k0] of Object.entries(map1)) {
        const exp = vrm1.expressions.preset[k1];
        if (exp?.morphTargetBinds) {
          for (const b of exp.morphTargetBinds) {
            const meshIdx = nodes[b.node]?.mesh ?? -1;
            if (meshIdx >= 0) exprBindings[k0].push({ mesh: meshIdx, targetIdx: b.index, weight: b.weight ?? 1.0 });
          }
        }
      }
    }
    const neededTargets = new Set();
    for (const list of Object.values(exprBindings)) for (const b of list) neededTargets.add(`${b.mesh}:${b.targetIdx}`);

    // 6. Build Primitives (VAOs, Skins, Morph Deltas) & Measure Exact Standing Height
    const primitives = [];
    let minY = Infinity, maxY = -Infinity;
    for (const node of nodes) {
      if (node.mesh < 0) continue;
      const gm = json.meshes[node.mesh];
      for (const pr of gm.primitives || []) {
        const pos = decodeAccessor(json, binBuf, pr.attributes.POSITION, true);
        const vCount = pos.length / 3;
        for (let i = 1; i < pos.length; i += 3) {
          if (pos[i] < minY) minY = pos[i];
          if (pos[i] > maxY) maxY = pos[i];
        }
        const norm = pr.attributes.NORMAL !== undefined
          ? decodeAccessor(json, binBuf, pr.attributes.NORMAL, true)
          : new Float32Array(vCount * 3);
        const uv = pr.attributes.TEXCOORD_0 !== undefined
          ? decodeAccessor(json, binBuf, pr.attributes.TEXCOORD_0, true)
          : new Float32Array(vCount * 2);
        const joints = pr.attributes.JOINTS_0 !== undefined
          ? decodeAccessor(json, binBuf, pr.attributes.JOINTS_0, true)
          : new Float32Array(vCount * 4);
        const weights = pr.attributes.WEIGHTS_0 !== undefined
          ? decodeAccessor(json, binBuf, pr.attributes.WEIGHTS_0, true)
          : new Float32Array(vCount * 4);
        const idxRaw = pr.indices !== undefined ? decodeAccessor(json, binBuf, pr.indices, false) : null;
        const indices = idxRaw instanceof Uint32Array ? idxRaw : new Uint32Array(idxRaw || Array.from({ length: vCount }, (_, i) => i));

        // Pre-extract compact sparse morph deltas ONLY for the 4 active expressions!
        const morphs = {};
        if (pr.targets) {
          for (let ti = 0; ti < pr.targets.length; ti++) {
            if (!neededTargets.has(`${node.mesh}:${ti}`)) continue;
            const tAcc = pr.targets[ti].POSITION;
            if (tAcc === undefined) continue;
            const delta = decodeAccessor(json, binBuf, tAcc, true);
            const idxs = [];
            const vals = [];
            for (let vi = 0; vi < vCount; vi++) {
              const dx = delta[vi * 3], dy = delta[vi * 3 + 1], dz = delta[vi * 3 + 2];
              if (dx * dx + dy * dy + dz * dz > 1e-10) {
                idxs.push(vi);
                vals.push(dx, dy, dz);
              }
            }
            if (idxs.length > 0) morphs[ti] = { idxs: new Uint32Array(idxs), vals: new Float32Array(vals) };
          }
        }
        const hasMorphs = Object.keys(morphs).length > 0;

        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const buffers = [];
        const makeBuf = (locIdx, data, size, usage = gl.STATIC_DRAW) => {
          const b = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, data, usage);
          gl.enableVertexAttribArray(locIdx);
          gl.vertexAttribPointer(locIdx, size, gl.FLOAT, false, 0, 0);
          buffers.push(b);
          return b;
        };
        const posBuf = makeBuf(0, pos, 3, hasMorphs ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        makeBuf(1, norm, 3);
        makeBuf(2, uv, 2);
        makeBuf(3, joints, 4);
        makeBuf(4, weights, 4);

        const ibo = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        buffers.push(ibo);
        gl.bindVertexArray(null);

        const mat = materials[pr.material ?? 0] || {
          name: "default", baseTex: this.whiteTex, shadeTex: this.whiteTex,
          baseColor: [1, 1, 1, 1], shadeColor: [0.8, 0.78, 0.82], emissive: [0, 0, 0],
          alphaMode: 0, alphaCutoff: 0, doubleSided: false, matType: 0, sortOrder: 0, outline: true, outlineWidth: 0.002,
        };

        primitives.push({
          vao, buffers, posBuf,
          basePos: hasMorphs ? new Float32Array(pos) : null,
          workPos: hasMorphs ? new Float32Array(pos) : null,
          morphs,
          hasMorphs,
          meshIdx: node.mesh,
          nodeIdx: node.idx,
          skinIdx: node.skin,
          indexCount: indices.length,
          mat,
        });
      }
    }
    // Sort primitives cleanly: OPAQUE/MASK first, then BLEND overlays (HairBack -> Eyeline -> Eyelash -> Brow -> EyeHighlight)!
    primitives.sort((a, b) => (a.mat.alphaMode === 2 ? 1 : 0) - (b.mat.alphaMode === 2 ? 1 : 0) || a.mat.sortOrder - b.mat.sortOrder);

    // 7. Humanoid Bone Map (VRM 0.x, VRM 1.0, or auto-detected generic GLB)
    const bones = {};
    if (vrm0?.humanoid?.humanBones) {
      for (const hb of vrm0.humanoid.humanBones) bones[hb.bone] = hb.node;
    } else if (vrm1?.humanoid?.humanBones) {
      for (const [k, v] of Object.entries(vrm1.humanoid.humanBones)) bones[k] = v.node;
    } else {
      Object.assign(bones, autoMapHumanoidBones(nodes));
    }

    // Detect VRM arm X sign directly from bind pose (-1 for VRM 0.x facing -Z, +1 for VRM 1.0 facing +Z)
    const lArmNode = bones.leftUpperArm !== undefined ? nodes[bones.leftUpperArm] : null;
    const armSign = lArmNode && lArmNode.bindT[0] < 0 ? -1 : 1;

    // 8. SpringBone Secondary Chains (hair locks, long hair, skirts, ribbons!)
    const springChains = [];
    const collectChain = (rootIdx, stiffness, depth = 0) => {
      if (rootIdx === undefined || !nodes[rootIdx]) return;
      springChains.push({ nodeIdx: rootIdx, depth, stiffness, seed: (rootIdx * 1.73) % 6.28 });
      for (const ch of nodes[rootIdx].children) collectChain(ch, stiffness, depth + 1);
    };
    if (vrm0?.secondaryAnimation?.boneGroups) {
      for (const bg of vrm0.secondaryAnimation.boneGroups) {
        const st = bg.stiffiness ?? bg.stiffness ?? 1.0;
        for (const r of bg.bones || []) collectChain(r, st, 0);
      }
    } else if (vrm1?.springBone?.springs || json.extensions?.VRMC_springBone?.springs) {
      const sp = vrm1?.springBone?.springs || json.extensions?.VRMC_springBone?.springs;
      for (const s of sp) {
        for (let di = 0; di < (s.joints || []).length; di++) {
          const j = s.joints[di];
          springChains.push({ nodeIdx: j.node, depth: di, stiffness: j.stiffness ?? 1.0, seed: (j.node * 1.73) % 6.28 });
        }
      }
    }

    const rawH = Math.max(0.5, maxY - minY);
    // Normalize height neatly to heroic Xianxia scale (~1.82m) with feet squarely at y = 0!
    const normScale = rawH > 1.45 && rawH < 2.05 ? (1.82 / rawH) : (1.78 / rawH);
    const footOffsetY = -minY * normScale;

    return {
      title, isVrm0, armSign, normScale, footOffsetY,
      nodes, rootNodes, skins, primitives, textures,
      bones, exprBindings, springChains,
      lastExpr: { blink: -1, angry: -1, sorrow: -1, joy: -1 },
    };
  }

  // ---- Procedural VRM Humanoid Skeletal Animation + Per-Bone Quaternion Slerp Cross-Fade + SpringBone Dynamics ----
  poseModel(model, state) {
    const {
      time = 0, moveSpeed = 0, walkPhase = 0, flying = false, meditating = false,
      dashing = false, grounded = true, vy = 0, yawVel = 0,
      casting = 0, arrayActive = false, hitFlash = 0, archetype = "han_li", phaseOffset = 0,
      attackProgress = 0, isBoss = false,
      castSkill = 0, castProgress = 0, attackSeq = 0,
      comboStep = 0, heavyCharge = 0, isTitle = false,
    } = state;

    const { nodes, rootNodes, skins, bones, springChains, armSign } = model;
    // Reset every node to bind pose
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.animT.set(n.bindT);
      n.animR.set(n.bindR);
    }

    // Helper: apply local Euler delta rotation on a humanoid bone
    // Convention verified for VRM 0.x (armSign = -1, faces -Z) & VRM 1.0 (armSign = +1, faces +Z):
    //   fwdPitch > 0 swings limb FORWARD (toward facing direction)
    //   armDown  > 0 lowers arm from T-pose down toward hip
    //   yawIn    > 0 twists limb inward toward body centerline
    const sFwd = -armSign; // +1 for VRM 0.x (Rx+ moves -Y toward -Z), -1 for VRM 1.0
    const rotBone = (name, rx, ry, rz) => {
      const idx = bones[name];
      if (idx === undefined) return;
      const n = nodes[idx];
      quatFromEuler(rx, ry, rz, this._qTmp1);
      quatMul(n.animR, this._qTmp1, this._qTmp2);
      n.animR.set(this._qTmp2);
    };
    const moveBoneY = (name, dy, dz = 0) => {
      const idx = bones[name];
      if (idx === undefined) return;
      nodes[idx].animT[1] += dy;
      nodes[idx].animT[2] += dz * (-sFwd);
    };

    const t = time + phaseOffset;
    const breath = Math.sin(t * 2.1);
    const sp = Math.min(1.0, moveSpeed);
    const ss = (a, b, x) => {
      const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return u * u * (3 - 2 * u);
    };
    const atkWind = attackProgress > 0.001 ? ss(0.0, 0.34, attackProgress) * (1 - ss(0.34, 0.46, attackProgress)) : 0;
    const atkStrike = attackProgress > 0.001 ? ss(0.32, 0.44, attackProgress) * (1 - ss(0.56, 1.0, attackProgress)) : 0;
    const castEnv = castSkill > 0
      ? ss(0.0, castSkill === 1 ? 0.20 : 0.16, castProgress) * (1 - ss(castSkill === 1 ? 0.56 : 0.72, 1.0, castProgress))
      : 0;
    const isGrandCast = castSkill >= 2 && castEnv > 0.05;

    // Helper: gently curl fingers toward palm (or hold 2-finger Xianxia sword mudra 劍訣!)
    const curlFingers = (side, amt, mudra = false) => {
      const sign = side === "left" ? sFwd : -sFwd;
      const fingers = ["Index", "Middle", "Ring", "Little"];
      for (let fi = 0; fi < fingers.length; fi++) {
        const c = mudra && fi < 2 ? 0.04 : (amt * (0.88 + fi * 0.09));
        rotBone(`${side}${fingers[fi]}Proximal`, 0, 0, sign * c);
        rotBone(`${side}${fingers[fi]}Intermediate`, 0, 0, sign * c * 0.95);
        rotBone(`${side}${fingers[fi]}Distal`, 0, 0, sign * c * 0.65);
      }
      rotBone(`${side}ThumbProximal`, 0, -sign * amt * 0.35, sign * amt * 0.28);
    };

    // 1. Choose Pose by Archetype & Live Blood WASM Gameplay State!
    // Verified right-hand-rule axes (quatFromEuler = Rx * Ry * Rz; VRM 0.x: sFwd = +1, facing -Z):
    //   Upper-body (+Y):  Rx(-sFwd * tilt) leans FORWARD
    //   Legs (-Y):        Rx(+sFwd * swing) swings FORWARD; knee Rx(-sFwd * bend) bends BACK
    //   Upper Arms:       Rz(±sFwd * down) lowers arm to side FIRST, then Rx(+sFwd * fwd) swings lowered arm FORWARD!
    //   Elbows:           rightLowerArm Ry(+sFwd * elbow), leftLowerArm Ry(-sFwd * elbow) flex forearm FORWARD!
    if (archetype === "blood_cult") {
      // Blood-Cult Sorcerer (grounded menacing walk + ritual Soul Banner hoist & Blood Flame hurl!)
      // Abyss Sovereign Boss (isBoss=true) glides ominously with commanding banner slam & 7-way barrage!
      const sw = Math.sin(walkPhase);
      const cw = Math.cos(walkPhase);
      const atkMix = Math.min(1, atkWind + atkStrike);
      if (!isBoss) {
        const bounce = Math.abs(sw) * 0.042 * sp;
        moveBoneY("hips", bounce + breath * 0.007 * (1 - sp), atkStrike * 0.08 - atkWind * 0.05);
        rotBone("hips", 0, sw * 0.11 * sp - atkWind * 0.14 + atkStrike * 0.24, 0);
        const lHip = sw * 0.58 * sp;
        const rHip = -sw * 0.58 * sp;
        const lKnee = -Math.max(0, -cw * 0.80 + 0.24) * sp - 0.04 * (1 - sp);
        const rKnee = -Math.max(0, cw * 0.80 + 0.24) * sp - 0.04 * (1 - sp);
        rotBone("leftUpperLeg", sFwd * lHip, 0, -sFwd * 0.04 * (1 - sp));
        rotBone("rightUpperLeg", sFwd * rHip, 0, sFwd * 0.04 * (1 - sp));
        rotBone("leftLowerLeg", sFwd * lKnee, 0, 0);
        rotBone("rightLowerLeg", sFwd * rKnee, 0, 0);
      } else {
        moveBoneY("hips", Math.sin(t * 2.4) * 0.045 + atkWind * 0.07, atkStrike * 0.10 - atkWind * 0.05);
        rotBone("hips", 0, sw * 0.08 * sp - atkWind * 0.14 + atkStrike * 0.24, 0);
        rotBone("leftUpperLeg", sFwd * (-0.10 + sw * 0.24 * sp), 0, sFwd * 0.04);
        rotBone("rightUpperLeg", sFwd * (0.08 - sw * 0.24 * sp), 0, -sFwd * 0.04);
        rotBone("leftLowerLeg", sFwd * (-0.22 - 0.14 * sp), 0, 0);
        rotBone("rightLowerLeg", sFwd * (-0.16 - 0.14 * sp), 0, 0);
      }
      rotBone("spine", -sFwd * (0.04 + 0.12 * sp + breath * 0.02 - atkWind * 0.12 + atkStrike * 0.20), -sw * 0.09 * sp - atkWind * 0.16 + atkStrike * 0.26, 0);
      rotBone("chest", -sFwd * (0.04 + 0.05 * sp - atkWind * 0.06 + atkStrike * 0.12), -atkWind * 0.10 + atkStrike * 0.16, 0);
      rotBone("head", sFwd * (-0.02 + 0.06 * sp + atkWind * 0.10 + atkStrike * 0.12), Math.sin(t * 0.8) * 0.06 * (1 - atkMix), 0);
      // Right arm: keeps Soul Banner cleanly upright at her side during walk & wind-up -> plants forward on release!
      const rArmDown = 1.24 - atkStrike * 0.06;
      const rArmFwd = 0.24 - 0.20 * sw * sp - atkWind * 0.08 + atkStrike * 0.34;
      rotBone("rightUpperArm", sFwd * rArmFwd, -sFwd * 0.14, -sFwd * rArmDown);
      rotBone("rightLowerArm", 0, sFwd * (0.74 + atkWind * 0.12 - atkStrike * 0.14), 0);
      curlFingers("right", 0.92, false);
      // Left arm: cradles Blood Flame -> draws back to chest charging -> thrusts straight forward hurling crimson orb!
      const lArmDown = 1.24 - atkWind * 0.06 - atkStrike * 0.14;
      const lArmFwd = 0.54 + 0.26 * sw * sp - atkWind * 0.34 + atkStrike * 0.86;
      const lElbow = 0.82 + atkWind * 0.44 - atkStrike * 0.66;
      rotBone("leftUpperArm", sFwd * lArmFwd, sFwd * (0.24 - atkStrike * 0.18), sFwd * lArmDown);
      rotBone("leftLowerArm", 0, -sFwd * lElbow, 0);
      rotBone("leftHand", 0, 0, -sFwd * (0.24 - atkStrike * 0.26));
      curlFingers("left", Math.max(0.05, 0.32 + atkWind * 0.45 - atkStrike * 0.28), false);
    } else if (archetype === "wraith") {
      // Drowned-Bride Wraith & Frost Sovereign: haunted gliding stride -> arched twin-claw wind-up -> fierce slash/burst!
      const sw = Math.sin(walkPhase);
      const cw = Math.cos(walkPhase);
      const atkMix = Math.min(1, atkWind + atkStrike);
      moveBoneY("hips", Math.sin(t * 2.1) * 0.045 + Math.abs(sw) * 0.025 * sp + atkWind * 0.08, -atkWind * 0.08 + atkStrike * 0.14);
      rotBone("hips", -sFwd * (0.04 * sp - atkWind * 0.10 + atkStrike * 0.08), sw * 0.09 * sp, Math.sin(t * 1.4) * 0.03);
      rotBone("spine", -sFwd * (0.05 + 0.16 * sp + breath * 0.02 - atkWind * 0.22 + atkStrike * 0.18), -sw * 0.08 * sp, Math.sin(t * 1.3) * 0.03);
      rotBone("chest", -sFwd * (0.04 + 0.07 * sp - atkWind * 0.14 + atkStrike * 0.10), 0, 0);
      // Eyes stay locked hauntingly on Han Li throughout the forward lunge!
      rotBone("head", sFwd * (-0.06 + 0.10 * sp + atkWind * 0.18 + atkStrike * 0.24), Math.sin(t * 0.9) * 0.05 * (1 - atkMix), 0.08 * (1 - atkStrike));
      // Arms: haunted drifting sway -> raised wide claws on wind-up -> forward crossed twin-claw rip (or Frost Boss wide release!)
      const lArmDown = 1.26 - atkWind * 0.68 - atkStrike * 0.10;
      const rArmDown = 1.26 - atkWind * 0.68 - atkStrike * 0.10;
      const lArmFwd = 0.34 + 0.28 * sw * sp + atkWind * 0.36 + atkStrike * 0.92;
      const rArmFwd = 0.30 - 0.28 * sw * sp + atkWind * 0.36 + atkStrike * 0.92;
      const clawIn = isBoss ? (-0.24 * atkStrike) : (0.34 * atkStrike);
      rotBone("leftUpperArm", sFwd * lArmFwd, sFwd * (0.14 - atkWind * 0.24 + clawIn), sFwd * lArmDown);
      rotBone("leftLowerArm", 0, -sFwd * (0.54 + atkWind * 0.40 - atkStrike * 0.18), 0);
      rotBone("leftHand", 0, 0, sFwd * (0.34 - atkWind * 0.22 - atkStrike * 0.28));
      curlFingers("left", Math.max(0.08, 0.26 + atkWind * 0.58 + (isBoss ? -0.18 * atkStrike : 0.46 * atkStrike)), false);
      rotBone("rightUpperArm", sFwd * rArmFwd, -sFwd * (0.14 - atkWind * 0.24 + clawIn), -sFwd * rArmDown);
      rotBone("rightLowerArm", 0, sFwd * (0.50 + atkWind * 0.40 - atkStrike * 0.18), 0);
      rotBone("rightHand", 0, 0, -sFwd * (0.34 - atkWind * 0.22 - atkStrike * 0.28));
      curlFingers("right", Math.max(0.08, 0.26 + atkWind * 0.58 + (isBoss ? -0.18 * atkStrike : 0.46 * atkStrike)), false);
      // Legs: alternating gliding step + swooping trail during lunge
      const lHip = (-0.12 - 0.14 * sp) + sw * 0.42 * sp - atkStrike * 0.30;
      const rHip = (-0.04 - 0.14 * sp) - sw * 0.42 * sp - atkStrike * 0.18;
      rotBone("leftUpperLeg", sFwd * lHip, 0, sFwd * 0.04);
      rotBone("rightUpperLeg", sFwd * rHip, 0, -sFwd * 0.04);
      rotBone("leftLowerLeg", sFwd * (-0.24 - Math.max(0, -cw) * 0.38 * sp - atkStrike * 0.26), 0, 0);
      rotBone("rightLowerLeg", sFwd * (-0.18 - Math.max(0, cw) * 0.38 * sp - atkStrike * 0.20), 0, 0);
      rotBone("leftFoot", sFwd * -0.44, 0, 0);
      rotBone("rightFoot", sFwd * -0.44, 0, 0);
    } else if (archetype === "nangong" || archetype === "elder") {
      // Friendly Xianxia NPC graceful standing & gentle Daoist greeting sway!
      const sway = Math.sin(t * 1.15 + phaseOffset);
      moveBoneY("hips", breath * 0.008, 0);
      rotBone("hips", 0, sway * 0.04, 0);
      rotBone("spine", -sFwd * (0.02 + breath * 0.018), -sway * 0.03, 0);
      rotBone("chest", -sFwd * 0.02, 0, 0);
      rotBone("head", sFwd * (0.02 + Math.sin(t * 0.9) * 0.03), Math.sin(t * 0.65) * 0.09, archetype === "nangong" ? 0.04 : 0);
      rotBone("leftUpperLeg", 0, 0, -sFwd * 0.03);
      rotBone("rightUpperLeg", 0, 0, sFwd * 0.03);
      if (archetype === "nangong") {
        // Poised immortal heroine: hands gracefully folded/resting near waist
        rotBone("leftUpperArm", sFwd * 0.24, sFwd * 0.14, sFwd * 1.16);
        rotBone("leftLowerArm", 0, -sFwd * 0.76, 0);
        curlFingers("left", 0.24, false);
        rotBone("rightUpperArm", sFwd * 0.28, -sFwd * 0.16, -sFwd * 1.16);
        rotBone("rightLowerArm", 0, sFwd * 0.82, 0);
        curlFingers("right", 0.22, false);
      } else {
        // Wise Sect Elder: left hand behind back, right hand gently raised in Daoist salute
        rotBone("leftUpperArm", sFwd * -0.18, sFwd * -0.16, sFwd * 1.24);
        rotBone("leftLowerArm", 0, -sFwd * 0.62, 0);
        curlFingers("left", 0.40, false);
        rotBone("rightUpperArm", sFwd * (0.42 + sway * 0.06), -sFwd * 0.18, -sFwd * 1.14);
        rotBone("rightLowerArm", 0, sFwd * 0.92, 0);
        curlFingers("right", 0.26, false);
      }
    } else if (meditating) {
      // Han Li Seated Lotus Meditation (盤腿打坐): hips lowered, legs splayed outward & shins crossed in lotus, hands on knees!
      moveBoneY("hips", -0.64);
      rotBone("spine", -sFwd * 0.03, 0, 0);
      rotBone("chest", -sFwd * (0.02 + breath * 0.02), 0, 0);
      rotBone("head", -sFwd * 0.06, 0, 0);
      // In VRM 0.x (sFwd = +1): left leg is -X -> Rz(-sFwd) splays OUTWARD; right leg is +X -> Rz(+sFwd) splays OUTWARD!
      rotBone("leftUpperLeg", sFwd * 1.42, -sFwd * 0.24, -sFwd * 0.68);
      rotBone("rightUpperLeg", sFwd * 1.42, sFwd * 0.24, sFwd * 0.68);
      rotBone("leftLowerLeg", sFwd * -2.18, 0, sFwd * 0.38);
      rotBone("rightLowerLeg", sFwd * -2.18, 0, -sFwd * 0.38);
      rotBone("leftUpperArm", sFwd * 0.28, -sFwd * 0.26, sFwd * 1.18);
      rotBone("leftLowerArm", 0, -sFwd * 0.62, 0);
      curlFingers("left", 0.18, false);
      rotBone("rightUpperArm", sFwd * 0.28, sFwd * 0.26, -sFwd * 1.18);
      rotBone("rightLowerArm", 0, sFwd * 0.62, 0);
      curlFingers("right", 0.18, false);
    } else if (flying) {
      // Han Li Sword-Riding Flight (御劍飛行): athletic balanced surf stance + dynamic turn-banking + Xianxia sword-seal mudra!
      const bank = Math.max(-0.26, Math.min(0.26, -yawVel * 0.085));
      rotBone("hips", -sFwd * (0.04 + (dashing ? 0.16 : 0)), 0.26, bank);
      rotBone("spine", -sFwd * (0.08 + sp * 0.12 + (dashing ? 0.14 : 0)), -0.16, bank * 0.65);
      rotBone("chest", -sFwd * 0.06, -0.08, bank * 0.40);
      rotBone("head", sFwd * (0.08 + sp * 0.06), 0, -bank * 0.55);
      rotBone("leftUpperLeg", sFwd * 0.22, 0, -sFwd * 0.10);
      rotBone("leftLowerLeg", sFwd * -0.32, 0, 0);
      rotBone("rightUpperLeg", sFwd * -0.12, 0, sFwd * 0.10);
      rotBone("rightLowerLeg", sFwd * -0.24, 0, 0);
      // Right hand poised forward in two-finger Xianxia sword mudra (or 《誅仙》 skyward cast gesture while flying!)
      let rDownF = 1.06, rFwdF = 0.68, rElbF = 0.88, rMudraF = true;
      let lDownF = 1.24, lFwdF = -0.22, lElbF = 0.34, lMudraF = false;
      if (castSkill === 3 && castEnv > 0.04) {
        // 神劍御雷真訣 mid-flight: right sword-finger straight skyward, left hand Taiji chest seal!
        rDownF = 1.06 * (1 - castEnv) + 1.24 * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + 2.78 * castEnv;
        rElbF = 0.88 * (1 - castEnv) + 0.14 * castEnv;
        lDownF = 1.24 * (1 - castEnv) + 1.18 * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + 0.74 * castEnv;
        lElbF = 0.34 * (1 - castEnv) + 1.32 * castEnv;
        lMudraF = true;
      } else if (castSkill === 2 && castEnv > 0.04) {
        rDownF = 1.06 * (1 - castEnv) + 1.20 * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + 2.52 * castEnv;
        rElbF = 0.88 * (1 - castEnv) + 0.20 * castEnv;
        lDownF = 1.24 * (1 - castEnv) + 1.04 * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + 1.35 * castEnv;
        lElbF = 0.34 * (1 - castEnv) + 0.34 * castEnv;
      } else if (castSkill === 4 && castEnv > 0.04) {
        rDownF = 1.06 * (1 - castEnv) + 1.12 * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + 1.95 * castEnv;
        rElbF = 0.88 * (1 - castEnv) + 0.68 * castEnv;
        rMudraF = false;
        lDownF = 1.24 * (1 - castEnv) + 1.12 * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + 1.95 * castEnv;
        lElbF = 0.34 * (1 - castEnv) + 0.68 * castEnv;
      } else if (castSkill === 5 && castEnv > 0.04) {
        rDownF = 1.06 * (1 - castEnv) + 0.98 * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + 1.48 * castEnv;
        rElbF = 0.88 * (1 - castEnv) + 0.20 * castEnv;
        rMudraF = false;
        lDownF = 1.24 * (1 - castEnv) + 0.98 * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + 1.48 * castEnv;
        lElbF = 0.34 * (1 - castEnv) + 0.20 * castEnv;
      } else if (castSkill === 9 && castEnv > 0.04) {
        // 虛天鼎鎮壓 mid-flight: twin palms summon overhead then press down!
        const slam = ss(0.24, 0.54, castProgress);
        const aF = 2.45 * (1 - slam) + 0.72 * slam;
        const aD = 0.92 * (1 - slam) + 1.10 * slam;
        rDownF = 1.06 * (1 - castEnv) + aD * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + aF * castEnv;
        rElbF = 0.88 * (1 - castEnv) + 0.28 * castEnv;
        rMudraF = false;
        lDownF = 1.24 * (1 - castEnv) + aD * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + aF * castEnv;
        lElbF = 0.34 * (1 - castEnv) + 0.28 * castEnv;
      } else if (castSkill === 10 && castEnv > 0.04) {
        // 元磁神光 mid-flight: sweeping wide horizontal dome release!
        const open = ss(0.16, 0.44, castProgress);
        const aD = 1.18 * (1 - open) + 0.36 * open;
        const aF = 0.95 * (1 - open) + 0.32 * open;
        rDownF = 1.06 * (1 - castEnv) + aD * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + aF * castEnv;
        rElbF = 0.88 * (1 - castEnv) + (1.28 * (1 - open) + 0.16 * open) * castEnv;
        rMudraF = false;
        lDownF = 1.24 * (1 - castEnv) + aD * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + aF * castEnv;
        lElbF = 0.34 * (1 - castEnv) + (1.28 * (1 - open) + 0.16 * open) * castEnv;
      }
      rotBone("rightUpperArm", sFwd * rFwdF, -sFwd * 0.08, -sFwd * rDownF);
      rotBone("rightLowerArm", 0, sFwd * rElbF, 0);
      curlFingers("right", rMudraF ? 0.88 : 0.24, rMudraF);
      rotBone("leftUpperArm", sFwd * lFwdF, sFwd * 0.08, sFwd * lDownF);
      rotBone("leftLowerArm", 0, -sFwd * lElbF, 0);
      curlFingers("left", lMudraF ? 0.88 : 0.28, lMudraF);
    } else {
      // Han Li Standing Idle + Title Hero Stance + Athletic Run + Airborne Jump/Fall + Aero Dash + 10 AAA Martial Skill Stances!
      const sw = Math.sin(walkPhase);
      const cw = Math.cos(walkPhase);
      const airborne = !grounded && !isTitle;
      const dashBlend = dashing && castSkill === 0 ? 1.0 : 0.0;
      const bank = Math.max(-0.20, Math.min(0.20, -yawVel * 0.065 * sp));
      const bounce = Math.abs(sw) * 0.045 * sp * (airborne ? 0 : 1) * (1 - dashBlend);
      const comboFinisherHover = (castSkill === 1 && comboStep === 4) ? castEnv * 0.72 : 0;
      const hoverBlend = Math.min(1.0, (castSkill === 3 ? castEnv : (castSkill === 7 ? castEnv * 0.92 : (castSkill === 4 || castSkill === 10 ? castEnv * 0.55 : comboFinisherHover))) * (1 - sp * 0.65));
      moveBoneY("hips", bounce * (1 - hoverBlend) + breath * 0.006 * (1 - sp) + (castSkill === 7 ? castEnv * 0.24 : 0) - dashBlend * 0.09);

      // Torso & head express dramatic martial twist, combo arcs, parry guard, heavy cleave, cauldron slam or skyward arch
      const alt = (attackSeq % 2 === 0) ? 1 : -1;
      const cStep = comboStep >= 1 && comboStep <= 4 ? comboStep : (alt > 0 ? 1 : 2);
      let spPitch = -(0.02 + 0.14 * sp + breath * 0.015) - dashBlend * 0.30;
      let spYaw = -sw * 0.10 * sp * (1 - dashBlend);
      let hdPitch = 0.02 + 0.08 * sp - breath * 0.012 + dashBlend * 0.24;
      if (airborne && castSkill === 0) {
        spPitch += vy > 0.8 ? 0.08 : -0.10;
        hdPitch += vy > 0.8 ? -0.05 : 0.12;
      }
      if (isTitle && sp < 0.05 && castSkill === 0) {
        // Frameless AAA Title Hero Stance: poised 3/4 silhouette facing sunset breeze on Taiji Altar!
        spPitch = 0.02 + breath * 0.012;
        spYaw = -0.14;
        hdPitch = 0.05 - breath * 0.01;
      } else if (castSkill === 1 && castEnv > 0.02) {
        if (cStep === 1) {
          spYaw += 0.34 * castEnv;
          spPitch -= 0.08 * castEnv;
        } else if (cStep === 2) {
          spYaw -= 0.38 * castEnv;
          spPitch -= 0.06 * castEnv;
        } else if (cStep === 3) {
          // Stage 3: forward piercing twin-finger thrust lunge!
          spPitch -= 0.22 * castEnv;
          spYaw += 0.16 * castEnv;
          hdPitch += 0.12 * castEnv;
        } else {
          // Stage 4: 青竹劍花爆 soaring spinning flower burst!
          spPitch += 0.16 * castEnv;
          spYaw += Math.sin(castProgress * Math.PI * 2.0) * 0.45 * castEnv;
          hdPitch += 0.16 * castEnv;
        }
      } else if (castSkill === 6 && castEnv > 0.02) {
        // 禦劍化勁 (Sword Deflect / Parry): grounded diagonal sword-seal guard snap!
        spPitch -= 0.08 * castEnv;
        spYaw -= 0.26 * castEnv;
        hdPitch += 0.06 * castEnv;
      } else if (castSkill === 7 && castEnv > 0.02) {
        // 七十二劍誅魔處決 (72-Sword Execution Finisher): sovereign levitation -> judgment drop!
        const drop = ss(0.48, 0.72, castProgress);
        spPitch += (0.24 * (1 - drop) - 0.18 * drop) * castEnv;
        hdPitch += (0.20 * (1 - drop) - 0.08 * drop) * castEnv;
      } else if (castSkill === 8 && castEnv > 0.02) {
        // 大庚重劍斬 (Charged Heavy Cleave): high overhead gather -> devastating downward cleave!
        const slam = ss(0.24, 0.50, castProgress);
        spPitch += (0.20 * (1 - slam) - 0.28 * slam) * castEnv;
        spYaw += (-0.24 * (1 - slam) + 0.32 * slam) * castEnv;
        hdPitch += (0.12 * (1 - slam) + 0.06 * slam) * castEnv;
      } else if (castSkill === 9 && castEnv > 0.02) {
        // 虛天鼎鎮壓 (Xu Tian Cauldron Suppression Slam): rise skyward then drive earthward!
        const slam = ss(0.22, 0.52, castProgress);
        spPitch += (0.22 * (1 - slam) - 0.26 * slam) * castEnv;
        hdPitch += (0.20 * (1 - slam) + 0.08 * slam) * castEnv;
      } else if (castSkill === 10 && castEnv > 0.02) {
        // 元磁神光 (Five-Element Magnetic Dome): chest gather then grand chest-open expansion!
        const open = ss(0.18, 0.44, castProgress);
        spPitch += (-0.12 * (1 - open) + 0.18 * open) * castEnv;
        hdPitch += (0.04 * (1 - open) + 0.14 * open) * castEnv;
      } else if (castSkill === 2 && castEnv > 0.02) {
        spPitch += 0.14 * castEnv;
        spYaw -= 0.22 * castEnv;
        hdPitch += 0.12 * castEnv;
      } else if (castSkill === 3 && castEnv > 0.02) {
        // 神劍御雷真訣: heroic arched torso gazing skyward to command heavenly thunder!
        spPitch += 0.20 * castEnv;
        spYaw -= 0.18 * castEnv;
        hdPitch += 0.24 * castEnv;
      } else if (castSkill === 4 && castEnv > 0.02) {
        spPitch += 0.08 * castEnv;
        hdPitch += 0.14 * castEnv;
      } else if (castSkill === 5 && castEnv > 0.02) {
        spPitch -= 0.10 * castEnv;
      } else if (heavyCharge > 0.08) {
        // Gathering sword qi before Charged Heavy Cleave release!
        const hc = Math.min(1.0, heavyCharge);
        spPitch += 0.12 * hc;
        spYaw -= 0.28 * hc;
      }
      rotBone("hips", 0, sw * 0.12 * sp * (1 - hoverBlend) * (1 - dashBlend) + (castSkill === 3 ? 0.18 * castEnv : (isTitle && sp < 0.05 ? 0.16 : 0)), bank);
      rotBone("spine", sFwd * spPitch, spYaw, bank * 0.55);
      rotBone("chest", -sFwd * (0.02 + 0.06 * sp + breath * 0.015 - (castSkill === 3 || castSkill === 7 || castSkill === 10 ? 0.10 * castEnv : 0)), -sw * 0.08 * sp * (1 - dashBlend) + spYaw * 0.35, bank * 0.35);
      rotBone("head", sFwd * hdPitch, isTitle && sp < 0.05 ? (0.12 + Math.sin(t * 0.55) * 0.05) : (Math.sin(t * 0.6) * 0.05 * (1 - sp) * (1 - castEnv)), -bank * 0.45);

      // Legs: grounded stance -> athletic sprint -> aero-dash lunge -> airborne jump/fall -> ethereal hover!
      const lHipRun = sw * 0.62 * sp;
      const rHipRun = -sw * 0.62 * sp;
      const lKneeRun = -Math.max(0, -cw * 0.85 + 0.28) * sp - 0.03 * (1 - sp);
      const rKneeRun = -Math.max(0, cw * 0.85 + 0.28) * sp - 0.03 * (1 - sp);
      let lHip = lHipRun * (1 - hoverBlend) + 0.26 * hoverBlend;
      let rHip = rHipRun * (1 - hoverBlend) - 0.18 * hoverBlend;
      let lKnee = lKneeRun * (1 - hoverBlend) - 0.44 * hoverBlend;
      let rKnee = rKneeRun * (1 - hoverBlend) - 0.26 * hoverBlend;
      if (dashBlend > 0.5) {
        lHip = 0.62; rHip = -0.54; lKnee = -0.68; rKnee = -0.52;
      } else if (airborne && hoverBlend < 0.4) {
        const rise = vy > 0.5 ? 1.0 : 0.0;
        lHip = 0.56 * rise + 0.24 * (1 - rise);
        rHip = -0.22 * rise - 0.14 * (1 - rise);
        lKnee = -0.88 * rise - 0.46 * (1 - rise);
        rKnee = -0.44 * rise - 0.34 * (1 - rise);
      }
      rotBone("leftUpperLeg", sFwd * lHip, 0, -sFwd * (0.04 * (1 - sp) + 0.06 * hoverBlend));
      rotBone("rightUpperLeg", sFwd * rHip, 0, sFwd * (0.04 * (1 - sp) + 0.06 * hoverBlend));
      rotBone("leftLowerLeg", sFwd * lKnee, 0, 0);
      rotBone("rightLowerLeg", sFwd * rKnee, 0, 0);
      if (hoverBlend > 0.05 || airborne || dashBlend > 0.5) {
        const toeAmt = Math.max(hoverBlend, airborne ? 0.85 : 0, dashBlend * 0.75);
        rotBone("leftFoot", sFwd * -0.36 * toeAmt, 0, 0);
        rotBone("rightFoot", sFwd * -0.36 * toeAmt, 0, 0);
      }

      // Arms: base relaxed/run posture cleanly blended into each AAA martial stance!
      const baseCast = Math.min(1.0, Math.max(casting > 0.02 ? 0.85 : 0.0, arrayActive ? 0.80 : 0.0));
      let rDown = 1.33 - baseCast * 0.26 - sp * 0.06;
      let rFwd = (0.06 + 0.56 * sw * sp) * (1 - baseCast) + 0.76 * baseCast;
      let rTwist = -sFwd * (0.08 + baseCast * 0.06);
      let rElb = (0.24 + 0.42 * sp) * (1 - baseCast) + 0.92 * baseCast;
      let rMudra = baseCast > 0.3;
      let rCurl = rMudra ? 0.88 : 0.28;

      let lDown = 1.34 - sp * 0.06 - (arrayActive ? 0.22 : 0);
      let lFwd = (0.04 - 0.56 * sw * sp) * (1 - (arrayActive ? 0.85 : 0)) + (arrayActive ? 0.52 : 0);
      let lTwist = sFwd * (0.08 + (arrayActive ? 0.06 : 0));
      let lElb = 0.22 + 0.42 * sp + (arrayActive ? 0.74 : 0);
      let lMudra = false;
      let lCurl = arrayActive ? 0.55 : 0.28;

      if (isTitle && sp < 0.05 && castSkill === 0) {
        // Confident Immortal Swordsman Title Portrait: left hand behind waist, right hand crisp sword-mudra!
        rDown = 1.12; rFwd = 0.58 + breath * 0.03; rElb = 1.02; rMudra = true; rCurl = 0.90;
        lDown = 1.24; lFwd = -0.26; lElb = 0.68; lMudra = false; lCurl = 0.36;
      } else if (castSkill === 1 && castEnv > 0.02) {
        // 4-Stage Azure Bamboo Sword Art (青竹蜂雲劍四連斬)!
        if (cStep === 1) {
          // Stage 1: Crisp right diagonal downward sword-finger sweep
          rDown = rDown * (1 - castEnv) + 1.02 * castEnv;
          rFwd = rFwd * (1 - castEnv) + 1.62 * castEnv;
          rElb = rElb * (1 - castEnv) + 0.26 * castEnv;
          rMudra = true; rCurl = 0.92;
          lDown = lDown * (1 - castEnv) + 1.22 * castEnv;
          lFwd = lFwd * (1 - castEnv) - 0.40 * castEnv;
          lElb = lElb * (1 - castEnv) + 0.46 * castEnv;
        } else if (cStep === 2) {
          // Stage 2: Reverse left horizontal cross-cut + right Taiji guard
          lDown = lDown * (1 - castEnv) + 0.96 * castEnv;
          lFwd = lFwd * (1 - castEnv) + 1.58 * castEnv;
          lElb = lElb * (1 - castEnv) + 0.28 * castEnv;
          lMudra = true; lCurl = 0.92;
          rDown = rDown * (1 - castEnv) + 1.18 * castEnv;
          rFwd = rFwd * (1 - castEnv) + 0.66 * castEnv;
          rElb = rElb * (1 - castEnv) + 1.28 * castEnv;
          rMudra = true; rCurl = 0.92;
        } else if (cStep === 3) {
          // Stage 3: Twin-sword forward piercing thrust!
          rDown = rDown * (1 - castEnv) + 1.14 * castEnv;
          rFwd = rFwd * (1 - castEnv) + 1.72 * castEnv;
          rElb = rElb * (1 - castEnv) + 0.14 * castEnv;
          rMudra = true; rCurl = 0.94;
          lDown = lDown * (1 - castEnv) + 1.14 * castEnv;
          lFwd = lFwd * (1 - castEnv) + 1.60 * castEnv;
          lElb = lElb * (1 - castEnv) + 0.18 * castEnv;
          lMudra = true; lCurl = 0.94;
        } else {
          // Stage 4: 青竹劍花爆 — arms sweep high & wide bursting 4 converging spirit swords!
          rDown = rDown * (1 - castEnv) + 0.56 * castEnv;
          rFwd = rFwd * (1 - castEnv) + 2.10 * castEnv;
          rElb = rElb * (1 - castEnv) + 0.16 * castEnv;
          rMudra = true; rCurl = 0.94;
          lDown = lDown * (1 - castEnv) + 0.56 * castEnv;
          lFwd = lFwd * (1 - castEnv) + 2.10 * castEnv;
          lElb = lElb * (1 - castEnv) + 0.16 * castEnv;
          lMudra = true; lCurl = 0.94;
        }
      } else if (castSkill === 6 && castEnv > 0.02) {
        // 禦劍化勁 (Parry Deflect Guard): crisp diagonal sword-seal brace in front of chest!
        rDown = rDown * (1 - castEnv) + 1.06 * castEnv;
        rFwd = rFwd * (1 - castEnv) + 1.24 * castEnv;
        rElb = rElb * (1 - castEnv) + 1.38 * castEnv;
        rMudra = true; rCurl = 0.94;
        lDown = lDown * (1 - castEnv) + 1.14 * castEnv;
        lFwd = lFwd * (1 - castEnv) + 0.98 * castEnv;
        lElb = lElb * (1 - castEnv) + 1.22 * castEnv;
        lMudra = false; lCurl = 0.18;
      } else if (castSkill === 7 && castEnv > 0.02) {
        // 七十二劍誅魔處決 (72-Sword Execution Finisher): spread heaven-commanding wings -> downward sword-drop snap!
        const drop = ss(0.45, 0.72, castProgress);
        const armD = 0.44 * (1 - drop) + 1.08 * drop;
        const armF = 2.25 * (1 - drop) + 1.48 * drop;
        const elb = 0.14 * (1 - drop) + 0.24 * drop;
        rDown = rDown * (1 - castEnv) + armD * castEnv;
        rFwd = rFwd * (1 - castEnv) + armF * castEnv;
        rElb = rElb * (1 - castEnv) + elb * castEnv;
        rMudra = true; rCurl = 0.95;
        lDown = lDown * (1 - castEnv) + armD * castEnv;
        lFwd = lFwd * (1 - castEnv) + armF * castEnv;
        lElb = lElb * (1 - castEnv) + elb * castEnv;
        lMudra = true; lCurl = 0.95;
      } else if (castSkill === 8 && castEnv > 0.02) {
        // 大庚重劍斬 (Charged Heavy Cleave): raise sword-seal overhead -> cleave forcefully forward-down!
        const slam = ss(0.20, 0.52, castProgress);
        rDown = rDown * (1 - castEnv) + (1.16 * (1 - slam) + 1.04 * slam) * castEnv;
        rFwd = rFwd * (1 - castEnv) + (2.78 * (1 - slam) + 0.95 * slam) * castEnv;
        rElb = rElb * (1 - castEnv) + (0.22 * (1 - slam) + 0.16 * slam) * castEnv;
        rMudra = true; rCurl = 0.95;
        lDown = lDown * (1 - castEnv) + (1.16 * (1 - slam) + 1.20 * slam) * castEnv;
        lFwd = lFwd * (1 - castEnv) + (2.40 * (1 - slam) - 0.35 * slam) * castEnv;
        lElb = lElb * (1 - castEnv) + (0.34 * (1 - slam) + 0.48 * slam) * castEnv;
        lMudra = true; lCurl = 0.92;
      } else if (heavyCharge > 0.08 && castSkill === 0) {
        // Charging Qi wind-up while holding LMB!
        const hc = Math.min(1.0, heavyCharge);
        rDown = rDown * (1 - hc) + 1.12 * hc;
        rFwd = rFwd * (1 - hc) + 2.48 * hc;
        rElb = rElb * (1 - hc) + 0.42 * hc;
        rMudra = true; rCurl = 0.94;
        lDown = lDown * (1 - hc) + 1.14 * hc;
        lFwd = lFwd * (1 - hc) + 1.10 * hc;
        lElb = lElb * (1 - hc) + 1.18 * hc;
        lMudra = true; lCurl = 0.92;
      } else if (castSkill === 2 && castEnv > 0.02) {
        // 大庚劍陣 / 萬劍歸宗: right sword-finger thrusts high skyward, left sweeps forward formation arc!
        rDown = rDown * (1 - castEnv) + 1.20 * castEnv;
        rFwd = rFwd * (1 - castEnv) + 2.55 * castEnv;
        rElb = rElb * (1 - castEnv) + 0.18 * castEnv;
        rMudra = true; rCurl = 0.92;
        lDown = lDown * (1 - castEnv) + 1.04 * castEnv;
        lFwd = lFwd * (1 - castEnv) + 1.38 * castEnv;
        lElb = lElb * (1 - castEnv) + 0.32 * castEnv;
        lCurl = 0.16;
      } else if (castSkill === 3 && castEnv > 0.02) {
        // 神劍御雷真訣: levitating heaven-pointing right sword-seal (straight skyward!) + left Taiji chest mudra!
        rDown = rDown * (1 - castEnv) + 1.24 * castEnv;
        rFwd = rFwd * (1 - castEnv) + 2.80 * castEnv;
        rElb = rElb * (1 - castEnv) + 0.12 * castEnv;
        rMudra = true; rCurl = 0.94;
        lDown = lDown * (1 - castEnv) + 1.18 * castEnv;
        lFwd = lFwd * (1 - castEnv) + 0.74 * castEnv;
        lElb = lElb * (1 - castEnv) + 1.32 * castEnv;
        lMudra = true; lCurl = 0.92;
      } else if (castSkill === 4 && castEnv > 0.02) {
        // 掌天瓶 · 法寶催動: both arms lift symmetrically forward-up cupping radiant emerald light overhead!
        rDown = rDown * (1 - castEnv) + 1.12 * castEnv;
        rFwd = rFwd * (1 - castEnv) + 1.96 * castEnv;
        rElb = rElb * (1 - castEnv) + 0.68 * castEnv;
        rMudra = false; rCurl = 0.14;
        lDown = lDown * (1 - castEnv) + 1.12 * castEnv;
        lFwd = lFwd * (1 - castEnv) + 1.96 * castEnv;
        lElb = lElb * (1 - castEnv) + 0.68 * castEnv;
        lMudra = false; lCurl = 0.14;
      } else if (castSkill === 5 && castEnv > 0.02) {
        // 梵聖金光護體 · 真元護體: gather inward at chest then explosive dual-palm Vajra push forward-outward!
        const push = ss(0.18, 0.42, castProgress);
        const armD = 1.18 * (1 - push) + 0.98 * push;
        const armF = 0.90 * (1 - push) + 1.48 * push;
        const elb = 1.34 * (1 - push) + 0.18 * push;
        rDown = rDown * (1 - castEnv) + armD * castEnv;
        rFwd = rFwd * (1 - castEnv) + armF * castEnv;
        rElb = rElb * (1 - castEnv) + elb * castEnv;
        rMudra = false; rCurl = 0.10;
        lDown = lDown * (1 - castEnv) + armD * castEnv;
        lFwd = lFwd * (1 - castEnv) + armF * castEnv;
        lElb = lElb * (1 - castEnv) + elb * castEnv;
        lMudra = false; lCurl = 0.10;
      } else if (castSkill === 9 && castEnv > 0.02) {
        // 虛天鼎鎮壓: hoist twin hands skyward summoning the giant bronze cauldron -> fierce downward palm suppression!
        const slam = ss(0.22, 0.52, castProgress);
        const armD = 0.88 * (1 - slam) + 1.12 * slam;
        const armF = 2.52 * (1 - slam) + 0.68 * slam;
        const elb = 0.34 * (1 - slam) + 0.22 * slam;
        rDown = rDown * (1 - castEnv) + armD * castEnv;
        rFwd = rFwd * (1 - castEnv) + armF * castEnv;
        rElb = rElb * (1 - castEnv) + elb * castEnv;
        rMudra = false; rCurl = 0.08;
        lDown = lDown * (1 - castEnv) + armD * castEnv;
        lFwd = lFwd * (1 - castEnv) + armF * castEnv;
        lElb = lElb * (1 - castEnv) + elb * castEnv;
        lMudra = false; lCurl = 0.08;
      } else if (castSkill === 10 && castEnv > 0.02) {
        // 元磁神光: cross palms inward at heart -> sweep arms wide horizontally expanding the 5-Element Magnetic Dome!
        const open = ss(0.16, 0.44, castProgress);
        const armD = 1.18 * (1 - open) + 0.34 * open;
        const armF = 0.98 * (1 - open) + 0.30 * open;
        const elb = 1.32 * (1 - open) + 0.14 * open;
        rDown = rDown * (1 - castEnv) + armD * castEnv;
        rFwd = rFwd * (1 - castEnv) + armF * castEnv;
        rElb = rElb * (1 - castEnv) + elb * castEnv;
        rMudra = false; rCurl = 0.06;
        lDown = lDown * (1 - castEnv) + armD * castEnv;
        lFwd = lFwd * (1 - castEnv) + armF * castEnv;
        lElb = lElb * (1 - castEnv) + elb * castEnv;
        lMudra = false; lCurl = 0.06;
      } else if (dashBlend > 0.5) {
        // 風雷瞬閃 Aero-Dash: wind-slicing aerodynamic forward lunge with sword-hand ready!
        rDown = 1.12; rFwd = -0.62; rElb = 0.34; rMudra = true; rCurl = 0.90;
        lDown = 1.10; lFwd = -0.58; lElb = 0.38; lMudra = false; lCurl = 0.35;
      } else if (airborne && castSkill === 0) {
        // Airborne Jump/Fall poise: balanced flowing martial arts arms
        rDown = 0.84; rFwd = 0.52; rElb = 0.72; rMudra = true; rCurl = 0.85;
        lDown = 0.88; lFwd = 0.24; lElb = 0.62; lMudra = false; lCurl = 0.28;
      }

      rotBone("rightUpperArm", sFwd * rFwd, rTwist, -sFwd * rDown);
      rotBone("rightLowerArm", 0, sFwd * rElb, 0);
      curlFingers("right", rCurl, rMudra);

      rotBone("leftUpperArm", sFwd * lFwd, lTwist, sFwd * lDown);
      rotBone("leftLowerArm", 0, -sFwd * lElb, 0);
      curlFingers("left", lCurl, lMudra);
    }

    // 2. SpringBone Hair & Cloth Secondary Velocity-Driven Wind / Flight / Jump / Dash / Qi-Burst Whip Motion!
    const castWind = isGrandCast ? ((castSkill === 3 || castSkill === 9 || castSkill === 10) ? 0.30 : 0.18) * castEnv : (castSkill === 1 ? 0.08 * castEnv : 0.0);
    const windAmp = 0.032 + sp * 0.10 + (flying ? 0.13 : 0.0) + (dashing ? 0.18 : 0.0) + (atkWind * 0.08 + atkStrike * 0.18) + castWind;
    const vyLift = (!grounded && !flying) ? Math.max(-0.22, Math.min(0.28, -vy * 0.022)) : 0;
    for (let i = 0; i < springChains.length; i++) {
      const sc = springChains[i];
      const n = nodes[sc.nodeIdx];
      const depthF = Math.min(2.2, 0.55 + sc.depth * 0.45) / Math.max(0.5, sc.stiffness);
      const gust = Math.sin(t * 3.1 + sc.seed + sc.depth * 0.7) * windAmp * depthF;
      const swayZ = Math.cos(t * 2.4 + sc.seed * 1.4) * windAmp * 0.65 * depthF - (yawVel || 0) * 0.045 * depthF;
      // Trail gracefully backward when running, dashing, or riding sword; billow upward when falling!
      const lag = -sFwd * (sp * 0.17 + (flying ? 0.25 : 0.0) + (dashing ? 0.36 : 0.0) + vyLift) * depthF;
      quatFromEuler(lag + gust * 0.55, 0, swayZ, this._qTmp1);
      quatMul(n.animR, this._qTmp1, this._qTmp2);
      n.animR.set(this._qTmp2);
    }

    // 2.5. Per-Bone Quaternion Slerp + Translation Lerp Cross-Fade Blending (ZERO 1-frame stance snapping!)
    if (!model._poseCache) model._poseCache = new Map();
    const cacheKey = `${archetype}_${Math.round(phaseOffset * 100)}`;
    let pCache = model._poseCache.get(cacheKey);
    if (!pCache || pCache.n !== nodes.length) {
      pCache = {
        n: nodes.length,
        lastTime: time,
        t: new Float32Array(nodes.length * 3),
        r: new Float32Array(nodes.length * 4),
      };
      for (let i = 0; i < nodes.length; i++) {
        pCache.t.set(nodes[i].animT, i * 3);
        pCache.r.set(nodes[i].animR, i * 4);
      }
      model._poseCache.set(cacheKey, pCache);
    } else {
      const dtPose = time - pCache.lastTime;
      if (dtPose > 0.0005 && dtPose < 0.35) {
        const fastCombat = dashing || castSkill === 1 || castSkill === 6 || castSkill === 7 || castSkill === 8 || castSkill === 9 || castSkill === 10 || atkStrike > 0.05;
        const rate = fastCombat ? 24.0 : 12.5;
        const alpha = 1.0 - Math.exp(-rate * dtPose);
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const to = i * 3;
          const ro = i * 4;
          pCache.t[to]     += (n.animT[0] - pCache.t[to]) * alpha;
          pCache.t[to + 1] += (n.animT[1] - pCache.t[to + 1]) * alpha;
          pCache.t[to + 2] += (n.animT[2] - pCache.t[to + 2]) * alpha;
          n.animT[0] = pCache.t[to];
          n.animT[1] = pCache.t[to + 1];
          n.animT[2] = pCache.t[to + 2];
          this._qTmp1[0] = pCache.r[ro];
          this._qTmp1[1] = pCache.r[ro + 1];
          this._qTmp1[2] = pCache.r[ro + 2];
          this._qTmp1[3] = pCache.r[ro + 3];
          quatSlerp(this._qTmp1, n.animR, alpha, this._qTmp2);
          pCache.r.set(this._qTmp2, ro);
          n.animR.set(this._qTmp2);
        }
        pCache.lastTime = time;
      } else if (dtPose <= 0.0005) {
        // Same-frame second pass (Shadow Pass -> Main Pass): reuse exact smoothed pose cleanly!
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const to = i * 3;
          const ro = i * 4;
          n.animT[0] = pCache.t[to];
          n.animT[1] = pCache.t[to + 1];
          n.animT[2] = pCache.t[to + 2];
          n.animR[0] = pCache.r[ro];
          n.animR[1] = pCache.r[ro + 1];
          n.animR[2] = pCache.r[ro + 2];
          n.animR[3] = pCache.r[ro + 3];
        }
      } else {
        // Large time jump (e.g. restart / scene cut): snap cleanly without rubber-banding
        for (let i = 0; i < nodes.length; i++) {
          pCache.t.set(nodes[i].animT, i * 3);
          pCache.r.set(nodes[i].animR, i * 4);
        }
        pCache.lastTime = time;
      }
    }

    // 3. Propagate World Transforms Down Scene Hierarchy
    const updateSubtree = (nodeIdx, parentMat) => {
      const n = nodes[nodeIdx];
      mat4FromTRS(n.animT, n.animR, n.bindS, n.localMat);
      if (parentMat) mat4Mul(parentMat, n.localMat, n.worldMat);
      else n.worldMat.set(n.localMat);
      for (let i = 0; i < n.children.length; i++) updateSubtree(n.children[i], n.worldMat);
    };
    for (let i = 0; i < rootNodes.length; i++) updateSubtree(rootNodes[i], null);

    // 4. Upload Skinned Joint Matrices to RGBA32F Bone Textures
    const gl = this.gl;
    for (let si = 0; si < skins.length; si++) {
      const sk = skins[si];
      const jCount = Math.min(MAX_JOINTS, sk.joints.length);
      for (let j = 0; j < jCount; j++) {
        mat4Mul(nodes[sk.joints[j]].worldMat, sk.ibms[j], this._mTmp1);
        sk.boneData.set(this._mTmp1, j * 16);
      }
      gl.bindTexture(gl.TEXTURE_2D, sk.boneTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, jCount, gl.RGBA, gl.FLOAT, sk.boneData.subarray(0, jCount * 16));
    }

    // 5. Update Live Facial Expressions (Natural Blink, Meditation Closed Eyes, Combat Fierce Look!)
    const bc = (t * 0.23) % 1.0;
    const autoBlink = bc > 0.955 && bc < 0.992 ? Math.sin(((bc - 0.955) / 0.037) * Math.PI) : 0.0;
    const expr = {
      blink: meditating ? 0.92 : (archetype === "blood_cult" ? 0.0 : autoBlink),
      angry: (archetype === "blood_cult" ? (0.72 + Math.min(0.28, (atkWind + atkStrike) * 0.35)) : (archetype === "wraith" && (atkWind + atkStrike) > 0.08 ? 0.92 : (casting > 0.02 || arrayActive || castSkill >= 2 || heavyCharge > 0.15 ? 0.78 : 0.0))),
      sorrow: (archetype === "wraith" ? Math.max(0.0, 0.72 - (atkWind + atkStrike) * 0.68) : (hitFlash > 0.02 ? 0.85 : 0.0)),
      joy: 0.0,
    };
    const changed =
      Math.abs(expr.blink - model.lastExpr.blink) > 0.015 ||
      Math.abs(expr.angry - model.lastExpr.angry) > 0.015 ||
      Math.abs(expr.sorrow - model.lastExpr.sorrow) > 0.015;
    if (changed) {
      model.lastExpr = expr;
      for (const pr of model.primitives) {
        if (!pr.hasMorphs) continue;
        pr.workPos.set(pr.basePos);
        for (const [key, wVal] of Object.entries(expr)) {
          if (wVal < 0.01) continue;
          for (const b of model.exprBindings[key] || []) {
            if (b.mesh !== pr.meshIdx) continue;
            const mData = pr.morphs[b.targetIdx];
            if (!mData) continue;
            const w = wVal * b.weight;
            const idxs = mData.idxs;
            const vals = mData.vals;
            for (let k = 0; k < idxs.length; k++) {
              const vo = idxs[k] * 3;
              pr.workPos[vo]     += vals[k * 3] * w;
              pr.workPos[vo + 1] += vals[k * 3 + 1] * w;
              pr.workPos[vo + 2] += vals[k * 3 + 2] * w;
            }
          }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, pr.posBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, pr.workPos);
      }
    }
  }

  // Compute Root Matrix combining Blood WASM instance transform + VRM 0.x 180° flip + foot ground offset
  _computeRootMat(model, instanceMat) {
    const s = model.normScale;
    const flip = model.isVrm0 ? -1 : 1;
    this._mTmp1.fill(0);
    this._mTmp1[0] = flip * s;
    this._mTmp1[5] = s;
    this._mTmp1[10] = flip * s;
    this._mTmp1[13] = model.footOffsetY;
    this._mTmp1[15] = 1;
    return mat4Mul(instanceMat, this._mTmp1, this._mWorldRoot);
  }

  // Compute world matrix of a named VRM humanoid bone with local offset (for attaching Xianxia accessories!)
  getBoneWorldMat(model, instanceMat, boneName, offT, offEuler, offScale) {
    const bIdx = model.bones[boneName];
    if (bIdx === undefined) return null;
    const rootM = this._computeRootMat(model, instanceMat);
    mat4Mul(rootM, model.nodes[bIdx].worldMat, this._mTmp2);
    // Flip local Z/X inside VRM 0.x bone frame so Blood +Z forward accessories align naturally!
    const flip = model.isVrm0 ? Math.PI : 0;
    quatFromEuler(offEuler[0], offEuler[1] + flip, offEuler[2], this._qTmp1);
    mat4FromTRS(offT, this._qTmp1, offScale, this._mOff);
    return mat4Mul(this._mTmp2, this._mOff, this._mAcc);
  }

  // ---- Render Shadow Pass for one posed VRM ----
  drawShadow(model, instanceMat, lightVp) {
    const gl = this.gl;
    const rootM = this._computeRootMat(model, instanceMat);
    gl.useProgram(this.shadowProg);
    gl.uniformMatrix4fv(this.shU.uLightVP, false, lightVp);
    gl.uniform1i(this.shU.uBoneTex, 7);
    gl.uniform1i(this.shU.uBaseTex, 8);

    for (const pr of model.primitives) {
      if (pr.mat.alphaMode === 2) continue;
      const sk = pr.skinIdx >= 0 ? model.skins[pr.skinIdx] : null;
      const drawM = sk ? rootM : mat4Mul(rootM, model.nodes[pr.nodeIdx].worldMat, this._mTmp2);
      gl.uniformMatrix4fv(this.shU.uModel, false, drawM);
      gl.uniform1f(this.shU.uSkinned, sk ? 1.0 : 0.0);
      if (sk) {
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D, sk.boneTex);
      }
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, pr.mat.baseTex);
      gl.uniform1f(this.shU.uAlphaCutoff, pr.mat.alphaCutoff);
      gl.bindVertexArray(pr.vao);
      gl.drawElements(gl.TRIANGLES, pr.indexCount, gl.UNSIGNED_INT, 0);
    }
  }

  // ---- Render Main MToon / Genshin Pass + Crisp Thin Ink Outline Pass for one posed VRM ----
  drawMain(model, instanceMat, hitFlash, env) {
    const gl = this.gl;
    const rootM = this._computeRootMat(model, instanceMat);

    // 1. Main MToon Pass (Opaque & Mask first, then sorted Blend eyelash/brow/highlight overlays!)
    gl.useProgram(this.mainProg);
    gl.uniformMatrix4fv(this.mnU.uViewProj, false, env.vp);
    gl.uniformMatrix4fv(this.mnU.uLightVP, false, env.lightVp);
    gl.uniformMatrix4fv(this.mnU.uModel, false, rootM);
    gl.uniform3fv(this.mnU.uCamPos, env.camPos);
    gl.uniform3fv(this.mnU.uSunDir, env.sunDir);
    gl.uniform3fv(this.mnU.uSunColor, env.sunColor);
    gl.uniform3fv(this.mnU.uSkyZenith, env.skyZenith);
    gl.uniform3fv(this.mnU.uSkyHorizon, env.skyHorizon);
    gl.uniform3fv(this.mnU.uFogColor, env.fogColor);
    gl.uniform1f(this.mnU.uFogDensity, env.fogDensity);
    gl.uniform1f(this.mnU.uTime, env.time);
    gl.uniform1f(this.mnU.uHitFlash, hitFlash ? 1.0 : 0.0);
    gl.uniform1i(this.mnU.uLightCount, env.lightCount);
    gl.uniform4fv(this.mnU.uLightPosRad, env.lightPosRad);
    gl.uniform4fv(this.mnU.uLightColInt, env.lightColInt);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, env.shadowTex);
    gl.uniform1i(this.mnU.uShadowMap, 0);
    gl.uniform1i(this.mnU.uBoneTex, 7);
    gl.uniform1i(this.mnU.uBaseTex, 8);
    gl.uniform1i(this.mnU.uShadeTex, 9);
    if (env.silkNormal && env.silkWeave) {
      gl.activeTexture(gl.TEXTURE10);
      gl.bindTexture(gl.TEXTURE_2D, env.silkNormal);
      gl.uniform1i(this.mnU.uSilkNormal, 10);
      gl.activeTexture(gl.TEXTURE11);
      gl.bindTexture(gl.TEXTURE_2D, env.silkWeave);
      gl.uniform1i(this.mnU.uSilkWeave, 11);
      gl.uniform1f(this.mnU.uHasSilk, env.hasSilk ? 1.0 : 0.0);
    } else {
      gl.uniform1f(this.mnU.uHasSilk, 0.0);
    }

    let inBlend = false;
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    for (const pr of model.primitives) {
      const isBlend = pr.mat.alphaMode === 2;
      if (isBlend && !inBlend) {
        inBlend = true;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      }
      if (pr.mat.doubleSided) gl.disable(gl.CULL_FACE);
      else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }

      const sk = pr.skinIdx >= 0 ? model.skins[pr.skinIdx] : null;
      const drawM = sk ? rootM : mat4Mul(rootM, model.nodes[pr.nodeIdx].worldMat, this._mTmp2);
      gl.uniformMatrix4fv(this.mnU.uModel, false, drawM);
      gl.uniform1f(this.mnU.uSkinned, sk ? 1.0 : 0.0);
      if (sk) {
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D, sk.boneTex);
      }
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, pr.mat.baseTex);
      gl.activeTexture(gl.TEXTURE9);
      gl.bindTexture(gl.TEXTURE_2D, pr.mat.shadeTex);
      gl.uniform4fv(this.mnU.uBaseColor, pr.mat.baseColor);
      gl.uniform3fv(this.mnU.uShadeColor, pr.mat.shadeColor);
      gl.uniform3fv(this.mnU.uEmissive, pr.mat.emissive);
      gl.uniform1f(this.mnU.uAlphaCutoff, pr.mat.alphaCutoff);
      gl.uniform1f(this.mnU.uAlphaMode, pr.mat.alphaMode);
      gl.uniform1f(this.mnU.uMatType, pr.mat.matType);

      gl.bindVertexArray(pr.vao);
      gl.drawElements(gl.TRIANGLES, pr.indexCount, gl.UNSIGNED_INT, 0);
    }

    // 2. Crisp Thin Inverted-Hull Anime Ink Outline Pass (skipped on transparent eyelash/eye layers!)
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.useProgram(this.outlineProg);
    gl.uniformMatrix4fv(this.olU.uViewProj, false, env.vp);
    gl.uniformMatrix4fv(this.olU.uModel, false, rootM);
    gl.uniform3fv(this.olU.uCamPos, env.camPos);
    gl.uniform3fv(this.olU.uFogColor, env.fogColor);
    gl.uniform1f(this.olU.uFogDensity, env.fogDensity);
    gl.uniform1i(this.olU.uBoneTex, 7);
    gl.uniform1i(this.olU.uBaseTex, 8);

    for (const pr of model.primitives) {
      if (!pr.mat.outline || pr.mat.alphaMode === 2) continue;
      const sk = pr.skinIdx >= 0 ? model.skins[pr.skinIdx] : null;
      const drawM = sk ? rootM : mat4Mul(rootM, model.nodes[pr.nodeIdx].worldMat, this._mTmp2);
      gl.uniformMatrix4fv(this.olU.uModel, false, drawM);
      gl.uniform1f(this.olU.uSkinned, sk ? 1.0 : 0.0);
      if (sk) {
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D, sk.boneTex);
      }
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, pr.mat.baseTex);
      gl.uniform4fv(this.olU.uBaseColor, pr.mat.baseColor);
      gl.uniform1f(this.olU.uAlphaCutoff, pr.mat.alphaCutoff);
      gl.uniform1f(this.olU.uMatType, pr.mat.matType);
      gl.uniform1f(this.olU.uOutlineWidth, pr.mat.outlineWidth);
      gl.bindVertexArray(pr.vao);
      gl.drawElements(gl.TRIANGLES, pr.indexCount, gl.UNSIGNED_INT, 0);
    }

    gl.cullFace(gl.BACK);
    gl.disable(gl.CULL_FACE);
  }

  // Snapshot the posed joint arrays of a VRM for Wind-Thunder Blink / Execution Afterimage Clones!
  snapshotBones(model) {
    return model.skins.map((sk) => new Float32Array(sk.boneData));
  }

  // Render translucent glowing Fresnel silhouette afterimage clone (雷遁殘影分身)
  drawGhost(model, instanceMat, boneSnapshots, env, color = [0.28, 0.96, 0.88], alpha = 0.55) {
    const gl = this.gl;
    const rootM = this._computeRootMat(model, instanceMat);
    gl.useProgram(this.ghostProg);
    gl.uniformMatrix4fv(this.ghU.uViewProj, false, env.vp);
    gl.uniformMatrix4fv(this.ghU.uLightVP, false, env.lightVp);
    gl.uniform3fv(this.ghU.uCamPos, env.camPos);
    gl.uniform3f(this.ghU.uGhostColor, color[0], color[1], color[2]);
    gl.uniform1f(this.ghU.uGhostAlpha, alpha);
    gl.uniform1f(this.ghU.uTime, env.time);
    gl.uniform1i(this.ghU.uBoneTex, 7);
    gl.uniform1i(this.ghU.uBaseTex, 8);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);

    let lastSkin = -1;
    for (const pr of model.primitives) {
      if (pr.mat.alphaMode === 2 || pr.mat.matType >= 3) continue;
      const skIdx = pr.skinIdx;
      const hasSk = skIdx >= 0 && boneSnapshots && boneSnapshots[skIdx];
      const drawM = hasSk ? rootM : mat4Mul(rootM, model.nodes[pr.nodeIdx].worldMat, this._mTmp2);
      gl.uniformMatrix4fv(this.ghU.uModel, false, drawM);
      gl.uniform1f(this.ghU.uSkinned, hasSk ? 1.0 : 0.0);
      if (hasSk && skIdx !== lastSkin) {
        lastSkin = skIdx;
        const snap = boneSnapshots[skIdx];
        const jCount = Math.min(MAX_JOINTS, Math.floor(snap.length / 16));
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D, this._ghostBoneTex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, jCount, gl.RGBA, gl.FLOAT, snap.subarray(0, jCount * 16));
      }
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, pr.mat.baseTex);
      gl.uniform1f(this.ghU.uAlphaCutoff, pr.mat.alphaCutoff);
      gl.uniform1f(this.ghU.uAlphaMode, pr.mat.alphaMode);
      gl.bindVertexArray(pr.vao);
      gl.drawElements(gl.TRIANGLES, pr.indexCount, gl.UNSIGNED_INT, 0);
    }
  }
}

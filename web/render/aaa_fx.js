// Next-Gen AAA WebGL2 Graphics Extensions for 《凡人修仙傳 · 黃楓血禁》
// 1. Exact deterministic mirror of Blood's terrain_height(x, z)
// 2. GPU Instanced 3D Swaying Grass Sea (up to 14,000 3-blade clumps = 42,000 blades) + 360 Valley Fireflies
// 3. GPU 3D HDR Sword-Qi Ribbon Trails for active flying swords

import { sphereInFrustum } from "./gl_context.js";

const ALTAR_X = 0.0, ALTAR_Z = 0.0, ALTAR_Y = 2.4;
const POND_X = 24.0, POND_Z = 12.0, WATER_Y = -0.35;
const PAGODA_X = 0.0, PAGODA_Z = -36.0, PAGODA_Y = 9.0;
const BLOOD_RIDGE_X = -34.0, BLOOD_RIDGE_Z = -6.0, BLOOD_RIDGE_Y = 5.2;
const HERB_GLEN_X = 8.0, HERB_GLEN_Z = 34.0;
const BRIDGE_X = 16.0, BRIDGE_Z = 7.85;
const SEVEN_MYST_X = 20.0, SEVEN_MYST_Z = 56.0, SEVEN_MYST_Y = 3.2;
const ANCIENT_RUINS_X = -28.0, ANCIENT_RUINS_Z = -68.0, ANCIENT_RUINS_Y = 7.4;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

function hashGrid(ix, iz) {
  let h = (Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ 0x517cc1b7) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return (h & 0x00ffffff) / 16777216.0;
}

function valueNoise2(x, z) {
  const fx = Math.floor(x);
  const fz = Math.floor(z);
  const ix = fx | 0;
  const iz = fz | 0;
  const tx = x - fx;
  const tz = z - fz;
  const ux = tx * tx * (3.0 - 2.0 * tx);
  const uz = tz * tz * (3.0 - 2.0 * tz);
  const a = hashGrid(ix, iz);
  const b = hashGrid(ix + 1, iz);
  const c = hashGrid(ix, iz + 1);
  const d = hashGrid(ix + 1, iz + 1);
  const ab = a + (b - a) * ux;
  const cd = c + (d - c) * ux;
  return ab + (cd - ab) * uz;
}

function fbm2(x, z) {
  let sum = 0.0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0.0;
  for (let i = 0; i < 4; i++) {
    sum += valueNoise2(x * freq + 17.3, z * freq - 9.7) * amp;
    norm += amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum / norm;
}

function ridged2(x, z) {
  const r1 = 1.0 - Math.abs(fbm2(x, z) * 2.0 - 1.0);
  const r2 = 1.0 - Math.abs(fbm2(x * 2.15 + 19.3, z * 2.15 - 13.7) * 2.0 - 1.0);
  const s1 = r1 * r1;
  const s2 = r2 * r2;
  return clamp(s1 * 0.68 + s2 * s1 * 0.42, 0.0, 1.0);
}

export function terrainHeightJS(x, z) {
  const n1 = fbm2(x * 0.028, z * 0.028);
  const n2 = fbm2(x * 0.082 + 41.0, z * 0.082 - 23.0);
  const ridgeHi = ridged2(x * 0.032 - 7.1, z * 0.032 + 11.4);
  const base = (n1 - 0.45) * 5.6 + (n2 - 0.5) * 1.45 + 0.8;

  const r = Math.hypot(x, z);
  const rimT = smoothstep(74.0, 126.0, r);
  const angle = Math.atan2(z, x);
  const spireWave = 0.42 + 0.58 * Math.abs(Math.sin(angle * 7.0 + n1 * 4.2));
  const crag = ridgeHi * 20.0 + ridged2(x * 0.085 + 3.0, z * 0.085 - 5.0) * 6.0;
  let h = base + rimT * rimT * (18.0 + 16.0 * spireWave + crag);

  const dAltar = Math.hypot(x - ALTAR_X, z - ALTAR_Z);
  if (dAltar < 15.2) {
    const blend = 1.0 - smoothstep(7.4, 15.2, dAltar);
    const tier = dAltar < 7.4
      ? ALTAR_Y
      : dAltar < 10.6
      ? lerp(ALTAR_Y - 0.72, ALTAR_Y, 1.0 - smoothstep(7.4, 10.6, dAltar))
      : ALTAR_Y - 0.72;
    h = lerp(h, tier, blend);
  }

  const dPond = Math.hypot(x - POND_X, z - POND_Z);
  if (dPond < 23.5) {
    const blend = 1.0 - smoothstep(10.0, 23.5, dPond);
    const cove = (n2 - 0.5) * 1.4;
    const basin = -2.45 + smoothstep(0.0, 15.2, dPond + cove) * 2.25;
    h = lerp(h, basin, blend);
  }

  const dPagoda = Math.hypot(x - PAGODA_X, z - PAGODA_Z);
  if (dPagoda < 22.0) {
    const blend = 1.0 - smoothstep(8.2, 22.0, dPagoda);
    h = lerp(h, PAGODA_Y, blend);
  }
  if (z < -8.0 && z > -30.0 && Math.abs(x) < 6.5) {
    const pathT = clamp((-z - 8.0) / 22.0, 0.0, 1.0);
    const smoothT = smoothstep(0.0, 1.0, pathT);
    const stepsN = 18.0;
    const stPhase = smoothT * stepsN;
    const stFloor = Math.trunc(stPhase);
    const stFrac = smoothstep(0.15, 0.85, stPhase - stFloor);
    const steppedT = (stFloor + stFrac) / stepsN;
    const pathH = lerp(ALTAR_Y - 0.5, PAGODA_Y - 0.3, lerp(smoothT, steppedT, 0.45));
    const side = 1.0 - smoothstep(2.6, 6.5, Math.abs(x));
    h = lerp(h, pathH, side * 0.88);
  }

  const dBlood = Math.hypot(x - BLOOD_RIDGE_X, z - BLOOD_RIDGE_Z);
  if (dBlood < 24.0) {
    const blend = 1.0 - smoothstep(11.5, 24.0, dBlood);
    h = lerp(h, BLOOD_RIDGE_Y, blend);
  }

  const dGlen = Math.hypot(x - HERB_GLEN_X, z - HERB_GLEN_Z);
  if (dGlen < 19.0) {
    const blend = 1.0 - smoothstep(9.0, 19.0, dGlen);
    const meadow = 1.15 + Math.sin(x * 0.14) * 0.45 + Math.cos(z * 0.14) * 0.45;
    h = lerp(h, meadow, blend);
  }

  // Biome 5: Seven Mysteries Memorial Glen (七玄舊居 · 厲飛雨碑) at (20, 56)
  const dSeven = Math.hypot(x - SEVEN_MYST_X, z - SEVEN_MYST_Z);
  if (dSeven < 20.0) {
    const blend = 1.0 - smoothstep(9.5, 20.0, dSeven);
    h = lerp(h, SEVEN_MYST_Y, blend);
  }

  // Biome 6: Northern Ancient Teleportation Array Ruins (北境古傳送陣遺跡) at (-28, -68)
  const dRuins = Math.hypot(x - ANCIENT_RUINS_X, z - ANCIENT_RUINS_Z);
  if (dRuins < 24.0) {
    const blend = 1.0 - smoothstep(11.0, 24.0, dRuins);
    const tier = dRuins < 8.5 ? ANCIENT_RUINS_Y : (ANCIENT_RUINS_Y - 0.65);
    h = lerp(h, tier, blend);
  }
  if (z < -36.0 && z > -68.0 && x < 4.0 && x > -34.0) {
    const tPass = clamp((-z - 36.0) / 32.0, 0.0, 1.0);
    const idealX = lerp(-3.0, ANCIENT_RUINS_X, tPass);
    const sideD = Math.abs(x - idealX);
    if (sideD < 7.5) {
      const side = 1.0 - smoothstep(3.2, 7.5, sideD);
      const passH = lerp(PAGODA_Y - 0.8, ANCIENT_RUINS_Y, smoothstep(0.0, 1.0, tPass));
      h = lerp(h, passH, side * 0.85);
    }
  }
  return h;
}

function compileSh(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`AAA FX shader error: ${gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}
function linkProg(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compileSh(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compileSh(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(`AAA FX link error: ${gl.getProgramInfoLog(p)}`);
  }
  return p;
}

// ---- 1. GPU Instanced Swaying Grass Sea & Valley Fireflies ----
const GRASS_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aLocalPos;
layout(location = 1) in vec3 aLocalNrm;
layout(location = 2) in float aHeightFrac;
layout(location = 3) in vec4 iPosScale;   // xyz = world base, w = height/width scale
layout(location = 4) in vec4 iMeta;       // x = yaw, y = biome (0=jade,1=autumn,2=reed,3=crimson), z = shadeVar, w = seed

uniform mat4 uViewProj;
uniform mat4 uLightVP;
uniform vec3 uCamPos;
uniform vec3 uPlayerPos;
uniform float uTime;
uniform float uMaxDist;

out vec3 vWorldPos;
out vec3 vNormal;
out float vH;
out float vBiome;
out float vShade;
out float vFade;
out vec4 vShadowCoord;

void main() {
  vec3 base = iPosScale.xyz;
  float sc = iPosScale.w;
  float camDist = length(uCamPos.xz - base.xz);
  float distFade = 1.0 - smoothstep(uMaxDist * 0.68, uMaxDist, camDist);
  if (distFade <= 0.002) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vFade = 0.0;
    return;
  }

  float yaw = iMeta.x;
  float c = cos(yaw), s = sin(yaw);
  float hScale = sc * (0.45 + 0.55 * distFade);
  vec3 lp = vec3(aLocalPos.x * sc, aLocalPos.y * hScale, aLocalPos.z * sc);
  vec3 rp = vec3(lp.x * c - lp.z * s, lp.y, lp.x * s + lp.z * c);
  vec3 rn = normalize(vec3(aLocalNrm.x * c - aLocalNrm.z * s, aLocalNrm.y, aLocalNrm.x * s + aLocalNrm.z * c));

  // Dual-octave rolling Yellow Maple Valley mountain wind wave
  float bend = aHeightFrac * aHeightFrac;
  float windWave = sin(uTime * 1.65 + base.x * 0.14 + base.z * 0.11 + iMeta.w * 2.1)
                 + 0.42 * sin(uTime * 3.15 + base.x * 0.34 - base.z * 0.27 + iMeta.w * 5.0);
  float windAmt = (0.14 + 0.12 * step(1.5, iMeta.y)) * sc;
  rp.x += windWave * windAmt * bend;
  rp.z += cos(uTime * 1.32 + base.z * 0.16 - base.x * 0.09) * windAmt * 0.55 * bend;
  rp.y -= abs(windWave) * 0.045 * sc * bend;

  // Real-time player boot trample displacement (grass parts smoothly around Han Li!)
  vec2 toG = base.xz - uPlayerPos.xz;
  float pDist = length(toG);
  float pDy = abs(uPlayerPos.y - base.y);
  if (pDist < 1.85 && pDy < 2.2) {
    float push = smoothstep(1.85, 0.22, pDist) * bend;
    vec2 pushDir = pDist > 0.01 ? (toG / pDist) : vec2(1.0, 0.0);
    rp.xz += pushDir * (push * 0.52 * sc);
    rp.y -= push * 0.24 * sc;
  }

  vec3 wp = base + rp;
  vWorldPos = wp;
  vNormal = normalize(mix(vec3(0.0, 1.0, 0.0), rn, 0.65));
  vH = aHeightFrac;
  vBiome = iMeta.y;
  vShade = iMeta.z;
  vFade = distFade;
  vShadowCoord = uLightVP * vec4(wp + vec3(0.0, 0.12, 0.0), 1.0);
  gl_Position = uViewProj * vec4(wp, 1.0);
}
`;

const GRASS_FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;

in vec3 vWorldPos;
in vec3 vNormal;
in float vH;
in float vBiome;
in float vShade;
in float vFade;
in vec4 vShadowCoord;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform sampler2DShadow uShadowMap;

float sampleShadowSimple(vec4 sc) {
  vec3 proj = sc.xyz / max(sc.w, 0.0001) * 0.5 + 0.5;
  if (proj.x <= 0.02 || proj.x >= 0.98 || proj.y <= 0.02 || proj.y >= 0.98 || proj.z > 0.995) return 1.0;
  float z = proj.z - 0.0014;
  float texel = 1.4 / float(textureSize(uShadowMap, 0).x);
  float s = texture(uShadowMap, vec3(proj.xy, z)) * 0.5
          + texture(uShadowMap, vec3(proj.xy + vec2(texel, texel), z)) * 0.25
          + texture(uShadowMap, vec3(proj.xy - vec2(texel, texel), z)) * 0.25;
  float edge = max(abs(proj.x - 0.5), abs(proj.y - 0.5));
  return mix(s, 1.0, smoothstep(0.40, 0.48, edge));
}

void main() {
  if (vFade <= 0.005) discard;
  vec3 N = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(uSunDir);

  // Biome-authentic Song Xianxia botanical palette (linear HDR harmonized with valley soil)
  vec3 rootCol, tipCol;
  if (vBiome < 0.5) {
    // Lush Yellow-Maple Valley olive-moss meadow transitioning to warm sunlit sage tips
    rootCol = vec3(0.042, 0.062, 0.026);
    tipCol  = mix(vec3(0.15, 0.22, 0.068), vec3(0.25, 0.24, 0.082), vShade);
  } else if (vBiome < 1.5) {
    // Autumn golden-amber fern & maple undergrowth
    rootCol = vec3(0.062, 0.046, 0.020);
    tipCol  = mix(vec3(0.32, 0.19, 0.052), vec3(0.40, 0.13, 0.044), vShade);
  } else if (vBiome < 2.5) {
    // Bamboo Lake shoreline reeds (emerald-teal base -> silver-gold plume tips)
    rootCol = vec3(0.030, 0.068, 0.048);
    tipCol  = mix(vec3(0.20, 0.27, 0.15), vec3(0.34, 0.31, 0.18), vShade);
  } else {
    // Western Blood Frontier Ridge withered bronze-crimson grass
    rootCol = vec3(0.058, 0.032, 0.022);
    tipCol  = mix(vec3(0.24, 0.10, 0.048), vec3(0.31, 0.085, 0.044), vShade);
  }

  vec3 baseCol = mix(rootCol, tipCol, smoothstep(0.05, 0.96, vH));
  // Ground-contact root AO makes grass sea feel deeply rooted in the soil!
  float rootAo = mix(0.42, 1.08, smoothstep(0.0, 0.72, vH));
  float shadow = sampleShadowSimple(vShadowCoord);

  // Soft botanical wrapped diffuse + dramatic sunlit backlit blade translucency!
  float ndotl = clamp((dot(N, L) * 0.55 + 0.45), 0.0, 1.0);
  float backLit = pow(max(dot(-V, L), 0.0), 2.8) * vH * 0.85;
  vec3 skyAmb = mix(vec3(0.11, 0.09, 0.06), mix(uSkyHorizon * 0.38, uSkyZenith * 0.55, 0.45), 0.35 + 0.65 * vH);
  vec3 lit = baseCol * (skyAmb * 0.88 + uSunColor * 1.48 * ndotl * shadow) * rootAo
           + baseCol * uSunColor * backLit * (0.28 + 0.72 * shadow);

  // Crisp golden rim highlight along sunlit grass tips
  float tipSpec = pow(1.0 - max(dot(N, V), 0.0), 3.0) * vH * vH * (0.25 + 0.75 * shadow);
  lit += uSunColor * tipSpec * 0.18;

  // Height-aware dusk fog matching SCENE_FS 1:1
  float dist = length(uCamPos - vWorldPos);
  float heightMist = exp(-max(vWorldPos.y - 0.4, 0.0) * 0.088);
  float fogAmt = clamp(1.0 - exp(-dist * uFogDensity * (0.65 + 0.62 * heightMist)), 0.0, 0.88);
  float sunScatter = pow(max(dot(-V, L), 0.0), 5.0);
  vec3 dynamicFog = mix(uFogColor, uSunColor * 1.08, sunScatter * 0.52);
  lit = mix(lit, dynamicFog, fogAmt);

  fragColor = vec4(lit, 1.0);
}
`;

// Ambient Realm Spirit Motes (Valley Fireflies, Starry Sea Starlight, Frost Snow, Abyss Embers, Tomb Sparks)
const FIREFLY_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 iBasePhase; // xyz = anchor, w = phase
layout(location = 2) in vec2 iMeta;      // x = size, y = colorMix (0=primary tint, 1=secondary tint)

uniform mat4 uViewProj;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTime;
uniform float uUseArenaY;
uniform float uDriftY;

out vec2 vUv;
out float vPulse;
out float vColorMix;

void main() {
  float ph = iBasePhase.w;
  vec3 p = iBasePhase.xyz;
  if (uUseArenaY > 0.5) {
    p.y = 2.8 + fract(ph * 13.37 + uTime * uDriftY) * 11.5;
  }
  p.x += sin(uTime * 0.52 + ph * 6.283) * 1.45;
  p.z += cos(uTime * 0.46 + ph * 4.712) * 1.45;
  p.y += sin(uTime * 1.15 + ph * 9.424) * 0.55;
  float pulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 2.4 + ph * 18.85), 2.0);
  float sz = iMeta.x * (0.75 + 0.45 * pulse);
  vec3 wp = p + (uCamRight * aCorner.x + uCamUp * aCorner.y) * sz;
  vUv = aCorner;
  vPulse = pulse;
  vColorMix = iMeta.y;
  gl_Position = uViewProj * vec4(wp, 1.0);
}
`;

const FIREFLY_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in float vPulse;
in float vColorMix;
out vec4 fragColor;

uniform vec3 uMoteColA;
uniform vec3 uMoteColB;

void main() {
  float r2 = dot(vUv, vUv);
  if (r2 > 1.0) discard;
  float glow = exp(-r2 * 4.8);
  float core = exp(-r2 * 18.0);
  vec3 tint = mix(uMoteColA, uMoteColB, vColorMix);
  vec3 col = (tint * glow + vec3(1.3, 1.25, 1.05) * core) * vPulse * 0.92;
  fragColor = vec4(col, 0.0);
}
`;

export class GrassFieldRenderer {
  constructor(gl) {
    this.gl = gl;
    this.prog = linkProg(gl, GRASS_VS, GRASS_FS);
    this.u = {
      vp: gl.getUniformLocation(this.prog, "uViewProj"),
      lightVp: gl.getUniformLocation(this.prog, "uLightVP"),
      camPos: gl.getUniformLocation(this.prog, "uCamPos"),
      playerPos: gl.getUniformLocation(this.prog, "uPlayerPos"),
      time: gl.getUniformLocation(this.prog, "uTime"),
      maxDist: gl.getUniformLocation(this.prog, "uMaxDist"),
      sunDir: gl.getUniformLocation(this.prog, "uSunDir"),
      sunColor: gl.getUniformLocation(this.prog, "uSunColor"),
      skyZenith: gl.getUniformLocation(this.prog, "uSkyZenith"),
      skyHorizon: gl.getUniformLocation(this.prog, "uSkyHorizon"),
      fogColor: gl.getUniformLocation(this.prog, "uFogColor"),
      fogDensity: gl.getUniformLocation(this.prog, "uFogDensity"),
      shadowMap: gl.getUniformLocation(this.prog, "uShadowMap"),
    };

    this.fireflyProg = linkProg(gl, FIREFLY_VS, FIREFLY_FS);
    this.ffU = {
      vp: gl.getUniformLocation(this.fireflyProg, "uViewProj"),
      camRight: gl.getUniformLocation(this.fireflyProg, "uCamRight"),
      camUp: gl.getUniformLocation(this.fireflyProg, "uCamUp"),
      time: gl.getUniformLocation(this.fireflyProg, "uTime"),
      useArenaY: gl.getUniformLocation(this.fireflyProg, "uUseArenaY"),
      driftY: gl.getUniformLocation(this.fireflyProg, "uDriftY"),
      colA: gl.getUniformLocation(this.fireflyProg, "uMoteColA"),
      colB: gl.getUniformLocation(this.fireflyProg, "uMoteColB"),
    };

    this._buildGrassGeometry();
    this._buildFireflies();
  }

  _buildGrassGeometry() {
    const gl = this.gl;
    // 5 lush curved tapered blades per tuft (25 tris = 75 verts per clump -> 70,000 individual swaying blades at Ultra!)
    const bladeVerts = [];
    const pushV = (x, y, z, nx, ny, nz, h) => {
      bladeVerts.push(x, y, z, nx, ny, nz, h);
    };
    const bladeAngles = [0.0, 1.26, 2.51, 3.77, 5.03];
    const bladeOffsets = [
      [0.0, 0.0],
      [0.14, -0.07],
      [-0.12, 0.11],
      [0.08, 0.15],
      [-0.15, -0.09],
    ];
    for (let b = 0; b < 5; b++) {
      const ang = bladeAngles[b] + (b % 2 === 0 ? 0.18 : -0.16);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const ox = bladeOffsets[b][0], oz = bladeOffsets[b][1];
      const hMul = b === 0 ? 1.10 : b === 1 ? 0.88 : b === 2 ? 0.98 : b === 3 ? 0.78 : 0.92;
      const w0 = 0.092, w1 = 0.064, w2 = 0.030;
      const y0 = -0.05, y1 = 0.27 * hMul, y2 = 0.56 * hMul, y3 = 0.84 * hMul;
      const lean1 = 0.06, lean2 = 0.17, lean3 = 0.30;
      const pt = (lx, ly, lz) => [
        ox + lx * ca - lz * sa,
        ly,
        oz + lx * sa + lz * ca,
      ];
      const nx = -sa * 0.45, ny = 0.85, nz = ca * 0.45;
      const p0L = pt(-w0, y0, 0), p0R = pt(w0, y0, 0);
      const p1L = pt(-w1, y1, lean1), p1R = pt(w1, y1, lean1);
      const p2L = pt(-w2, y2, lean2), p2R = pt(w2, y2, lean2);
      const p3T = pt(0.0, y3, lean3);
      // Seg 0
      pushV(...p0L, nx, ny, nz, 0.0); pushV(...p0R, nx, ny, nz, 0.0); pushV(...p1R, nx, ny, nz, 0.34);
      pushV(...p0L, nx, ny, nz, 0.0); pushV(...p1R, nx, ny, nz, 0.34); pushV(...p1L, nx, ny, nz, 0.34);
      // Seg 1
      pushV(...p1L, nx, ny, nz, 0.34); pushV(...p1R, nx, ny, nz, 0.34); pushV(...p2R, nx, ny, nz, 0.70);
      pushV(...p1L, nx, ny, nz, 0.34); pushV(...p2R, nx, ny, nz, 0.70); pushV(...p2L, nx, ny, nz, 0.70);
      // Tip triangle
      pushV(...p2L, nx, ny, nz, 0.70); pushV(...p2R, nx, ny, nz, 0.70); pushV(...p3T, nx, ny, nz, 1.0);
    }
    this.vertsPerClump = bladeVerts.length / 7;

    // Scatter 14,400 deterministic tufts across the expanded 112m Yellow Maple Valley,
    // partitioned into a 4x4 frustum-culled spatial grid so only visible sectors render!
    const MAX_CLUMPS = 14400;
    const GRID_N = 4;
    const GRID_HALF = 98.0;
    const CELL_SZ = (GRID_HALF * 2.0) / GRID_N;
    const buckets = Array.from({ length: GRID_N * GRID_N }, () => ({
      data: [],
      minX: Infinity, maxX: -Infinity,
      minY: Infinity, maxY: -Infinity,
      minZ: Infinity, maxZ: -Infinity,
    }));

    let rng = 20270101 >>> 0;
    const nextRand = () => {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      return (rng & 0x00ffffff) / 16777216.0;
    };

    let count = 0;
    let attempts = 0;
    while (count < MAX_CLUMPS && attempts < MAX_CLUMPS * 6) {
      attempts++;
      const r = Math.sqrt(nextRand()) * 96.0;
      const th = nextRand() * Math.PI * 2.0;
      const x = Math.cos(th) * r;
      const z = Math.sin(th) * r;

      // Exclude Central Taiji Altar paved stone terraces
      const dAltar = Math.hypot(x - ALTAR_X, z - ALTAR_Z);
      if (dAltar < 11.4) continue;
      // Exclude Northern Pagoda stone stairway & summit foundation
      if (z < -7.5 && z > -32.0 && Math.abs(x) < 4.6) continue;
      const dPagoda = Math.hypot(x - PAGODA_X, z - PAGODA_Z);
      if (dPagoda < 10.2) continue;
      // Exclude curved wooden bridge deck
      if (Math.hypot(x - BRIDGE_X, z - BRIDGE_Z) < 6.2) continue;
      // Exclude central Blood Ridge ritual altar stones
      const dBlood = Math.hypot(x - BLOOD_RIDGE_X, z - BLOOD_RIDGE_Z);
      if (dBlood < 12.6) continue;
      // Exclude Northern Ancient Teleportation Array stone plaza & Li Feiyu memorial stele
      const dRuins = Math.hypot(x - ANCIENT_RUINS_X, z - ANCIENT_RUINS_Z);
      if (dRuins < 11.5) continue;
      const dSeven = Math.hypot(x - SEVEN_MYST_X, z - SEVEN_MYST_Z);
      if (dSeven < 5.5) continue;

      const y = terrainHeightJS(x, z);
      // Exclude Bamboo Lake deep water
      if (y < WATER_Y + 0.14) continue;
      // Exclude sheer cliff walls (compute finite-difference slope)
      const hx = terrainHeightJS(x + 0.7, z);
      const hz = terrainHeightJS(x, z + 0.7);
      const slope = Math.hypot(hx - y, hz - y) / 0.7;
      if (slope > 0.62) continue;

      // Classify biome naturally by proximity to landmarks
      const dPond = Math.hypot(x - POND_X, z - POND_Z);
      const dGlen = Math.hypot(x - HERB_GLEN_X, z - HERB_GLEN_Z);
      let biome = 0.0; // Lush emerald valley grass
      let sc = 0.72 + nextRand() * 0.68;
      if (dPond < 21.5 && y < WATER_Y + 1.45) {
        biome = 2.0; // Tall Bamboo Lake shoreline reeds
        sc = 1.05 + nextRand() * 0.78;
      } else if (dBlood < 24.5) {
        biome = 3.0; // Withered Western Frontier crimson grass
        sc = 0.68 + nextRand() * 0.52;
      } else if (dGlen < 18.0 || dSeven < 21.0 || fbm2(x * 0.075 + 9.2, z * 0.075 - 4.1) > 0.56) {
        biome = 1.0; // Golden-amber autumn meadow ferns & maple undergrowth
        sc = 0.78 + nextRand() * 0.70;
      }

      const gx = clamp(Math.floor((x + GRID_HALF) / CELL_SZ), 0, GRID_N - 1);
      const gz = clamp(Math.floor((z + GRID_HALF) / CELL_SZ), 0, GRID_N - 1);
      const b = buckets[gz * GRID_N + gx];
      b.data.push(x, y, z, sc, nextRand() * Math.PI * 2.0, biome, nextRand(), nextRand() * 6.283);
      if (x < b.minX) b.minX = x; if (x > b.maxX) b.maxX = x;
      if (y < b.minY) b.minY = y; if (y > b.maxY) b.maxY = y;
      if (z < b.minZ) b.minZ = z; if (z > b.maxZ) b.maxZ = z;
      count++;
    }
    this.maxClumps = count;

    // Shared static blade mesh VBO
    const meshBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(bladeVerts), gl.STATIC_DRAW);
    const vStride = 7 * 4;
    const iStride = 8 * 4;

    this.sectors = [];
    for (const b of buckets) {
      const secCount = b.data.length / 8;
      if (secCount === 0) continue;
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, meshBuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, vStride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, vStride, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, vStride, 24);

      const instBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.data), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 4, gl.FLOAT, false, iStride, 0);
      gl.vertexAttribDivisor(3, 1);
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4, 4, gl.FLOAT, false, iStride, 16);
      gl.vertexAttribDivisor(4, 1);
      gl.bindVertexArray(null);

      const cx = (b.minX + b.maxX) * 0.5;
      const cy = (b.minY + b.maxY) * 0.5 + 0.5;
      const cz = (b.minZ + b.maxZ) * 0.5;
      const radius = Math.hypot((b.maxX - b.minX) * 0.5, (b.maxY - b.minY) * 0.5 + 1.2, (b.maxZ - b.minZ) * 0.5) + 1.5;
      this.sectors.push({ vao, count: secCount, cx, cy, cz, radius });
    }
  }

  _buildFireflies() {
    const gl = this.gl;
    const COUNT = 360;
    const data = new Float32Array(COUNT * 6);
    let rng = 99887711 >>> 0;
    const nextRand = () => {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      return (rng & 0x00ffffff) / 16777216.0;
    };
    for (let i = 0; i < COUNT; i++) {
      const r = 4.0 + Math.sqrt(nextRand()) * 54.0;
      const th = nextRand() * Math.PI * 2.0;
      const x = Math.cos(th) * r;
      const z = Math.sin(th) * r;
      const y = Math.max(terrainHeightJS(x, z), WATER_Y + 0.25) + 0.55 + nextRand() * 3.8;
      const o = i * 6;
      data[o] = x;
      data[o + 1] = y;
      data[o + 2] = z;
      data[o + 3] = nextRand();
      data[o + 4] = 0.08 + nextRand() * 0.11;
      data[o + 5] = Math.hypot(x - POND_X, z - POND_Z) < 22.0 ? 0.85 : (nextRand() < 0.32 ? 0.75 : 0.12);
    }
    this.fireflyCount = COUNT;

    this.ffVao = gl.createVertexArray();
    gl.bindVertexArray(this.ffVao);
    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]);
    const qb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = 6 * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 16);
    gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
  }

  drawGrass(gl, vp, lightVp, header, shadowTex, qualityTier = 2, frustumPlanes = null) {
    const densityFrac = qualityTier >= 2 ? 0.68 : qualityTier === 1 ? 0.42 : 0.22;
    const maxDist = qualityTier >= 2 ? 64.0 : qualityTier === 1 ? 52.0 : 40.0;
    if (!this.sectors || this.sectors.length === 0) return;

    const camX = header[32], camZ = header[34];

    gl.useProgram(this.prog);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);

    gl.uniformMatrix4fv(this.u.vp, false, vp);
    gl.uniformMatrix4fv(this.u.lightVp, false, lightVp);
    gl.uniform3f(this.u.camPos, camX, header[33], camZ);
    gl.uniform3f(this.u.playerPos, header[58], header[59], header[60]);
    gl.uniform1f(this.u.time, header[51]);
    gl.uniform1f(this.u.maxDist, maxDist);
    gl.uniform3f(this.u.sunDir, header[35], header[36], header[37]);
    gl.uniform3f(this.u.sunColor, header[38], header[39], header[40]);
    gl.uniform3f(this.u.skyZenith, header[41], header[42], header[43]);
    gl.uniform3f(this.u.skyHorizon, header[44], header[45], header[46]);
    gl.uniform3f(this.u.fogColor, header[47], header[48], header[49]);
    gl.uniform1f(this.u.fogDensity, header[50]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.uniform1i(this.u.shadowMap, 0);

    for (let i = 0; i < this.sectors.length; i++) {
      const sec = this.sectors[i];
      if (Math.hypot(sec.cx - camX, sec.cz - camZ) > maxDist + sec.radius) continue;
      if (frustumPlanes && !sphereInFrustum(frustumPlanes, sec.cx, sec.cy, sec.cz, sec.radius)) continue;
      const drawCount = Math.max(1, Math.floor(sec.count * densityFrac));
      gl.bindVertexArray(sec.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, this.vertsPerClump, drawCount);
    }
    gl.bindVertexArray(null);
  }

  drawFireflies(gl, vp, view, time, qualityTier = 2, zone = 0) {
    const count = qualityTier >= 2 ? this.fireflyCount : qualityTier === 1 ? 220 : 100;
    let colA = [1.45, 1.05, 0.38];
    let colB = [0.45, 1.35, 1.08];
    let useArenaY = 0.0;
    let driftY = 0.0;
    if (zone === 5) {
      // Starry Sea: luminous violet starlight & celestial gold motes
      colA = [0.94, 0.56, 1.50];
      colB = [1.38, 1.12, 0.52];
      useArenaY = 1.0;
      driftY = 0.025;
    } else if (zone === 1) {
      // Frost Palace: falling crystalline glacial snow-sparks
      colA = [0.64, 1.26, 1.52];
      colB = [1.14, 1.36, 1.52];
      useArenaY = 1.0;
      driftY = -0.055;
    } else if (zone === 2) {
      // Demon Abyss: rising crimson-violet magma embers
      colA = [1.50, 0.34, 0.42];
      colB = [1.12, 0.38, 1.42];
      useArenaY = 1.0;
      driftY = 0.065;
    } else if (zone === 3) {
      // Nine-Heavens Sword Tomb: imperial golden thunder-sparks
      colA = [1.50, 1.20, 0.38];
      colB = [0.54, 1.28, 1.50];
      useArenaY = 1.0;
      driftY = 0.045;
    }
    gl.useProgram(this.fireflyProg);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    gl.uniformMatrix4fv(this.ffU.vp, false, vp);
    gl.uniform3f(this.ffU.camRight, view[0], view[4], view[8]);
    gl.uniform3f(this.ffU.camUp, view[1], view[5], view[9]);
    gl.uniform1f(this.ffU.time, time);
    gl.uniform1f(this.ffU.useArenaY, useArenaY);
    gl.uniform1f(this.ffU.driftY, driftY);
    gl.uniform3f(this.ffU.colA, colA[0], colA[1], colA[2]);
    gl.uniform3f(this.ffU.colB, colB[0], colB[1], colB[2]);
    gl.bindVertexArray(this.ffVao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
    gl.bindVertexArray(null);
  }
}

// ---- 2. GPU 3D HDR Sword-Qi Ribbon Trails (劍氣絲帶拖尾) ----
const RIBBON_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aColor;
layout(location = 2) in vec2 aUv; // x = across ribbon (0..1), y = life fade (0=tail..1=head)

uniform mat4 uViewProj;
out vec4 vColor;
out vec2 vUv;

void main() {
  vColor = aColor;
  vUv = aUv;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const RIBBON_FS = `#version 300 es
precision highp float;
in vec4 vColor;
in vec2 vUv;
out vec4 fragColor;

void main() {
  float across = abs(vUv.x * 2.0 - 1.0);
  float core = exp(-across * across * 9.5);
  float silk = pow(clamp(1.0 - across, 0.0, 1.0), 1.65);
  float tailFade = smoothstep(0.0, 0.35, vUv.y) * pow(clamp(vUv.y, 0.0, 1.0), 0.72);
  vec3 col = vColor.rgb * silk * 1.45 + vec3(1.15, 1.12, 0.96) * core * 0.95;
  float alpha = vColor.a * tailFade * silk;
  if (alpha < 0.004) discard;
  fragColor = vec4(col * alpha, 0.0);
}
`;

const MAX_TRAIL_SWORDS = 28;
const TRAIL_HISTORY = 13;
const FLOATS_PER_VERT = 9; // xyz, rgba, uv
const MAX_RIBBON_VERTS = MAX_TRAIL_SWORDS * (TRAIL_HISTORY - 1) * 6;

const AURA_PALETTES = [
  [0.24, 1.05, 0.86], // 0: Azure Jade (青竹蜂雲)
  [1.25, 0.94, 0.32], // 1: Sovereign Imperial Gold (辟邪金雷)
  [0.36, 0.92, 1.32], // 2: Qianlan Glacial Ice (乾藍寒冰)
  [1.25, 0.28, 0.24], // 3: Crimson Blood-Flame (血焰古魔)
  [0.92, 0.48, 1.45], // 4: Starlight Violet (紫靈星輝)
];

export class SwordRibbonRenderer {
  constructor(gl) {
    this.gl = gl;
    this.prog = linkProg(gl, RIBBON_VS, RIBBON_FS);
    this.uVp = gl.getUniformLocation(this.prog, "uViewProj");
    this.tracks = Array.from({ length: MAX_TRAIL_SWORDS }, () => ({
      pts: [],
      lastX: 0,
      lastY: 0,
      lastZ: 0,
      active: false,
    }));
    this.vertBufData = new Float32Array(MAX_RIBBON_VERTS * FLOATS_PER_VERT);

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.vertBufData.byteLength, gl.DYNAMIC_DRAW);
    const stride = FLOATS_PER_VERT * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 28);
    gl.bindVertexArray(null);
    this._lastTime = 0;
  }

  reset() {
    for (const tr of this.tracks) {
      tr.pts.length = 0;
      tr.active = false;
    }
  }

  updateAndDraw(gl, vp, camPos, instances, instCount, time, auraStyle = 0, school = 0, combatBoost = 0) {
    const dt = this._lastTime > 0 ? Math.max(0.001, Math.min(0.08, time - this._lastTime)) : 0.016;
    this._lastTime = time;
    const STRIDE = 28;

    // Collect live combat flying swords (meshId === 3 && scale < 2.2)
    const swords = [];
    for (let i = 0; i < instCount && swords.length < MAX_TRAIL_SWORDS; i++) {
      const base = i * STRIDE;
      if (Math.round(instances[base + 20]) !== 3) continue;
      const fx = instances[base + 8], fy = instances[base + 9], fz = instances[base + 10];
      const sc = Math.hypot(fx, fy, fz);
      if (sc > 2.2 || sc < 0.25) continue;
      const x = instances[base + 12];
      const y = instances[base + 13];
      const z = instances[base + 14];
      // Blade tip midpoint slightly ahead of hilt for dramatic arc trails
      const tipX = x + fx * 0.42;
      const tipY = y + fy * 0.42;
      const tipZ = z + fz * 0.42;
      swords.push({
        x: tipX, y: tipY, z: tipZ,
        r: instances[base + 16], g: instances[base + 17], b: instances[base + 18],
      });
    }

    const baseCol = school === 1
      ? [1.28, 0.96, 0.34]
      : school === 2
      ? [0.36, 0.95, 1.36]
      : (AURA_PALETTES[auraStyle % AURA_PALETTES.length] || AURA_PALETTES[0]);

    for (let i = 0; i < MAX_TRAIL_SWORDS; i++) {
      const tr = this.tracks[i];
      if (i < swords.length) {
        const sw = swords[i];
        const dist = tr.active ? Math.hypot(sw.x - tr.lastX, sw.y - tr.lastY, sw.z - tr.lastZ) : 0;
        // Teleport/zone reset breaks continuity cleanly instead of drawing across the map!
        if (!tr.active || dist > 11.0) {
          tr.pts.length = 0;
        }
        const spd = dist / dt;
        tr.lastX = sw.x; tr.lastY = sw.y; tr.lastZ = sw.z;
        tr.active = true;
        if (spd > 1.2 || tr.pts.length === 0) {
          tr.pts.push({
            x: sw.x, y: sw.y, z: sw.z,
            spd,
            t: time,
            r: clamp(baseCol[0] * 0.72 + sw.r * 0.42, 0.15, 1.6),
            g: clamp(baseCol[1] * 0.72 + sw.g * 0.42, 0.15, 1.6),
            b: clamp(baseCol[2] * 0.72 + sw.b * 0.42, 0.15, 1.6),
          });
          if (tr.pts.length > TRAIL_HISTORY) tr.pts.shift();
        }
      } else {
        tr.active = false;
      }
      // Expire stale ribbon samples (> 0.24s old)
      while (tr.pts.length > 0 && (time - tr.pts[0].t) > 0.24) {
        tr.pts.shift();
      }
    }

    // Build camera-facing triangle ribbons into dynamic vertex buffer
    let vCount = 0;
    const buf = this.vertBufData;
    const pushVert = (x, y, z, r, g, b, a, u, v) => {
      const o = vCount * FLOATS_PER_VERT;
      buf[o] = x; buf[o + 1] = y; buf[o + 2] = z;
      buf[o + 3] = r; buf[o + 4] = g; buf[o + 5] = b; buf[o + 6] = a;
      buf[o + 7] = u; buf[o + 8] = v;
      vCount++;
    };

    for (let i = 0; i < MAX_TRAIL_SWORDS; i++) {
      const pts = this.tracks[i].pts;
      if (pts.length < 2) continue;
      const n = pts.length;
      for (let k = 0; k < n - 1; k++) {
        const p0 = pts[k];
        const p1 = pts[k + 1];
        const tx = p1.x - p0.x, ty = p1.y - p0.y, tz = p1.z - p0.z;
        const tLen = Math.hypot(tx, ty, tz);
        if (tLen < 0.015) continue;

        const vx0 = camPos[0] - p0.x, vy0 = camPos[1] - p0.y, vz0 = camPos[2] - p0.z;
        let sx = ty * vz0 - tz * vy0;
        let sy = tz * vx0 - tx * vz0;
        let sz = tx * vy0 - ty * vx0;
        const sLen = Math.hypot(sx, sy, sz) || 1.0;
        sx /= sLen; sy /= sLen; sz /= sLen;

        const f0 = k / (n - 1);
        const f1 = (k + 1) / (n - 1);
        const spFactor0 = clamp((p0.spd - 2.0) / 18.0, 0.0, 1.0);
        const spFactor1 = clamp((p1.spd - 2.0) / 18.0, 0.0, 1.0);
        const w0 = (0.045 + 0.165 * spFactor0 + combatBoost * 0.06) * (0.30 + 0.70 * f0);
        const w1 = (0.045 + 0.165 * spFactor1 + combatBoost * 0.06) * (0.30 + 0.70 * f1);
        const a0 = clamp((0.18 + 0.76 * spFactor0 + combatBoost * 0.24) * f0, 0.0, 1.0);
        const a1 = clamp((0.18 + 0.76 * spFactor1 + combatBoost * 0.24) * f1, 0.0, 1.0);

        const l0x = p0.x - sx * w0, l0y = p0.y - sy * w0, l0z = p0.z - sz * w0;
        const r0x = p0.x + sx * w0, r0y = p0.y + sy * w0, r0z = p0.z + sz * w0;
        const l1x = p1.x - sx * w1, l1y = p1.y - sy * w1, l1z = p1.z - sz * w1;
        const r1x = p1.x + sx * w1, r1y = p1.y + sy * w1, r1z = p1.z + sz * w1;

        pushVert(l0x, l0y, l0z, p0.r, p0.g, p0.b, a0, 0.0, f0);
        pushVert(r0x, r0y, r0z, p0.r, p0.g, p0.b, a0, 1.0, f0);
        pushVert(r1x, r1y, r1z, p1.r, p1.g, p1.b, a1, 1.0, f1);

        pushVert(l0x, l0y, l0z, p0.r, p0.g, p0.b, a0, 0.0, f0);
        pushVert(r1x, r1y, r1z, p1.r, p1.g, p1.b, a1, 1.0, f1);
        pushVert(l1x, l1y, l1z, p1.r, p1.g, p1.b, a1, 0.0, f1);
      }
    }
    if (vCount === 0) return;

    gl.useProgram(this.prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.uniformMatrix4fv(this.uVp, false, vp);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, vCount * FLOATS_PER_VERT));
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, vCount);
    gl.bindVertexArray(null);
  }
}

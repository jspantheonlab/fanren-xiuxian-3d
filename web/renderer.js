import { createDonghuaTextures } from "./char_textures.js";
import { VrmCharacterEngine } from "./vrm_engine.js";
import { createSolidTex, loadBloodshotStudioAssets } from "./studio_assets.js";
import { GrassFieldRenderer, SwordRibbonRenderer } from "./aaa_fx.js";

// WebGL2 Photorealistic Wuxia + Stylized Donghua Character 3D Renderer (《凡人修仙傳》)
// Pipeline:
//   Pass 0: 2048x2048 Hardware-PCF Directional Shadow Map (dappled leaf cutout + feathered hair cards)
//   Pass 1: Linear HDR Bloodshot Physical Sky Panorama + Distant Ink Mountains + Blood Moon
//   Pass 2: Linear HDR Scene (Baked Bloodshot Mineral/Timber PBR + Hero Artifact GLBs +
//           VRM Anime Characters with 5-Harness Anisotropic Silk Weave Sheen)
//   Pass 2b: Crisp Thin Inverted-Hull Ink Outline Pass on Fallback Donghua Characters
//   Pass 3-5: Beer-Lambert Lake Water, Dusk Clouds, Additive Runes & Premultiplied Leaf/Spark Particles
//   Pass 6: Full HDR Post-Processing (SSAO, Separable Bloom, Sunset God-Rays, Bloodshot OCIO AgX
//           Film Stocks & InkWater Calligraphic Pulse Transitions)

const SHADOW_SIZE = 2048;

const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
out vec2 vNdc;
void main() {
  vec2 pos = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = pos;
  vNdc = pos * 2.0 - 1.0;
  gl_Position = vec4(vNdc, 0.9999, 1.0);
}
`;

// Linear HDR Sky Dome (tone-mapped once in final composite pass so sun & horizon naturally bloom)
const SKY_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
out vec4 fragColor;

uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uFogColor;
uniform float uTime;
uniform float uTribulation;
uniform float uBloodMoon;
uniform float uRealm;
uniform float uDayPhase;
uniform float uRain;
uniform float uZone;
uniform float uHasSkies;
uniform sampler2D uSkyDawn;
uniform sampler2D uSkyNoon;
uniform sampler2D uSkyDusk;
uniform sampler2D uSkyNight;

vec3 decodeSkyHdr(vec3 srgb) {
  vec3 lin = pow(max(srgb, vec3(0.0)), vec3(2.2));
  // Invert the soft compression shoulder x / (1 + 0.72*x) applied during bloodshot sky baking
  return lin / max(vec3(1.0) - lin * 0.72, vec3(0.14));
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += noise2(p) * a;
    p = p * 2.03 + vec2(11.3, 5.7);
    a *= 0.5;
  }
  return s;
}

void main() {
  vec4 farP = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 dir = normalize(farP.xyz / farP.w - uCamPos);
  vec3 sunD = normalize(uSunDir);

  float h = clamp(dir.y, -0.25, 1.0);
  float skyT = pow(clamp(h * 1.15 + 0.03, 0.0, 1.0), 0.55);
  vec3 col = mix(uSkyHorizon, uSkyZenith, skyT);

  // Blend in bloodshot physical Nishita/Hillaire atmospheric + cumulus sky panoramas!
  if (uHasSkies > 0.5) {
    float eqU = fract(atan(dir.x, dir.z) / 6.2831853 + 0.5 + uTime * 0.0022);
    float eqV = clamp(acos(clamp(dir.y, -1.0, 1.0)) / 3.14159265, 0.002, 0.998);
    vec2 eqUv = vec2(eqU, eqV);
    vec3 pDawn = decodeSkyHdr(texture(uSkyDawn, eqUv).rgb);
    vec3 pNoon = decodeSkyHdr(texture(uSkyNoon, eqUv).rgb);
    vec3 pDusk = decodeSkyHdr(texture(uSkyDusk, eqUv).rgb);
    vec3 pNight = decodeSkyHdr(texture(uSkyNight, eqUv).rgb);
    vec3 pano;
    if (uZone > 0.5 && uZone < 1.5) {
      // Frost Palace: crisp alpine clouds tinted crystalline glacial azure
      pano = mix(pNoon, pNight, 0.25) * vec3(0.68, 0.96, 1.18);
    } else if (uZone >= 1.5 && uZone < 2.5) {
      // Demon Abyss: brooding crimson-eclipse twilight clouds
      pano = mix(pDusk, pNight, 0.52) * vec3(1.12, 0.42, 0.52);
    } else if (uZone >= 2.5 && uZone < 3.5) {
      // Nine-Heavens Sword Tomb: storm-gold celestial cloud sea
      pano = mix(pDusk, pDawn, 0.42) * vec3(1.06, 0.92, 0.72);
    } else {
      // Overworld & PvP Arena: phase-locked to Blood WASM day_phase (Night -> Dawn -> Noon -> Dusk -> Night)
      float dp = fract(uDayPhase);
      if (dp < 0.25) pano = mix(pNight, pDawn, smoothstep(0.0, 0.25, dp));
      else if (dp < 0.50) pano = mix(pDawn, pNoon, smoothstep(0.25, 0.50, dp));
      else if (dp < 0.75) pano = mix(pNoon, pDusk, smoothstep(0.50, 0.75, dp));
      else pano = mix(pDusk, pNight, smoothstep(0.75, 1.0, dp));
      // Overcast misty silver veil during Spirit Rain
      float lumP = dot(pano, vec3(0.2126, 0.7152, 0.0722));
      pano = mix(pano, vec3(lumP) * vec3(0.72, 0.90, 0.94), uRain * 0.58);
    }
    // Preserve analytical fog/horizon ground harmony while letting physical upper atmosphere & clouds shine!
    float upperMask = smoothstep(-0.04, 0.16, dir.y);
    float panoWeight = mix(0.66, 0.36, uTribulation) * upperMask;
    col = mix(col, pano * 0.74 + col * 0.24, panoWeight);
  }

  // Physically-inspired warm Rayleigh/Mie sunset horizon scatter
  float sunDot = max(dot(dir, sunD), 0.0);
  float horizonBand = exp(-abs(dir.y - 0.035) * 9.0);
  col = mix(col, mix(uFogColor * 1.05, uSunColor * 1.12, pow(sunDot, 2.2) * 0.72), horizonBand * 0.64);

  // True HDR golden sun disc & atmospheric sunset corona (feeds HDR Bloom!)
  float sunDisc = smoothstep(0.9985, 0.9995, sunDot);
  col += uSunColor * (pow(sunDot, 260.0) * 2.4 + pow(sunDot, 24.0) * 0.52 + pow(sunDot, 4.5) * 0.18);
  col = mix(col, vec3(1.0, 0.94, 0.80) * 4.2, sunDisc);

  // Crimson Blood Moon hanging over the Western Yanyun Frontier
  vec3 moonDir = normalize(vec3(-0.78, 0.31, -0.22));
  float moonDot = dot(dir, moonDir);
  float moonDisc = smoothstep(0.9952, 0.9968, moonDot);
  float moonHalo = pow(max(moonDot, 0.0), 42.0) * 0.50 + pow(max(moonDot, 0.0), 8.0) * 0.10;
  vec3 moonCol = vec3(1.15, 0.26, 0.18) * (1.25 + 0.12 * sin(uTime * 1.4));
  col += vec3(0.92, 0.18, 0.14) * moonHalo * uBloodMoon;
  col = mix(col, moonCol, moonDisc * clamp(uBloodMoon * 1.15, 0.24, 1.0));

  // Painted multi-octave sunset clouds & subtle zenith twilight stars
  if (dir.y > 0.03) {
    vec2 starUv = dir.xz / (dir.y + 0.42) * 44.0;
    vec2 cell = floor(starUv);
    vec2 f = fract(starUv) - 0.5;
    float st = hash21(cell);
    if (st > 0.976) {
      float pt = smoothstep(0.13, 0.02, length(f));
      float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + st * 90.0);
      float starVis = smoothstep(0.28, 0.72, dir.y) * (0.25 + 0.50 * clamp(uRealm / 6.0, 0.0, 1.0));
      col += vec3(0.96, 0.94, 0.88) * pt * twinkle * starVis * 0.95;
    }

    vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.18 + vec2(uTime * 0.009, -uTime * 0.005);
    float cl1 = fbm(cloudUv);
    float cl2 = fbm(cloudUv * 2.25 + vec2(4.1, -2.7));
    float cl = cl1 * 0.70 + cl2 * 0.30;
    float cloudMask = smoothstep(0.46, 0.78, cl) * smoothstep(0.04, 0.24, dir.y) * smoothstep(0.95, 0.42, dir.y);
    // Silver-gold backlit cloud rims toward sun, cool indigo-umber cloud bellies
    vec3 cloudShadow = mix(uSkyZenith * 1.15, uFogColor * 0.78, 0.55);
    vec3 cloudLit = mix(uSkyHorizon * 1.25, uSunColor * 1.55, pow(sunDot, 2.2) * 0.82);
    float rimLit = smoothstep(0.42, 0.78, cl2 * 0.60 + sunDot * 0.62);
    vec3 cloudTint = mix(cloudShadow, cloudLit, rimLit);
    cloudTint = mix(cloudTint, vec3(0.44, 0.28, 0.56), uTribulation * 0.68);
    col = mix(col, cloudTint, cloudMask * 0.62);

    // Subtle Celestial Aurora at high cultivation realms
    float auroraAmt = smoothstep(5.0, 8.8, uRealm) * (1.0 - uTribulation * 0.65);
    if (auroraAmt > 0.01) {
      float rib = sin(dir.x * 6.5 + dir.z * 4.5 + uTime * 0.48 + cl1 * 3.2);
      float band = smoothstep(0.78, 0.98, rib) * smoothstep(0.22, 0.58, dir.y);
      col += mix(vec3(0.32, 0.86, 0.68), vec3(0.98, 0.76, 0.36), 0.5 + 0.5 * sin(dir.x * 2.8 + uTime * 0.25)) * band * auroraAmt * 0.34;
    }
  }

  // Three layered Song-scroll distant craggy ink-wash mountain ranges (遠山含黛)
  float az = atan(dir.z, dir.x);
  float ridgeFar = 0.078 + 0.056 * abs(sin(az * 4.0 + 0.6)) + 0.032 * sin(az * 13.0 - 1.2) + 0.014 * cos(az * 27.0);
  float ridgeMid = 0.048 + 0.044 * abs(sin(az * 6.0 + 2.1)) + 0.022 * cos(az * 19.0 + 0.5);
  float ridgeNear = 0.022 + 0.032 * abs(sin(az * 9.0 - 0.6)) + 0.014 * cos(az * 25.0 + 1.4);

  vec3 sunMist = mix(uFogColor, uSunColor * 1.02, pow(sunDot, 3.0) * 0.48);
  if (dir.y < ridgeFar) {
    vec3 inkFar = mix(sunMist * 0.84, uSkyZenith * 1.15, 0.32);
    col = mix(col, inkFar, smoothstep(ridgeFar, ridgeFar - 0.012, dir.y) * 0.80);
  }
  if (dir.y < ridgeMid) {
    vec3 inkMid = mix(sunMist * 0.62, uSkyZenith * 0.90, 0.44);
    col = mix(col, inkMid, smoothstep(ridgeMid, ridgeMid - 0.010, dir.y) * 0.88);
  }
  if (dir.y < ridgeNear) {
    vec3 inkNear = mix(sunMist * 0.42, uSkyZenith * 0.68, 0.50);
    col = mix(col, inkNear, smoothstep(ridgeNear, ridgeNear - 0.008, dir.y) * 0.94);
  }

  fragColor = vec4(col, 1.0);
}
`;

// Shared vertex animation & botanical foliage alpha-cutout GLSL snippets
const VERT_ANIM_GLSL = `
vec3 animateLocalPos(vec3 pos, float mat, vec3 worldOrigin, float flags, float t, float moveSpd, float walkPh, float atkProg) {
  vec3 p = pos;
  // Subtle calm ripples for Ink-Jade Lake Water (flag bit 4)
  if (mod(floor(flags / 4.0), 2.0) > 0.5) {
    float wave = sin(p.x * 0.52 + t * 1.65) * 0.032 + cos(p.z * 0.58 - t * 1.35) * 0.032;
    p.y += wave;
  }
  bool isDonghua = mod(floor(flags / 512.0), 2.0) > 0.5;
  // Living character breathing, graceful stride & flowing hair/sleeve breeze (flag bit 256)
  if (mod(floor(flags / 256.0), 2.0) > 0.5) {
    float breath = sin(t * 2.2 + worldOrigin.x) * 0.009 * smoothstep(0.92, 1.55, p.y);
    p.y += breath;
    if (moveSpd > 0.04) {
      float sp = min(moveSpd, 1.2);
      // Alternating subtle foot/lower-robe stride along Z
      float legMask = smoothstep(0.88, 0.12, p.y) * smoothstep(0.03, 0.12, abs(p.x));
      float side = sign(p.x);
      p.z += sin(walkPh) * side * 0.14 * legMask * sp;
      p.y += max(0.0, sin(walkPh) * side) * 0.045 * legMask * sp;
      // Subtle heroic forward lean & torso counter-twist while running
      float torsoMask = smoothstep(0.95, 1.58, p.y);
      p.x += sin(walkPh) * 0.022 * torsoMask * sp;
      p.z += 0.035 * sp * smoothstep(0.95, 1.75, p.y);
    }
  }
  // Articulated Demon Mantis GPU animation: insectoid 4-leg scuttling, twin-scythe cross-slash & wing flare (flag bit 4096)
  if (mod(floor(flags / 4096.0), 2.0) > 0.5) {
    float sp = min(moveSpd, 1.35);
    float wind = smoothstep(0.0, 0.34, atkProg) * (1.0 - smoothstep(0.34, 0.46, atkProg));
    float slash = smoothstep(0.32, 0.44, atkProg) * (1.0 - smoothstep(0.56, 1.0, atkProg));
    float side = (p.x >= 0.0) ? 1.0 : -1.0;

    // 1. Jointed walking legs (alternating insectoid tripod gait — smoothly anchored at thorax hip!)
    float legMask = smoothstep(0.24, 0.72, abs(p.x)) * smoothstep(1.34, 0.90, p.y) * smoothstep(0.22, 0.05, p.z);
    if (legMask > 0.001 && sp > 0.03) {
      float pairOff = (p.z < -0.34) ? 3.14159 : 0.0;
      float sideOff = (side < 0.0) ? 3.14159 : 0.0;
      float lph = walkPh + pairOff + sideOff;
      p.z += sin(lph) * 0.36 * legMask * sp;
      p.y += max(0.0, cos(lph)) * 0.25 * legMask * sp;
      p.x += sin(lph) * side * 0.06 * legMask * sp;
    }

    // 2. Twin serrated raptorial scythe forelegs (cleanly separated from eyes/head/antennae above y=1.44 & z<0.58!)
    float highBlade = smoothstep(0.56, 0.74, p.z) * smoothstep(1.86, 1.72, p.y) * smoothstep(0.28, 0.40, abs(p.x));
    float lowCoxa   = smoothstep(0.22, 0.42, p.z) * smoothstep(1.44, 1.24, p.y) * smoothstep(0.14, 0.28, abs(p.x));
    float armMask = max(highBlade, lowCoxa) * smoothstep(0.45, 0.68, p.y);
    if (armMask > 0.001) {
      float idleTwitch = sin(t * 3.8 + worldOrigin.x + side * 0.8) * 0.055 + sin(walkPh) * side * 0.07 * sp;
      float pitch = (idleTwitch - wind * 0.76 + slash * 0.94) * armMask;
      vec3 piv = vec3(side * 0.22, 1.20, 0.32);
      vec3 rel = p - piv;
      float cp = cos(pitch), spA = sin(pitch);
      float ny = rel.y * cp - rel.z * spA;
      float nz = rel.y * spA + rel.z * cp;
      p.y = piv.y + ny;
      p.z = piv.z + nz + slash * 0.24 * armMask;
      p.x += side * (wind * 0.26 - slash * 0.26) * armMask;
    }

    // 3. Folded ember wings flare wide & buzz during chase/slash!
    float wingMask = smoothstep(-0.04, -0.34, p.z) * smoothstep(0.72, 0.96, p.y) * smoothstep(0.76, 0.44, abs(p.x));
    if (wingMask > 0.001) {
      float flare = wind * 0.34 + slash * 0.24 + sp * 0.06;
      float buzz = sin(t * 34.0 + worldOrigin.z) * (0.014 + (wind + slash) * 0.042);
      p.x += side * (flare + buzz) * wingMask;
      p.y += (flare * 0.52 + buzz) * wingMask;
    }

    // 4. Rigid head, eyes & antennae bob cleanly as a unit (strictly z < 0.62 so scythe blades stay untouched!)
    float headMask = smoothstep(1.42, 1.62, p.y) * smoothstep(0.22, 0.34, p.z) * smoothstep(0.72, 0.58, p.z);
    if (headMask > 0.001) {
      p.y += (sin(t * 2.8 + worldOrigin.x) * 0.022 + wind * 0.10 - slash * 0.08) * headMask;
      p.z += (slash * 0.12 - wind * 0.06) * headMask;
    }
  }
  // Flowing Donghua long hair locks & back hair curtain gentle breeze (keeps crown & bangs anchored!)
  if (isDonghua && abs(mat - 0.35) < 0.04) {
    float hairFlow = smoothstep(1.66, 1.05, p.y) * smoothstep(0.05, -0.08, p.z - 0.12);
    float hp = t * 2.4 + worldOrigin.x * 0.4 + p.x * 5.0;
    p.x += sin(hp + p.y * 4.0) * 0.022 * hairFlow * (1.0 + moveSpd * 0.7);
    p.z -= (0.015 + 0.018 * cos(hp * 0.85 + p.y * 3.5) + moveSpd * 0.12) * hairFlow;
  }
  // Robes, wide sleeves, cloaks & frontier war banners billow in wind & run draft (flag bit 32)
  if (mod(floor(flags / 32.0), 2.0) > 0.5) {
    // Keep head & upper face 100% rigid — only sway hems, lower sleeves & trailing ribbons!
    float hang = clamp(1.12 - p.y / 1.18, 0.0, 1.55);
    if (isDonghua && p.y > 1.38) hang = 0.0;
    float phase = t * 2.4 + worldOrigin.x * 0.3 + worldOrigin.z * 0.3;
    float backCloak = smoothstep(-0.14, -0.34, p.z);
    float windBoost = 1.0 + moveSpd * 0.85 * backCloak;
    p.x += sin(phase + p.y * 3.8 + p.z * 2.6) * 0.036 * hang * hang * windBoost;
    p.z += cos(phase * 0.88 + p.y * 3.2 + p.x * 2.6) * 0.036 * hang * hang * windBoost - backCloak * moveSpd * 0.14 * hang;
  }
  // Bamboo groves, swaying autumn reeds, wild grass & tree crowns bend smoothly in mountain wind (flag bit 64)
  if (mod(floor(flags / 64.0), 2.0) > 0.5) {
    float h = max(p.y, 0.0);
    float bend = min(h * h * 0.018, 0.36);
    float gust = sin(t * 1.48 + worldOrigin.x * 0.15 + worldOrigin.z * 0.12 + p.x * 0.38)
               + 0.35 * sin(t * 2.95 + worldOrigin.x * 0.38 - p.z * 0.55);
    p.x += gust * bend * 0.68;
    p.z += gust * bend * 0.36;
  }
  // 風雷翅 (Wind-Thunder Wings): travelling root-to-tip feather wave, aerodynamic billow & trailing plume wind ripple (flag bit 8192)
  if (mod(floor(flags / 8192.0), 2.0) > 0.5) {
    float span = clamp(abs(p.x) / 1.55, 0.0, 1.0);
    float flex = span * span;
    float amp = max(0.32, atkProg);
    // Outward-propagating S-curve wave from shoulder root (span=0) to primary feather tips (span=1)
    float wPh = walkPh - span * 3.15;
    float billowZ = sin(wPh) * 0.26 * amp * flex;
    float archY = cos(wPh - 0.52) * 0.18 * amp * flex;
    // Delicate trailing-edge feather tip ripple in the mountain & flight breeze
    float trail = smoothstep(0.58, -0.08, p.y) * smoothstep(0.18, 0.92, span);
    float flutter = sin(t * 7.6 - span * 6.4 + p.y * 4.5) * 0.050 * trail * (0.75 + amp * 0.55);
    float flutterY = cos(t * 6.4 - span * 5.2 + p.x * 2.4) * 0.030 * trail * (0.75 + amp * 0.45);
    p.z += billowZ + flutter;
    p.y += archY + flutterY;
    // Subtle wingspan elastic stretch on energetic downstrokes
    p.x += sign(p.x) * sin(wPh + 0.4) * 0.036 * amp * flex;
  }
  return p;
}
`;

const NOISE_GLSL = `
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float valueNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}

// High-frequency botanical leaf-cluster cutout mask for serrated maple/pine/bamboo silhouettes
float foliageDensity(vec3 wp) {
  float a = valueNoise(wp * 4.6);
  float b = valueNoise(wp * 11.4 + vec3(7.1, 3.3, 9.7));
  return a * 0.62 + b * 0.38;
}
`;

const SHADOW_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 3) in float aMat;
layout(location = 4) in vec2 aUv;

uniform mat4 uLightVP;
uniform mat4 uModel;
uniform float uTime;
uniform float uFlags;
uniform float uMoveSpeed;
uniform float uWalkPhase;
uniform float uAtkProg;

out vec3 vWorldPos;
out float vMat;
out vec2 vUv;

${VERT_ANIM_GLSL}

void main() {
  vec3 origin = vec3(uModel[3][0], uModel[3][1], uModel[3][2]);
  vec3 lp = animateLocalPos(aPos, aMat, origin, uFlags, uTime, uMoveSpeed, uWalkPhase, uAtkProg);
  vec4 wp = uModel * vec4(lp, 1.0);
  vWorldPos = wp.xyz;
  vMat = aMat;
  vUv = aUv;
  gl_Position = uLightVP * wp;
}
`;

const SHADOW_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in float vMat;
in vec2 vUv;
uniform float uFlags;
uniform sampler2D uHairTex;

${NOISE_GLSL}

void main() {
  // Dappled speckled leaf shadows strictly on foliage leaves (mat < 0.09); solid trunks/branches stay opaque!
  if (mod(floor(uFlags / 128.0), 2.0) > 0.5 && vMat < 0.09) {
    if (foliageDensity(vWorldPos) < 0.36) discard;
  }
  // Feathered alpha-cutout Donghua hair cards cast wispy shadows onto the forehead!
  if (mod(floor(uFlags / 512.0), 2.0) > 0.5 && abs(vMat - 0.35) < 0.025) {
    if (texture(uHairTex, vUv).a < 0.42) discard;
  }
}
`;

// Crisp thin inverted-hull ink contour pass for Donghua characters (Genshin / HSR graphic clarity!)
const OUTLINE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aMat;
layout(location = 4) in vec2 aUv;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uFlags;
uniform float uMoveSpeed;
uniform float uWalkPhase;
uniform float uAtkProg;

out vec3 vColor;
out float vMat;
out vec2 vUv;
out float vCamDist;

${VERT_ANIM_GLSL}

void main() {
  vec3 origin = vec3(uModel[3][0], uModel[3][1], uModel[3][2]);
  vec3 localPos = animateLocalPos(aPos, aMat, origin, uFlags, uTime, uMoveSpeed, uWalkPhase, uAtkProg);
  vec4 wp = uModel * vec4(localPos, 1.0);
  mat3 m = mat3(uModel);
  vec3 nrm = normalize(m * (aNormal / max(vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])), vec3(1e-5))));
  float d = length(uCamPos - wp.xyz);
  // Ultra-refined contour thickness: razor-thin on face, suppressed on delicate feathery hair tips
  float baseW = (aMat < 0.16) ? 0.00105 : 0.00185;
  if (abs(aMat - 0.35) < 0.04) baseW *= smoothstep(0.28, 0.72, aUv.y);
  float thick = baseW * clamp(d * 0.32, 0.58, 2.0);
  wp.xyz += nrm * thick;
  vColor = aColor;
  vMat = aMat;
  vUv = aUv;
  vCamDist = d;
  gl_Position = uViewProj * wp;
}
`;

const OUTLINE_FS = `#version 300 es
precision highp float;
in vec3 vColor;
in float vMat;
in vec2 vUv;
in float vCamDist;
out vec4 fragColor;

uniform vec3 uFogColor;
uniform float uFogDensity;
uniform sampler2D uHairTex;

void main() {
  if (abs(vMat - 0.35) < 0.025) {
    if (texture(uHairTex, vUv).a < 0.62) discard;
  }
  // Warm dark ink-umber contour tinted subtly by the underlying material (never harsh black!)
  vec3 base = pow(max(vColor, vec3(0.0)), vec3(2.0));
  vec3 inkCol = (vMat < 0.16)
    ? vec3(0.16, 0.095, 0.085)
    : mix(vec3(0.015, 0.018, 0.022), base * 0.24, 0.62);
  float fogF = clamp(1.0 - exp(-vCamDist * uFogDensity * 0.7), 0.0, 0.90);
  fragColor = vec4(mix(inkCol, uFogColor, fogF), 1.0);
}
`;

const SCENE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aMat;
layout(location = 4) in vec2 aUv;

uniform mat4 uViewProj;
uniform mat4 uLightVP;
uniform mat4 uModel;
uniform float uTime;
uniform float uFlags;
uniform float uMoveSpeed;
uniform float uWalkPhase;
uniform float uAtkProg;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec3 vColor;
out float vMat;
out vec2 vUv;
out vec3 vHeadRight;
out vec3 vHeadFwd;
out vec4 vShadowCoord;

${VERT_ANIM_GLSL}

void main() {
  vec3 origin = vec3(uModel[3][0], uModel[3][1], uModel[3][2]);
  vec3 localPos = animateLocalPos(aPos, aMat, origin, uFlags, uTime, uMoveSpeed, uWalkPhase, uAtkProg);
  vec4 wp = uModel * vec4(localPos, 1.0);
  mat3 m = mat3(uModel);
  vec3 nrm = normalize(m * (aNormal / max(vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])), vec3(1e-5))));
  vWorldPos = wp.xyz;
  vLocalPos = aPos;
  vNormal = nrm;
  vColor = aColor;
  vMat = aMat;
  vUv = aUv;
  vHeadRight = normalize(m[0]);
  vHeadFwd = normalize(m[2]);
  vShadowCoord = uLightVP * vec4(wp.xyz + nrm * 0.14, 1.0);
  gl_Position = uViewProj * wp;
}
`;

const SCENE_FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vNormal;
in vec3 vColor;
in float vMat;
in vec2 vUv;
in vec3 vHeadRight;
in vec3 vHeadFwd;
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
uniform vec3 uPlayerPos;
uniform sampler2DShadow uShadowMap;
uniform sampler2D uFace0;
uniform sampler2D uFace1;
uniform sampler2D uFace2;
uniform sampler2D uFaceSdf;
uniform sampler2D uHairTex;
uniform sampler2D uBrocadeTex;
uniform sampler2D uStoneAlbedo;
uniform sampler2D uStoneNormal;
uniform sampler2D uStoneRough;
uniform sampler2D uTimberAlbedo;
uniform sampler2D uTimberNormal;
uniform float uHasStudioPbr;

uniform vec4 uTint;
uniform float uEmissive;
uniform float uRimPower;
uniform float uFlags;

uniform int uLightCount;
uniform vec4 uLightPosRad[8];
uniform vec4 uLightColInt[8];

${NOISE_GLSL}

// Morten Mikkelsen surface-gradient bump perturbation with safe slope clamp (never explodes across boundaries!)
vec3 perturbNormal(vec3 N, vec3 pos, float height, float strength) {
  if (strength < 0.001) return N;
  vec3 dPosX = dFdx(pos);
  vec3 dPosY = dFdy(pos);
  vec3 r1 = cross(dPosY, N);
  vec3 r2 = cross(N, dPosX);
  float det = dot(dPosX, r1);
  if (abs(det) < 1e-7) return N;
  float dHx = clamp(dFdx(height), -0.35, 0.35);
  float dHy = clamp(dFdy(height), -0.35, 0.35);
  vec3 surfGrad = (sign(det) / max(abs(det), 1e-6)) * (dHx * r1 + dHy * r2);
  float gLen = length(surfGrad);
  if (gLen > 4.0) surfGrad *= (4.0 / gLen);
  return normalize(N - surfGrad * strength);
}

// Analytical Golden-Autumn Dusk Environment Map (IBL) for realistic steel, bronze, celadon & water reflections
vec3 sampleDuskEnv(vec3 R, vec3 L, float rough) {
  float h = clamp(R.y, -0.3, 1.0);
  vec3 sky = mix(uSkyHorizon * 0.95, uSkyZenith * 1.15, pow(clamp(h * 1.25 + 0.05, 0.0, 1.0), 0.58));
  vec3 gnd = vec3(0.11, 0.09, 0.07) * (0.65 + 0.35 * uSunColor);
  vec3 env = mix(gnd, sky, smoothstep(-0.18, 0.14, R.y));
  // Reflected distant dark mountain band right above horizon
  float mtn = smoothstep(0.12, 0.02, abs(R.y - 0.02)) * smoothstep(-0.04, 0.02, R.y);
  env = mix(env, uFogColor * 0.45, mtn * 0.55 * (1.0 - rough * 0.6));
  // Reflected golden sunset lobe sharpened by glossiness
  float sunPow = mix(96.0, 6.0, rough * rough);
  env += uSunColor * pow(max(dot(R, L), 0.0), sunPow) * mix(1.45, 0.22, rough);
  return env;
}

// 9-tap hardware-PCF soft directional shadow sampling with smooth frustum fadeout
float sampleShadow(vec4 sc, float ndotl) {
  vec3 proj = sc.xyz / max(sc.w, 0.0001) * 0.5 + 0.5;
  if (proj.x <= 0.01 || proj.x >= 0.99 || proj.y <= 0.01 || proj.y >= 0.99 || proj.z > 0.995) {
    return 1.0;
  }
  float bias = mix(0.0017, 0.00045, clamp(ndotl, 0.0, 1.0));
  float z = proj.z - bias;
  float texel = 1.35 / float(textureSize(uShadowMap, 0).x);
  float s = 0.0;
  s += texture(uShadowMap, vec3(proj.xy + vec2(-texel, -texel), z));
  s += texture(uShadowMap, vec3(proj.xy + vec2(0.0,    -texel), z));
  s += texture(uShadowMap, vec3(proj.xy + vec2( texel, -texel), z));
  s += texture(uShadowMap, vec3(proj.xy + vec2(-texel,  0.0),   z));
  s += texture(uShadowMap, vec3(proj.xy,                        z));
  s += texture(uShadowMap, vec3(proj.xy + vec2( texel,  0.0),   z));
  s += texture(uShadowMap, vec3(proj.xy + vec2(-texel,  texel), z));
  s += texture(uShadowMap, vec3(proj.xy + vec2(0.0,     texel), z));
  s += texture(uShadowMap, vec3(proj.xy + vec2( texel,  texel), z));
  float shadow = s / 9.0;
  float edge = max(abs(proj.x - 0.5), abs(proj.y - 0.5));
  return mix(shadow, 1.0, smoothstep(0.42, 0.49, edge));
}

void main() {
  bool isAdditive = mod(floor(uFlags), 2.0) > 0.5;
  bool isHitFlash = mod(floor(uFlags / 2.0), 2.0) > 0.5;
  bool isWater = mod(floor(uFlags / 4.0), 2.0) > 0.5;
  bool isTranslucent = mod(floor(uFlags / 8.0), 2.0) > 0.5;
  bool isShield = mod(floor(uFlags / 16.0), 2.0) > 0.5;
  bool isCloth = mod(floor(uFlags / 32.0), 2.0) > 0.5;
  bool isWind = mod(floor(uFlags / 64.0), 2.0) > 0.5;
  bool isFoliage = mod(floor(uFlags / 128.0), 2.0) > 0.5;
  bool isDonghua = mod(floor(uFlags / 512.0), 2.0) > 0.5;
  bool isCultChar = mod(floor(uFlags / 1024.0), 2.0) > 0.5;
  bool isWraithChar = mod(floor(uFlags / 2048.0), 2.0) > 0.5;

  // Serrated botanical leaf-cluster cutout on maple/pine/bamboo canopies (strictly mat < 0.09, bark stays solid!)
  float leafMask = 1.0;
  if (isFoliage && vMat < 0.09) {
    leafMask = foliageDensity(vWorldPos);
    if (leafMask < 0.36) discard;
  }

  vec3 baseCol = pow(max(vColor * uTint.rgb, vec3(0.0)), vec3(1.88));
  vec3 N = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(uSunDir);

  // ---- Dedicated Stylized Donghua / Genshin Character Shading Pipeline (FLAG_DONGHUA_CHAR) ----
  // Replaces plastic vertex-color mannequin shading with 1024px painted faces, Genshin Face SDF shadows,
  // Kajiya-Kay angel-ring alpha-cutout hair cards, and crisp 1024px antique-gold silk brocade!
  if (isDonghua && !isAdditive) {
    float distC = length(uCamPos - vWorldPos);
    float ndotlRaw = dot(N, L);
    float shadowC = sampleShadow(vShadowCoord, max(ndotlRaw, 0.0));
    float ndotvC = max(dot(N, V), 0.001);
    vec3 Hc = normalize(L + V);
    // Gentle camera-coupled key fill keeps Donghua faces readable while preserving 3/4 SDF light sculpting!
    vec3 Lkey = normalize(L * 0.86 + normalize(vec3(V.x, max(V.y, 0.18), V.z)) * 0.14);
    vec3 keyCol = mix(vec3(0.96, 0.88, 0.78), uSunColor, 0.50) * 0.96;
    vec3 skyAmbC = mix(uSkyHorizon * 0.42, uSkyZenith * 0.56 + vec3(0.14, 0.13, 0.16), 0.50);
    vec3 litC = vec3(0.0);

    if (vMat < 0.095) {
      // 1. 1024px Painted Donghua Face + Genshin Face SDF Shadow Map + Natural Live Eye Blink!
      vec2 fUv = vUv;
      // Periodic graceful blink (~0.16s every 4.5s on Han Li & Wraith)
      if (!isCultChar) {
        float bc = fract(uTime * 0.22);
        float blink = smoothstep(0.955, 0.974, bc) * (1.0 - smoothstep(0.978, 0.996, bc));
        if (blink > 0.01) {
          float ex = abs(abs(fUv.x - 0.5) - 0.184);
          float ey = fUv.y - 0.478;
          if (ex < 0.082 && abs(ey) < 0.042) {
            float squeeze = mix(1.0, 5.2, blink);
            fUv.y = clamp(0.478 + ey * squeeze, 0.436, 0.520);
          }
        }
      }
      vec4 fTex = isWraithChar ? texture(uFace2, fUv) : (isCultChar ? texture(uFace1, fUv) : texture(uFace0, fUv));
      vec3 skinCol = pow(max(fTex.rgb * uTint.rgb, vec3(0.0)), vec3(2.20));
      float eyeGloss = smoothstep(0.75, 0.95, fTex.a);
      float lipGloss = smoothstep(0.45, 0.68, fTex.a) * (1.0 - eyeGloss);

      // Genshin Face SDF shadow threshold: preserve strong artistic 3/4 side sculpting (never washed out white!)
      vec3 hR = normalize(vHeadRight);
      vec3 hF = normalize(vHeadFwd);
      vec2 lxz = vec2(dot(L, hR), dot(L, hF));
      // Keep subtle minimum 3/4 modeling angle even under direct front sun so nose/cheekbone stay sculpted
      if (abs(lxz.x) < 0.35 && lxz.y > 0.45) lxz.x = sign(lxz.x + 0.001) * 0.38;
      float lLen = max(length(lxz), 0.001);
      lxz /= lLen;
      float sdfU = lxz.x >= 0.0 ? vUv.x : (1.0 - vUv.x);
      float sdfVal = texture(uFaceSdf, vec2(sdfU, vUv.y)).r;
      float ctrl = clamp(0.18 + (1.0 - (lxz.y * 0.5 + 0.5)) * 0.72, 0.12, 0.88);
      float frontFace = smoothstep(-0.02, 0.04, vLocalPos.z);
      float sdfLit = smoothstep(ctrl - 0.065, ctrl + 0.065, sdfVal);
      float sideLit = smoothstep(-0.08, 0.32, dot(N, Lkey));
      float faceLit = mix(sideLit, sdfLit, frontFace) * (0.72 + 0.28 * shadowC);

      // Clean rosy-peach Donghua cel-shadow ramp (flattering anime skin contrast, zero muddy brown!)
      vec3 shadowSkin = isWraithChar ? vec3(0.70, 0.76, 0.84) : (isCultChar ? vec3(0.72, 0.58, 0.60) : vec3(0.80, 0.64, 0.60));
      vec3 skinShade = mix(shadowSkin, vec3(1.04, 1.00, 0.96), faceLit);
      litC = skinCol * (skyAmbC * 0.40 + keyCol * 0.76) * skinShade;

      // Wet corneal eye sparkle & subtle satin lip highlight
      float eyeSpec = pow(max(dot(normalize(N + vec3(0.0, 0.12, 0.0)), Hc), 0.0), 92.0);
      litC += keyCol * eyeSpec * (eyeGloss * 0.56 + lipGloss * 0.14);
      // Keep spectral/demonic eyes luminous & Han Li's gaze crisp
      litC += skinCol * eyeGloss * (isCultChar || isWraithChar ? 0.58 : 0.14);
      // Delicate golden sunset jaw/cheek rim
      float faceRim = pow(1.0 - ndotvC, 4.0) * smoothstep(-0.2, 0.6, dot(N, L)) * (0.4 + 0.6 * shadowC);
      litC += uSunColor * faceRim * 0.20;
    } else if (abs(vMat - 0.35) < 0.025 || abs(vMat - 0.39) < 0.025) {
      // 2. Feathered Alpha-Cutout Hair Cards (0.35) + Solid Skull Hair Cap (0.39) + Deep Ink Angel-Ring Specular!
      bool isSolidHair = vMat > 0.37;
      vec4 hTex = texture(uHairTex, vUv);
      if (!isSolidHair && hTex.a < 0.42) discard;
      vec3 hairCol = pow(max(vColor * uTint.rgb, vec3(0.0)), vec3(2.15)) * (0.58 + 0.80 * hTex.r) * hTex.b;
      vec3 upFlow = vec3(0.0, -1.0, 0.0);
      vec3 T = normalize(upFlow - N * dot(upFlow, N) + vec3(0.0002, 0.0, 0.0002));
      vec3 Ts1 = normalize(T + N * ((hTex.g - 0.5) * 0.44 - 0.14));
      vec3 Ts2 = normalize(T + N * ((hTex.g - 0.5) * 0.30 + 0.14));
      float sin1 = sqrt(max(0.0, 1.0 - pow(clamp(dot(Ts1, Hc), -1.0, 1.0), 2.0)));
      float sin2 = sqrt(max(0.0, 1.0 - pow(clamp(dot(Ts2, Hc), -1.0, 1.0), 2.0)));
      float ringMask = smoothstep(0.24, 0.86, vUv.y) * (0.42 + 0.58 * shadowC);
      float celH = smoothstep(-0.18, 0.28, dot(N, Lkey)) * (0.55 + 0.45 * shadowC);
      vec3 hairShade = mix(vec3(0.48, 0.52, 0.64), vec3(1.06, 1.02, 0.98), celH);
      vec3 ringCol = isWraithChar ? vec3(0.42, 0.80, 0.84) : mix(vec3(0.32, 0.46, 0.62), uSunColor, 0.40);
      vec3 aniso = ringCol * (pow(sin1, 64.0) * 0.22 + pow(sin2, 18.0) * 0.07) * ringMask;
      float hairRim = pow(1.0 - ndotvC, 3.6) * (0.35 + 0.65 * shadowC);
      litC = hairCol * (skyAmbC * 0.46 + keyCol * 0.72) * hairShade + aniso + mix(ringCol, uSunColor, 0.55) * hairRim * 0.18;
    } else if (abs(vMat - 0.14) < 0.035) {
      // 3. Smooth Stylized Donghua Skin (neck, ears, throat, hands — exact seamless match to face!)
      vec3 skCol = pow(max(vColor * uTint.rgb, vec3(0.0)), vec3(2.20));
      float skCel = smoothstep(-0.14, 0.34, dot(N, Lkey)) * (0.70 + 0.30 * shadowC);
      vec3 shadowSkin = isWraithChar ? vec3(0.70, 0.76, 0.84) : (isCultChar ? vec3(0.72, 0.58, 0.60) : vec3(0.80, 0.64, 0.60));
      litC = skCol * (skyAmbC * 0.40 + keyCol * 0.76) * mix(shadowSkin, vec3(1.04, 1.00, 0.96), skCel);
      float skRim = pow(1.0 - ndotvC, 4.0) * smoothstep(-0.2, 0.6, dot(N, L)) * (0.4 + 0.6 * shadowC);
      litC += uSunColor * skRim * 0.18;
    } else if (abs(vMat - 0.20) < 0.035 || abs(vMat - 0.25) < 0.035) {
      // 4. 1024px Woven Silk Damask & Crisp Antique-Gold Chinese Fretwork/Cloud Embroidery!
      vec4 bTex = texture(uBrocadeTex, vUv);
      float damask = bTex.r;
      float goldMask = bTex.b;
      vec3 silkBase = pow(max(vColor * uTint.rgb, vec3(0.0)), vec3(1.92)) * (0.86 + 0.28 * damask);
      vec3 goldCol = isWraithChar ? vec3(0.56, 0.72, 0.76) : (isCultChar ? vec3(0.70, 0.56, 0.42) : vec3(0.84, 0.60, 0.20));
      vec3 colM = mix(silkBase, goldCol, goldMask);
      float celC = smoothstep(-0.22, 0.38, dot(N, Lkey)) * (0.52 + 0.48 * shadowC);
      vec3 clothShade = mix(vec3(0.50, 0.54, 0.62), vec3(1.12, 1.08, 1.02), celC);
      float ndothC = max(dot(N, Hc), 0.0);
      float silkSpec = pow(ndothC, mix(18.0, 48.0, goldMask)) * mix(0.10, 0.85, goldMask) * (0.35 + 0.65 * shadowC);
      float silkSheen = pow(1.0 - ndotvC, 3.2) * (0.35 + 0.65 * shadowC);
      vec3 R = reflect(-V, N);
      vec3 iblG = sampleDuskEnv(R, L, mix(0.55, 0.22, goldMask)) * goldCol * goldMask * 0.42;
      litC = colM * (skyAmbC * 0.54 + keyCol * 0.82) * clothShade
           + mix(uSunColor, goldCol * 1.4, goldMask) * silkSpec
           + iblG
           + mix(colM, uSunColor, 0.45) * silkSheen * 0.26;
    } else {
      // 5. Brushed Antique Gold Crown, Jade Clasps, Bracers, Sword Fittings & Glowing Accents
      float metal = smoothstep(0.50, 0.66, vMat);
      float rough = clamp(mix(0.62, 0.22, (vMat - 0.15) * 1.4), 0.18, 0.75);
      float celM = smoothstep(-0.18, 0.36, dot(N, Lkey)) * (0.50 + 0.50 * shadowC);
      vec3 R = reflect(-V, N);
      vec3 envS = sampleDuskEnv(R, L, rough);
      float specM = pow(max(dot(N, Hc), 0.0), mix(18.0, 64.0, 1.0 - rough)) * mix(0.18, 0.90, metal) * (0.4 + 0.6 * shadowC);
      litC = baseCol * (skyAmbC * 0.50 + keyCol * 0.90) * mix(vec3(0.55, 0.56, 0.62), vec3(1.12, 1.08, 1.02), celM)
           + mix(uSunColor, baseCol * 1.5, metal) * specM
           + envS * mix(vec3(0.05), baseCol, metal) * 0.50;
      float emM = max(vMat > 0.76 ? (vMat - 0.74) * 6.5 : 0.0, uEmissive);
      litC += baseCol * emM * 1.15;
    }

    // Soft dynamic world point-light warmth (gentle on face so lanterns flatter without blowing out!)
    float pScale = (vMat < 0.095) ? 0.14 : 0.42;
    for (int i = 0; i < 8; i++) {
      if (i >= uLightCount) break;
      vec3 toL = uLightPosRad[i].xyz - vWorldPos;
      float d = length(toL);
      float lRad = uLightPosRad[i].w;
      if (d < lRad) {
        float falloff = clamp(1.0 - d / lRad, 0.0, 1.0);
        float att = falloff * falloff * uLightColInt[i].w;
        vec3 lDir = toL / max(d, 0.001);
        float ld = max(dot(N, lDir), 0.0) * 0.75 + 0.25;
        litC += mix(baseCol, vec3(0.85, 0.75, 0.68), vMat < 0.095 ? 0.8 : 0.0) * uLightColInt[i].rgb * ld * att * pScale;
      }
    }
    if (isHitFlash) {
      litC = mix(litC, vec3(1.6, 0.95, 0.60), 0.60);
    }
    float fogC = clamp(1.0 - exp(-distC * uFogDensity * 0.72), 0.0, 0.90);
    fragColor = vec4(mix(litC, uFogColor, fogC), uTint.a);
    return;
  }

  // Additive glowing formation runes, Fresnel Vajra Shield, 《誅仙》 sword-qi waves, lotus halos & Qi pillars (linear HDR)
  if (isAdditive) {
    float pulse = 0.86 + 0.14 * sin(uTime * 6.4 + vWorldPos.x * 0.8 + vWorldPos.z * 0.8);
    if (isShield) {
      float rim = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.1);
      float hex = 0.80 + 0.20 * sin(vWorldPos.y * 11.0 - uTime * 5.2) * cos((vWorldPos.x + vWorldPos.z) * 8.5);
      vec3 glow = baseCol * (0.38 + rim * 1.75) * hex * pulse;
      fragColor = vec4(glow, clamp(rim * uTint.a + 0.06, 0.0, 0.82));
      return;
    }
    float flow = 0.86 + 0.14 * sin(vWorldPos.y * 3.8 - uTime * 11.5);
    float fres = 0.82 + 0.36 * pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.6);
    vec3 glow = baseCol * (0.88 + uEmissive * 1.18) * pulse * flow * fres;
    fragColor = vec4(glow, uTint.a);
    return;
  }

  // ---- Continuous Branch-Free Procedural Micro-Geometry Bump Mapping & Weathering ----
  // Computing a single continuous height scalar before calling perturbNormal prevents ANY 2x2 derivative seam!
  float dist = length(uCamPos - vWorldPos);
  float roughMod = 0.0;
  float cavityAO = 1.0;
  float bumpH = 0.5;
  float bumpStr = 0.0;
  bool isSkin = isCloth && abs(vMat - 0.14) < 0.028 && baseCol.r > baseCol.b * 1.18;

  if (!isWater && !isTranslucent) {
    if (isFoliage && vMat < 0.09) {
      bumpH = valueNoise(vWorldPos * 9.5) * 0.65 + valueNoise(vWorldPos * 22.0) * 0.35;
      bumpStr = 0.24;
      baseCol *= 0.78 + smoothstep(0.36, 0.82, leafMask) * 0.40;
      roughMod = 0.06;
    } else if (isCloth) {
      // Smooth multi-scale natural silk/brocade weave on robes; ultra-smooth fine pores on human skin!
      float cLo = valueNoise(vLocalPos * vec3(46.0, 9.0, 46.0));
      float cHi = valueNoise(vLocalPos * vec3(170.0, 260.0, 170.0));
      float clothFade = smoothstep(7.0, 1.5, dist);
      float skinM = isSkin ? 1.0 : 0.0;
      float fabricMask = (1.0 - skinM) * smoothstep(0.11, 0.15, vMat) * (1.0 - smoothstep(0.30, 0.38, vMat));
      bumpH = cLo * 0.62 + cHi * 0.38;
      bumpStr = (0.012 * fabricMask + 0.0008 * skinM) * clothFade;
      baseCol *= 1.0 + (cLo - 0.5) * 0.10 * fabricMask;
      roughMod = (cHi - 0.5) * 0.09 * fabricMask - 0.18 * skinM;
    } else if (!isWind) {
      float nLo = valueNoise(vWorldPos * 0.42 + vec3(5.2, 1.7, 8.9));
      float nMid = valueNoise(vWorldPos * 1.65);
      float nHi = valueNoise(vWorldPos * 4.85);
      float fbmRock = nLo * 0.45 + nMid * 0.35 + nHi * 0.20;

      // Smoothly feathered Song ashlar flagstone mask (ZERO hard branch boundaries -> ZERO dotted black seams!)
      float plazaM = 1.0 - smoothstep(8.2, 10.6, length(vWorldPos.xz));
      float roadM = smoothstep(-5.8, -7.8, vWorldPos.z) * smoothstep(-32.8, -30.5, vWorldPos.z) * (1.0 - smoothstep(2.2, 3.8, abs(vWorldPos.x)));
      float courtM = 1.0 - smoothstep(8.0, 10.4, length(vWorldPos.xz - vec2(0.0, -36.0)));
      float stoneZone = clamp(max(plazaM, max(roadM, courtM)), 0.0, 1.0);
      float flatStoneM = stoneZone * smoothstep(0.76, 0.88, N.y) * smoothstep(0.08, 0.12, vMat) * (1.0 - smoothstep(0.20, 0.25, vMat));

      // Flagstone height, bevel & mossy mortar
      vec2 tileUv = vWorldPos.xz * 0.88;
      tileUv.x += mod(floor(tileUv.y), 2.0) * 0.5;
      vec2 gf = abs(fract(tileUv) - 0.5);
      float edgeDist = max(gf.x, gf.y);
      float bevel = 1.0 - smoothstep(0.42, 0.49, edgeDist);
      float grout = smoothstep(0.465, 0.495, edgeDist);
      float blockTone = (hash31(vec3(floor(tileUv), 1.0)) - 0.5) * 0.16;
      float stoneH = bevel * 0.62 + nHi * 0.38;

      // Cliff strata & natural soil/turf height
      float steep = 1.0 - smoothstep(0.54, 0.84, abs(N.y));
      float strata = sin(vWorldPos.y * 3.6 + nLo * 4.5) * 0.5 + 0.5;
      float crack = 1.0 - abs(nMid * 2.0 - 1.0);
      float cliffH = fbmRock * 0.60 + strata * 0.25 + crack * 0.15;
      float earthH = mix(fbmRock, cliffH, steep);

      // Wood grain & metallic patina weights (all continuous smoothstep blends!)
      float isWood = smoothstep(0.20, 0.25, vMat) * (1.0 - smoothstep(0.34, 0.39, vMat));
      float isGloss = smoothstep(0.35, 0.42, vMat) * (1.0 - smoothstep(0.72, 0.76, vMat));
      float isRockMat = 1.0 - smoothstep(0.20, 0.25, vMat);
      float woodGrain = valueNoise(vec3(vWorldPos.x * 7.2, vWorldPos.y * 1.4, vWorldPos.z * 7.2)) * 0.65 + nHi * 0.35;
      float patina = nMid * 0.5 + nHi * 0.5;

      float rockOrStoneH = mix(earthH, stoneH, flatStoneM);
      float rockOrStoneStr = mix(mix(0.16, 0.36, steep), 0.22, flatStoneM);
      bumpH = rockOrStoneH * isRockMat + woodGrain * isWood + patina * isGloss;
      bumpStr = (rockOrStoneStr * isRockMat + 0.14 * isWood + 0.06 * isGloss) * smoothstep(90.0, 12.0, dist);

      // Apply continuous albedo & cavity weathering
      vec3 mossCol = vec3(0.09, 0.13, 0.05);
      float mossAmt = grout * smoothstep(0.42, 0.72, nLo) * flatStoneM;
      float stoneTint = 1.0 + (blockTone + (nMid - 0.5) * 0.14) * flatStoneM;
      float rockTint = mix(0.90 + fbmRock * 0.20, 0.78 + strata * 0.28 + (nHi - 0.5) * 0.18, steep);
      baseCol *= mix(1.0, mix(rockTint, stoneTint, flatStoneM), isRockMat);
      baseCol = mix(baseCol, mossCol, mossAmt * 0.62);
      baseCol *= mix(1.0, 0.90 + woodGrain * 0.20, isWood);

      float rockCavity = mix(1.0, 0.78 + 0.22 * smoothstep(0.15, 0.75, fbmRock), steep);
      cavityAO = mix(1.0, mix(rockCavity, 1.0 - grout * 0.32, flatStoneM), isRockMat);
      roughMod = (-nHi * 0.10 + grout * 0.14) * flatStoneM + (woodGrain - 0.5) * 0.14 * isWood + (patina - 0.5) * 0.12 * isGloss;

      // Bloodshot-baked seamless metric PBR textures (Limestone/Basalt mineral + Song cedar timber!)
      if (uHasStudioPbr > 0.5) {
        float pbrFade = smoothstep(75.0, 10.0, dist);
        // Smooth triplanar-style UV prevents stretching on vertical pagoda pillars, terraces & cliffs
        vec2 stUv = mix(vWorldPos.xz * 0.36, (abs(N.x) > abs(N.z) ? vWorldPos.zy : vWorldPos.xy) * 0.34, steep);
        vec3 stAlb = pow(max(texture(uStoneAlbedo, stUv).rgb, vec3(0.0)), vec3(2.2));
        vec3 stNrm = texture(uStoneNormal, stUv).rgb * 2.0 - 1.0;
        float stR = texture(uStoneRough, stUv).r;
        float stMask = isRockMat * (0.45 + 0.55 * max(flatStoneM, steep)) * pbrFade;
        // Modulate around neutral stone reflectance (mean ~0.46) so artistic zone palettes remain crisp
        vec3 stMod = clamp(stAlb / 0.44, vec3(0.70), vec3(1.28));
        baseCol = mix(baseCol, baseCol * stMod, stMask * 0.48);
        roughMod += (stR - 0.55) * 0.26 * stMask;

        vec2 wdUv = (abs(N.y) > 0.7 ? vWorldPos.xz : (abs(N.x) > abs(N.z) ? vWorldPos.zy : vWorldPos.xy)) * 0.45;
        vec3 wdAlb = pow(max(texture(uTimberAlbedo, wdUv).rgb, vec3(0.0)), vec3(2.2));
        vec3 wdNrm = texture(uTimberNormal, wdUv).rgb * 2.0 - 1.0;
        float wdMask = isWood * pbrFade;
        baseCol = mix(baseCol, baseCol * clamp(wdAlb / 0.62, vec3(0.72), vec3(1.25)), wdMask * 0.52);

        // Apply tangent micro-relief normals from baked mineral & cedar maps
        vec3 upRef = abs(N.y) > 0.90 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 tA = normalize(cross(upRef, N));
        vec3 bA = cross(N, tA);
        vec2 nXY = stNrm.xy * (0.38 * stMask) + wdNrm.xy * (0.28 * wdMask);
        N = normalize(N + tA * nXY.x + bA * nXY.y);
      }
    }
  }
  N = perturbNormal(N, vWorldPos, bumpH, bumpStr);

  vec3 lit;
  float outAlpha = uTint.a;

  if (isWater) {
    // Photorealistic Beer-Lambert Mirror Song Lake Water (vMat carries exact normalized physical water depth 0..1!)
    float depth = clamp(vMat, 0.0, 1.0);
    vec2 wp2 = vWorldPos.xz;
    float r1 = sin(wp2.x * 2.1 + uTime * 1.9 + wp2.y * 0.9) * 0.40
             + cos(wp2.y * 2.8 - uTime * 1.5 - wp2.x * 0.7) * 0.32
             + (valueNoise(vec3(wp2 * 2.6, uTime * 0.65)) - 0.5) * 0.68
             + (valueNoise(vec3(wp2 * 6.8 + 4.3, -uTime * 0.95)) - 0.5) * 0.34;
    float r2 = cos((wp2.x - wp2.y) * 1.85 + uTime * 1.4) * 0.40
             + sin((wp2.x * 1.1 + wp2.y * 2.9) - uTime * 2.0) * 0.32
             + (valueNoise(vec3(wp2 * 3.8 + 9.4, -uTime * 0.55)) - 0.5) * 0.60
             + (valueNoise(vec3(wp2 * 7.6 - 2.1, uTime * 0.85)) - 0.5) * 0.32;
    N = normalize(vec3(r1 * 0.068, 1.0, r2 * 0.068));
    vec3 R = reflect(-V, N);
    float ndotv = max(dot(N, V), 0.0);
    float fres = 0.025 + 0.975 * pow(1.0 - ndotv, 4.4);

    float shWater = sampleShadow(vShadowCoord, 0.55);
    // Physical Beer-Lambert exponential light absorption + shimmering sunlit lakebed caustics
    vec3 absorb = exp(-depth * vec3(4.5, 2.35, 2.05));
    float cA = sin(wp2.x * 4.4 + uTime * 2.2 + sin(wp2.y * 3.1 - uTime * 1.6));
    float cB = cos(wp2.y * 4.8 - uTime * 1.9 + cos(wp2.x * 3.5 + uTime * 1.4));
    float caustic = pow(max(0.0, cA * cB), 2.0) * smoothstep(0.55, 0.04, depth) * shWater;
    vec3 shallowBed = (vec3(0.14, 0.12, 0.075) + uSunColor * caustic * 0.34) * (0.44 + 0.56 * shWater);
    vec3 deepTint = vec3(0.010, 0.040, 0.048) * (0.42 + 0.58 * shWater);
    vec3 waterBody = mix(deepTint, shallowBed, absorb);

    // Reflected dusk sky, mountain mirror sheen & sparkling HDR golden sun glitter path
    vec3 envRefl = sampleDuskEnv(R, L, 0.045);
    float sunGlint = pow(max(dot(R, L), 0.0), 190.0) * 4.6 + pow(max(dot(R, L), 0.0), 22.0) * 0.46;
    lit = mix(waterBody, envRefl * 0.98, clamp(0.18 + fres * 0.82, 0.0, 0.95))
        + uSunColor * sunGlint * (0.25 + 0.75 * shWater);

    // Dual-crest animated shoreline meniscus ripples right where water kisses the mossy bank
    float shoreNoise = valueNoise(vec3(wp2 * 2.6, uTime * 0.25)) * 4.2;
    float foamWave1 = sin(depth * 48.0 - uTime * 2.5 + shoreNoise);
    float foamWave2 = sin(depth * 76.0 - uTime * 3.2 - shoreNoise * 0.7);
    float foam = smoothstep(0.15, 0.012, depth) * (smoothstep(0.24, 0.88, foamWave1) * 0.34 + smoothstep(0.50, 0.95, foamWave2) * 0.18);
    lit = mix(lit, vec3(0.84, 0.82, 0.74), clamp(foam, 0.0, 0.52));
    outAlpha = smoothstep(0.0, 0.055, depth) * 0.96;
  } else {
    float ndotl = dot(N, L);
    float shadow = isTranslucent ? 1.0 : sampleShadow(vShadowCoord, max(ndotl, 0.0));

    // Physically grounded roughness & metalness from vMat
    float gloss = clamp((vMat - 0.10) * 1.45, 0.0, 0.92);
    float rough = clamp(mix(0.88, 0.16, gloss) + roughMod, 0.12, 0.96);
    float metal = smoothstep(0.52, 0.70, vMat);
    vec3 F0 = mix(vec3(0.04), max(baseCol, vec3(0.08)), metal);

    // Direct sun diffuse (soft skin SSS wrap & organic foliage translucency)
    float wrap = isSkin ? 0.28 : ((isFoliage && vMat < 0.09) ? 0.26 : (isCloth ? 0.12 : 0.04));
    float diff = clamp((ndotl + wrap) / (1.0 + wrap), 0.0, 1.0);
    vec3 sunDirect = uSunColor * 1.66 * diff * shadow;

    // Cook-Torrance / GGX microfacet specular highlight
    vec3 H = normalize(L + V);
    float ndoth = max(dot(N, H), 0.0);
    float a = rough * rough;
    float a2 = max(a * a, 0.008);
    float denom = ndoth * ndoth * (a2 - 1.0) + 1.0;
    float D = a2 / (3.14159 * denom * denom);
    float ndotv = max(dot(N, V), 0.001);
    float fresnel = pow(1.0 - max(dot(H, V), 0.0), 5.0);
    vec3 F = F0 + (1.0 - F0) * fresnel;
    float specVis = smoothstep(0.0, 0.10, ndotl) * shadow;
    vec3 specular = F * D * 0.26 * uSunColor * specVis * mix(0.28, 1.55, 1.0 - rough);

    // Analytical Golden-Autumn Dusk Environment IBL Reflections on metal, lacquer, porcelain, jade & wet stone!
    vec3 R = reflect(-V, N);
    vec3 envSpec = sampleDuskEnv(R, L, rough);
    float envFres = pow(1.0 - ndotv, 4.2);
    vec3 iblF = F0 + (max(vec3(1.0 - rough), F0) - F0) * envFres;
    vec3 iblSpecular = envSpec * iblF * mix(0.10, 0.72, 1.0 - rough) * (0.45 + 0.55 * shadow);

    // Sky / Earth hemisphere diffuse irradiance
    float hemi = N.y * 0.5 + 0.5;
    vec3 skyAmb = mix(uSkyHorizon * 0.36, uSkyZenith * 0.58 + uSkyHorizon * 0.24, 0.55);
    vec3 gndAmb = vec3(0.16, 0.11, 0.08) * (0.65 + 0.35 * uSunColor);
    vec3 ambient = mix(gndAmb, skyAmb, hemi) * 0.86 * cavityAO;

    // Sunlit subsurface translucency through autumn maple leaves, bamboo, reeds & clouds
    float sssPower = (isFoliage && vMat < 0.09) ? 0.62 : (isWind || isTranslucent ? 0.34 : 0.06);
    float backLit = pow(max(dot(-V, L), 0.0), 3.0) * sssPower;
    vec3 sss = baseCol * uSunColor * backLit * (0.30 + 0.70 * shadow);

    // Soft grazing fabric sheen (silk/brocade) & pre-integrated warm human skin subsurface scattering!
    vec3 clothSheen = vec3(0.0);
    if (isSkin) {
      // Natural realistic hemoglobin subsurface scattering across facial terminator (cheeks, nose bridge, jaw, ears)
      float skinTerm = smoothstep(-0.42, 0.32, ndotl) * (1.0 - smoothstep(0.12, 0.78, ndotl));
      clothSheen += vec3(0.24, 0.085, 0.055) * baseCol * skinTerm * (0.45 + 0.55 * shadow) * 0.85;
      // Subtle natural skin oil-sheen rim
      clothSheen += uSunColor * pow(1.0 - ndotv, 4.2) * 0.06 * (0.4 + 0.6 * shadow);
    } else if (isCloth && vMat < 0.28) {
      float shF = pow(1.0 - ndotv, 3.4);
      clothSheen = mix(baseCol, uSkyHorizon, 0.35) * shF * 0.22 * (0.45 + 0.55 * shadow);
    }

    lit = baseCol * (ambient + sunDirect * (1.0 - metal * 0.72)) * cavityAO
        + specular + iblSpecular + sss + clothSheen;

    // Warm sunset grazing rim highlight sculpting silhouettes naturally
    float sunAlign = smoothstep(-0.35, 0.55, dot(N, L) * 0.55 + dot(-V, L) * 0.55);
    float rim = pow(1.0 - ndotv, 3.6) * (0.20 + 0.80 * sunAlign) * (0.30 + 0.70 * shadow);
    lit += mix(uSkyHorizon * 0.6, uSunColor * 1.15, 0.7) * rim * uRimPower * 0.38;
  }

  // Smooth attenuated dynamic point lights with organic fire/lantern flicker
  for (int i = 0; i < 8; i++) {
    if (i >= uLightCount) break;
    vec3 toL = uLightPosRad[i].xyz - vWorldPos;
    float d = length(toL);
    float lRad = uLightPosRad[i].w;
    if (d < lRad) {
      float falloff = clamp(1.0 - d / lRad, 0.0, 1.0);
      float flicker = 1.0 + 0.055 * sin(uTime * 10.5 + float(i) * 2.3) * sin(uTime * 4.7 + float(i));
      float att = falloff * falloff * uLightColInt[i].w * flicker;
      vec3 lDir = toL / max(d, 0.001);
      float ld = max(dot(N, lDir), 0.0) * 0.84 + 0.16;
      lit += baseCol * uLightColInt[i].rgb * ld * att * 0.56;
      vec3 lH = normalize(lDir + V);
      float lSpec = pow(max(dot(N, lH), 0.0), 32.0) * clamp(vMat, 0.05, 0.85) * 0.42;
      lit += uLightColInt[i].rgb * lSpec * att;
    }
  }

  // Subtle grounded contact shadow beneath the hero's boots
  float pDist = length(vWorldPos.xz - uPlayerPos.xz);
  float pDy = uPlayerPos.y - vWorldPos.y;
  if (pDy > -0.15 && pDy < 3.8 && pDist < 1.05 && !isWater) {
    float ao = smoothstep(1.05, 0.15, pDist) * smoothstep(3.8, 0.0, max(pDy, 0.0));
    lit *= (1.0 - ao * 0.38);
  }

  // True HDR self-illumination strictly for lantern flames, pagoda windows, fire braziers, dragon embers & spirit veins
  float emStrength = max(vMat > 0.76 ? (vMat - 0.74) * 6.5 : 0.0, uEmissive);
  lit += baseCol * emStrength * 1.15;

  // Hit-flash combat feedback
  if (isHitFlash) {
    lit = mix(lit, vec3(1.6, 0.95, 0.60), 0.60);
  }

  // Soft volumetric edge feathering on drifting mountain mist clouds so they dissolve seamlessly
  if (isTranslucent) {
    outAlpha *= pow(clamp(abs(dot(N, V)), 0.0, 1.0), 1.35);
  }

  // Height-aware golden-dusk aerial perspective with sun-side Mie in-scattering
  float heightMist = exp(-max(vWorldPos.y - 0.4, 0.0) * 0.088);
  float fogAmt = clamp(1.0 - exp(-dist * uFogDensity * (0.65 + 0.62 * heightMist)), 0.0, 0.88);
  float sunScatter = pow(max(dot(-V, L), 0.0), 5.0);
  vec3 dynamicFog = mix(uFogColor, uSunColor * 1.08, sunScatter * 0.52);
  lit = mix(lit, dynamicFog, fogAmt);

  fragColor = vec4(lit, outAlpha);
}
`;

const PART_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 iPos;
layout(location = 2) in vec3 iVel;
layout(location = 3) in vec4 iColor;
layout(location = 4) in float iSize;
layout(location = 5) in float iKind;

uniform mat4 uViewProj;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uTime;

out vec2 vUv;
out vec4 vColor;
out float vKind;

void main() {
  vUv = aCorner;
  vColor = iColor;
  vKind = iKind;
  vec3 worldPos;
  if (iKind > 1.5) {
    float ang = uTime * 2.4 + iPos.x * 1.7 + iPos.z * 1.3;
    float c = cos(ang);
    float s = sin(ang);
    vec2 rot = vec2(aCorner.x * c - aCorner.y * s, aCorner.x * s + aCorner.y * c);
    float flutter = 0.65 + 0.35 * sin(uTime * 3.8 + iPos.y * 2.5);
    worldPos = iPos + (uCamRight * rot.x + uCamUp * rot.y * flutter) * iSize;
  } else if (iKind > 0.5 && length(iVel) > 0.5) {
    vec3 dir = normalize(iVel);
    vec3 side = normalize(cross(dir, normalize(cross(uCamRight, uCamUp))) + uCamRight * 0.01);
    worldPos = iPos + side * (aCorner.x * iSize * 0.60) + dir * (aCorner.y * iSize * 2.3);
  } else {
    worldPos = iPos + (uCamRight * aCorner.x + uCamUp * aCorner.y) * iSize;
  }
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const PART_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vColor;
in float vKind;
out vec4 fragColor;

void main() {
  if (vKind > 1.5) {
    // Crisp solid sunlit autumn maple leaf silhouette (linear HDR, premultiplied alpha)
    vec2 p = vUv;
    float d = length(vec2(p.x * 1.35, p.y * 0.95));
    float lobe = 0.78 + 0.24 * cos(atan(p.y, p.x) * 3.0);
    if (d > lobe) discard;
    float edge = smoothstep(lobe, lobe * 0.62, d);
    float shade = 0.68 + 0.34 * (p.y * 0.5 + 0.5);
    vec3 leafLin = pow(vColor.rgb, vec3(1.85)) * shade;
    float a = edge * clamp(vColor.a * 1.35, 0.0, 0.92);
    fragColor = vec4(leafLin * a, a);
    return;
  }
  // Additive glowing HDR combat sparks & sword-qi streaks (alpha = 0 -> pure additive)
  float r2 = dot(vUv, vUv);
  if (r2 > 1.0) discard;
  float glow = exp(-r2 * 4.2);
  float core = exp(-r2 * 14.0);
  vec3 col = vColor.rgb * glow * 1.65 + vec3(1.0, 0.95, 0.82) * core * 1.15;
  fragColor = vec4(col * vColor.a, 0.0);
}
`;

// Pass 6a: Quarter-Res HDR Bloom Bright-Pass Extraction (soft knee + firefly clamp)
const BLOOM_EXTRACT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uHdrTex;

void main() {
  vec3 c = texture(uHdrTex, vUv).rgb;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float thresh = 1.02;
  float knee = 0.45;
  float soft = clamp(lum - thresh + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-5);
  float contrib = max(soft, lum - thresh) / max(lum, 1e-4);
  vec3 outCol = min(c * contrib, vec3(5.0));
  fragColor = vec4(outCol, 1.0);
}
`;

// Pass 6b: Separable 9-Tap Gaussian Blur for velvety HDR bloom halation
const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform vec2 uDir;

void main() {
  vec3 sum = texture(uTex, vUv).rgb * 0.227027;
  sum += (texture(uTex, vUv + uDir * 1.3846).rgb + texture(uTex, vUv - uDir * 1.3846).rgb) * 0.316216;
  sum += (texture(uTex, vUv + uDir * 3.2308).rgb + texture(uTex, vUv - uDir * 3.2308).rgb) * 0.070270;
  fragColor = vec4(sum, 1.0);
}
`;

// Pass 6c: Final Cinematic Composite — Depth-Based SSAO + Volumetric Sunset God-Rays +
// HDR Bloom + ACES Filmic Tone Mapping + Warm/Cool Cinema Color Grade + Micro-Grain & Vignette!
const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vNdc;
out vec4 fragColor;

uniform sampler2D uHdrTex;
uniform sampler2D uDepthTex;
uniform sampler2D uBloomTex;
uniform vec2 uTexelSize;
uniform vec2 uSunUv;
uniform float uSunVis;
uniform vec3 uSunColor;
uniform float uTime;
uniform float uFilmStock; // 0 = Bloodshot OCIO AgX (default), 1 = Ink-Wash Scroll, 2 = Classic ACES
uniform float uInkPulse;  // 0..1 bloodshot InkWater transition envelope
uniform vec3 uInkTint;    // InkWater plume pigment (jade / wine-crimson / sovereign gold)
uniform float uImpactFlash; // 0..1 radial chromatic aberration + impact punch on Parry / Stagger / Execution
uniform float uDofStrength; // 0..1 cinema depth-of-field bokeh on Title / Boss Intro / Execution
uniform int uSsaoTaps;      // 10 = Ultra, 6 = High, 0 = Medium

// Linearize OpenGL perspective depth [0..1] for near=0.25, far=260.0
float linearDepth(float d) {
  float zNdc = d * 2.0 - 1.0;
  return (2.0 * 0.25 * 260.0) / (260.0 + 0.25 - zNdc * (260.0 - 0.25));
}

float ign(vec2 px) {
  return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
}

float inkHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float inkNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(inkHash(i), inkHash(i + vec2(1.0, 0.0)), f.x),
    mix(inkHash(i + vec2(0.0, 1.0)), inkHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

// Exact Blender 5.2.2 LTS OCIO AgX Base Rec.1886 ported from anomalyco/bloodshot (hdr_film.metal.inc)
float agxOcioHue(vec3 c) {
  float mx = max(c.r, max(c.g, c.b));
  float mn = min(c.r, min(c.g, c.b));
  float d = mx - mn;
  if (d <= 0.0) return 0.0;
  float h = (mx == c.r) ? (c.g - c.b) / d : (mx == c.g) ? (c.b - c.r) / d + 2.0 : (c.r - c.g) / d + 4.0;
  h *= (1.0 / 6.0);
  return h < 0.0 ? h + 1.0 : h;
}

float agxOcioCurve(float x) {
  const float xp = 0.606060606;
  const float yp = 0.489437090;
  float s = x < xp ? -0.565675607 : 0.715198286;
  float t = max(2.4 * (x - xp) / s, 0.0);
  return s * (t / pow(1.0 + t * sqrt(t), 2.0 / 3.0)) + yp;
}

vec3 agxOcio(vec3 x, float slope) {
  const mat3 inset = mat3(
    vec3(0.544812996, 0.140415538, 0.088811903),
    vec3(0.373796137, 0.754143246, 0.178885106),
    vec3(0.081390866, 0.105441215, 0.732302991)
  );
  const mat3 outset = mat3(
    vec3( 1.964894029, -0.299309079, -0.164356444),
    vec3(-0.856007909,  1.326391892, -0.238207402),
    vec3(-0.108886120, -0.027082813,  1.402563846)
  );
  vec3 c = inset * max(x, vec3(0.0));
  float preH = agxOcioHue(c);
  vec3 l = (log2(max(c, vec3(1e-10))) + 12.47393119) * (1.0 / 16.5);
  if (slope != 1.0) l = (l - (10.0 / 16.5)) * slope + (10.0 / 16.5);
  l = clamp(l, vec3(-10.0), vec3(10.0));
  vec3 sg = max(vec3(agxOcioCurve(l.r), agxOcioCurve(l.g), agxOcioCurve(l.b)), vec3(0.0));
  vec3 y = pow(sg, vec3(2.4));
  // Retain 40% of per-channel HSV hue shift (60% restored to pre-inset hue)
  float mx = max(y.r, max(y.g, y.b));
  float mn = min(y.r, min(y.g, y.b));
  float d = mx - mn;
  if (d > 1e-6 && mx > 0.0) {
    float postH = agxOcioHue(y);
    float dh = postH - preH;
    if (dh > 0.5) postH -= 1.0;
    else if (dh < -0.5) postH += 1.0;
    float h = fract(preH + 0.4 * (postH - preH)) * 6.0;
    vec3 rgb = clamp(abs(mod(h + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    y = vec3(mn) + rgb * d;
  }
  y = outset * y;
  // Lower sRGB guard rail (CIE 2015 D65 luminance preservation)
  float yMn = min(y.r, min(y.g, y.b));
  if (yMn < 0.0) {
    const vec3 lumW = vec3(0.21035114, 0.64979777, 0.13985109);
    float Y = dot(y, lumW);
    Y = mix(2.0 * Y - yMn, Y, Y > 0.0 ? clamp(pow(Y, 0.08), 0.0, 1.0) : 0.0);
    vec3 yo = y - yMn;
    float Yn = dot(yo, lumW);
    Yn = mix(2.0 * Yn, Yn, Yn > 0.0 ? clamp(pow(Yn, 0.08), 0.0, 1.0) : 0.0);
    y = yo * (Yn > Y ? Y / max(Yn, 1e-6) : 1.0);
  }
  return clamp(y, 0.0, 1.0);
}

void main() {
  // Subtle edge-aware subpixel anti-aliasing on HDR color (smooths jagged sword blades, leaves & roof eaves!)
  vec3 cM = texture(uHdrTex, vUv).rgb;
  vec3 cNW = texture(uHdrTex, vUv + vec2(-1.0, -1.0) * uTexelSize).rgb;
  vec3 cNE = texture(uHdrTex, vUv + vec2( 1.0, -1.0) * uTexelSize).rgb;
  vec3 cSW = texture(uHdrTex, vUv + vec2(-1.0,  1.0) * uTexelSize).rgb;
  vec3 cSE = texture(uHdrTex, vUv + vec2( 1.0,  1.0) * uTexelSize).rgb;
  vec3 lumaW = vec3(0.299, 0.587, 0.114);
  float lM = dot(cM / (1.0 + cM), lumaW);
  float lNW = dot(cNW / (1.0 + cNW), lumaW);
  float lNE = dot(cNE / (1.0 + cNE), lumaW);
  float lSW = dot(cSW / (1.0 + cSW), lumaW);
  float lSE = dot(cSE / (1.0 + cSE), lumaW);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
  float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
  float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
  dir = clamp(dir * rcpDirMin, vec2(-4.0), vec2(4.0)) * uTexelSize;
  vec3 rgbA = 0.5 * (texture(uHdrTex, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(uHdrTex, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 rgbB = rgbA * 0.5 + 0.25 * (texture(uHdrTex, vUv + dir * -0.5).rgb + texture(uHdrTex, vUv + dir * 0.5).rgb);
  float lB = dot(rgbB / (1.0 + rgbB), lumaW);
  vec3 hdr = (lMax - lMin < 0.035) ? cM : ((lB < lMin || lB > lMax) ? rgbA : rgbB);

  float rawD = texture(uDepthTex, vUv).r;
  vec3 bloom = texture(uBloomTex, vUv).rgb;

  // 0a. Cinema Micro-DOF Bokeh (Title Screen, Boss Reveal & Execution Finisher!)
  if (uDofStrength > 0.01) {
    float zDof = rawD >= 0.9992 ? 220.0 : linearDepth(rawD);
    float coc = smoothstep(13.0, 48.0, zDof) * uDofStrength * 3.4;
    if (coc > 0.15) {
      vec3 dofAcc = hdr;
      float wAcc = 1.0;
      for (int di = 0; di < 6; di++) {
        float ang = float(di) * 1.0471975 + 0.35;
        vec2 duv = clamp(vUv + vec2(cos(ang), sin(ang)) * coc * uTexelSize, 0.002, 0.998);
        float sd = texture(uDepthTex, duv).r;
        float sz = sd >= 0.9992 ? 220.0 : linearDepth(sd);
        // Prevent sharp foreground hero silhouette from bleeding onto blurred distant mountains
        float w = smoothstep(9.0, 18.0, sz);
        dofAcc += texture(uHdrTex, duv).rgb * w;
        wAcc += w;
      }
      hdr = dofAcc / wAcc;
    }
  }

  // 0b. Impact Radial Chromatic Aberration + Shock Flash (Perfect Parry / Posture Break / Execution!)
  if (uImpactFlash > 0.01) {
    float imp = clamp(uImpactFlash, 0.0, 1.0);
    vec2 caShift = vNdc * (0.0068 * imp);
    float rCh = texture(uHdrTex, clamp(vUv + caShift, 0.001, 0.999)).r;
    float bCh = texture(uHdrTex, clamp(vUv - caShift, 0.001, 0.999)).b;
    hdr = mix(hdr, vec3(rCh, hdr.g, bCh), 0.72 * imp);
    float rimHit = smoothstep(0.32, 1.25, length(vNdc));
    hdr += vec3(0.42, 0.36, 0.22) * imp * (0.12 + 0.32 * rimHit);
  }

  // 1. Real Depth-Based Crevice SSAO (quality-scaled golden-angle screen-space horizon occlusion)
  float ao = 1.0;
  if (uSsaoTaps > 0 && rawD < 0.9992) {
    float zCenter = linearDepth(rawD);
    // Physical radius in screen pixels (~1.05m radius clamped cleanly)
    float pxRad = clamp(18.0 / max(zCenter, 2.2), 2.5, 16.0);
    float baseAng = ign(gl_FragCoord.xy) * 6.283185;
    float occ = 0.0;
    float tapsF = float(uSsaoTaps);
    for (int i = 0; i < 10; i++) {
      if (i >= uSsaoTaps) break;
      float fi = float(i);
      float ang = baseAng + fi * 2.399963;
      float r = (fi + 0.5) / tapsF;
      vec2 off = vec2(cos(ang), sin(ang)) * (r * pxRad) * uTexelSize;
      float zSamp = linearDepth(texture(uDepthTex, clamp(vUv + off, 0.001, 0.999)).r);
      float dz = zCenter - zSamp;
      // Only occlude by nearby surfaces (prevents dark halos around silhouettes against distant sky!)
      float rangeCheck = smoothstep(1.85, 0.15, abs(dz));
      occ += smoothstep(0.04, 0.38, dz) * rangeCheck;
    }
    float distFade = smoothstep(85.0, 20.0, zCenter);
    ao = 1.0 - (occ / tapsF) * 0.50 * distFade;
  }

  hdr *= ao;

  // 2. Subtle Volumetric Screen-Space Golden Sunset God-Rays streaming around Pagoda, Peaks & Maples!
  if (uSunVis > 0.01) {
    vec2 delta = (vUv - uSunUv) * (0.68 / 12.0);
    vec2 tc = vUv;
    float shaft = 0.0;
    float decay = 1.0;
    for (int i = 0; i < 12; i++) {
      tc -= delta;
      if (tc.x < 0.0 || tc.x > 1.0 || tc.y < 0.0 || tc.y > 1.0) break;
      float sd = texture(uDepthTex, tc).r;
      // Unoccluded sky pixels contribute golden light along the ray
      float skyPass = step(0.9992, sd);
      shaft += skyPass * decay;
      decay *= 0.86;
    }
    float sunProximity = exp(-length((vUv - uSunUv) * vec2(1.6, 1.0)) * 2.6);
    hdr += uSunColor * (shaft / 12.0) * sunProximity * uSunVis * 0.24;
  }

  // 3. Add velvety multi-scale HDR Bloom halation
  hdr += bloom * 0.34;

  // 4. Bloodshot OCIO AgX Film Stocks vs Classic ACES
  vec3 col;
  if (uFilmStock > 1.5) {
    // Stock 2: Classic ACES Filmic
    col = (hdr * (2.51 * hdr + 0.03)) / (hdr * (2.43 * hdr + 0.59) + 0.14);
    col = clamp(col, 0.0, 1.0);
    float lumA = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col *= mix(vec3(0.94, 0.98, 1.04), vec3(1.03, 1.01, 0.96), smoothstep(0.12, 0.78, lumA));
    col = mix(col, col * col * (3.0 - 2.0 * col), 0.14);
  } else if (uFilmStock > 0.5) {
    // Stock 1: 水墨丹青 (Song Shanshui Ink-Wash Scroll — AgX base + mineral jade/vermilion selective color + Xuan parchment!)
    col = agxOcio(hdr * 1.12, 1.12);
    float lumI = dot(col, vec3(0.2126, 0.7152, 0.0722));
    // Preserve crimson cinnabar/maple & emerald sword glow while desaturating mid-tones to silk ink-wash
    float redPop = clamp((col.r - max(col.g, col.b)) * 2.8, 0.0, 1.0);
    float jadePop = clamp((col.g - col.r) * 2.2, 0.0, 1.0);
    float keepSat = clamp(0.42 + max(redPop, jadePop) * 0.58, 0.0, 1.0);
    vec3 parchment = vec3(lumI) * mix(vec3(0.76, 0.84, 0.88), vec3(1.06, 1.00, 0.88), smoothstep(0.10, 0.82, lumI));
    col = mix(parchment, col, keepSat);
    // Subtle woven Xuan-paper fiber texture
    float paper = (inkNoise(gl_FragCoord.xy * 0.35) - 0.5) * 0.024;
    col = clamp(col + paper, 0.0, 1.0);
  } else {
    // Stock 0 (Default): Bloodshot OCIO AgX Donghua Cinema (organic pearl highlight roll-off, rich jade-ink shadows!)
    col = agxOcio(hdr * 1.15, 1.08);
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    // Gentle Donghua color-separation punch (keeps emerald flying swords & warm maple leaves lush under AgX)
    col = mix(vec3(lum), col, 1.12);
    col *= mix(vec3(0.95, 0.99, 1.04), vec3(1.03, 1.00, 0.95), smoothstep(0.14, 0.80, lum));
    col = clamp(col, 0.0, 1.0);
  }

  // 5. Bloodshot InkWater Calligraphic Plume & Radial Shockwave Transition (teleports, Boss Phase 2 & Breakthrough!)
  if (uInkPulse > 0.004) {
    float p = clamp(uInkPulse, 0.0, 1.0);
    float rDist = length(vNdc * vec2(1.0, 0.82));
    vec2 flowUv = vNdc * 3.1 + vec2(uTime * 0.42, -uTime * 0.34);
    float plume = inkNoise(flowUv) * 0.62 + inkNoise(flowUv * 2.25 + vec2(3.7, -2.1)) * 0.38;
    // Silk ink curtain rolling smoothly around screen rim + expanding calligraphic pulse ring
    float edgeCurtain = smoothstep(0.45, 1.38, rDist + (plume - 0.5) * 0.42) * p;
    float waveRad = (1.0 - p) * 1.75;
    float waveRing = exp(-pow((rDist - waveRad + (plume - 0.5) * 0.16) * 7.5, 2.0)) * p * 0.85;
    vec3 sumiGround = vec3(0.015, 0.018, 0.022) + uInkTint * (0.28 + 0.72 * plume);
    col = mix(col, sumiGround, clamp(edgeCurtain * 0.76, 0.0, 0.82));
    col += uInkTint * waveRing * 1.35;
  }

  // 6. Gentle optical lens vignette & subtle IGN film grain (eliminates 8-bit sky banding)
  float vigStr = (uFilmStock > 0.5 && uFilmStock < 1.5) ? 0.34 : 0.24;
  float vig = 1.0 - dot(vNdc * vec2(0.54, 0.64), vNdc * vec2(0.54, 0.64)) * vigStr;
  col *= clamp(vig, 0.68, 1.0);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  float grain = (ign(gl_FragCoord.xy + fract(uTime) * 137.0) - 0.5) * 0.016;
  col = clamp(col + grain, 0.0, 1.0);

  fragColor = vec4(col, 1.0);
}
`;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`Shader error: ${gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(`Program link error: ${gl.getProgramInfoLog(p)}`);
  }
  return p;
}

function mulMat4(a, b, out) {
  for (let col = 0; col < 4; col++) {
    const c4 = col * 4;
    const b0 = b[c4], b1 = b[c4 + 1], b2 = b[c4 + 2], b3 = b[c4 + 3];
    for (let row = 0; row < 4; row++) {
      out[c4 + row] = a[row] * b0 + a[4 + row] * b1 + a[8 + row] * b2 + a[12 + row] * b3;
    }
  }
  return out;
}

function buildLightViewProj(cx, cy, cz, sx, sy, sz, halfExt, out, shadowSize = SHADOW_SIZE) {
  const sl = Math.hypot(sx, sy, sz) || 1;
  const fx = -sx / sl, fy = -sy / sl, fz = -sz / sl;
  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(fy) > 0.98) { ux = 0; uy = 0; uz = 1; }
  let rx = fy * uz - fz * uy;
  let ry = fz * ux - fx * uz;
  let rz = fx * uy - fy * ux;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;
  const tx = ry * fz - rz * fy;
  const ty = rz * fx - rx * fz;
  const tz = rx * fy - ry * fx;

  const texelWorld = (2 * halfExt) / shadowSize;
  const lx = Math.round((cx * rx + cy * ry + cz * rz) / texelWorld) * texelWorld;
  const ly = Math.round((cx * tx + cy * ty + cz * tz) / texelWorld) * texelWorld;
  const lz = cx * fx + cy * fy + cz * fz;

  const ex = rx * lx + tx * ly + fx * (lz - 55.0);
  const ey = ry * lx + ty * ly + fy * (lz - 55.0);
  const ez = rz * lx + tz * ly + fz * (lz - 55.0);

  const view = new Float32Array([
    rx, tx, -fx, 0,
    ry, ty, -fy, 0,
    rz, tz, -fz, 0,
    -(rx * ex + ry * ey + rz * ez),
    -(tx * ex + ty * ey + tz * ez),
    (fx * ex + fy * ey + fz * ez),
    1,
  ]);
  const near = -25.0, far = 155.0;
  const invExt = 1.0 / halfExt;
  const invDepth = 1.0 / (far - near);
  const ortho = new Float32Array([
    invExt, 0, 0, 0,
    0, invExt, 0, 0,
    0, 0, -2.0 * invDepth, 0,
    0, 0, -(far + near) * invDepth, 1,
  ]);
  return mulMat4(ortho, view, out);
}

function invertMat4(m) {
  const out = new Float32Array(16);
  const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
  const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
  const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
  const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;

  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (Math.abs(det) < 1e-8) return out;
  det = 1.0 / det;

  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return out;
}

export class XianxiaRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 is required to render 《凡人修仙傳》.");
    this.gl = gl;
    this.meshes = [];
    this.isMobile = Boolean(
      (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
      (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 920)
    );
    this.shadowSize = this.isMobile ? 1024 : SHADOW_SIZE;
    this.useFloatHdr = Boolean(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
    this.contextLost = false;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.contextLost = true; });
    canvas.addEventListener("webglcontextrestored", () => { this.contextLost = false; });

    // Hardware GPU renderer detection + zero-overhead WebGL2 draw-call / triangle telemetry
    const dbgInfo = gl.getExtension("WEBGL_debug_renderer_info");
    const rawGpu = dbgInfo ? gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    this.gpuRenderer = String(rawGpu || "WebGL2 GPU").replace(/^ANGLE \((.*)\)$/, "$1");
    this._frameDraws = 0;
    this._frameTris = 0;
    this.frameStats = {
      drawCalls: 0,
      triangles: 0,
      instances: 0,
      particles: 0,
      lights: 0,
      vrmModels: 0,
      width: canvas.width || 0,
      height: canvas.height || 0,
      fboW: 0,
      fboH: 0,
      dpr: typeof window !== "undefined" ? (window.devicePixelRatio || 1) : 1,
      gpu: this.gpuRenderer,
    };
    const origDrawElements = gl.drawElements.bind(gl);
    const origDrawArrays = gl.drawArrays.bind(gl);
    const origDrawArraysInst = gl.drawArraysInstanced.bind(gl);
    const origDrawElementsInst = gl.drawElementsInstanced.bind(gl);
    const triCount = (mode, count) => {
      if (mode === gl.TRIANGLES) return (count / 3) | 0;
      if (mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN) return Math.max(0, count - 2);
      return 0;
    };
    gl.drawElements = (mode, count, type, offset) => {
      this._frameDraws++;
      this._frameTris += triCount(mode, count);
      return origDrawElements(mode, count, type, offset);
    };
    gl.drawArrays = (mode, first, count) => {
      this._frameDraws++;
      this._frameTris += triCount(mode, count);
      return origDrawArrays(mode, first, count);
    };
    gl.drawArraysInstanced = (mode, first, count, inst) => {
      this._frameDraws++;
      this._frameTris += triCount(mode, count) * (inst || 0);
      return origDrawArraysInst(mode, first, count, inst);
    };
    gl.drawElementsInstanced = (mode, count, type, offset, inst) => {
      this._frameDraws++;
      this._frameTris += triCount(mode, count) * (inst || 0);
      return origDrawElementsInst(mode, count, type, offset, inst);
    };

    this.skyProg = createProgram(gl, FULLSCREEN_VS, SKY_FS);
    this.shadowProg = createProgram(gl, SHADOW_VS, SHADOW_FS);
    this.outlineProg = createProgram(gl, OUTLINE_VS, OUTLINE_FS);
    this.sceneProg = createProgram(gl, SCENE_VS, SCENE_FS);
    this.partProg = createProgram(gl, PART_VS, PART_FS);
    this.bloomExtProg = createProgram(gl, FULLSCREEN_VS, BLOOM_EXTRACT_FS);
    this.blurProg = createProgram(gl, FULLSCREEN_VS, BLUR_FS);
    this.compProg = createProgram(gl, FULLSCREEN_VS, COMPOSITE_FS);

    // High-resolution Donghua / Xianxia character texture suite (fallback) + Native WebGL2 VRM/GLB Skinned Engine!
    this.charTex = createDonghuaTextures(gl);
    this.vrm = new VrmCharacterEngine(gl);
    this.vrmReadyPromise = null;

    // Hardware-PCF directional shadow map (2048x2048 desktop / 1024x1024 mobile for smooth 60 FPS!)
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // HDR offscreen (with 4x hardware MSAA resolve!) & Bloom FBOs (created lazily on first resize)
    this.fboW = 0;
    this.fboH = 0;
    this.msaaFbo = null;
    this.msaaColorRb = null;
    this.msaaDepthRb = null;
    this.hdrFbo = null;
    this.hdrTex = null;
    this.depthTex = null;
    this.bloomFbo = [null, null];
    this.bloomTex = [null, null];
    this.bloomW = 1;
    this.bloomH = 1;

    this.fsVao = gl.createVertexArray();
    this.skyU = {
      invVp: gl.getUniformLocation(this.skyProg, "uInvViewProj"),
      camPos: gl.getUniformLocation(this.skyProg, "uCamPos"),
      sunDir: gl.getUniformLocation(this.skyProg, "uSunDir"),
      sunColor: gl.getUniformLocation(this.skyProg, "uSunColor"),
      skyZenith: gl.getUniformLocation(this.skyProg, "uSkyZenith"),
      skyHorizon: gl.getUniformLocation(this.skyProg, "uSkyHorizon"),
      fogColor: gl.getUniformLocation(this.skyProg, "uFogColor"),
      time: gl.getUniformLocation(this.skyProg, "uTime"),
      trib: gl.getUniformLocation(this.skyProg, "uTribulation"),
      bloodMoon: gl.getUniformLocation(this.skyProg, "uBloodMoon"),
      realm: gl.getUniformLocation(this.skyProg, "uRealm"),
      dayPhase: gl.getUniformLocation(this.skyProg, "uDayPhase"),
      rain: gl.getUniformLocation(this.skyProg, "uRain"),
      zone: gl.getUniformLocation(this.skyProg, "uZone"),
      hasSkies: gl.getUniformLocation(this.skyProg, "uHasSkies"),
      skyDawn: gl.getUniformLocation(this.skyProg, "uSkyDawn"),
      skyNoon: gl.getUniformLocation(this.skyProg, "uSkyNoon"),
      skyDusk: gl.getUniformLocation(this.skyProg, "uSkyDusk"),
      skyNight: gl.getUniformLocation(this.skyProg, "uSkyNight"),
    };

    this.shadowU = {
      lightVp: gl.getUniformLocation(this.shadowProg, "uLightVP"),
      model: gl.getUniformLocation(this.shadowProg, "uModel"),
      time: gl.getUniformLocation(this.shadowProg, "uTime"),
      flags: gl.getUniformLocation(this.shadowProg, "uFlags"),
      moveSpeed: gl.getUniformLocation(this.shadowProg, "uMoveSpeed"),
      walkPhase: gl.getUniformLocation(this.shadowProg, "uWalkPhase"),
      atkProg: gl.getUniformLocation(this.shadowProg, "uAtkProg"),
      hairTex: gl.getUniformLocation(this.shadowProg, "uHairTex"),
    };

    this.outlineU = {
      vp: gl.getUniformLocation(this.outlineProg, "uViewProj"),
      model: gl.getUniformLocation(this.outlineProg, "uModel"),
      camPos: gl.getUniformLocation(this.outlineProg, "uCamPos"),
      time: gl.getUniformLocation(this.outlineProg, "uTime"),
      flags: gl.getUniformLocation(this.outlineProg, "uFlags"),
      moveSpeed: gl.getUniformLocation(this.outlineProg, "uMoveSpeed"),
      walkPhase: gl.getUniformLocation(this.outlineProg, "uWalkPhase"),
      atkProg: gl.getUniformLocation(this.outlineProg, "uAtkProg"),
      fogColor: gl.getUniformLocation(this.outlineProg, "uFogColor"),
      fogDensity: gl.getUniformLocation(this.outlineProg, "uFogDensity"),
      hairTex: gl.getUniformLocation(this.outlineProg, "uHairTex"),
    };

    this.sceneU = {
      vp: gl.getUniformLocation(this.sceneProg, "uViewProj"),
      lightVp: gl.getUniformLocation(this.sceneProg, "uLightVP"),
      model: gl.getUniformLocation(this.sceneProg, "uModel"),
      camPos: gl.getUniformLocation(this.sceneProg, "uCamPos"),
      sunDir: gl.getUniformLocation(this.sceneProg, "uSunDir"),
      sunColor: gl.getUniformLocation(this.sceneProg, "uSunColor"),
      skyZenith: gl.getUniformLocation(this.sceneProg, "uSkyZenith"),
      skyHorizon: gl.getUniformLocation(this.sceneProg, "uSkyHorizon"),
      fogColor: gl.getUniformLocation(this.sceneProg, "uFogColor"),
      fogDensity: gl.getUniformLocation(this.sceneProg, "uFogDensity"),
      time: gl.getUniformLocation(this.sceneProg, "uTime"),
      playerPos: gl.getUniformLocation(this.sceneProg, "uPlayerPos"),
      shadowMap: gl.getUniformLocation(this.sceneProg, "uShadowMap"),
      face0: gl.getUniformLocation(this.sceneProg, "uFace0"),
      face1: gl.getUniformLocation(this.sceneProg, "uFace1"),
      face2: gl.getUniformLocation(this.sceneProg, "uFace2"),
      faceSdf: gl.getUniformLocation(this.sceneProg, "uFaceSdf"),
      hairTex: gl.getUniformLocation(this.sceneProg, "uHairTex"),
      brocadeTex: gl.getUniformLocation(this.sceneProg, "uBrocadeTex"),
      stoneAlbedo: gl.getUniformLocation(this.sceneProg, "uStoneAlbedo"),
      stoneNormal: gl.getUniformLocation(this.sceneProg, "uStoneNormal"),
      stoneRough: gl.getUniformLocation(this.sceneProg, "uStoneRough"),
      timberAlbedo: gl.getUniformLocation(this.sceneProg, "uTimberAlbedo"),
      timberNormal: gl.getUniformLocation(this.sceneProg, "uTimberNormal"),
      hasStudioPbr: gl.getUniformLocation(this.sceneProg, "uHasStudioPbr"),
      tint: gl.getUniformLocation(this.sceneProg, "uTint"),
      emissive: gl.getUniformLocation(this.sceneProg, "uEmissive"),
      rimPower: gl.getUniformLocation(this.sceneProg, "uRimPower"),
      flags: gl.getUniformLocation(this.sceneProg, "uFlags"),
      moveSpeed: gl.getUniformLocation(this.sceneProg, "uMoveSpeed"),
      walkPhase: gl.getUniformLocation(this.sceneProg, "uWalkPhase"),
      atkProg: gl.getUniformLocation(this.sceneProg, "uAtkProg"),
      lightCount: gl.getUniformLocation(this.sceneProg, "uLightCount"),
      lightPosRad: gl.getUniformLocation(this.sceneProg, "uLightPosRad"),
      lightColInt: gl.getUniformLocation(this.sceneProg, "uLightColInt"),
    };

    this.partU = {
      vp: gl.getUniformLocation(this.partProg, "uViewProj"),
      camRight: gl.getUniformLocation(this.partProg, "uCamRight"),
      camUp: gl.getUniformLocation(this.partProg, "uCamUp"),
      time: gl.getUniformLocation(this.partProg, "uTime"),
    };

    this.bloomExtU = {
      hdrTex: gl.getUniformLocation(this.bloomExtProg, "uHdrTex"),
    };
    this.blurU = {
      tex: gl.getUniformLocation(this.blurProg, "uTex"),
      dir: gl.getUniformLocation(this.blurProg, "uDir"),
    };
    this.compU = {
      hdrTex: gl.getUniformLocation(this.compProg, "uHdrTex"),
      depthTex: gl.getUniformLocation(this.compProg, "uDepthTex"),
      bloomTex: gl.getUniformLocation(this.compProg, "uBloomTex"),
      texelSize: gl.getUniformLocation(this.compProg, "uTexelSize"),
      sunUv: gl.getUniformLocation(this.compProg, "uSunUv"),
      sunVis: gl.getUniformLocation(this.compProg, "uSunVis"),
      sunColor: gl.getUniformLocation(this.compProg, "uSunColor"),
      time: gl.getUniformLocation(this.compProg, "uTime"),
      filmStock: gl.getUniformLocation(this.compProg, "uFilmStock"),
      inkPulse: gl.getUniformLocation(this.compProg, "uInkPulse"),
      inkTint: gl.getUniformLocation(this.compProg, "uInkTint"),
      impactFlash: gl.getUniformLocation(this.compProg, "uImpactFlash"),
      dofStrength: gl.getUniformLocation(this.compProg, "uDofStrength"),
      ssaoTaps: gl.getUniformLocation(this.compProg, "uSsaoTaps"),
    };

    // Next-gen AAA Foliage (14,000 grass clumps + 360 fireflies), 3D Sword-Qi Ribbons & Blink Afterimage Pool
    this.qualityTier = this.isMobile ? 1 : 2; // 2=Ultra, 1=High, 0=Medium
    this.grassField = new GrassFieldRenderer(gl);
    this.swordRibbons = new SwordRibbonRenderer(gl);
    this.afterimages = [];
    this._afterimageCd = 0;

    // Bloodshot Studio Baked Textures (1x1 neutral defaults replaced async by loadBloodshotStudioAssets)
    this.studioTex = {
      stoneAlbedo: createSolidTex(gl, 180, 180, 180),
      stoneNormal: createSolidTex(gl, 128, 128, 255),
      stoneRough: createSolidTex(gl, 140, 140, 140),
      timberAlbedo: createSolidTex(gl, 200, 194, 186),
      timberNormal: createSolidTex(gl, 128, 128, 255),
      silkNormal: createSolidTex(gl, 128, 128, 255),
      silkWeave: createSolidTex(gl, 96, 128, 128, 255),
      skyDawn: createSolidTex(gl, 120, 96, 80),
      skyNoon: createSolidTex(gl, 80, 130, 180),
      skyDusk: createSolidTex(gl, 90, 62, 54),
      skyNight: createSolidTex(gl, 18, 26, 46),
    };
    this.hasStudioPbr = false;
    this.hasStudioSkies = false;
    this.studioReadyPromise = null;
    this.filmStock = 0; // Default: Bloodshot OCIO AgX Donghua Cinema
    this.inkPulse = 0.0;
    this.inkTint = [0.08, 0.30, 0.26];
    this._lastRenderTime = 0.0;

    // Instanced particle VAO
    this.partVao = gl.createVertexArray();
    gl.bindVertexArray(this.partVao);
    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]);
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.partInstBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.partInstBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 256 * 12 * 4, gl.DYNAMIC_DRAW);
    const stride = 12 * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 12);
    gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 24);
    gl.vertexAttribDivisor(3, 1);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 40);
    gl.vertexAttribDivisor(4, 1);
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 1, gl.FLOAT, false, stride, 44);
    gl.vertexAttribDivisor(5, 1);
    gl.bindVertexArray(null);

    this.tmpLightPosRad = new Float32Array(32);
    this.tmpLightColInt = new Float32Array(32);
    this.tmpModel = new Float32Array(16);
    this.tmpLightVp = new Float32Array(16);
    this._vrmEnv = {
      vp: null, lightVp: null, camPos: new Float32Array(3), sunDir: new Float32Array(3),
      sunColor: new Float32Array(3), skyZenith: new Float32Array(3), skyHorizon: new Float32Array(3),
      fogColor: new Float32Array(3), fogDensity: 0, time: 0, shadowTex: null,
      silkNormal: null, silkWeave: null, hasSilk: false,
      lightCount: 0, lightPosRad: null, lightColInt: null,
    };
  }

  initStudioAssets(assetsRoot = "./assets") {
    if (this.studioReadyPromise) return this.studioReadyPromise;
    this.studioReadyPromise = loadBloodshotStudioAssets(this.gl, this, assetsRoot);
    return this.studioReadyPromise;
  }

  setFilmStock(idx) {
    this.filmStock = Math.max(0, Math.min(2, Math.round(idx || 0)));
  }

  setQualityTier(tier) {
    const next = Math.max(0, Math.min(2, Math.round(tier)));
    if (this.qualityTier === next) return;
    this.qualityTier = next;
    this.resize();
  }

  resetFxTrails() {
    this.swordRibbons.reset();
    this.afterimages.length = 0;
  }

  triggerInkPulse(r = 0.08, g = 0.30, b = 0.26, strength = 1.0) {
    this.inkTint = [r, g, b];
    this.inkPulse = Math.max(this.inkPulse, Math.min(1.0, strength));
  }

  initDefaultVrms(basePath = "/web/assets/models") {
    if (this.vrmReadyPromise) return this.vrmReadyPromise;
    this.vrmReadyPromise = Promise.allSettled([
      this.vrm.loadSlotFromUrl("han_li", `${basePath}/han_li.vrm`, "han_li"),
      this.vrm.loadSlotFromUrl("rival", `${basePath}/han_li.vrm`, "rival"),
      this.vrm.loadSlotFromUrl("blood_cult", `${basePath}/blood_cult.vrm`, "blood_cult"),
      this.vrm.loadSlotFromUrl("wraith", `${basePath}/wraith.vrm`, "wraith"),
      this.vrm.loadSlotFromUrl("nangong", `${basePath}/wraith.vrm`, "nangong"),
      this.vrm.loadSlotFromUrl("elder", `${basePath}/han_li.vrm`, "elder"),
    ]);
    return this.vrmReadyPromise;
  }

  _vrmSlotForMesh(meshId) {
    if (meshId === 2 || meshId === 24) return "han_li";
    if (meshId === 44) return "rival";
    if (meshId === 18) return "blood_cult";
    if (meshId === 19) return "wraith";
    if (meshId === 50) return "nangong";
    if (meshId === 51) return "elder";
    return null;
  }

  _vrmAccessories(slot, model, instanceMat, meditating, state = null) {
    if (!this.vrm.accessoryEnabled[slot]) return [];
    const zBack = model.isVrm0 ? 1 : -1;
    const out = [];
    if (slot === "han_li" || slot === "rival") {
      const isRival = slot === "rival";
      const mCrown = this.vrm.getBoneWorldMat(model, instanceMat, "head", [0, 0.192, 0.025 * zBack], [0, 0, 0], [1.12, 1.12, 1.12]);
      if (mCrown) out.push({ meshId: 38, mat: new Float32Array(mCrown), flags: 32, tint: isRival ? [1.26, 0.84, 0.72, 1.0] : undefined });
      const mCape = this.vrm.getBoneWorldMat(model, instanceMat, "chest", [0, 0.065, 0.015 * zBack], [0, 0, 0], [1.02, 1.02, 1.02]);
      if (mCape) out.push({ meshId: 40, mat: new Float32Array(mCape), flags: 32, tint: isRival ? [1.32, 0.44, 0.50, 1.0] : undefined });
      if (!meditating) {
        const mWaist = this.vrm.getBoneWorldMat(model, instanceMat, "hips", [0, -0.02, 0], [0, 0, 0], [1.0, 1.0, 1.0]);
        if (mWaist) out.push({ meshId: 39, mat: new Float32Array(mWaist), flags: 0 });
      }
      // 風雷翅 (Canonical 《凡人修仙傳》 Asymmetric Wind-Thunder Wings — 左雷翼 mesh 53 + 右風翼 mesh 54)!
      // Phase-continuous figure-8 shoulder wingbeats + GPU travelling root-to-tip feather-wave undulation (flag bit 8192)!
      if (state && state.wingsActive && this.meshes[53]) {
        const t = state.time || 0;
        const flying = Boolean(state.flying);
        const dashing = Boolean(state.dashing);
        const castingNow = (state.castSkill || 0) > 0;
        const spd = state.moveSpeed || 0;
        const tier = state.wingsTier || 0;
        const targetFreq = dashing ? 13.5 : (flying ? 5.6 : (castingNow ? 6.8 : (spd > 0.12 ? 4.4 : (meditating ? 1.65 : 2.6))));
        const targetAmp = dashing ? 0.56 : (flying ? 0.46 : (castingNow ? 0.34 : (spd > 0.12 ? 0.28 : (meditating ? 0.11 : 0.22))));
        const targetGpuAmp = dashing ? 1.38 : (flying ? 1.15 : (castingNow ? 0.98 : (spd > 0.12 ? 0.86 : (meditating ? 0.46 : 0.74))));
        if (!this._wingKin) this._wingKin = {};
        let wk = this._wingKin[slot];
        if (!wk) {
          wk = { lastT: t, phase: isRival ? 1.7 : 0.0, amp: targetAmp, gpuAmp: targetGpuAmp, freq: targetFreq };
          this._wingKin[slot] = wk;
        } else {
          const dtW = t - wk.lastT;
          if (dtW > 0.0005 && dtW < 0.25) {
            const sm = 1.0 - Math.exp(-8.5 * dtW);
            wk.freq += (targetFreq - wk.freq) * sm;
            wk.amp += (targetAmp - wk.amp) * sm;
            wk.gpuAmp += (targetGpuAmp - wk.gpuAmp) * sm;
            wk.phase += dtW * wk.freq;
            wk.lastT = t;
          } else if (dtW >= 0.25 || dtW < -0.05) {
            wk.lastT = t;
          }
        }
        const phase = wk.phase;
        const beatAmp = wk.amp;
        const gpuWaveAmp = wk.gpuAmp;
        const wave = Math.sin(phase);
        const waveLag = Math.cos(phase - 0.35);
        const baseBack = meditating ? 0.42 : (dashing ? -0.14 : (flying ? 0.10 : 0.22));
        const sweepYaw = baseBack + wave * beatAmp;
        const liftRoll = (flying ? 0.09 : (meditating ? -0.10 : 0.04)) + waveLag * (beatAmp * 0.52);
        const pitchTilt = (dashing ? 0.28 : (flying ? 0.18 : (meditating ? -0.04 : 0.05))) + waveLag * (beatAmp * 0.24);
        const sc = (meditating ? 0.84 : (dashing ? 1.24 : (flying ? 1.14 : 1.00))) * (1.0 + tier * 0.035);
        // Keep base emissive low in idle so mineral-pigment Peacock-Teal, Burnt-Copper, Obsidian & Celadon-Sage
        // plumage retain crisp PBR depth while baked Golden 辟邪神雷 & Ice-Blue lightning arcs blaze into HDR bloom!
        const wingEmissive = dashing ? 0.44 : (flying ? 0.06 : 0.0) + tier * 0.02;
        const wingTint = isRival
          ? [1.14, 0.84, 0.88, 1.0]
          : (dashing ? [1.18, 1.14, 1.04, 1.0] : [1.0, 1.0, 1.0, 1.0]);

        // Left Thunder Wing (左雷翼 — mesh 53: extends -X = viewer's LEFT from behind, Peacock-Teal / Copper / Obsidian)
        const mWingL = this.vrm.getBoneWorldMat(
          model, instanceMat, "chest",
          [-0.044 * zBack, 0.145, 0.076 * zBack],
          [pitchTilt, Math.PI - sweepYaw, -liftRoll],
          [sc, sc, sc],
        );
        if (mWingL) {
          out.push({
            meshId: 53, mat: new Float32Array(mWingL), flags: 8192,
            emissive: wingEmissive, tint: wingTint,
            wavePhase: phase, waveAmp: gpuWaveAmp,
          });
        }

        // Right Wind Wing (右風翼 — mesh 54: extends +X = viewer's RIGHT from behind, Celadon-Sage Crest / Forest-Jade)
        const rightId = this.meshes[54] ? 54 : 53;
        const rightScX = this.meshes[54] ? sc : -sc;
        const mWingR = this.vrm.getBoneWorldMat(
          model, instanceMat, "chest",
          [0.044 * zBack, 0.145, 0.076 * zBack],
          [pitchTilt, Math.PI + sweepYaw, liftRoll],
          [rightScX, sc, sc],
        );
        if (mWingR) {
          out.push({
            meshId: rightId, mat: new Float32Array(mWingR), flags: 8192,
            emissive: wingEmissive, tint: wingTint,
            wavePhase: phase + 0.16, waveAmp: gpuWaveAmp,
          });
        }
      }
    } else if (slot === "blood_cult") {
      const mBanner = this.vrm.getBoneWorldMat(model, instanceMat, "rightHand", [0.05, 0.01, -0.01], [0.22, 0, -1.25], [0.96, 0.96, 0.96]);
      if (mBanner) out.push({ meshId: 41, mat: new Float32Array(mBanner), flags: 32 });
      const mFlame = this.vrm.getBoneWorldMat(model, instanceMat, "leftHand", [-0.03, 0.05, 0.04], [0, 0, 0], [1.05, 1.05, 1.05]);
      if (mFlame) out.push({ meshId: 42, mat: new Float32Array(mFlame), flags: 0, emissive: 0.55 });
    } else if (slot === "wraith") {
      const mShawl = this.vrm.getBoneWorldMat(model, instanceMat, "chest", [0, 0.060, 0.018 * zBack], [0, 0, 0], [0.94, 1.04, 0.96]);
      if (mShawl) out.push({ meshId: 40, mat: new Float32Array(mShawl), flags: 32, tint: [0.72, 1.14, 1.28, 1.0], emissive: 0.08 });
    } else if (slot === "nangong") {
      const mCrown = this.vrm.getBoneWorldMat(model, instanceMat, "head", [0, 0.175, 0.02 * zBack], [0, 0, 0], [0.94, 0.94, 0.94]);
      if (mCrown) out.push({ meshId: 38, mat: new Float32Array(mCrown), flags: 32, tint: [1.30, 0.96, 0.56, 1.0] });
      const mShawl = this.vrm.getBoneWorldMat(model, instanceMat, "chest", [0, 0.062, 0.018 * zBack], [0, 0, 0], [0.96, 1.04, 0.96]);
      if (mShawl) out.push({ meshId: 40, mat: new Float32Array(mShawl), flags: 32, tint: [1.28, 0.66, 0.78, 1.0], emissive: 0.06 });
    } else if (slot === "elder") {
      const mCrown = this.vrm.getBoneWorldMat(model, instanceMat, "head", [0, 0.192, 0.025 * zBack], [0, 0, 0], [1.14, 1.14, 1.14]);
      if (mCrown) out.push({ meshId: 38, mat: new Float32Array(mCrown), flags: 32, tint: [1.26, 1.04, 0.54, 1.0] });
      const mCape = this.vrm.getBoneWorldMat(model, instanceMat, "chest", [0, 0.065, 0.015 * zBack], [0, 0, 0], [1.04, 1.04, 1.04]);
      if (mCape) out.push({ meshId: 40, mat: new Float32Array(mCape), flags: 32, tint: [0.84, 0.86, 1.18, 1.0] });
    }
    return out;
  }

  _initPostFbos(w, h) {
    const gl = this.gl;
    if (this.hdrFbo) {
      if (this.msaaFbo) {
        gl.deleteFramebuffer(this.msaaFbo);
        gl.deleteRenderbuffer(this.msaaColorRb);
        gl.deleteRenderbuffer(this.msaaDepthRb);
      }
      gl.deleteFramebuffer(this.hdrFbo);
      gl.deleteTexture(this.hdrTex);
      gl.deleteTexture(this.depthTex);
      for (let i = 0; i < 2; i++) {
        gl.deleteFramebuffer(this.bloomFbo[i]);
        gl.deleteTexture(this.bloomTex[i]);
      }
    }
    this.fboW = w;
    this.fboH = h;
    let fmt = this.useFloatHdr ? gl.RGBA16F : gl.RGBA8;

    const createHdrTarget = (colorFmt) => {
      const hTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, hTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, colorFmt, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const dTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, dTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hTex, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dTex, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      if (!ok) {
        gl.deleteFramebuffer(fbo);
        gl.deleteTexture(hTex);
        gl.deleteTexture(dTex);
        return null;
      }
      return { fbo, hTex, dTex };
    };

    let target = createHdrTarget(fmt);
    if (!target && fmt !== gl.RGBA8) {
      // Automatic fallback to RGBA8 on mobile GPUs without renderable RGBA16F
      this.useFloatHdr = false;
      fmt = gl.RGBA8;
      target = createHdrTarget(fmt);
    }
    this.hdrFbo = target.fbo;
    this.hdrTex = target.hTex;
    this.depthTex = target.dTex;

    // Hardware MSAA renderbuffer FBO (4x desktop / 2x mobile for crisp edges + smooth phone framerate!)
    const maxSamples = gl.getParameter(gl.MAX_SAMPLES) || 0;
    const samples = Math.min(this.isMobile ? 2 : 4, maxSamples);
    this.msaaFbo = null;
    if (samples >= 2) {
      this.msaaColorRb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.msaaColorRb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h);
      this.msaaDepthRb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.msaaDepthRb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
      this.msaaFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaaFbo);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.msaaColorRb);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.msaaDepthRb);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteFramebuffer(this.msaaFbo);
        gl.deleteRenderbuffer(this.msaaColorRb);
        gl.deleteRenderbuffer(this.msaaDepthRb);
        this.msaaFbo = null;
      }
    }

    // Quarter-res ping-pong Bloom FBOs
    this.bloomW = Math.max(1, Math.floor(w / 4));
    this.bloomH = Math.max(1, Math.floor(h / 4));
    for (let i = 0; i < 2; i++) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, this.bloomW, this.bloomH);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      this.bloomTex[i] = tex;
      this.bloomFbo[i] = fbo;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  uploadMesh(meshId, vertFloats, indexUints) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertFloats, gl.STATIC_DRAW);
    const stride = 12 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 36);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 2, gl.FLOAT, false, stride, 40);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexUints, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    this.meshes[meshId] = { vao, count: indexUints.length };
  }

  resize() {
    const dprCap = this.qualityTier >= 2
      ? (this.isMobile ? 1.5 : 2.0)
      : this.qualityTier === 1
      ? 1.35
      : 1.0;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const cssW = this.canvas.clientWidth || window.visualViewport?.width || window.innerWidth;
    const cssH = this.canvas.clientHeight || window.visualViewport?.height || window.innerHeight;
    const w = Math.max(1, Math.floor(cssW * dpr));
    const h = Math.max(1, Math.floor(cssH * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (!this.contextLost && (this.fboW !== w || this.fboH !== h)) {
      this._initPostFbos(w, h);
    }
    this.gl.viewport(0, 0, w, h);
    return w / h;
  }

  render(header, instances, particles, lights, charState = null, remoteState = null) {
    if (this.contextLost) return;
    this._frameDraws = 0;
    this._frameTris = 0;
    const gl = this.gl;
    const vp = header.subarray(0, 16);
    const view = header.subarray(16, 32);
    const invVp = invertMat4(vp);
    const instCount = Math.floor(header[54]);
    const partCount = Math.floor(header[55]);
    const lightCount = Math.min(8, Math.floor(header[56]));
    const moveSpeed = header[57];
    const walkPhase = header[61];
    const time = header[51];

    // Collect active VRM-backed instances for this frame (seamless fallback to procedural Blood mesh while loading!)
    const STRIDE = 28;
    const vrmItems = [];
    for (let i = 0; i < instCount; i++) {
      const base = i * STRIDE;
      const meshId = Math.round(instances[base + 20]);
      const slot = this._vrmSlotForMesh(meshId);
      if (!slot) continue;
      const model = this.vrm.slots[slot];
      if (!model) continue;
      const flags = instances[base + 23];
      const matCopy = new Float32Array(16);
      for (let k = 0; k < 16; k++) matCopy[k] = instances[base + k];
      const meditating = meshId === 24
        || (slot === "han_li" && Boolean(charState?.meditating))
        || (slot === "rival" && Boolean(remoteState?.meditating));
      const hitFlash = (Math.floor(flags) & 2) !== 0;
      const phaseOffset = slot === "han_li" ? 0 : (slot === "rival" ? 1.7 : (i * 1.37));
      const instSpd = instances[base + 24];
      const instPh = instances[base + 25];
      const instAtk = instances[base + 26];
      const instAux = instances[base + 27];
      const state = slot === "han_li"
        ? {
            time, moveSpeed, walkPhase,
            flying: Boolean(charState?.flying),
            dashing: Boolean(charState?.dashing),
            grounded: charState?.grounded !== false,
            vy: charState?.vy || 0,
            yawVel: charState?.yawVel || 0,
            wingsActive: charState?.wingsActive !== false,
            wingsTier: charState?.wingsTier || 0,
            meditating,
            casting: charState?.casting || 0,
            arrayActive: Boolean(charState?.arrayActive),
            castSkill: charState?.castSkill || 0,
            castProgress: charState?.castProgress || 0,
            attackSeq: charState?.attackSeq || 0,
            comboStep: charState?.comboStep || 0,
            heavyCharge: charState?.heavyCharge || 0,
            isTitle: Math.round(header[63]) === 0,
            hitFlash: hitFlash ? 1 : (charState?.hitFlash || 0),
            archetype: "han_li",
            phaseOffset: 0,
          }
        : slot === "rival"
        ? {
            time,
            moveSpeed: remoteState?.moveSpeed ?? 0,
            walkPhase: remoteState?.walkPhase ?? (time * 3.0),
            flying: Boolean(remoteState?.flying),
            dashing: false,
            wingsActive: remoteState?.wingsActive !== false,
            wingsTier: 0,
            meditating,
            casting: remoteState?.casting || 0,
            arrayActive: Boolean(remoteState?.arrayActive),
            hitFlash: hitFlash ? 1 : (remoteState?.hitFlash || 0),
            archetype: "rival",
            phaseOffset: 1.7,
          }
        : {
            time,
            moveSpeed: instSpd,
            walkPhase: instPh,
            flying: false, meditating: false, casting: 0, arrayActive: false,
            hitFlash: hitFlash ? 1 : 0,
            archetype: slot,
            phaseOffset,
            attackProgress: instAtk,
            isBoss: instAux > 0.5,
          };
      vrmItems.push({ idx: i, slot, model, mat: matCopy, state, hitFlash, meditating });
    }
    const vrmIdxSet = vrmItems.length ? new Set(vrmItems.map((v) => v.idx)) : null;

    const isTitle = Math.round(header[63]) === 0;
    const shCx = isTitle ? 0.0 : header[58];
    const shCy = isTitle ? 4.0 : header[59] + 2.0;
    const shCz = isTitle ? -10.0 : header[60];
    buildLightViewProj(shCx, shCy, shCz, header[35], header[36], header[37], 54.0, this.tmpLightVp, this.shadowSize);

    // ---- Pass 0: Real-Time Directional Sun Shadow Map (dappled leaves + rigged VRM shadows!) ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.colorMask(false, false, false, false);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.8, 2.5);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    gl.useProgram(this.shadowProg);
    gl.uniformMatrix4fv(this.shadowU.lightVp, false, this.tmpLightVp);
    gl.uniform1f(this.shadowU.time, time);
    gl.uniform1f(this.shadowU.moveSpeed, moveSpeed);
    gl.uniform1f(this.shadowU.walkPhase, walkPhase);
    gl.uniform1f(this.shadowU.atkProg, 0.0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.charTex.hair);
    gl.uniform1i(this.shadowU.hairTex, 1);
    for (let i = 0; i < instCount; i++) {
      if (vrmIdxSet && vrmIdxSet.has(i)) continue;
      const base = i * STRIDE;
      const flags = instances[base + 23];
      if ((Math.floor(flags) & (1 | 4 | 8)) !== 0) continue;
      const meshId = Math.round(instances[base + 20]);
      const mesh = this.meshes[meshId];
      if (!mesh) continue;
      for (let k = 0; k < 16; k++) this.tmpModel[k] = instances[base + k];
      gl.uniformMatrix4fv(this.shadowU.model, false, this.tmpModel);
      gl.uniform1f(this.shadowU.flags, flags);
      const hasInstAnim = (Math.floor(flags) & (256 | 4096)) !== 0;
      gl.uniform1f(this.shadowU.moveSpeed, hasInstAnim ? instances[base + 24] : moveSpeed);
      gl.uniform1f(this.shadowU.walkPhase, hasInstAnim ? instances[base + 25] : walkPhase);
      gl.uniform1f(this.shadowU.atkProg, hasInstAnim ? instances[base + 26] : 0.0);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    }
    // Draw animated VRM character shadows + bone-attached accessory shadows
    for (const item of vrmItems) {
      this.vrm.poseModel(item.model, item.state);
      this.vrm.drawShadow(item.model, item.mat, this.tmpLightVp);
      const accs = this._vrmAccessories(item.slot, item.model, item.mat, item.meditating, item.state);
      if (accs.length) {
        gl.useProgram(this.shadowProg);
        gl.uniform1f(this.shadowU.moveSpeed, item.state.moveSpeed || 0.0);
        for (const acc of accs) {
          const am = this.meshes[acc.meshId];
          if (!am) continue;
          gl.uniformMatrix4fv(this.shadowU.model, false, acc.mat);
          gl.uniform1f(this.shadowU.flags, acc.flags);
          gl.uniform1f(this.shadowU.walkPhase, acc.wavePhase ?? (item.state.walkPhase || 0.0));
          gl.uniform1f(this.shadowU.atkProg, acc.waveAmp ?? 0.0);
          gl.bindVertexArray(am.vao);
          gl.drawElements(gl.TRIANGLES, am.count, gl.UNSIGNED_INT, 0);
        }
      }
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.colorMask(true, true, true, true);

    // ---- Bind Linear HDR Scene Framebuffer (4x MSAA if supported!) ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaaFbo || this.hdrFbo);
    gl.viewport(0, 0, this.fboW, this.fboH);
    gl.clearDepth(1.0);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // ---- Pass 1: Linear HDR Bloodshot Physical Sky Dome ----
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.skyProg);
    gl.uniformMatrix4fv(this.skyU.invVp, false, invVp);
    gl.uniform3f(this.skyU.camPos, header[32], header[33], header[34]);
    gl.uniform3f(this.skyU.sunDir, header[35], header[36], header[37]);
    gl.uniform3f(this.skyU.sunColor, header[38], header[39], header[40]);
    gl.uniform3f(this.skyU.skyZenith, header[41], header[42], header[43]);
    gl.uniform3f(this.skyU.skyHorizon, header[44], header[45], header[46]);
    gl.uniform3f(this.skyU.fogColor, header[47], header[48], header[49]);
    gl.uniform1f(this.skyU.time, header[51]);
    gl.uniform1f(this.skyU.trib, header[52]);
    gl.uniform1f(this.skyU.bloodMoon, header[53]);
    gl.uniform1f(this.skyU.realm, header[62]);
    gl.uniform1f(this.skyU.dayPhase, charState?.dayPhase ?? 0.58);
    gl.uniform1f(this.skyU.rain, charState?.rain ?? 0.0);
    gl.uniform1f(this.skyU.zone, charState?.zone ?? 0.0);
    gl.uniform1f(this.skyU.hasSkies, this.hasStudioSkies ? 1.0 : 0.0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.studioTex.skyDawn);  gl.uniform1i(this.skyU.skyDawn, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.studioTex.skyNoon);  gl.uniform1i(this.skyU.skyNoon, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.studioTex.skyDusk);  gl.uniform1i(this.skyU.skyDusk, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.studioTex.skyNight); gl.uniform1i(this.skyU.skyNight, 3);
    gl.bindVertexArray(this.fsVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // ---- Pass 2: Linear HDR PBR 3D World Geometry ----
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.useProgram(this.sceneProg);
    gl.uniformMatrix4fv(this.sceneU.vp, false, vp);
    gl.uniformMatrix4fv(this.sceneU.lightVp, false, this.tmpLightVp);
    gl.uniform3f(this.sceneU.camPos, header[32], header[33], header[34]);
    gl.uniform3f(this.sceneU.sunDir, header[35], header[36], header[37]);
    gl.uniform3f(this.sceneU.sunColor, header[38], header[39], header[40]);
    gl.uniform3f(this.sceneU.skyZenith, header[41], header[42], header[43]);
    gl.uniform3f(this.sceneU.skyHorizon, header[44], header[45], header[46]);
    gl.uniform3f(this.sceneU.fogColor, header[47], header[48], header[49]);
    gl.uniform1f(this.sceneU.fogDensity, header[50]);
    gl.uniform1f(this.sceneU.time, header[51]);
    gl.uniform3f(this.sceneU.playerPos, header[58], header[59], header[60]);
    gl.uniform1f(this.sceneU.moveSpeed, moveSpeed);
    gl.uniform1f(this.sceneU.walkPhase, walkPhase);
    gl.uniform1i(this.sceneU.lightCount, lightCount);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(this.sceneU.shadowMap, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.charTex.faces[0]);
    gl.uniform1i(this.sceneU.face0, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.charTex.faces[1]);
    gl.uniform1i(this.sceneU.face1, 2);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.charTex.faces[2]);
    gl.uniform1i(this.sceneU.face2, 3);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.charTex.faceSdf);
    gl.uniform1i(this.sceneU.faceSdf, 4);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, this.charTex.hair);
    gl.uniform1i(this.sceneU.hairTex, 5);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, this.charTex.brocade);
    gl.uniform1i(this.sceneU.brocadeTex, 6);
    const bindStudioPbr = () => {
      gl.activeTexture(gl.TEXTURE7);  gl.bindTexture(gl.TEXTURE_2D, this.studioTex.stoneAlbedo);  gl.uniform1i(this.sceneU.stoneAlbedo, 7);
      gl.activeTexture(gl.TEXTURE8);  gl.bindTexture(gl.TEXTURE_2D, this.studioTex.stoneNormal);  gl.uniform1i(this.sceneU.stoneNormal, 8);
      gl.activeTexture(gl.TEXTURE9);  gl.bindTexture(gl.TEXTURE_2D, this.studioTex.stoneRough);   gl.uniform1i(this.sceneU.stoneRough, 9);
      gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, this.studioTex.timberAlbedo); gl.uniform1i(this.sceneU.timberAlbedo, 10);
      gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, this.studioTex.timberNormal); gl.uniform1i(this.sceneU.timberNormal, 11);
      gl.uniform1f(this.sceneU.hasStudioPbr, this.hasStudioPbr ? 1.0 : 0.0);
    };
    bindStudioPbr();

    for (let i = 0; i < lightCount; i++) {
      const o = i * 8;
      const o4 = i * 4;
      this.tmpLightPosRad[o4] = lights[o];
      this.tmpLightPosRad[o4 + 1] = lights[o + 1];
      this.tmpLightPosRad[o4 + 2] = lights[o + 2];
      this.tmpLightPosRad[o4 + 3] = lights[o + 3];
      this.tmpLightColInt[o4] = lights[o + 4];
      this.tmpLightColInt[o4 + 1] = lights[o + 5];
      this.tmpLightColInt[o4 + 2] = lights[o + 6];
      this.tmpLightColInt[o4 + 3] = lights[o + 7];
    }
    gl.uniform4fv(this.sceneU.lightPosRad, this.tmpLightPosRad);
    gl.uniform4fv(this.sceneU.lightColInt, this.tmpLightColInt);

    const drawInstance = (idx) => {
      const base = idx * STRIDE;
      const meshId = Math.round(instances[base + 20]);
      const mesh = this.meshes[meshId];
      if (!mesh) return;
      for (let k = 0; k < 16; k++) this.tmpModel[k] = instances[base + k];
      const flags = instances[base + 23];
      const hasInstAnim = (Math.floor(flags) & (256 | 4096)) !== 0;
      gl.uniformMatrix4fv(this.sceneU.model, false, this.tmpModel);
      gl.uniform4f(this.sceneU.tint, instances[base + 16], instances[base + 17], instances[base + 18], instances[base + 19]);
      gl.uniform1f(this.sceneU.emissive, instances[base + 21]);
      gl.uniform1f(this.sceneU.rimPower, instances[base + 22]);
      gl.uniform1f(this.sceneU.flags, flags);
      gl.uniform1f(this.sceneU.moveSpeed, hasInstAnim ? instances[base + 24] : moveSpeed);
      gl.uniform1f(this.sceneU.walkPhase, hasInstAnim ? instances[base + 25] : walkPhase);
      gl.uniform1f(this.sceneU.atkProg, hasInstAnim ? instances[base + 26] : 0.0);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    };

    gl.disable(gl.BLEND);
    gl.depthMask(true);
    for (let i = 0; i < instCount; i++) {
      if (vrmIdxSet && vrmIdxSet.has(i)) continue;
      const translucent = (Math.floor(instances[i * STRIDE + 23]) & (1 | 4 | 8)) !== 0;
      if (!translucent) drawInstance(i);
    }

    // ---- Pass 2g: GPU Instanced Swaying 3D Grass Sea & Bamboo Undergrowth (Overworld) ----
    if (Math.round(charState?.zone ?? 0) === 0) {
      this.grassField.drawGrass(gl, vp, this.tmpLightVp, header, this.shadowTex, this.qualityTier);
      gl.useProgram(this.sceneProg);
      bindStudioPbr();
    }

    // ---- Pass 2a: Rigged Anime VRM Characters (MToon Shading + Crisp Outlines + Bone-Attached Xianxia Accessories!) ----
    if (vrmItems.length > 0) {
      const vEnv = this._vrmEnv;
      vEnv.vp = vp;
      vEnv.lightVp = this.tmpLightVp;
      vEnv.camPos[0] = header[32]; vEnv.camPos[1] = header[33]; vEnv.camPos[2] = header[34];
      vEnv.sunDir[0] = header[35]; vEnv.sunDir[1] = header[36]; vEnv.sunDir[2] = header[37];
      vEnv.sunColor[0] = header[38]; vEnv.sunColor[1] = header[39]; vEnv.sunColor[2] = header[40];
      vEnv.skyZenith[0] = header[41]; vEnv.skyZenith[1] = header[42]; vEnv.skyZenith[2] = header[43];
      vEnv.skyHorizon[0] = header[44]; vEnv.skyHorizon[1] = header[45]; vEnv.skyHorizon[2] = header[46];
      vEnv.fogColor[0] = header[47]; vEnv.fogColor[1] = header[48]; vEnv.fogColor[2] = header[49];
      vEnv.fogDensity = header[50];
      vEnv.time = time;
      vEnv.shadowTex = this.shadowTex;
      vEnv.silkNormal = this.studioTex.silkNormal;
      vEnv.silkWeave = this.studioTex.silkWeave;
      vEnv.hasSilk = this.hasStudioPbr;
      vEnv.lightCount = lightCount;
      vEnv.lightPosRad = this.tmpLightPosRad;
      vEnv.lightColInt = this.tmpLightColInt;

      const dtAfter = this._lastRenderTime > 0 ? Math.min(0.08, Math.max(0.001, time - this._lastRenderTime)) : 0.016;
      this._afterimageCd = Math.max(0, this._afterimageCd - dtAfter);
      for (let gi = this.afterimages.length - 1; gi >= 0; gi--) {
        this.afterimages[gi].age += dtAfter;
        if (this.afterimages[gi].age >= this.afterimages[gi].maxAge) this.afterimages.splice(gi, 1);
      }

      const accDraws = [];
      for (const item of vrmItems) {
        this.vrm.poseModel(item.model, item.state);
        this.vrm.drawMain(item.model, item.mat, item.hitFlash, vEnv);
        // Snapshot Wind-Thunder Blink / Execution / Parry Afterimage Clones!
        if (
          item.slot === "han_li" &&
          this._afterimageCd <= 0 &&
          (charState?.dashing || (charState?.execTimer || 0) > 0.05 || charState?.castSkill === 6 || charState?.castSkill === 8 || charState?.castSkill === 9 || charState?.castSkill === 10)
        ) {
          this._afterimageCd = charState?.dashing ? 0.042 : 0.075;
          const school = charState?.school || 0;
          const gCol = (charState?.execTimer || 0) > 0.05 || charState?.castSkill === 6
            ? [1.35, 1.05, 0.36]
            : school === 1
            ? [1.30, 0.96, 0.30]
            : school === 2
            ? [0.36, 0.96, 1.38]
            : [0.28, 1.08, 0.90];
          this.afterimages.push({
            model: item.model,
            mat: new Float32Array(item.mat),
            bones: this.vrm.snapshotBones(item.model),
            age: 0,
            maxAge: charState?.dashing ? 0.34 : 0.42,
            color: gCol,
          });
          if (this.afterimages.length > 5) this.afterimages.shift();
        }
        const accs = this._vrmAccessories(item.slot, item.model, item.mat, item.meditating, item.state);
        for (const a of accs) accDraws.push(a);
      }

      // Restore world PBR shader & studio textures (VRM uses units 7..11 for bones/base/shade/silk)
      gl.useProgram(this.sceneProg);
      bindStudioPbr();
      gl.uniform1f(this.sceneU.atkProg, 0.0);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      for (const acc of accDraws) {
        const am = this.meshes[acc.meshId];
        if (!am) continue;
        const t = acc.tint || [1.0, 1.0, 1.0, 1.0];
        gl.uniformMatrix4fv(this.sceneU.model, false, acc.mat);
        gl.uniform4f(this.sceneU.tint, t[0], t[1], t[2], t[3]);
        gl.uniform1f(this.sceneU.emissive, acc.emissive ?? (acc.meshId === 42 ? 0.35 : 0.0));
        gl.uniform1f(this.sceneU.rimPower, 0.52);
        gl.uniform1f(this.sceneU.flags, acc.flags);
        gl.uniform1f(this.sceneU.walkPhase, acc.wavePhase ?? walkPhase);
        gl.uniform1f(this.sceneU.atkProg, acc.waveAmp ?? 0.0);
        gl.bindVertexArray(am.vao);
        gl.drawElements(gl.TRIANGLES, am.count, gl.UNSIGNED_INT, 0);
      }
      gl.uniform1f(this.sceneU.walkPhase, walkPhase);
      gl.uniform1f(this.sceneU.atkProg, 0.0);
    }

    // ---- Pass 2b: Crisp Thin Inverted-Hull Ink Contour on Fallback Procedural Donghua Characters ----
    let hasFallbackDonghua = false;
    for (let i = 0; i < instCount; i++) {
      if (vrmIdxSet && vrmIdxSet.has(i)) continue;
      if ((Math.floor(instances[i * STRIDE + 23]) & 512) !== 0) { hasFallbackDonghua = true; break; }
    }
    if (hasFallbackDonghua) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.useProgram(this.outlineProg);
      gl.uniformMatrix4fv(this.outlineU.vp, false, vp);
      gl.uniform3f(this.outlineU.camPos, header[32], header[33], header[34]);
      gl.uniform1f(this.outlineU.time, time);
      gl.uniform1f(this.outlineU.moveSpeed, moveSpeed);
      gl.uniform1f(this.outlineU.walkPhase, walkPhase);
      gl.uniform1f(this.outlineU.atkProg, 0.0);
      gl.uniform3f(this.outlineU.fogColor, header[47], header[48], header[49]);
      gl.uniform1f(this.outlineU.fogDensity, header[50]);
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, this.charTex.hair);
      gl.uniform1i(this.outlineU.hairTex, 5);
      for (let i = 0; i < instCount; i++) {
        if (vrmIdxSet && vrmIdxSet.has(i)) continue;
        const base = i * STRIDE;
        const flags = instances[base + 23];
        if ((Math.floor(flags) & 512) === 0) continue;
        const mesh = this.meshes[Math.round(instances[base + 20])];
        if (!mesh) continue;
        for (let k = 0; k < 16; k++) this.tmpModel[k] = instances[base + k];
        gl.uniformMatrix4fv(this.outlineU.model, false, this.tmpModel);
        gl.uniform1f(this.outlineU.flags, flags);
        gl.uniform1f(this.outlineU.moveSpeed, instances[base + 24]);
        gl.uniform1f(this.outlineU.walkPhase, instances[base + 25]);
        gl.uniform1f(this.outlineU.atkProg, instances[base + 26]);
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
      }
      gl.cullFace(gl.BACK);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(this.sceneProg);
    }

    // ---- Pass 3: Translucent Mirror Beer-Lambert Water & Dusk Clouds ----
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (let i = 0; i < instCount; i++) {
      const flags = instances[i * STRIDE + 23];
      const isWater = (Math.floor(flags) & 4) !== 0;
      const isTrans = (Math.floor(flags) & 8) !== 0;
      if (!isWater && !isTrans) continue;
      gl.depthMask(isTrans);
      if (isTrans) gl.enable(gl.CULL_FACE);
      drawInstance(i);
      gl.disable(gl.CULL_FACE);
    }

    gl.depthMask(false);

    // ---- Pass 4: Additive Glowing Runes, Vajra Shield & Lightning Bolts ----
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    for (let i = 0; i < instCount; i++) {
      const flags = instances[i * STRIDE + 23];
      if ((Math.floor(flags) & 1) !== 0) drawInstance(i);
    }

    // ---- Pass 4b: Translucent Wind-Thunder Blink Afterimage Clones (雷遁殘影分身) ----
    if (this.afterimages.length > 0) {
      const vEnv = this._vrmEnv;
      vEnv.vp = vp;
      vEnv.lightVp = this.tmpLightVp;
      vEnv.camPos[0] = header[32]; vEnv.camPos[1] = header[33]; vEnv.camPos[2] = header[34];
      vEnv.time = time;
      for (const gh of this.afterimages) {
        const lifeFrac = Math.max(0, 1.0 - gh.age / gh.maxAge);
        this.vrm.drawGhost(gh.model, gh.mat, gh.bones, vEnv, gh.color, lifeFrac * lifeFrac * 0.62);
      }
    }

    // ---- Pass 4c: GPU 3D HDR Sword-Qi Ribbon Trails + Overworld Valley Fireflies ----
    const camPosArr = [header[32], header[33], header[34]];
    const combatBoost = ((charState?.execTimer || 0) > 0.05 || charState?.castSkill === 8 || charState?.castSkill === 9 || charState?.castSkill === 10 || charState?.arrayActive) ? 1.0 : ((charState?.casting || 0) > 0.05 ? 0.5 : 0.0);
    this.swordRibbons.updateAndDraw(
      gl, vp, camPosArr, instances, instCount, time,
      charState?.auraStyle || 0, charState?.school || 0, combatBoost,
    );
    if (Math.round(charState?.zone ?? 0) === 0) {
      this.grassField.drawFireflies(gl, vp, view, time, this.qualityTier);
    }

    // ---- Pass 5: Premultiplied Particles (Solid Autumn Maple Leaves + Additive HDR Sparks) ----
    if (partCount > 0) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.partProg);
      gl.uniformMatrix4fv(this.partU.vp, false, vp);
      gl.uniform3f(this.partU.camRight, view[0], view[4], view[8]);
      gl.uniform3f(this.partU.camUp, view[1], view[5], view[9]);
      gl.uniform1f(this.partU.time, header[51]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.partInstBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, particles.subarray(0, partCount * 12));
      gl.bindVertexArray(this.partVao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, partCount);
    }

    // ---- Resolve 4x MSAA HDR Color + Depth into Single-Sampled Textures for Post-Processing ----
    if (this.msaaFbo) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaaFbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.hdrFbo);
      gl.blitFramebuffer(0, 0, this.fboW, this.fboH, 0, 0, this.fboW, this.fboH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.blitFramebuffer(0, 0, this.fboW, this.fboH, 0, 0, this.fboW, this.fboH, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }

    // ---- Pass 6a: Quarter-Res HDR Bloom Bright-Pass Extraction ----
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(false);
    gl.bindVertexArray(this.fsVao);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFbo[0]);
    gl.viewport(0, 0, this.bloomW, this.bloomH);
    gl.useProgram(this.bloomExtProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.hdrTex);
    gl.uniform1i(this.bloomExtU.hdrTex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // ---- Pass 6b: Two-Iteration Separable 9-Tap Gaussian Blur ----
    gl.useProgram(this.blurProg);
    gl.uniform1i(this.blurU.tex, 0);
    for (let pass = 0; pass < 2; pass++) {
      const spread = pass === 0 ? 1.0 : 1.85;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFbo[1]);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomTex[0]);
      gl.uniform2f(this.blurU.dir, spread / this.bloomW, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFbo[0]);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomTex[1]);
      gl.uniform2f(this.blurU.dir, 0.0, spread / this.bloomH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // ---- Pass 6c: Final Cinematic Composite (SSAO + Sunset God-Rays + Bloom + ACES + Grade) ----
    // Project distant sun point into screen UV for volumetric god-rays
    const sx = header[32] + header[35] * 220.0;
    const sy = header[33] + header[36] * 220.0;
    const sz = header[34] + header[37] * 220.0;
    const cx = vp[0] * sx + vp[4] * sy + vp[8] * sz + vp[12];
    const cy = vp[1] * sx + vp[5] * sy + vp[9] * sz + vp[13];
    const cw = vp[3] * sx + vp[7] * sy + vp[11] * sz + vp[15];
    const sunUvX = cw > 0.01 ? (cx / cw) * 0.5 + 0.5 : -2.0;
    const sunUvY = cw > 0.01 ? (cy / cw) * 0.5 + 0.5 : -2.0;
    // Camera forward = (-view[2], -view[6], -view[10])
    const sunFacing = Math.max(0, -(view[2] * header[35] + view[6] * header[36] + view[10] * header[37]));
    const sunVis = cw > 0.01 ? Math.pow(sunFacing, 2.2) : 0.0;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.compProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.hdrTex);
    gl.uniform1i(this.compU.hdrTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.depthTex);
    gl.uniform1i(this.compU.depthTex, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomTex[0]);
    gl.uniform1i(this.compU.bloomTex, 2);
    gl.uniform2f(this.compU.texelSize, 1.0 / this.fboW, 1.0 / this.fboH);
    gl.uniform2f(this.compU.sunUv, sunUvX, sunUvY);
    gl.uniform1f(this.compU.sunVis, sunVis);
    gl.uniform3f(this.compU.sunColor, header[38], header[39], header[40]);
    gl.uniform1f(this.compU.time, header[51]);
    gl.uniform1f(this.compU.filmStock, this.filmStock);
    const dtR = this._lastRenderTime > 0 ? Math.min(0.1, Math.max(0, time - this._lastRenderTime)) : 0.016;
    this._lastRenderTime = time;
    if (this.inkPulse > 0) this.inkPulse = Math.max(0, this.inkPulse - dtR * 0.72);
    gl.uniform1f(this.compU.inkPulse, this.inkPulse);
    gl.uniform3f(this.compU.inkTint, this.inkTint[0], this.inkTint[1], this.inkTint[2]);
    gl.uniform1f(this.compU.impactFlash, charState?.impactFlash || 0.0);
    const dofTarget = isTitle
      ? 0.44
      : (charState?.bossIntroTimer || 0) > 0.05
      ? 0.42
      : (charState?.execTimer || 0) > 0.05
      ? 0.46
      : 0.0;
    gl.uniform1f(this.compU.dofStrength, this.qualityTier >= 1 ? dofTarget : 0.0);
    gl.uniform1i(this.compU.ssaoTaps, this.qualityTier >= 2 ? 10 : this.qualityTier === 1 ? 6 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.depthMask(true);
    gl.bindVertexArray(null);

    this.frameStats.drawCalls = this._frameDraws;
    this.frameStats.triangles = this._frameTris;
    this.frameStats.instances = instCount;
    this.frameStats.particles = partCount;
    this.frameStats.lights = lightCount;
    this.frameStats.vrmModels = vrmItems.length;
    this.frameStats.width = this.canvas.width;
    this.frameStats.height = this.canvas.height;
    this.frameStats.fboW = this.fboW;
    this.frameStats.fboH = this.fboH;
    this.frameStats.dpr = typeof window !== "undefined" ? (window.devicePixelRatio || 1) : 1;
  }
}

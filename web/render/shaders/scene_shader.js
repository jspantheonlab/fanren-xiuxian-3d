// Hardware-Instanced PBR + Stylized Donghua Scene & Ink-Outline Shaders
import { VERT_ANIM_GLSL, NOISE_GLSL } from "./common.js";

export const OUTLINE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aMat;
layout(location = 4) in vec2 aUv;
layout(location = 5) in vec4 aInstCol0;
layout(location = 6) in vec4 aInstCol1;
layout(location = 7) in vec4 aInstCol2;
layout(location = 8) in vec4 aInstCol3;
layout(location = 10) in vec4 aInstMeta;
layout(location = 11) in vec2 aInstAnim;

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uTime;

out vec3 vColor;
out float vMat;
out vec2 vUv;
out float vCamDist;

${VERT_ANIM_GLSL}

void main() {
  mat4 instModel = mat4(aInstCol0, aInstCol1, aInstCol2, aInstCol3);
  vec3 origin = vec3(instModel[3][0], instModel[3][1], instModel[3][2]);
  vec3 localPos = animateLocalPos(aPos, aMat, origin, aInstMeta.z, uTime, aInstMeta.w, aInstAnim.x, aInstAnim.y);
  vec4 wp = instModel * vec4(localPos, 1.0);
  mat3 m = mat3(instModel);
  vec3 nrm = normalize(m * (aNormal / max(vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])), vec3(1e-5))));
  float d = length(uCamPos - wp.xyz);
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

export const OUTLINE_FS = `#version 300 es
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

export const SCENE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aMat;
layout(location = 4) in vec2 aUv;
layout(location = 5) in vec4 aInstCol0;
layout(location = 6) in vec4 aInstCol1;
layout(location = 7) in vec4 aInstCol2;
layout(location = 8) in vec4 aInstCol3;
layout(location = 9) in vec4 aInstTint;
layout(location = 10) in vec4 aInstMeta; // (emissive, rimPower, flags, moveSpeed)
layout(location = 11) in vec2 aInstAnim; // (walkPhase, atkProg)

uniform mat4 uViewProj;
uniform mat4 uLightVP;
uniform float uTime;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec3 vColor;
out float vMat;
out vec2 vUv;
out vec3 vHeadRight;
out vec3 vHeadFwd;
out vec4 vShadowCoord;
flat out vec4 vInstTint;
flat out vec3 vInstERF;

${VERT_ANIM_GLSL}

void main() {
  mat4 instModel = mat4(aInstCol0, aInstCol1, aInstCol2, aInstCol3);
  vec3 origin = vec3(instModel[3][0], instModel[3][1], instModel[3][2]);
  vec3 localPos = animateLocalPos(aPos, aMat, origin, aInstMeta.z, uTime, aInstMeta.w, aInstAnim.x, aInstAnim.y);
  vec4 wp = instModel * vec4(localPos, 1.0);
  mat3 m = mat3(instModel);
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
  vInstTint = aInstTint;
  vInstERF = aInstMeta.xyz;
  gl_Position = uViewProj * wp;
}
`;

export const SCENE_FS = `#version 300 es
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
flat in vec4 vInstTint;
flat in vec3 vInstERF;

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

// Per-instance material parameters supplied via flat varyings (vInstTint, vInstERF)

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
  bool isAdditive = mod(floor(vInstERF.z), 2.0) > 0.5;
  bool isHitFlash = mod(floor(vInstERF.z / 2.0), 2.0) > 0.5;
  bool isWater = mod(floor(vInstERF.z / 4.0), 2.0) > 0.5;
  bool isTranslucent = mod(floor(vInstERF.z / 8.0), 2.0) > 0.5;
  bool isShield = mod(floor(vInstERF.z / 16.0), 2.0) > 0.5;
  bool isCloth = mod(floor(vInstERF.z / 32.0), 2.0) > 0.5;
  bool isWind = mod(floor(vInstERF.z / 64.0), 2.0) > 0.5;
  bool isFoliage = mod(floor(vInstERF.z / 128.0), 2.0) > 0.5;
  bool isDonghua = mod(floor(vInstERF.z / 512.0), 2.0) > 0.5;
  bool isCultChar = mod(floor(vInstERF.z / 1024.0), 2.0) > 0.5;
  bool isWraithChar = mod(floor(vInstERF.z / 2048.0), 2.0) > 0.5;

  // Serrated botanical leaf-cluster cutout on maple/pine/bamboo canopies (strictly mat < 0.09, bark stays solid!)
  float leafMask = 1.0;
  if (isFoliage && vMat < 0.09) {
    leafMask = foliageDensity(vWorldPos);
    if (leafMask < 0.36) discard;
  }

  vec3 baseCol = pow(max(vColor * vInstTint.rgb, vec3(0.0)), vec3(1.88));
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
      vec3 skinCol = pow(max(fTex.rgb * vInstTint.rgb, vec3(0.0)), vec3(2.20));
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
      vec3 hairCol = pow(max(vColor * vInstTint.rgb, vec3(0.0)), vec3(2.15)) * (0.58 + 0.80 * hTex.r) * hTex.b;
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
      vec3 skCol = pow(max(vColor * vInstTint.rgb, vec3(0.0)), vec3(2.20));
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
      vec3 silkBase = pow(max(vColor * vInstTint.rgb, vec3(0.0)), vec3(1.92)) * (0.86 + 0.28 * damask);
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
      float emM = max(vMat > 0.76 ? (vMat - 0.74) * 6.5 : 0.0, vInstERF.x);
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
    fragColor = vec4(mix(litC, uFogColor, fogC), vInstTint.a);
    return;
  }

  // Additive glowing formation runes, Fresnel Vajra Shield, 《誅仙》 sword-qi waves, lotus halos & Qi pillars (linear HDR)
  if (isAdditive) {
    float pulse = 0.86 + 0.14 * sin(uTime * 6.4 + vWorldPos.x * 0.8 + vWorldPos.z * 0.8);
    if (isShield) {
      float rim = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.1);
      float hex = 0.80 + 0.20 * sin(vWorldPos.y * 11.0 - uTime * 5.2) * cos((vWorldPos.x + vWorldPos.z) * 8.5);
      vec3 glow = baseCol * (0.38 + rim * 1.75) * hex * pulse;
      fragColor = vec4(glow, clamp(rim * vInstTint.a + 0.06, 0.0, 0.82));
      return;
    }
    float flow = 0.86 + 0.14 * sin(vWorldPos.y * 3.8 - uTime * 11.5);
    float fres = 0.82 + 0.36 * pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.6);
    vec3 glow = baseCol * (0.88 + vInstERF.x * 1.18) * pulse * flow * fres;
    fragColor = vec4(glow, vInstTint.a);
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
  float outAlpha = vInstTint.a;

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
    lit += mix(uSkyHorizon * 0.6, uSunColor * 1.15, 0.7) * rim * vInstERF.y * 0.38;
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
  float emStrength = max(vMat > 0.76 ? (vMat - 0.74) * 6.5 : 0.0, vInstERF.x);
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


// Linear HDR Physical Sky Dome Fragment Shader

export const SKY_FS = `#version 300 es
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

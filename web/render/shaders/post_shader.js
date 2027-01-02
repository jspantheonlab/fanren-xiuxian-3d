// HDR Bloom Extraction, Separable Gaussian Blur & Filmic Composite Shaders

export const BLOOM_EXTRACT_FS = `#version 300 es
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

export const BLUR_FS = `#version 300 es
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

export const COMPOSITE_FS = `#version 300 es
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

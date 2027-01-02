// Shared GLSL Vertex Animation, Noise & Fullscreen Quad Shaders

export const FULLSCREEN_VS = `#version 300 es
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

export const VERT_ANIM_GLSL = `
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

export const NOISE_GLSL = `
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

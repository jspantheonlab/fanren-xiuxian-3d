// Instanced Premultiplied Particles & Leaf Shaders

export const PART_VS = `#version 300 es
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

export const PART_FS = `#version 300 es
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

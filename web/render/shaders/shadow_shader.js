// Hardware-Instanced Directional Shadow Map Shaders (loc 5..11 per-instance attributes)
import { VERT_ANIM_GLSL, NOISE_GLSL } from "./common.js";

export const SHADOW_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 3) in float aMat;
layout(location = 4) in vec2 aUv;
layout(location = 5) in vec4 aInstCol0;
layout(location = 6) in vec4 aInstCol1;
layout(location = 7) in vec4 aInstCol2;
layout(location = 8) in vec4 aInstCol3;
layout(location = 10) in vec4 aInstMeta; // (emissive, rimPower, flags, moveSpeed)
layout(location = 11) in vec2 aInstAnim; // (walkPhase, atkProg)

uniform mat4 uLightVP;
uniform float uTime;

out vec3 vWorldPos;
out float vMat;
out vec2 vUv;
flat out float vInstFlags;

${VERT_ANIM_GLSL}

void main() {
  mat4 instModel = mat4(aInstCol0, aInstCol1, aInstCol2, aInstCol3);
  float instFlags = aInstMeta.z;
  vec3 origin = vec3(instModel[3][0], instModel[3][1], instModel[3][2]);
  vec3 lp = animateLocalPos(aPos, aMat, origin, instFlags, uTime, aInstMeta.w, aInstAnim.x, aInstAnim.y);
  vec4 wp = instModel * vec4(lp, 1.0);
  vWorldPos = wp.xyz;
  vMat = aMat;
  vUv = aUv;
  vInstFlags = instFlags;
  gl_Position = uLightVP * wp;
}
`;

export const SHADOW_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in float vMat;
in vec2 vUv;
flat in float vInstFlags;
uniform sampler2D uHairTex;

${NOISE_GLSL}

void main() {
  // Dappled speckled leaf shadows strictly on foliage leaves (mat < 0.09); solid trunks/branches stay opaque!
  if (mod(floor(vInstFlags / 128.0), 2.0) > 0.5 && vMat < 0.09) {
    if (foliageDensity(vWorldPos) < 0.36) discard;
  }
  // Feathered alpha-cutout Donghua hair cards cast wispy shadows onto the forehead!
  if (mod(floor(vInstFlags / 512.0), 2.0) > 0.5 && abs(vMat - 0.35) < 0.025) {
    if (texture(uHairTex, vUv).a < 0.42) discard;
  }
}
`;

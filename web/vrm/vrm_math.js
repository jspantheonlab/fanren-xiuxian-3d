// VRM Skinned Matrix & Quaternion Math Helpers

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

export const MAX_JOINTS = 256;

// ---- Fast Column-Major Mat4 & Quaternion Helpers ----
export function mat4Identity(out) {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}

export function mat4Mul(a, b, out) {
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

export function mat4FromTRS(t, q, s, out) {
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
export function quatFromEuler(rx, ry, rz, out) {
  const cx = Math.cos(rx * 0.5), sx = Math.sin(rx * 0.5);
  const cy = Math.cos(ry * 0.5), sy = Math.sin(ry * 0.5);
  const cz = Math.cos(rz * 0.5), sz = Math.sin(rz * 0.5);
  out[0] = sx * cy * cz + cx * sy * sz;
  out[1] = cx * sy * cz - sx * cy * sz;
  out[2] = cx * cy * sz + sx * sy * cz;
  out[3] = cx * cy * cz - sx * sy * sz;
  return out;
}

export function quatMul(a, b, out) {
  const ax = a[0], ay = a[1], az = a[2], aw = a[3];
  const bx = b[0], by = b[1], bz = b[2], bw = b[3];
  out[0] = ax * bw + aw * bx + ay * bz - az * by;
  out[1] = ay * bw + aw * by + az * bx - ax * bz;
  out[2] = az * bw + aw * bz + ax * by - ay * bx;
  out[3] = aw * bw - ax * bx - ay * by - az * bz;
  return out;
}

// Shortest-arc Quaternion Slerp (smoothly interpolates bone rotations across stances with ZERO snapping!)
export function quatSlerp(a, b, t, out) {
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


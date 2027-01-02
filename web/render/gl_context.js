// WebGL2 Context Helpers, Camera Frustum Plane Extractor & Draw Telemetry Hook

export function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`GLSL compile error:\n${log}\n---\n${src.slice(0, 420)}`);
  }
  return sh;
}

export function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error(`GLSL link error: ${log}`);
  }
  return p;
}

export function invertMat4(m, out = new Float32Array(16)) {
  const m00 = m[0], m01 = m[1], m02 = m[2], m03 = m[3];
  const m10 = m[4], m11 = m[5], m12 = m[6], m13 = m[7];
  const m20 = m[8], m21 = m[9], m22 = m[10], m23 = m[11];
  const m30 = m[12], m31 = m[13], m32 = m[14], m33 = m[15];

  const b00 = m00 * m11 - m01 * m10;
  const b01 = m00 * m12 - m02 * m10;
  const b02 = m00 * m13 - m03 * m10;
  const b03 = m01 * m12 - m02 * m11;
  const b04 = m01 * m13 - m03 * m11;
  const b05 = m02 * m13 - m03 * m12;
  const b06 = m20 * m31 - m21 * m30;
  const b07 = m20 * m32 - m22 * m30;
  const b08 = m20 * m33 - m23 * m30;
  const b09 = m21 * m32 - m22 * m31;
  const b10 = m21 * m33 - m23 * m31;
  const b11 = m22 * m33 - m23 * m32;

  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (Math.abs(det) < 1e-8) {
    out.fill(0);
    out[0] = out[5] = out[10] = out[15] = 1;
    return out;
  }
  det = 1.0 / det;
  out[0] = (m11 * b11 - m12 * b10 + m13 * b09) * det;
  out[1] = (m02 * b10 - m01 * b11 - m03 * b09) * det;
  out[2] = (m31 * b05 - m32 * b04 + m33 * b03) * det;
  out[3] = (m22 * b04 - m21 * b05 - m23 * b03) * det;
  out[4] = (m12 * b08 - m10 * b11 - m13 * b07) * det;
  out[5] = (m00 * b11 - m02 * b08 + m03 * b07) * det;
  out[6] = (m32 * b02 - m30 * b05 - m33 * b01) * det;
  out[7] = (m20 * b05 - m22 * b02 + m23 * b01) * det;
  out[8] = (m10 * b10 - m11 * b08 + m13 * b06) * det;
  out[9] = (m01 * b08 - m00 * b10 - m03 * b06) * det;
  out[10] = (m30 * b04 - m31 * b02 + m33 * b00) * det;
  out[11] = (m21 * b02 - m20 * b04 - m23 * b00) * det;
  out[12] = (m11 * b07 - m10 * b09 - m12 * b06) * det;
  out[13] = (m00 * b09 - m01 * b07 + m02 * b06) * det;
  out[14] = (m31 * b01 - m30 * b03 - m32 * b00) * det;
  out[15] = (m20 * b03 - m21 * b01 + m22 * b00) * det;
  return out;
}

// Texel-snapped directional sun orthographic shadow matrix (eliminates shadow swimming!)
export function buildLightViewProj(cx, cy, cz, sunX, sunY, sunZ, radius, out, shadowSize = 2048) {
  let sl = Math.hypot(sunX, sunY, sunZ) || 1;
  const sx = sunX / sl, sy = Math.max(0.28, sunY / sl), sz = sunZ / sl;
  sl = Math.hypot(sx, sy, sz) || 1;
  const lx = sx / sl, ly = sy / sl, lz = sz / sl;

  const ex = cx + lx * 78.0;
  const ey = cy + ly * 78.0;
  const ez = cz + lz * 78.0;

  let fx = cx - ex, fy = cy - ey, fz = cz - ez;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;

  let rx = -fz, ry = 0, rz = fx;
  let rl = Math.hypot(rx, ry, rz);
  if (rl < 1e-4) { rx = 1; ry = 0; rz = 0; rl = 1; }
  rx /= rl; rz /= rl;

  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  const tx0 = -(rx * ex + ry * ey + rz * ez);
  const ty0 = -(ux * ex + uy * ey + uz * ez);
  const tz0 = fx * ex + fy * ey + fz * ez;
  const texel = (2.0 * radius) / Math.max(256, shadowSize);
  const tx = Math.floor(tx0 / texel) * texel;
  const ty = Math.floor(ty0 / texel) * texel;

  const invR = 1.0 / radius;
  const near = 1.0, far = 185.0;
  const invZ = -2.0 / (far - near);
  const zOff = -(far + near) / (far - near);

  out[0] = rx * invR;  out[1] = ux * invR;  out[2] = -fx * invZ; out[3] = 0;
  out[4] = ry * invR;  out[5] = uy * invR;  out[6] = -fy * invZ; out[7] = 0;
  out[8] = rz * invR;  out[9] = uz * invR;  out[10] = -fz * invZ; out[11] = 0;
  out[12] = tx * invR; out[13] = ty * invR; out[14] = tz0 * invZ + zOff; out[15] = 1;
  return out;
}

/**
 * Extracts 6 normalized clip-space frustum planes (Left, Right, Bottom, Top, Near, Far)
 * from a column-major 4x4 ViewProj matrix into a 24-float Float32Array (zero allocs/frame).
 */
export function extractFrustumPlanes(vp, out = new Float32Array(24)) {
  // Row helpers for column-major mat4: row r = (vp[r], vp[4+r], vp[8+r], vp[12+r])
  const setPlane = (idx, a, b, c, d) => {
    const inv = 1.0 / (Math.hypot(a, b, c) || 1.0);
    const o = idx * 4;
    out[o] = a * inv;
    out[o + 1] = b * inv;
    out[o + 2] = c * inv;
    out[o + 3] = d * inv;
  };
  // Left:   row3 + row0
  setPlane(0, vp[3] + vp[0], vp[7] + vp[4], vp[11] + vp[8], vp[15] + vp[12]);
  // Right:  row3 - row0
  setPlane(1, vp[3] - vp[0], vp[7] - vp[4], vp[11] - vp[8], vp[15] - vp[12]);
  // Bottom: row3 + row1
  setPlane(2, vp[3] + vp[1], vp[7] + vp[5], vp[11] + vp[9], vp[15] + vp[13]);
  // Top:    row3 - row1
  setPlane(3, vp[3] - vp[1], vp[7] - vp[5], vp[11] - vp[9], vp[15] - vp[13]);
  // Near:   row3 + row2
  setPlane(4, vp[3] + vp[2], vp[7] + vp[6], vp[11] + vp[10], vp[15] + vp[14]);
  // Far:    row3 - row2
  setPlane(5, vp[3] - vp[2], vp[7] - vp[6], vp[11] - vp[10], vp[15] - vp[14]);
  return out;
}

/** Fast sphere-vs-6-planes frustum test. Returns true if sphere intersects or is inside frustum. */
export function sphereInFrustum(planes, x, y, z, radius) {
  for (let i = 0; i < 24; i += 4) {
    if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < -radius) {
      return false;
    }
  }
  return true;
}

/** Computes a conservative local-space bounding sphere from interleaved 12-float mesh vertices. */
export function computeMeshBounds(vertFloats) {
  const n = Math.floor(vertFloats.length / 12);
  if (n <= 0) return { cx: 0, cy: 0, cz: 0, r: 4.0 };
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    const o = i * 12;
    const x = vertFloats[o], y = vertFloats[o + 1], z = vertFloats[o + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const rx = (maxX - minX) * 0.5;
  const ry = (maxY - minY) * 0.5;
  const rz = (maxZ - minZ) * 0.5;
  // Add modest margin for GPU wind/cloth/wing-wave vertex displacement
  const r = Math.hypot(rx, ry, rz) * 1.22 + 0.65;
  return { cx, cy, cz, r };
}

/** Installs zero-overhead draw-call & triangle counters on a WebGL2 context. */
export function installDrawTelemetry(gl) {
  const counters = { draws: 0, tris: 0 };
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
    counters.draws++;
    counters.tris += triCount(mode, count);
    return origDrawElements(mode, count, type, offset);
  };
  gl.drawArrays = (mode, first, count) => {
    counters.draws++;
    counters.tris += triCount(mode, count);
    return origDrawArrays(mode, first, count);
  };
  gl.drawArraysInstanced = (mode, first, count, inst) => {
    counters.draws++;
    counters.tris += triCount(mode, count) * (inst || 0);
    return origDrawArraysInst(mode, first, count, inst);
  };
  gl.drawElementsInstanced = (mode, count, type, offset, inst) => {
    counters.draws++;
    counters.tris += triCount(mode, count) * (inst || 0);
    return origDrawElementsInst(mode, count, type, offset, inst);
  };

  return counters;
}

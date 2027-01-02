// WebGL2 Hardware-Instanced Mesh Batcher + Camera/Shadow Frustum Culling
// Collapses repeated scene instances (trees, bamboo, reeds, flying swords, lanterns,
// braziers, herbs, boulders, rune rings, dragon segments) into single drawElementsInstanced
// calls per meshId while culling off-screen geometry with zero per-frame allocations!

import { sphereInFrustum } from "./gl_context.js";

// Per-instance GPU layout (26 floats = 104 bytes):
//   loc 5..8  : mat4 aInstModel (16 floats, offsets 0..15)
//   loc 9     : vec4 aInstTint  (4 floats, offsets 16..19)
//   loc 10    : vec4 aInstMeta  (emissive, rimPower, flags, moveSpeed; offsets 20..23)
//   loc 11    : vec2 aInstAnim  (walkPhase, atkProg; offsets 24..25)
export const GPU_INST_FLOATS = 26;
export const GPU_INST_BYTES = GPU_INST_FLOATS * 4;
const MAX_BATCH_INSTANCES = 1024;
const WASM_INST_STRIDE = 28;

export class InstanceBatcher {
  constructor(gl) {
    this.gl = gl;
    this.gpuData = new Float32Array(MAX_BATCH_INSTANCES * GPU_INST_FLOATS);
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.gpuData.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    // Reusable bucket maps per pass (meshId -> number[] of source instance indices)
    this.buckets = {
      shadow: new Map(),
      opaque: new Map(),
      outline: new Map(),
      water: new Map(),
      translucent: new Map(),
      additive: new Map(),
    };
    this.culledCount = 0;
    this.shadowCulledCount = 0;
    this.batchCount = 0;
  }

  /** Attaches the shared per-instance attribute pointers (locs 5..11) to a newly bound mesh VAO. */
  attachToBoundVao() {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    for (let col = 0; col < 4; col++) {
      const loc = 5 + col;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, GPU_INST_BYTES, col * 16);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.enableVertexAttribArray(9);
    gl.vertexAttribPointer(9, 4, gl.FLOAT, false, GPU_INST_BYTES, 64);
    gl.vertexAttribDivisor(9, 1);

    gl.enableVertexAttribArray(10);
    gl.vertexAttribPointer(10, 4, gl.FLOAT, false, GPU_INST_BYTES, 80);
    gl.vertexAttribDivisor(10, 1);

    gl.enableVertexAttribArray(11);
    gl.vertexAttribPointer(11, 2, gl.FLOAT, false, GPU_INST_BYTES, 96);
    gl.vertexAttribDivisor(11, 1);
  }

  _clearBuckets() {
    for (const map of Object.values(this.buckets)) {
      for (const arr of map.values()) arr.length = 0;
    }
  }

  _pushBucket(map, meshId, idx) {
    let arr = map.get(meshId);
    if (!arr) {
      arr = [];
      map.set(meshId, arr);
    }
    arr.push(idx);
  }

  /**
   * Classifies all non-VRM WASM instances into per-pass instanced buckets with:
   * - Conservative 6-plane camera frustum culling
   * - Shadow ortho-box radius culling (skipping distant tiny props outside shadow coverage)
   */
  classify(instances, instCount, meshes, vrmIdxSet, frustumPlanes, shadowCenter, shadowRadius = 56.0, shadowsEnabled = true) {
    this._clearBuckets();
    this.culledCount = 0;
    this.shadowCulledCount = 0;
    this.batchCount = 0;

    const shX = shadowCenter[0], shZ = shadowCenter[2];
    const shR2 = (shadowRadius + 6.0) * (shadowRadius + 6.0);

    for (let i = 0; i < instCount; i++) {
      if (vrmIdxSet && vrmIdxSet.has(i)) continue;
      const base = i * WASM_INST_STRIDE;
      const meshId = Math.round(instances[base + 20]);
      const mesh = meshes[meshId];
      if (!mesh) continue;

      const flags = Math.floor(instances[base + 23]);
      const isAdditive = (flags & 1) !== 0;
      const isWater = (flags & 4) !== 0;
      const isTrans = (flags & 8) !== 0;
      const isDonghua = (flags & 512) !== 0;

      // Compute transformed world bounding sphere
      const b = mesh.bounds;
      const m0 = instances[base], m1 = instances[base + 1], m2 = instances[base + 2];
      const m4 = instances[base + 4], m5 = instances[base + 5], m6 = instances[base + 6];
      const m8 = instances[base + 8], m9 = instances[base + 9], m10 = instances[base + 10];
      const tx = instances[base + 12], ty = instances[base + 13], tz = instances[base + 14];
      const wx = m0 * b.cx + m4 * b.cy + m8 * b.cz + tx;
      const wy = m1 * b.cx + m5 * b.cy + m9 * b.cz + ty;
      const wz = m2 * b.cx + m6 * b.cy + m10 * b.cz + tz;
      const sx2 = m0 * m0 + m1 * m1 + m2 * m2;
      const sy2 = m4 * m4 + m5 * m5 + m6 * m6;
      const sz2 = m8 * m8 + m9 * m9 + m10 * m10;
      const maxScale = Math.sqrt(Math.max(sx2, sy2, sz2, 1e-6));
      const worldR = b.r * maxScale;

      // Always keep terrain (0) and water (1) uncullable
      const alwaysKeep = meshId === 0 || meshId === 1;

      // 1. Shadow caster eligibility (opaque geometry within directional shadow ortho coverage; skip flat terrain self-casting)
      if (shadowsEnabled && meshId !== 0 && !isAdditive && !isWater && !isTrans) {
        const dx = wx - shX;
        const dz = wz - shZ;
        const padR = worldR;
        if (dx * dx + dz * dz <= (shadowRadius + padR) * (shadowRadius + padR)) {
          // Skip ultra-tiny grass/reed/stone specks > 32m away from casting shadows
          if (worldR >= 1.2 || dx * dx + dz * dz <= 32.0 * 32.0) {
            this._pushBucket(this.buckets.shadow, meshId, i);
          } else {
            this.shadowCulledCount++;
          }
        } else {
          this.shadowCulledCount++;
        }
      }

      // 2. Camera frustum culling for main, outline, translucent & additive passes
      if (!alwaysKeep && !sphereInFrustum(frustumPlanes, wx, wy, wz, worldR)) {
        this.culledCount++;
        continue;
      }

      if (isAdditive) {
        this._pushBucket(this.buckets.additive, meshId, i);
      } else if (isWater) {
        this._pushBucket(this.buckets.water, meshId, i);
      } else if (isTrans) {
        this._pushBucket(this.buckets.translucent, meshId, i);
      } else {
        this._pushBucket(this.buckets.opaque, meshId, i);
        if (isDonghua) {
          this._pushBucket(this.buckets.outline, meshId, i);
        }
      }
    }
  }

  /**
   * Uploads and draws every meshId group in a bucket map using hardware instancing.
   * Each unique meshId becomes ONE drawElementsInstanced call!
   */
  drawBucket(bucketName, instances, meshes, globalMoveSpeed, globalWalkPhase) {
    const gl = this.gl;
    const map = this.buckets[bucketName];
    if (!map || map.size === 0) return 0;

    // Pack all active groups of this pass contiguously into gpuData and record draw spans
    let cursor = 0;
    const draws = [];
    for (const [meshId, list] of map.entries()) {
      const count = list.length;
      if (count === 0) continue;
      const mesh = meshes[meshId];
      if (!mesh) continue;
      const start = cursor;
      for (let j = 0; j < count; j++) {
        if (cursor >= MAX_BATCH_INSTANCES) break;
        const srcBase = list[j] * WASM_INST_STRIDE;
        const dstBase = cursor * GPU_INST_FLOATS;
        for (let k = 0; k < 16; k++) this.gpuData[dstBase + k] = instances[srcBase + k];
        this.gpuData[dstBase + 16] = instances[srcBase + 16];
        this.gpuData[dstBase + 17] = instances[srcBase + 17];
        this.gpuData[dstBase + 18] = instances[srcBase + 18];
        this.gpuData[dstBase + 19] = instances[srcBase + 19];
        const flags = instances[srcBase + 23];
        const hasInstAnim = (Math.floor(flags) & (256 | 4096)) !== 0;
        this.gpuData[dstBase + 20] = instances[srcBase + 21]; // emissive
        this.gpuData[dstBase + 21] = instances[srcBase + 22]; // rimPower
        this.gpuData[dstBase + 22] = flags;
        this.gpuData[dstBase + 23] = hasInstAnim ? instances[srcBase + 24] : globalMoveSpeed;
        this.gpuData[dstBase + 24] = hasInstAnim ? instances[srcBase + 25] : globalWalkPhase;
        this.gpuData[dstBase + 25] = hasInstAnim ? instances[srcBase + 26] : 0.0;
        cursor++;
      }
      const n = cursor - start;
      if (n > 0) draws.push({ mesh, start, count: n });
    }
    if (cursor === 0) return 0;

    // Upload the entire pass's packed instance buffer in ONE GPU transfer,
    // then bind slice offsets per mesh group via vertexAttribPointer!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.gpuData.subarray(0, cursor * GPU_INST_FLOATS));

    for (let d = 0; d < draws.length; d++) {
      const { mesh, start, count } = draws[d];
      gl.bindVertexArray(mesh.vao);
      const byteOff = start * GPU_INST_BYTES;
      if (mesh._lastInstOff !== byteOff) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        for (let col = 0; col < 4; col++) {
          gl.vertexAttribPointer(5 + col, 4, gl.FLOAT, false, GPU_INST_BYTES, byteOff + col * 16);
        }
        gl.vertexAttribPointer(9, 4, gl.FLOAT, false, GPU_INST_BYTES, byteOff + 64);
        gl.vertexAttribPointer(10, 4, gl.FLOAT, false, GPU_INST_BYTES, byteOff + 80);
        gl.vertexAttribPointer(11, 2, gl.FLOAT, false, GPU_INST_BYTES, byteOff + 96);
        mesh._lastInstOff = byteOff;
      }
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0, count);
      this.batchCount++;
    }
    return draws.length;
  }

  /**
   * Draws an array of ad-hoc accessory objects (`{ meshId, mat, tint, emissive, rimPower, flags, moveSpeed, wavePhase, waveAmp }`),
   * batching same-mesh accessories in a single upload!
   */
  drawAccessories(accessories, meshes, defaultWalkPhase = 0.0) {
    if (!accessories || accessories.length === 0) return 0;
    const gl = this.gl;
    // Group by meshId
    const groups = new Map();
    for (let i = 0; i < accessories.length; i++) {
      const acc = accessories[i];
      if (!meshes[acc.meshId]) continue;
      let arr = groups.get(acc.meshId);
      if (!arr) { arr = []; groups.set(acc.meshId, arr); }
      arr.push(acc);
    }
    let cursor = 0;
    const draws = [];
    for (const [meshId, list] of groups.entries()) {
      const mesh = meshes[meshId];
      const start = cursor;
      for (let j = 0; j < list.length; j++) {
        if (cursor >= MAX_BATCH_INSTANCES) break;
        const acc = list[j];
        const dst = cursor * GPU_INST_FLOATS;
        const m = acc.mat;
        for (let k = 0; k < 16; k++) this.gpuData[dst + k] = m[k];
        const t = acc.tint || [1.0, 1.0, 1.0, 1.0];
        this.gpuData[dst + 16] = t[0];
        this.gpuData[dst + 17] = t[1];
        this.gpuData[dst + 18] = t[2];
        this.gpuData[dst + 19] = t[3];
        this.gpuData[dst + 20] = acc.emissive ?? (acc.meshId === 42 ? 0.35 : 0.0);
        this.gpuData[dst + 21] = acc.rimPower ?? 0.52;
        this.gpuData[dst + 22] = acc.flags ?? 0.0;
        this.gpuData[dst + 23] = acc.moveSpeed ?? 0.0;
        this.gpuData[dst + 24] = acc.wavePhase ?? defaultWalkPhase;
        this.gpuData[dst + 25] = acc.waveAmp ?? 0.0;
        cursor++;
      }
      const n = cursor - start;
      if (n > 0) draws.push({ mesh, start, count: n });
    }
    if (cursor === 0) return 0;

    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.gpuData.subarray(0, cursor * GPU_INST_FLOATS));

    for (let d = 0; d < draws.length; d++) {
      const { mesh, start, count } = draws[d];
      gl.bindVertexArray(mesh.vao);
      const byteOff = start * GPU_INST_BYTES;
      if (mesh._lastInstOff !== byteOff) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        for (let col = 0; col < 4; col++) {
          gl.vertexAttribPointer(5 + col, 4, gl.FLOAT, false, GPU_INST_BYTES, byteOff + col * 16);
        }
        gl.vertexAttribPointer(9, 4, gl.FLOAT, false, GPU_INST_BYTES, byteOff + 64);
        gl.vertexAttribPointer(10, 4, gl.FLOAT, false, GPU_INST_BYTES, byteOff + 80);
        gl.vertexAttribPointer(11, 2, gl.FLOAT, false, GPU_INST_BYTES, byteOff + 96);
        mesh._lastInstOff = byteOff;
      }
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0, count);
      this.batchCount++;
    }
    return draws.length;
  }
}

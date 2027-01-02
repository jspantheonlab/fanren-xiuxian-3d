// RenderGraph Pass 5: GPU-Instanced Premultiplied Particles & Autumn Maple Leaves

import { createProgram } from "../gl_context.js";
import { PART_VS, PART_FS } from "../shaders/particle_shader.js";

export class ParticlePass {
  constructor(gl) {
    this.gl = gl;
    this.prog = createProgram(gl, PART_VS, PART_FS);
    this.u = {
      vp: gl.getUniformLocation(this.prog, "uViewProj"),
      camRight: gl.getUniformLocation(this.prog, "uCamRight"),
      camUp: gl.getUniformLocation(this.prog, "uCamUp"),
      time: gl.getUniformLocation(this.prog, "uTime"),
    };

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]);
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 256 * 12 * 4, gl.DYNAMIC_DRAW);
    const stride = 12 * 4;
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 0);  gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 12); gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 24); gl.vertexAttribDivisor(3, 1);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 40); gl.vertexAttribDivisor(4, 1);
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.FLOAT, false, stride, 44); gl.vertexAttribDivisor(5, 1);
    gl.bindVertexArray(null);
  }

  execute(ctx) {
    const { gl, vp, view, header, particles, partCount } = ctx;
    if (partCount <= 0) return;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.u.vp, false, vp);
    gl.uniform3f(this.u.camRight, view[0], view[4], view[8]);
    gl.uniform3f(this.u.camUp, view[1], view[5], view[9]);
    gl.uniform1f(this.u.time, header[51]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, particles.subarray(0, partCount * 12));
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, partCount);
  }
}

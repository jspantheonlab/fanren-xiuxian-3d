// RenderGraph Pass 0: Hardware-Instanced Directional Sun Shadow Map + LOD-Culled VRM Shadows

import { createProgram } from "../gl_context.js";
import { SHADOW_VS, SHADOW_FS } from "../shaders/shadow_shader.js";

export class ShadowPass {
  constructor(gl, shadowSize = 2048) {
    this.gl = gl;
    this.prog = createProgram(gl, SHADOW_VS, SHADOW_FS);
    this.u = {
      lightVp: gl.getUniformLocation(this.prog, "uLightVP"),
      time: gl.getUniformLocation(this.prog, "uTime"),
      hairTex: gl.getUniformLocation(this.prog, "uHairTex"),
    };
    this.shadowSize = 0;
    this.shadowTex = null;
    this.shadowFbo = null;
    this.setShadowSize(shadowSize);
  }

  setShadowSize(size) {
    const clamped = Math.max(512, Math.min(2048, size | 0));
    if (this.shadowSize === clamped && this.shadowFbo) return;
    const gl = this.gl;
    if (this.shadowFbo) gl.deleteFramebuffer(this.shadowFbo);
    if (this.shadowTex) gl.deleteTexture(this.shadowTex);
    this.shadowSize = clamped;

    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);

    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  execute(ctx) {
    const {
      gl, batcher, instances, meshes, lightVp, time, moveSpeed, walkPhase,
      charTex, vrm, vrmPass, shadowsEnabled,
    } = ctx;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.colorMask(false, false, false, false);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    if (!shadowsEnabled) {
      gl.colorMask(true, true, true, true);
      return;
    }

    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.8, 2.5);

    // 1. Hardware-instanced opaque world geometry shadows (trees, pagodas, swords, props batched by meshId!)
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.u.lightVp, false, lightVp);
    gl.uniform1f(this.u.time, time);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, charTex.hair);
    gl.uniform1i(this.u.hairTex, 1);

    batcher.drawBucket("shadow", instances, meshes, moveSpeed, walkPhase);

    // 2. LOD-culled VRM character shadows + batched accessory shadows (skips off-radius distant VRMs!)
    const shadowAccs = vrmPass.drawShadows(ctx);
    if (shadowAccs.length > 0) {
      gl.useProgram(this.prog);
      gl.uniformMatrix4fv(this.u.lightVp, false, lightVp);
      gl.uniform1f(this.u.time, time);
      batcher.drawAccessories(shadowAccs, meshes, walkPhase);
    }

    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.colorMask(true, true, true, true);
  }
}

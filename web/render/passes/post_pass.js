// RenderGraph Pass 6: HDR MSAA Resolve, Optional Separable Bloom, SSAO, God-Rays & AgX Filmic Composite

import { createProgram } from "../gl_context.js";
import { FULLSCREEN_VS } from "../shaders/common.js";
import { BLOOM_EXTRACT_FS, BLUR_FS, COMPOSITE_FS } from "../shaders/post_shader.js";

export class PostProcessPass {
  constructor(gl, isMobile, useFloatHdr) {
    this.gl = gl;
    this.isMobile = isMobile;
    this.useFloatHdr = useFloatHdr;

    this.bloomExtProg = createProgram(gl, FULLSCREEN_VS, BLOOM_EXTRACT_FS);
    this.blurProg = createProgram(gl, FULLSCREEN_VS, BLUR_FS);
    this.compProg = createProgram(gl, FULLSCREEN_VS, COMPOSITE_FS);

    this.bloomExtU = { hdrTex: gl.getUniformLocation(this.bloomExtProg, "uHdrTex") };
    this.blurU = {
      tex: gl.getUniformLocation(this.blurProg, "uTex"),
      dir: gl.getUniformLocation(this.blurProg, "uDir"),
    };
    this.compU = {
      hdrTex: gl.getUniformLocation(this.compProg, "uHdrTex"),
      depthTex: gl.getUniformLocation(this.compProg, "uDepthTex"),
      bloomTex: gl.getUniformLocation(this.compProg, "uBloomTex"),
      texelSize: gl.getUniformLocation(this.compProg, "uTexelSize"),
      sunUv: gl.getUniformLocation(this.compProg, "uSunUv"),
      sunVis: gl.getUniformLocation(this.compProg, "uSunVis"),
      sunColor: gl.getUniformLocation(this.compProg, "uSunColor"),
      time: gl.getUniformLocation(this.compProg, "uTime"),
      filmStock: gl.getUniformLocation(this.compProg, "uFilmStock"),
      inkPulse: gl.getUniformLocation(this.compProg, "uInkPulse"),
      inkTint: gl.getUniformLocation(this.compProg, "uInkTint"),
      impactFlash: gl.getUniformLocation(this.compProg, "uImpactFlash"),
      dofStrength: gl.getUniformLocation(this.compProg, "uDofStrength"),
      ssaoTaps: gl.getUniformLocation(this.compProg, "uSsaoTaps"),
    };

    // 1x1 black dummy bloom texture used when Bloom is disabled in Graphics Settings
    this.blackTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.blackTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.fboW = 0;
    this.fboH = 0;
    this.msaaFbo = null;
    this.msaaColorRb = null;
    this.msaaDepthRb = null;
    this.hdrFbo = null;
    this.hdrTex = null;
    this.depthTex = null;
    this.bloomFbo = [null, null];
    this.bloomTex = [null, null];
    this.bloomW = 1;
    this.bloomH = 1;
  }

  initTargets(w, h) {
    const gl = this.gl;
    if (this.hdrFbo) {
      if (this.msaaFbo) {
        gl.deleteFramebuffer(this.msaaFbo);
        gl.deleteRenderbuffer(this.msaaColorRb);
        gl.deleteRenderbuffer(this.msaaDepthRb);
      }
      gl.deleteFramebuffer(this.hdrFbo);
      gl.deleteTexture(this.hdrTex);
      gl.deleteTexture(this.depthTex);
      for (let i = 0; i < 2; i++) {
        gl.deleteFramebuffer(this.bloomFbo[i]);
        gl.deleteTexture(this.bloomTex[i]);
      }
    }
    this.fboW = w;
    this.fboH = h;
    let fmt = this.useFloatHdr ? gl.RGBA16F : gl.RGBA8;

    const createHdrTarget = (colorFmt) => {
      const hTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, hTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, colorFmt, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const dTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, dTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hTex, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dTex, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteFramebuffer(fbo);
        gl.deleteTexture(hTex);
        gl.deleteTexture(dTex);
        return null;
      }
      return { fbo, hTex, dTex };
    };

    let target = createHdrTarget(fmt);
    if (!target && fmt !== gl.RGBA8) {
      this.useFloatHdr = false;
      fmt = gl.RGBA8;
      target = createHdrTarget(fmt);
    }
    this.hdrFbo = target.fbo;
    this.hdrTex = target.hTex;
    this.depthTex = target.dTex;

    const maxSamples = gl.getParameter(gl.MAX_SAMPLES) || 0;
    const samples = Math.min(2, maxSamples);
    this.msaaFbo = null;
    if (samples >= 2) {
      this.msaaColorRb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.msaaColorRb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h);
      this.msaaDepthRb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.msaaDepthRb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
      this.msaaFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaaFbo);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.msaaColorRb);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.msaaDepthRb);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteFramebuffer(this.msaaFbo);
        gl.deleteRenderbuffer(this.msaaColorRb);
        gl.deleteRenderbuffer(this.msaaDepthRb);
        this.msaaFbo = null;
      }
    }

    this.bloomW = Math.max(1, Math.floor(w / 4));
    this.bloomH = Math.max(1, Math.floor(h / 4));
    for (let i = 0; i < 2; i++) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, this.bloomW, this.bloomH);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      this.bloomTex[i] = tex;
      this.bloomFbo[i] = fbo;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  bindSceneTarget() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaaFbo || this.hdrFbo);
    gl.viewport(0, 0, this.fboW, this.fboH);
    gl.clearDepth(1.0);
    gl.clear(gl.DEPTH_BUFFER_BIT);
  }

  execute(ctx) {
    const {
      gl, vp, view, header, fsVao, canvas, bloomEnabled, filmStock,
      inkPulse, inkTint, charState, qualityTier, isTitle,
    } = ctx;

    // Resolve MSAA -> single-sampled HDR + Depth
    if (this.msaaFbo) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaaFbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.hdrFbo);
      gl.blitFramebuffer(0, 0, this.fboW, this.fboH, 0, 0, this.fboW, this.fboH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.blitFramebuffer(0, 0, this.fboW, this.fboH, 0, 0, this.fboW, this.fboH, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(false);
    gl.bindVertexArray(fsVao);

    let finalBloomTex = this.blackTex;
    if (bloomEnabled) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFbo[0]);
      gl.viewport(0, 0, this.bloomW, this.bloomH);
      gl.useProgram(this.bloomExtProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.hdrTex);
      gl.uniform1i(this.bloomExtU.hdrTex, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(this.blurProg);
      gl.uniform1i(this.blurU.tex, 0);
      const blurIters = qualityTier >= 2 ? 2 : 1;
      for (let pass = 0; pass < blurIters; pass++) {
        const spread = pass === 0 ? 1.0 : 1.85;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFbo[1]);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomTex[0]);
        gl.uniform2f(this.blurU.dir, spread / this.bloomW, 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFbo[0]);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomTex[1]);
        gl.uniform2f(this.blurU.dir, 0.0, spread / this.bloomH);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      finalBloomTex = this.bloomTex[0];
    }

    // Project distant sun point into screen UV for volumetric god-rays
    const sx = header[32] + header[35] * 220.0;
    const sy = header[33] + header[36] * 220.0;
    const sz = header[34] + header[37] * 220.0;
    const cx = vp[0] * sx + vp[4] * sy + vp[8] * sz + vp[12];
    const cy = vp[1] * sx + vp[5] * sy + vp[9] * sz + vp[13];
    const cw = vp[3] * sx + vp[7] * sy + vp[11] * sz + vp[15];
    const sunUvX = cw > 0.01 ? (cx / cw) * 0.5 + 0.5 : -2.0;
    const sunUvY = cw > 0.01 ? (cy / cw) * 0.5 + 0.5 : -2.0;
    const sunFacing = Math.max(0, -(view[2] * header[35] + view[6] * header[36] + view[10] * header[37]));
    const sunVis = cw > 0.01 ? Math.pow(sunFacing, 2.2) : 0.0;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(this.compProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.hdrTex); gl.uniform1i(this.compU.hdrTex, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.depthTex); gl.uniform1i(this.compU.depthTex, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, finalBloomTex); gl.uniform1i(this.compU.bloomTex, 2);
    gl.uniform2f(this.compU.texelSize, 1.0 / this.fboW, 1.0 / this.fboH);
    gl.uniform2f(this.compU.sunUv, sunUvX, sunUvY);
    gl.uniform1f(this.compU.sunVis, sunVis);
    gl.uniform3f(this.compU.sunColor, header[38], header[39], header[40]);
    gl.uniform1f(this.compU.time, header[51]);
    gl.uniform1f(this.compU.filmStock, filmStock);
    gl.uniform1f(this.compU.inkPulse, inkPulse);
    gl.uniform3f(this.compU.inkTint, inkTint[0], inkTint[1], inkTint[2]);
    gl.uniform1f(this.compU.impactFlash, charState?.impactFlash || 0.0);

    const dofTarget = isTitle
      ? 0.44
      : (charState?.bossIntroTimer || 0) > 0.05
      ? 0.42
      : (charState?.execTimer || 0) > 0.05
      ? 0.46
      : 0.0;
    gl.uniform1f(this.compU.dofStrength, qualityTier >= 1 ? dofTarget : 0.0);
    gl.uniform1i(this.compU.ssaoTaps, qualityTier >= 2 ? 10 : (qualityTier === 1 ? 6 : 0));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.depthMask(true);
    gl.bindVertexArray(null);
  }
}

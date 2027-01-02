// Modular WebGL2 RenderGraph Orchestrator (XianxiaRenderer)
// Pipeline:
//   Pass 0: Hardware-Instanced Directional Shadow Map + LOD-Culled VRM Shadows (ShadowPass)
//   Pass 1: Linear HDR Physical Sky Panorama + Blood Moon + Ink Mountains (SkyPass)
//   Pass 2: Hardware-Instanced PBR Scene + GPU Grass + Frustum/LOD VRM Characters + Ink Outlines (ScenePass / VrmPass / FoliageRibbonPass)
//   Pass 3-5: Water, Translucent, Additive VFX, Blink Afterimages, Sword Ribbons, Fireflies & Particles
//   Pass 6: MSAA Resolve, Optional Separable Bloom, SSAO, God-Rays & AgX Filmic Composite (PostProcessPass)

import {
  invertMat4,
  buildLightViewProj,
  extractFrustumPlanes,
  computeMeshBounds,
  installDrawTelemetry,
} from "./gl_context.js";
import { InstanceBatcher } from "./instance_batcher.js";
import { createDonghuaTextures } from "./char_textures.js";
import { createSolidTex, loadBloodshotStudioAssets } from "./studio_assets.js";
import { VrmCharacterEngine } from "../vrm/vrm_engine.js";
import { SkyPass } from "./passes/sky_pass.js";
import { ShadowPass } from "./passes/shadow_pass.js";
import { ScenePass } from "./passes/scene_pass.js";
import { VrmPass } from "./passes/vrm_pass.js";
import { FoliageRibbonPass } from "./passes/foliage_ribbon_pass.js";
import { ParticlePass } from "./passes/particle_pass.js";
import { PostProcessPass } from "./passes/post_pass.js";

const DEFAULT_SHADOW_SIZE = 2048;

export class XianxiaRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 is required to render 《凡人修仙傳》.");
    this.gl = gl;
    this.meshes = [];
    this.isMobile = Boolean(
      (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
      (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 920)
    );
    this.useFloatHdr = Boolean(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
    this.contextLost = false;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.contextLost = true; });
    canvas.addEventListener("webglcontextrestored", () => { this.contextLost = false; });

    // Hardware GPU renderer detection + zero-overhead WebGL2 draw-call / triangle telemetry
    const dbgInfo = gl.getExtension("WEBGL_debug_renderer_info");
    const rawGpu = dbgInfo ? gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    this.gpuRenderer = String(rawGpu || "WebGL2 GPU").replace(/^ANGLE \((.*)\)$/, "$1");
    this._counters = installDrawTelemetry(gl);

    this.frameStats = {
      drawCalls: 0,
      triangles: 0,
      instances: 0,
      culledInstances: 0,
      instancedBatches: 0,
      particles: 0,
      lights: 0,
      vrmModels: 0,
      vrmVisible: 0,
      vrmCulled: 0,
      width: canvas.width || 0,
      height: canvas.height || 0,
      fboW: 0,
      fboH: 0,
      dpr: typeof window !== "undefined" ? (window.devicePixelRatio || 1) : 1,
      gpu: this.gpuRenderer,
    };

    // Graphics settings (updated live by AAA SettingsManager!)
    this.qualityTier = this.isMobile ? 1 : 2; // 2=Ultra, 1=High, 0=Medium/Low
    this.renderScale = 1.0;
    this.shadowsEnabled = true;
    this.outlinesEnabled = true;
    this.bloomEnabled = true;
    this.filmStock = 0; // 0=AgX Cinema, 1=Ink Wash, 2=Vibrant Donghua

    // Core shared resources & modular subsystems
    this.fsVao = gl.createVertexArray();
    this.charTex = createDonghuaTextures(gl);
    this.vrm = new VrmCharacterEngine(gl);
    this.vrmReadyPromise = null;
    this.batcher = new InstanceBatcher(gl);

    // Modular RenderGraph passes
    this.shadowPass = new ShadowPass(gl, this.isMobile ? 1024 : DEFAULT_SHADOW_SIZE);
    this.skyPass = new SkyPass(gl);
    this.scenePass = new ScenePass(gl);
    this.vrmPass = new VrmPass(this.vrm);
    this.foliagePass = new FoliageRibbonPass(gl);
    this.particlePass = new ParticlePass(gl);
    this.postPass = new PostProcessPass(gl, this.isMobile, this.useFloatHdr);

    // Compatibility aliases for studio_assets & callers inspecting textures
    this.studioTex = {
      stoneAlbedo: createSolidTex(gl, 180, 180, 180),
      stoneNormal: createSolidTex(gl, 128, 128, 255),
      stoneRough: createSolidTex(gl, 140, 140, 140),
      timberAlbedo: createSolidTex(gl, 200, 194, 186),
      timberNormal: createSolidTex(gl, 128, 128, 255),
      silkNormal: createSolidTex(gl, 128, 128, 255),
      silkWeave: createSolidTex(gl, 96, 128, 128, 255),
      skyDawn: createSolidTex(gl, 120, 96, 80),
      skyNoon: createSolidTex(gl, 80, 130, 180),
      skyDusk: createSolidTex(gl, 90, 62, 54),
      skyNight: createSolidTex(gl, 18, 26, 46),
    };
    this.hasStudioPbr = false;
    this.hasStudioSkies = false;
    this.studioReadyPromise = null;
    this.inkPulse = 0.0;
    this.inkTint = [0.08, 0.30, 0.26];
    this._lastRenderTime = 0.0;

    // Reusable scratch buffers (zero per-frame allocations!)
    this.tmpLightPosRad = new Float32Array(32);
    this.tmpLightColInt = new Float32Array(32);
    this.tmpLightVp = new Float32Array(16);
    this.tmpInvVp = new Float32Array(16);
    this.tmpFrustum = new Float32Array(24);
    this.tmpShadowCenter = new Float32Array(3);
  }

  get fboW() { return this.postPass.fboW; }
  get fboH() { return this.postPass.fboH; }
  get shadowSize() { return this.shadowPass.shadowSize; }

  initStudioAssets(assetsRoot = "./assets") {
    if (this.studioReadyPromise) return this.studioReadyPromise;
    this.studioReadyPromise = loadBloodshotStudioAssets(this.gl, this, assetsRoot);
    return this.studioReadyPromise;
  }

  setFilmStock(idx) {
    this.filmStock = Math.max(0, Math.min(2, Math.round(idx || 0)));
  }

  setQualityTier(tier) {
    const next = Math.max(0, Math.min(2, Math.round(tier)));
    if (this.qualityTier === next) return;
    this.qualityTier = next;
    const shSize = next >= 2 ? (this.isMobile ? 1024 : 2048) : (next === 1 ? 1024 : 512);
    this.shadowPass.setShadowSize(shSize);
    this.resize();
  }

  /** Applies live AAA Graphics Settings without reloading the engine. */
  applyGraphicsSettings(opts = {}) {
    let needResize = false;
    if (typeof opts.qualityTier === "number") {
      const next = Math.max(0, Math.min(2, Math.round(opts.qualityTier)));
      if (this.qualityTier !== next) {
        this.qualityTier = next;
        needResize = true;
      }
    }
    if (typeof opts.renderScale === "number") {
      const nextScale = Math.max(0.5, Math.min(1.5, opts.renderScale));
      if (Math.abs(this.renderScale - nextScale) > 0.01) {
        this.renderScale = nextScale;
        needResize = true;
      }
    }
    if (typeof opts.shadowSize === "number") {
      this.shadowPass.setShadowSize(opts.shadowSize);
    } else if (needResize) {
      const shSize = this.qualityTier >= 2 ? (this.isMobile ? 1024 : 2048) : (this.qualityTier === 1 ? 1024 : 512);
      this.shadowPass.setShadowSize(shSize);
    }
    if (typeof opts.shadowsEnabled === "boolean") this.shadowsEnabled = opts.shadowsEnabled;
    if (typeof opts.outlinesEnabled === "boolean") this.outlinesEnabled = opts.outlinesEnabled;
    if (typeof opts.bloomEnabled === "boolean") this.bloomEnabled = opts.bloomEnabled;
    if (typeof opts.filmStock === "number") this.setFilmStock(opts.filmStock);
    if (needResize) this.resize();
  }

  resetFxTrails() {
    this.foliagePass.resetTrails();
    this.vrmPass.resetTrails();
  }

  triggerInkPulse(r = 0.08, g = 0.30, b = 0.26, strength = 1.0) {
    this.inkTint = [r, g, b];
    this.inkPulse = Math.max(this.inkPulse, Math.min(1.0, strength));
  }

  initDefaultVrms(basePath = "./assets/models") {
    if (this.vrmReadyPromise) return this.vrmReadyPromise;
    this.vrmReadyPromise = Promise.allSettled([
      this.vrm.loadSlotFromUrl("han_li", `${basePath}/han_li.vrm`, "han_li"),
      this.vrm.loadSlotFromUrl("rival", `${basePath}/han_li.vrm`, "rival"),
      this.vrm.loadSlotFromUrl("blood_cult", `${basePath}/blood_cult.vrm`, "blood_cult"),
      this.vrm.loadSlotFromUrl("wraith", `${basePath}/wraith.vrm`, "wraith"),
      this.vrm.loadSlotFromUrl("nangong", `${basePath}/wraith.vrm`, "nangong"),
      this.vrm.loadSlotFromUrl("elder", `${basePath}/han_li.vrm`, "elder"),
    ]);
    return this.vrmReadyPromise;
  }

  uploadMesh(meshId, vertFloats, indexUints) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertFloats, gl.STATIC_DRAW);
    const stride = 12 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 36);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, stride, 40);

    // Attach shared hardware-instanced attribute pointers (locations 5..11) to this mesh VAO!
    this.batcher.attachToBoundVao();

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexUints, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    this.meshes[meshId] = {
      vao,
      count: indexUints.length,
      bounds: computeMeshBounds(vertFloats),
      _lastInstOff: 0,
    };
  }

  resize() {
    const dprCap = this.qualityTier >= 2
      ? (this.isMobile ? 1.5 : 2.0)
      : this.qualityTier === 1
      ? 1.35
      : 1.0;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap) * this.renderScale;
    const cssW = this.canvas.clientWidth || window.visualViewport?.width || window.innerWidth;
    const cssH = this.canvas.clientHeight || window.visualViewport?.height || window.innerHeight;
    const w = Math.max(1, Math.floor(cssW * dpr));
    const h = Math.max(1, Math.floor(cssH * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (!this.contextLost && (this.postPass.fboW !== w || this.postPass.fboH !== h)) {
      this.postPass.initTargets(w, h);
    }
    this.gl.viewport(0, 0, w, h);
    return w / h;
  }

  render(header, instances, particles, lights, charState = null, remoteState = null) {
    if (this.contextLost) return;
    this._counters.draws = 0;
    this._counters.tris = 0;

    const gl = this.gl;
    const vp = header.subarray(0, 16);
    const view = header.subarray(16, 32);
    const invVp = invertMat4(vp, this.tmpInvVp);
    const frustumPlanes = extractFrustumPlanes(vp, this.tmpFrustum);
    const instCount = Math.floor(header[54]);
    const partCount = Math.floor(header[55]);
    const lightCount = Math.min(8, Math.floor(header[56]));
    const moveSpeed = header[57];
    const walkPhase = header[61];
    const time = header[51];
    const isTitle = Math.round(header[63]) === 0;

    // Shadow frustum center & texel-snapped ortho matrix
    const shCx = isTitle ? 0.0 : header[58];
    const shCy = isTitle ? 4.0 : header[59] + 2.0;
    const shCz = isTitle ? -10.0 : header[60];
    this.tmpShadowCenter[0] = shCx;
    this.tmpShadowCenter[1] = shCy;
    this.tmpShadowCenter[2] = shCz;
    const shadowRad = this.qualityTier >= 2 ? 44.0 : (this.qualityTier === 1 ? 38.0 : 32.0);
    buildLightViewProj(shCx, shCy, shCz, header[35], header[36], header[37], shadowRad, this.tmpLightVp, this.shadowPass.shadowSize);

    // Pack dynamic world point lights
    for (let i = 0; i < lightCount; i++) {
      const o = i * 8;
      const o4 = i * 4;
      this.tmpLightPosRad[o4] = lights[o];
      this.tmpLightPosRad[o4 + 1] = lights[o + 1];
      this.tmpLightPosRad[o4 + 2] = lights[o + 2];
      this.tmpLightPosRad[o4 + 3] = lights[o + 3];
      this.tmpLightColInt[o4] = lights[o + 4];
      this.tmpLightColInt[o4 + 1] = lights[o + 5];
      this.tmpLightColInt[o4 + 2] = lights[o + 6];
      this.tmpLightColInt[o4 + 3] = lights[o + 7];
    }

    // 1. Collect & Frustum/LOD-cull VRM characters
    const vrmIdxSet = this.vrmPass.collect(
      header, instances, instCount, frustumPlanes, this.tmpShadowCenter,
      charState, remoteState, this.qualityTier,
    );

    // 2. Classify & Frustum/Shadow-cull all procedural WASM instances into hardware-instanced mesh batches
    this.batcher.classify(
      instances, instCount, this.meshes, vrmIdxSet, frustumPlanes,
      this.tmpShadowCenter, shadowRad, this.shadowsEnabled,
    );

    // Advance ink pulse timer
    const dtR = this._lastRenderTime > 0 ? Math.min(0.1, Math.max(0, time - this._lastRenderTime)) : 0.016;
    this._lastRenderTime = time;
    if (this.inkPulse > 0) this.inkPulse = Math.max(0, this.inkPulse - dtR * 0.72);

    const ctx = {
      gl, canvas: this.canvas, header, vp, view, invVp, lightVp: this.tmpLightVp, frustumPlanes,
      instances, instCount, particles, partCount, lightCount,
      tmpLightPosRad: this.tmpLightPosRad, tmpLightColInt: this.tmpLightColInt,
      moveSpeed, walkPhase, time, isTitle, charState, remoteState,
      meshes: this.meshes, batcher: this.batcher, fsVao: this.fsVao,
      charTex: this.charTex, studioTex: this.studioTex,
      hasStudioPbr: this.hasStudioPbr, hasStudioSkies: this.hasStudioSkies,
      shadowTex: this.shadowPass.shadowTex,
      vrm: this.vrm, vrmPass: this.vrmPass, scenePass: this.scenePass,
      qualityTier: this.qualityTier, shadowsEnabled: this.shadowsEnabled,
      outlinesEnabled: this.outlinesEnabled, bloomEnabled: this.bloomEnabled,
      filmStock: this.filmStock, inkPulse: this.inkPulse, inkTint: this.inkTint,
    };

    // Execute RenderGraph passes in deterministic order
    this.shadowPass.execute(ctx);
    this.postPass.bindSceneTarget();
    this.skyPass.execute(ctx);
    this.scenePass.drawOpaque(ctx);
    this.foliagePass.drawGrass(ctx);
    this.vrmPass.drawMain(ctx);
    this.scenePass.drawFallbackOutlines(ctx);
    this.scenePass.drawTranslucentAndAdditive(ctx);
    this.vrmPass.drawAfterimages(ctx);
    this.foliagePass.drawRibbonsAndFireflies(ctx);
    this.particlePass.execute(ctx);
    this.postPass.execute(ctx);

    // Populate live performance & culling telemetry
    this.frameStats.drawCalls = this._counters.draws;
    this.frameStats.triangles = this._counters.tris;
    this.frameStats.instances = instCount;
    this.frameStats.culledInstances = this.batcher.culledCount;
    this.frameStats.instancedBatches = this.batcher.batchCount;
    this.frameStats.particles = partCount;
    this.frameStats.lights = lightCount;
    this.frameStats.vrmModels = this.vrmPass.totalVrms;
    this.frameStats.vrmVisible = this.vrmPass.visibleVrms;
    this.frameStats.vrmCulled = this.vrmPass.culledVrms;
    this.frameStats.width = this.canvas.width;
    this.frameStats.height = this.canvas.height;
    this.frameStats.fboW = this.postPass.fboW;
    this.frameStats.fboH = this.postPass.fboH;
    this.frameStats.dpr = (typeof window !== "undefined" ? (window.devicePixelRatio || 1) : 1) * this.renderScale;
  }
}

export { XianxiaRenderer as RenderGraph };

// RenderGraph Pass 2/2b/3/4: Hardware-Instanced PBR Scene, Ink Outlines, Water/Translucent & Additive VFX

import { createProgram } from "../gl_context.js";
import { SCENE_VS, SCENE_FS, OUTLINE_VS, OUTLINE_FS } from "../shaders/scene_shader.js";

export class ScenePass {
  constructor(gl) {
    this.gl = gl;
    this.sceneProg = createProgram(gl, SCENE_VS, SCENE_FS);
    this.outlineProg = createProgram(gl, OUTLINE_VS, OUTLINE_FS);

    this.outlineU = {
      vp: gl.getUniformLocation(this.outlineProg, "uViewProj"),
      camPos: gl.getUniformLocation(this.outlineProg, "uCamPos"),
      time: gl.getUniformLocation(this.outlineProg, "uTime"),
      fogColor: gl.getUniformLocation(this.outlineProg, "uFogColor"),
      fogDensity: gl.getUniformLocation(this.outlineProg, "uFogDensity"),
      hairTex: gl.getUniformLocation(this.outlineProg, "uHairTex"),
    };

    this.sceneU = {
      vp: gl.getUniformLocation(this.sceneProg, "uViewProj"),
      lightVp: gl.getUniformLocation(this.sceneProg, "uLightVP"),
      camPos: gl.getUniformLocation(this.sceneProg, "uCamPos"),
      sunDir: gl.getUniformLocation(this.sceneProg, "uSunDir"),
      sunColor: gl.getUniformLocation(this.sceneProg, "uSunColor"),
      skyZenith: gl.getUniformLocation(this.sceneProg, "uSkyZenith"),
      skyHorizon: gl.getUniformLocation(this.sceneProg, "uSkyHorizon"),
      fogColor: gl.getUniformLocation(this.sceneProg, "uFogColor"),
      fogDensity: gl.getUniformLocation(this.sceneProg, "uFogDensity"),
      time: gl.getUniformLocation(this.sceneProg, "uTime"),
      playerPos: gl.getUniformLocation(this.sceneProg, "uPlayerPos"),
      shadowMap: gl.getUniformLocation(this.sceneProg, "uShadowMap"),
      face0: gl.getUniformLocation(this.sceneProg, "uFace0"),
      face1: gl.getUniformLocation(this.sceneProg, "uFace1"),
      face2: gl.getUniformLocation(this.sceneProg, "uFace2"),
      faceSdf: gl.getUniformLocation(this.sceneProg, "uFaceSdf"),
      hairTex: gl.getUniformLocation(this.sceneProg, "uHairTex"),
      brocadeTex: gl.getUniformLocation(this.sceneProg, "uBrocadeTex"),
      stoneAlbedo: gl.getUniformLocation(this.sceneProg, "uStoneAlbedo"),
      stoneNormal: gl.getUniformLocation(this.sceneProg, "uStoneNormal"),
      stoneRough: gl.getUniformLocation(this.sceneProg, "uStoneRough"),
      timberAlbedo: gl.getUniformLocation(this.sceneProg, "uTimberAlbedo"),
      timberNormal: gl.getUniformLocation(this.sceneProg, "uTimberNormal"),
      hasStudioPbr: gl.getUniformLocation(this.sceneProg, "uHasStudioPbr"),
      lightCount: gl.getUniformLocation(this.sceneProg, "uLightCount"),
      lightPosRad: gl.getUniformLocation(this.sceneProg, "uLightPosRad"),
      lightColInt: gl.getUniformLocation(this.sceneProg, "uLightColInt"),
    };
  }

  bindSceneProgramAndSharedTextures(ctx) {
    const {
      gl, vp, lightVp, header, lightCount, tmpLightPosRad, tmpLightColInt,
      shadowTex, charTex, studioTex, hasStudioPbr,
    } = ctx;

    gl.useProgram(this.sceneProg);
    gl.uniformMatrix4fv(this.sceneU.vp, false, vp);
    gl.uniformMatrix4fv(this.sceneU.lightVp, false, lightVp);
    gl.uniform3f(this.sceneU.camPos, header[32], header[33], header[34]);
    gl.uniform3f(this.sceneU.sunDir, header[35], header[36], header[37]);
    gl.uniform3f(this.sceneU.sunColor, header[38], header[39], header[40]);
    gl.uniform3f(this.sceneU.skyZenith, header[41], header[42], header[43]);
    gl.uniform3f(this.sceneU.skyHorizon, header[44], header[45], header[46]);
    gl.uniform3f(this.sceneU.fogColor, header[47], header[48], header[49]);
    gl.uniform1f(this.sceneU.fogDensity, header[50]);
    gl.uniform1f(this.sceneU.time, header[51]);
    gl.uniform3f(this.sceneU.playerPos, header[58], header[59], header[60]);
    gl.uniform1i(this.sceneU.lightCount, lightCount);
    gl.uniform4fv(this.sceneU.lightPosRad, tmpLightPosRad);
    gl.uniform4fv(this.sceneU.lightColInt, tmpLightColInt);

    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadowTex); gl.uniform1i(this.sceneU.shadowMap, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, charTex.faces[0]); gl.uniform1i(this.sceneU.face0, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, charTex.faces[1]); gl.uniform1i(this.sceneU.face1, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, charTex.faces[2]); gl.uniform1i(this.sceneU.face2, 3);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, charTex.faceSdf); gl.uniform1i(this.sceneU.faceSdf, 4);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, charTex.hair); gl.uniform1i(this.sceneU.hairTex, 5);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, charTex.brocade); gl.uniform1i(this.sceneU.brocadeTex, 6);
    this.rebindStudioPbr(ctx);
  }

  rebindStudioPbr(ctx) {
    const { gl, studioTex, hasStudioPbr } = ctx;
    gl.activeTexture(gl.TEXTURE7);  gl.bindTexture(gl.TEXTURE_2D, studioTex.stoneAlbedo);  gl.uniform1i(this.sceneU.stoneAlbedo, 7);
    gl.activeTexture(gl.TEXTURE8);  gl.bindTexture(gl.TEXTURE_2D, studioTex.stoneNormal);  gl.uniform1i(this.sceneU.stoneNormal, 8);
    gl.activeTexture(gl.TEXTURE9);  gl.bindTexture(gl.TEXTURE_2D, studioTex.stoneRough);   gl.uniform1i(this.sceneU.stoneRough, 9);
    gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, studioTex.timberAlbedo); gl.uniform1i(this.sceneU.timberAlbedo, 10);
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, studioTex.timberNormal); gl.uniform1i(this.sceneU.timberNormal, 11);
    gl.uniform1f(this.sceneU.hasStudioPbr, hasStudioPbr ? 1.0 : 0.0);
  }

  drawOpaque(ctx) {
    const { gl, batcher, instances, meshes, moveSpeed, walkPhase } = ctx;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    this.bindSceneProgramAndSharedTextures(ctx);
    batcher.drawBucket("opaque", instances, meshes, moveSpeed, walkPhase);
  }

  drawFallbackOutlines(ctx) {
    const { gl, batcher, instances, meshes, vp, header, time, moveSpeed, walkPhase, charTex, outlinesEnabled } = ctx;
    if (!outlinesEnabled) return;
    let any = false;
    for (const list of batcher.buckets.outline.values()) {
      if (list.length > 0) { any = true; break; }
    }
    if (!any) return;

    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.useProgram(this.outlineProg);
    gl.uniformMatrix4fv(this.outlineU.vp, false, vp);
    gl.uniform3f(this.outlineU.camPos, header[32], header[33], header[34]);
    gl.uniform1f(this.outlineU.time, time);
    gl.uniform3f(this.outlineU.fogColor, header[47], header[48], header[49]);
    gl.uniform1f(this.outlineU.fogDensity, header[50]);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, charTex.hair);
    gl.uniform1i(this.outlineU.hairTex, 5);

    batcher.drawBucket("outline", instances, meshes, moveSpeed, walkPhase);

    gl.cullFace(gl.BACK);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.sceneProg);
  }

  drawTranslucentAndAdditive(ctx) {
    const { gl, batcher, instances, meshes, moveSpeed, walkPhase } = ctx;
    gl.useProgram(this.sceneProg);
    this.rebindStudioPbr(ctx);

    // Pass 3a: Water (depthMask=false, alpha blend)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    batcher.drawBucket("water", instances, meshes, moveSpeed, walkPhase);

    // Pass 3b: Translucent clouds/domes (depthMask=true, backface cull)
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    batcher.drawBucket("translucent", instances, meshes, moveSpeed, walkPhase);
    gl.disable(gl.CULL_FACE);

    // Pass 4: Additive runes, shields, portals, lightning bolts
    gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    batcher.drawBucket("additive", instances, meshes, moveSpeed, walkPhase);
  }
}

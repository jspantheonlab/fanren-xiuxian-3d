// RenderGraph Pass 2g & 4c: GPU-Instanced Grass Field, Fireflies & 3D Sword-Qi Ribbon Trails

import { GrassFieldRenderer, SwordRibbonRenderer } from "../aaa_fx.js";

export class FoliageRibbonPass {
  constructor(gl) {
    this.grassField = new GrassFieldRenderer(gl);
    this.swordRibbons = new SwordRibbonRenderer(gl);
  }

  resetTrails() {
    this.swordRibbons.reset();
  }

  drawGrass(ctx) {
    const { gl, vp, lightVp, header, shadowTex, charState, qualityTier, scenePass, frustumPlanes } = ctx;
    if (Math.round(charState?.zone ?? 0) !== 0) return;
    this.grassField.drawGrass(gl, vp, lightVp, header, shadowTex, qualityTier, frustumPlanes);
    scenePass.bindSceneProgramAndSharedTextures(ctx);
  }

  drawRibbonsAndFireflies(ctx) {
    const { gl, vp, view, header, instances, instCount, time, charState, qualityTier } = ctx;
    const camPosArr = [header[32], header[33], header[34]];
    const combatBoost = (
      (charState?.execTimer || 0) > 0.05 ||
      charState?.castSkill === 8 ||
      charState?.castSkill === 9 ||
      charState?.castSkill === 10 ||
      charState?.arrayActive
    ) ? 1.0 : ((charState?.casting || 0) > 0.05 ? 0.5 : 0.0);

    this.swordRibbons.updateAndDraw(
      gl, vp, camPosArr, instances, instCount, time,
      charState?.auraStyle || 0, charState?.school || 0, combatBoost,
    );
    const zone = Math.round(charState?.zone ?? 0);
    if (zone !== 4) {
      this.grassField.drawFireflies(gl, vp, view, time, qualityTier, zone);
    }
  }
}

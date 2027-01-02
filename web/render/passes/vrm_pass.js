// RenderGraph Pass 2a & 4b: Frustum-Culled, Distance-LOD VRM Skinned Characters & Afterimage Clones
// Key AAA Optimizations:
//  - 6-plane camera frustum culling (never renders or poses off-screen VRMs!)
//  - Shadow-radius culling (only VRMs within 34m cast skinned shadows, with eye/lash LOD skip!)
//  - Distance LOD (>22m skips inverted-hull ink outlines & microscopic alpha-blend eyelash overlays!)
//  - Single-pose-per-frame cache for unshared slots (eliminates double bone texture upload!)

import { sphereInFrustum } from "../gl_context.js";
import { VrmAccessorySolver } from "../../vrm/vrm_accessories.js";

const WASM_INST_STRIDE = 28;

export class VrmPass {
  constructor(vrm) {
    this.vrm = vrm;
    this.accessories = new VrmAccessorySolver();
    this.afterimages = [];
    this._afterimageCd = 0;
    this._lastTime = 0;
    this._items = [];
    this._visibleItems = [];
    this._shadowItems = [];
    this._slotUsage = new Map();
    this._vrmIdxSet = new Set();
    this._vrmEnv = {
      vp: null, lightVp: null, camPos: new Float32Array(3), sunDir: new Float32Array(3),
      sunColor: new Float32Array(3), skyZenith: new Float32Array(3), skyHorizon: new Float32Array(3),
      fogColor: new Float32Array(3), fogDensity: 0, time: 0, shadowTex: null,
      silkNormal: null, silkWeave: null, hasSilk: false,
      lightCount: 0, lightPosRad: null, lightColInt: null,
    };
    this.totalVrms = 0;
    this.visibleVrms = 0;
    this.culledVrms = 0;
  }

  static slotForMesh(meshId) {
    if (meshId === 2 || meshId === 24) return "han_li";
    if (meshId === 44) return "rival";
    if (meshId === 18) return "blood_cult";
    if (meshId === 19) return "wraith";
    if (meshId === 50) return "nangong";
    if (meshId === 51) return "elder";
    return null;
  }

  resetTrails() {
    this.afterimages.length = 0;
  }

  /**
   * Collects VRM instances from WASM frame buffer, performs frustum & shadow-radius culling,
   * and computes distance-based LOD levels.
   */
  collect(header, instances, instCount, frustumPlanes, shadowCenter, charState, remoteState, qualityTier = 2) {
    this._items.length = 0;
    this._visibleItems.length = 0;
    this._shadowItems.length = 0;
    this._slotUsage.clear();
    this._vrmIdxSet.clear();

    const camX = header[32], camY = header[33], camZ = header[34];
    const shX = shadowCenter[0], shZ = shadowCenter[2];
    const moveSpeed = header[57];
    const walkPhase = header[61];
    const time = header[51];
    const isTitle = Math.round(header[63]) === 0;

    // Max VRM shadow/outline/LOD distances scale smoothly with quality tier (Hero & Boss always full detail!)
    const maxShadowDist = qualityTier >= 2 ? 22.0 : (qualityTier === 1 ? 16.0 : 10.0);
    const maxShadowDist2 = maxShadowDist * maxShadowDist;
    const outlineDist = qualityTier >= 2 ? 18.0 : (qualityTier === 1 ? 13.0 : 8.0);
    const blendDist = qualityTier >= 2 ? 20.0 : 14.0;
    const mobVrmMaxDist = qualityTier >= 2 ? 46.0 : (qualityTier === 1 ? 38.0 : 28.0);

    for (let i = 0; i < instCount; i++) {
      const base = i * WASM_INST_STRIDE;
      const meshId = Math.round(instances[base + 20]);
      const slot = VrmPass.slotForMesh(meshId);
      if (!slot) continue;
      const model = this.vrm.slots[slot];
      if (!model) continue;

      const wx = instances[base + 12];
      const wy = instances[base + 13];
      const wz = instances[base + 14];
      const dxC = wx - camX, dyC = (wy + 1.1) - camY, dzC = wz - camZ;
      const camDist = Math.hypot(dxC, dyC, dzC);
      const isHeroOrBoss = slot === "han_li" || slot === "rival" || instances[base + 27] > 0.5;
      const isRegularMob = !isHeroOrBoss && (slot === "blood_cult" || slot === "wraith");
      // Distance LOD fallback: far non-boss mobs render via single instanced batch in ScenePass (0 VRM draw calls!)
      if (isRegularMob && camDist > mobVrmMaxDist) continue;

      this._vrmIdxSet.add(i);
      const inFrustum = isHeroOrBoss || sphereInFrustum(frustumPlanes, wx, wy + 1.1, wz, 2.9);

      const dxS = wx - shX, dzS = wz - shZ;
      const inShadow = isHeroOrBoss || (dxS * dxS + dzS * dzS <= maxShadowDist2);

      // Completely invisible & out of shadow range -> cull immediately (0 pose, 0 draw calls!)
      if (!inFrustum && !inShadow) continue;

      const flags = instances[base + 23];
      const tintColor = [
        Math.max(0.25, Math.min(1.45, instances[base + 16] || 1.0)),
        Math.max(0.25, Math.min(1.45, instances[base + 17] || 1.0)),
        Math.max(0.25, Math.min(1.45, instances[base + 18] || 1.0)),
      ];
      const matCopy = new Float32Array(16);
      for (let k = 0; k < 16; k++) matCopy[k] = instances[base + k];
      const meditating = meshId === 24
        || (slot === "han_li" && Boolean(charState?.meditating))
        || (slot === "rival" && Boolean(remoteState?.meditating));
      const hitFlash = (Math.floor(flags) & 2) !== 0;
      const phaseOffset = slot === "han_li" ? 0 : (slot === "rival" ? 1.7 : (i * 1.37));
      const instSpd = instances[base + 24];
      const instPh = instances[base + 25];
      const instAtk = instances[base + 26];
      const instAux = instances[base + 27];

      const state = slot === "han_li"
        ? {
            time, moveSpeed, walkPhase,
            flying: Boolean(charState?.flying),
            dashing: Boolean(charState?.dashing),
            grounded: charState?.grounded !== false,
            vy: charState?.vy || 0,
            yawVel: charState?.yawVel || 0,
            wingsActive: charState?.wingsActive !== false,
            wingsTier: charState?.wingsTier || 0,
            meditating,
            casting: charState?.casting || 0,
            arrayActive: Boolean(charState?.arrayActive),
            castSkill: charState?.castSkill || 0,
            castProgress: charState?.castProgress || 0,
            attackSeq: charState?.attackSeq || 0,
            comboStep: charState?.comboStep || 0,
            heavyCharge: charState?.heavyCharge || 0,
            isTitle,
            hitFlash: hitFlash ? 1 : (charState?.hitFlash || 0),
            archetype: "han_li",
            phaseOffset: 0,
          }
        : slot === "rival"
        ? {
            time,
            moveSpeed: remoteState?.moveSpeed ?? 0,
            walkPhase: remoteState?.walkPhase ?? (time * 3.0),
            flying: Boolean(remoteState?.flying),
            dashing: false,
            wingsActive: remoteState?.wingsActive !== false,
            wingsTier: 0,
            meditating,
            casting: remoteState?.casting || 0,
            arrayActive: Boolean(remoteState?.arrayActive),
            hitFlash: hitFlash ? 1 : (remoteState?.hitFlash || 0),
            archetype: "rival",
            phaseOffset: 1.7,
          }
        : {
            time,
            moveSpeed: instSpd,
            walkPhase: instPh,
            flying: false, meditating: false, casting: 0, arrayActive: false,
            hitFlash: hitFlash ? 1 : 0,
            archetype: slot,
            phaseOffset,
            attackProgress: instAtk,
            isBoss: instAux > 0.5,
          };

      const item = {
        idx: i, slot, model, mat: matCopy, state, hitFlash, meditating, tintColor,
        camDist, isHeroOrBoss, inFrustum, inShadow,
        drawOutlines: isHeroOrBoss || isTitle || camDist < outlineDist,
        drawBlendOverlays: isHeroOrBoss || isTitle || camDist < blendDist,
        shadowLod: (isHeroOrBoss || camDist < 16.0) ? 0 : 1,
        posedThisFrame: false,
        cachedAccs: null,
      };
      this._items.push(item);
      this._slotUsage.set(slot, (this._slotUsage.get(slot) || 0) + 1);
      if (inFrustum) this._visibleItems.push(item);
      if (inShadow) this._shadowItems.push(item);
    }

    // Cap VRM shadow casters to Hero/Bosses + nearest non-boss rigs so Overworld locks at 60 FPS!
    const maxShadowCasters = qualityTier >= 2 ? 7 : (qualityTier === 1 ? 5 : 3);
    if (this._shadowItems.length > maxShadowCasters) {
      this._shadowItems.sort((a, b) => (a.isHeroOrBoss === b.isHeroOrBoss ? a.camDist - b.camDist : (a.isHeroOrBoss ? -1 : 1)));
      this._shadowItems.length = maxShadowCasters;
    }

    this.totalVrms = this._vrmIdxSet.size;
    this.visibleVrms = this._visibleItems.length;
    this.culledVrms = Math.max(0, this.totalVrms - this.visibleVrms);
    return this._vrmIdxSet;
  }

  /** Draws LOD-culled VRM shadows and returns collected bone-attached accessory draws for ShadowPass. */
  drawShadows(ctx) {
    const { meshes, lightVp } = ctx;
    const shadowAccs = [];
    for (let i = 0; i < this._shadowItems.length; i++) {
      const item = this._shadowItems[i];
      const sharedSlot = (this._slotUsage.get(item.slot) || 0) > 1;
      this.vrm.poseModel(item.model, item.state);
      item.posedThisFrame = !sharedSlot;
      this.vrm.drawShadow(item.model, item.mat, lightVp, item.shadowLod);
      const accs = this.accessories.compute(this.vrm, meshes, item.slot, item.model, item.mat, item.meditating, item.state);
      if (!sharedSlot) item.cachedAccs = accs;
      for (let k = 0; k < accs.length; k++) shadowAccs.push(accs[k]);
    }
    return shadowAccs;
  }

  /** Draws frustum-culled, LOD-scaled VRM main passes + batched Xianxia accessories. */
  drawMain(ctx) {
    if (this._visibleItems.length === 0) return;
    const {
      gl, vp, lightVp, header, time, walkPhase, lightCount, tmpLightPosRad, tmpLightColInt,
      shadowTex, studioTex, hasStudioPbr, charState, meshes, batcher, scenePass, outlinesEnabled,
    } = ctx;

    const vEnv = this._vrmEnv;
    vEnv.vp = vp;
    vEnv.lightVp = lightVp;
    vEnv.camPos[0] = header[32]; vEnv.camPos[1] = header[33]; vEnv.camPos[2] = header[34];
    vEnv.sunDir[0] = header[35]; vEnv.sunDir[1] = header[36]; vEnv.sunDir[2] = header[37];
    vEnv.sunColor[0] = header[38]; vEnv.sunColor[1] = header[39]; vEnv.sunColor[2] = header[40];
    vEnv.skyZenith[0] = header[41]; vEnv.skyZenith[1] = header[42]; vEnv.skyZenith[2] = header[43];
    vEnv.skyHorizon[0] = header[44]; vEnv.skyHorizon[1] = header[45]; vEnv.skyHorizon[2] = header[46];
    vEnv.fogColor[0] = header[47]; vEnv.fogColor[1] = header[48]; vEnv.fogColor[2] = header[49];
    vEnv.fogDensity = header[50];
    vEnv.time = time;
    vEnv.shadowTex = shadowTex;
    vEnv.silkNormal = studioTex.silkNormal;
    vEnv.silkWeave = studioTex.silkWeave;
    vEnv.hasSilk = hasStudioPbr;
    vEnv.lightCount = lightCount;
    vEnv.lightPosRad = tmpLightPosRad;
    vEnv.lightColInt = tmpLightColInt;

    const dtAfter = this._lastTime > 0 ? Math.min(0.08, Math.max(0.001, time - this._lastTime)) : 0.016;
    this._lastTime = time;
    this._afterimageCd = Math.max(0, this._afterimageCd - dtAfter);
    for (let gi = this.afterimages.length - 1; gi >= 0; gi--) {
      this.afterimages[gi].age += dtAfter;
      if (this.afterimages[gi].age >= this.afterimages[gi].maxAge) this.afterimages.splice(gi, 1);
    }

    const accDraws = [];
    for (let i = 0; i < this._visibleItems.length; i++) {
      const item = this._visibleItems[i];
      // Single-pose optimization: skip redundant poseModel + GPU bone upload when already posed in ShadowPass!
      if (!item.posedThisFrame) {
        this.vrm.poseModel(item.model, item.state);
      }
      this.vrm.drawMain(item.model, item.mat, item.hitFlash, vEnv, {
        drawOutlines: outlinesEnabled && item.drawOutlines,
        drawBlendOverlays: item.drawBlendOverlays,
        tintColor: item.tintColor,
      });

      if (
        item.slot === "han_li" &&
        this._afterimageCd <= 0 &&
        (charState?.dashing || (charState?.execTimer || 0) > 0.05 || charState?.castSkill === 6 || charState?.castSkill === 8 || charState?.castSkill === 9 || charState?.castSkill === 10)
      ) {
        this._afterimageCd = charState?.dashing ? 0.042 : 0.075;
        const school = charState?.school || 0;
        const gCol = (charState?.execTimer || 0) > 0.05 || charState?.castSkill === 6
          ? [1.35, 1.05, 0.36]
          : school === 1
          ? [1.30, 0.96, 0.30]
          : school === 2
          ? [0.36, 0.96, 1.38]
          : [0.28, 1.08, 0.90];
        this.afterimages.push({
          model: item.model,
          mat: new Float32Array(item.mat),
          bones: this.vrm.snapshotBones(item.model),
          age: 0,
          maxAge: charState?.dashing ? 0.34 : 0.42,
          color: gCol,
        });
        if (this.afterimages.length > 5) this.afterimages.shift();
      }

      const accs = item.cachedAccs || this.accessories.compute(this.vrm, meshes, item.slot, item.model, item.mat, item.meditating, item.state);
      for (let k = 0; k < accs.length; k++) accDraws.push(accs[k]);
    }

    // Draw all bone-attached Xianxia accessories (crowns, capes, Wind-Thunder Wings, soul banners) via hardware instancing!
    scenePass.bindSceneProgramAndSharedTextures(ctx);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    if (accDraws.length > 0) {
      batcher.drawAccessories(accDraws, meshes, walkPhase);
    }
  }

  drawAfterimages(ctx) {
    if (this.afterimages.length === 0) return;
    const { vp, lightVp, header, time } = ctx;
    const vEnv = this._vrmEnv;
    vEnv.vp = vp;
    vEnv.lightVp = lightVp;
    vEnv.camPos[0] = header[32]; vEnv.camPos[1] = header[33]; vEnv.camPos[2] = header[34];
    vEnv.time = time;
    for (let i = 0; i < this.afterimages.length; i++) {
      const gh = this.afterimages[i];
      const lifeFrac = Math.max(0, 1.0 - gh.age / gh.maxAge);
      this.vrm.drawGhost(gh.model, gh.mat, gh.bones, vEnv, gh.color, lifeFrac * lifeFrac * 0.62);
    }
  }
}

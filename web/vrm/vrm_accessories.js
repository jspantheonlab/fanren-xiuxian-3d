// Bone-Attached Xianxia Accessories & Wind-Thunder Wings (風雷翅) Figure-8 Shoulder Kinematics

export class VrmAccessorySolver {
  constructor() {
    this._wingKin = {};
  }

  /**
   * Computes world-space accessory draws anchored to a posed VRM model's humanoid bones.
   * Returns array of `{ meshId, mat, flags, tint?, emissive?, wavePhase?, waveAmp?, moveSpeed? }`.
   */
  compute(vrm, meshes, slot, model, instanceMat, meditating, state = null) {
    if (!vrm.accessoryEnabled[slot]) return [];
    const zBack = model.isVrm0 ? 1 : -1;
    const out = [];
    const moveSpeed = state?.moveSpeed || 0.0;

    if (slot === "han_li" || slot === "rival") {
      const isRival = slot === "rival";
      const mCrown = vrm.getBoneWorldMat(model, instanceMat, "head", [0, 0.192, 0.025 * zBack], [0, 0, 0], [1.12, 1.12, 1.12]);
      if (mCrown) out.push({ meshId: 38, mat: new Float32Array(mCrown), flags: 32, moveSpeed, tint: isRival ? [1.26, 0.84, 0.72, 1.0] : undefined });
      const mCape = vrm.getBoneWorldMat(model, instanceMat, "chest", [0, 0.065, 0.015 * zBack], [0, 0, 0], [1.02, 1.02, 1.02]);
      if (mCape) out.push({ meshId: 40, mat: new Float32Array(mCape), flags: 32, moveSpeed, tint: isRival ? [1.32, 0.44, 0.50, 1.0] : undefined });
      if (!meditating) {
        const mWaist = vrm.getBoneWorldMat(model, instanceMat, "hips", [0, -0.02, 0], [0, 0, 0], [1.0, 1.0, 1.0]);
        if (mWaist) out.push({ meshId: 39, mat: new Float32Array(mWaist), flags: 0, moveSpeed });
      }
      // 風雷翅 (Canonical 《凡人修仙傳》 Asymmetric Wind-Thunder Wings — 左雷翼 mesh 53 + 右風翼 mesh 54)!
      // Always unfurled during flight (風雷翼飛) or when toggled active!
      if (state && (state.wingsActive || state.flying) && meshes[53]) {
        const t = state.time || 0;
        const flying = Boolean(state.flying);
        const dashing = Boolean(state.dashing);
        const castingNow = (state.castSkill || 0) > 0;
        const spd = state.moveSpeed || 0;
        const tier = state.wingsTier || 0;
        const targetFreq = dashing ? 13.5 : (flying ? 5.6 : (castingNow ? 6.8 : (spd > 0.12 ? 4.4 : (meditating ? 1.65 : 2.6))));
        const targetAmp = dashing ? 0.56 : (flying ? 0.46 : (castingNow ? 0.34 : (spd > 0.12 ? 0.28 : (meditating ? 0.11 : 0.22))));
        const targetGpuAmp = dashing ? 1.38 : (flying ? 1.15 : (castingNow ? 0.98 : (spd > 0.12 ? 0.86 : (meditating ? 0.46 : 0.74))));
        let wk = this._wingKin[slot];
        if (!wk) {
          wk = { lastT: t, phase: isRival ? 1.7 : 0.0, amp: targetAmp, gpuAmp: targetGpuAmp, freq: targetFreq };
          this._wingKin[slot] = wk;
        } else {
          const dtW = t - wk.lastT;
          if (dtW > 0.0005 && dtW < 0.25) {
            const sm = 1.0 - Math.exp(-8.5 * dtW);
            wk.freq += (targetFreq - wk.freq) * sm;
            wk.amp += (targetAmp - wk.amp) * sm;
            wk.gpuAmp += (targetGpuAmp - wk.gpuAmp) * sm;
            wk.phase += dtW * wk.freq;
            wk.lastT = t;
          } else if (dtW >= 0.25 || dtW < -0.05) {
            wk.lastT = t;
          }
        }
        const phase = wk.phase;
        const beatAmp = wk.amp;
        const gpuWaveAmp = wk.gpuAmp;
        const wave = Math.sin(phase);
        const waveLag = Math.cos(phase - 0.35);
        const baseBack = meditating ? 0.42 : (dashing ? -0.14 : (flying ? 0.10 : 0.22));
        const sweepYaw = baseBack + wave * beatAmp;
        const liftRoll = (flying ? 0.09 : (meditating ? -0.10 : 0.04)) + waveLag * (beatAmp * 0.52);
        const pitchTilt = (dashing ? 0.28 : (flying ? 0.18 : (meditating ? -0.04 : 0.05))) + waveLag * (beatAmp * 0.24);
        const sc = (meditating ? 0.84 : (dashing ? 1.24 : (flying ? 1.14 : 1.00))) * (1.0 + tier * 0.035);
        const wingEmissive = dashing ? 0.44 : (flying ? 0.06 : 0.0) + tier * 0.02;
        const wingTint = isRival
          ? [1.14, 0.84, 0.88, 1.0]
          : (dashing ? [1.18, 1.14, 1.04, 1.0] : [1.0, 1.0, 1.0, 1.0]);

        const mWingL = vrm.getBoneWorldMat(
          model, instanceMat, "chest",
          [-0.044 * zBack, 0.145, 0.076 * zBack],
          [pitchTilt, Math.PI - sweepYaw, -liftRoll],
          [sc, sc, sc],
        );
        if (mWingL) {
          out.push({
            meshId: 53, mat: new Float32Array(mWingL), flags: 8192, moveSpeed,
            emissive: wingEmissive, tint: wingTint,
            wavePhase: phase, waveAmp: gpuWaveAmp,
          });
        }

        const rightId = meshes[54] ? 54 : 53;
        const rightScX = meshes[54] ? sc : -sc;
        const mWingR = vrm.getBoneWorldMat(
          model, instanceMat, "chest",
          [0.044 * zBack, 0.145, 0.076 * zBack],
          [pitchTilt, Math.PI + sweepYaw, liftRoll],
          [rightScX, sc, sc],
        );
        if (mWingR) {
          out.push({
            meshId: rightId, mat: new Float32Array(mWingR), flags: 8192, moveSpeed,
            emissive: wingEmissive, tint: wingTint,
            wavePhase: phase + 0.16, waveAmp: gpuWaveAmp,
          });
        }
      }
    } else if (slot === "blood_cult") {
      const mBanner = vrm.getBoneWorldMat(model, instanceMat, "rightHand", [0.05, 0.01, -0.01], [0.22, 0, -1.25], [0.96, 0.96, 0.96]);
      if (mBanner) out.push({ meshId: 41, mat: new Float32Array(mBanner), flags: 32, moveSpeed });
      const mFlame = vrm.getBoneWorldMat(model, instanceMat, "leftHand", [-0.03, 0.05, 0.04], [0, 0, 0], [1.05, 1.05, 1.05]);
      if (mFlame) out.push({ meshId: 42, mat: new Float32Array(mFlame), flags: 0, moveSpeed, emissive: 0.55 });
    } else if (slot === "wraith") {
      const mShawl = vrm.getBoneWorldMat(model, instanceMat, "chest", [0, 0.060, 0.018 * zBack], [0, 0, 0], [0.94, 1.04, 0.96]);
      if (mShawl) out.push({ meshId: 40, mat: new Float32Array(mShawl), flags: 32, moveSpeed, tint: [0.72, 1.14, 1.28, 1.0], emissive: 0.08 });
    } else if (slot === "nangong") {
      const mCrown = vrm.getBoneWorldMat(model, instanceMat, "head", [0, 0.175, 0.02 * zBack], [0, 0, 0], [0.94, 0.94, 0.94]);
      if (mCrown) out.push({ meshId: 38, mat: new Float32Array(mCrown), flags: 32, moveSpeed, tint: [1.30, 0.96, 0.56, 1.0] });
      const mShawl = vrm.getBoneWorldMat(model, instanceMat, "chest", [0, 0.062, 0.018 * zBack], [0, 0, 0], [0.96, 1.04, 0.96]);
      if (mShawl) out.push({ meshId: 40, mat: new Float32Array(mShawl), flags: 32, moveSpeed, tint: [1.28, 0.66, 0.78, 1.0], emissive: 0.06 });
    } else if (slot === "elder") {
      const mCrown = vrm.getBoneWorldMat(model, instanceMat, "head", [0, 0.192, 0.025 * zBack], [0, 0, 0], [1.14, 1.14, 1.14]);
      if (mCrown) out.push({ meshId: 38, mat: new Float32Array(mCrown), flags: 32, moveSpeed, tint: [1.26, 1.04, 0.54, 1.0] });
      const mCape = vrm.getBoneWorldMat(model, instanceMat, "chest", [0, 0.065, 0.015 * zBack], [0, 0, 0], [1.04, 1.04, 1.04]);
      if (mCape) out.push({ meshId: 40, mat: new Float32Array(mCape), flags: 32, moveSpeed, tint: [0.84, 0.86, 1.18, 1.0] });
    }
    return out;
  }
}

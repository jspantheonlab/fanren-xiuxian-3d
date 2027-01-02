// Modular WebGL2 VRM/GLB Skinned Character Engine with Distance LOD
import { MAX_JOINTS, mat4Identity, mat4Mul, mat4FromTRS, quatFromEuler, quatMul, quatSlerp } from "./vrm_math.js";
import { VRM_SHADOW_VS, VRM_SHADOW_FS, VRM_OUTLINE_VS, VRM_OUTLINE_FS, VRM_MAIN_VS, VRM_MAIN_FS, VRM_GHOST_FS, linkProg } from "./vrm_shaders.js";
import { decodeAccessor, restyleTextureCanvas, classifyMaterial, autoMapHumanoidBones } from "./glb_parser.js";

export class VrmCharacterEngine {
  constructor(gl) {
    this.gl = gl;
    this.shadowProg = linkProg(gl, VRM_SHADOW_VS, VRM_SHADOW_FS);
    this.outlineProg = linkProg(gl, VRM_OUTLINE_VS, VRM_OUTLINE_FS);
    this.mainProg = linkProg(gl, VRM_MAIN_VS, VRM_MAIN_FS);
    this.ghostProg = linkProg(gl, VRM_MAIN_VS, VRM_GHOST_FS);

    const loc = (p, names) => Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)]));
    this.shU = loc(this.shadowProg, ["uLightVP", "uModel", "uSkinned", "uBoneTex", "uBaseTex", "uAlphaCutoff"]);
    this.olU = loc(this.outlineProg, [
      "uViewProj", "uModel", "uCamPos", "uSkinned", "uBoneTex", "uOutlineWidth",
      "uBaseTex", "uBaseColor", "uFogColor", "uFogDensity", "uAlphaCutoff", "uMatType",
    ]);
    this.mnU = loc(this.mainProg, [
      "uViewProj", "uLightVP", "uModel", "uSkinned", "uBoneTex",
      "uCamPos", "uSunDir", "uSunColor", "uSkyZenith", "uSkyHorizon", "uFogColor", "uFogDensity", "uTime",
      "uShadowMap", "uBaseTex", "uShadeTex", "uSilkNormal", "uSilkWeave", "uHasSilk",
      "uBaseColor", "uShadeColor", "uEmissive",
      "uAlphaCutoff", "uAlphaMode", "uMatType", "uHitFlash", "uTintColor", "uLightCount", "uLightPosRad", "uLightColInt",
    ]);
    this.ghU = loc(this.ghostProg, [
      "uViewProj", "uLightVP", "uModel", "uSkinned", "uBoneTex",
      "uCamPos", "uBaseTex", "uAlphaCutoff", "uAlphaMode", "uGhostColor", "uGhostAlpha", "uTime",
    ]);

    // Reusable RGBA32F bone texture for Wind-Thunder Blink Afterimage clones (zero per-frame alloc!)
    this._ghostBoneTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this._ghostBoneTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 4, MAX_JOINTS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // 1x1 white fallback texture
    this.whiteTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.whiteTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    // Active loaded slots: han_li, rival (P2P peer), blood_cult, wraith, nangong (NPC), elder (NPC)
    this.slots = { han_li: null, rival: null, blood_cult: null, wraith: null, nangong: null, elder: null };
    this.accessoryEnabled = { han_li: true, rival: true, blood_cult: true, wraith: true, nangong: true, elder: true };
    this.customMeta = { han_li: null, rival: null, blood_cult: null, wraith: null, nangong: null, elder: null };

    // Scratch math buffers (zero per-frame GC!)
    this._qTmp1 = new Float32Array(4);
    this._qTmp2 = new Float32Array(4);
    this._mTmp1 = new Float32Array(16);
    this._mTmp2 = new Float32Array(16);
    this._mWorldRoot = new Float32Array(16);
    this._mAcc = new Float32Array(16);
    this._mOff = new Float32Array(16);
  }

  async loadSlotFromUrl(slot, url, restylePreset = null) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Failed to fetch ${url} (${resp.status})`);
    const buf = await resp.arrayBuffer();
    return this.loadSlotFromBuffer(slot, buf, restylePreset, url.split("/").pop(), false);
  }

  async loadSlotFromBuffer(slot, arrayBuffer, restylePreset = null, label = "Custom.vrm", isCustom = true) {
    const model = await this._parseVrm(arrayBuffer, restylePreset);
    // Clean up old GPU resources if replacing
    if (this.slots[slot]) this._disposeModel(this.slots[slot]);
    this.slots[slot] = model;
    this.customMeta[slot] = { label, isCustom, title: model.title || label };
    return model;
  }

  _disposeModel(m) {
    const gl = this.gl;
    for (const tex of m.textures) if (tex && tex !== this.whiteTex) gl.deleteTexture(tex);
    for (const sk of m.skins) if (sk.boneTex) gl.deleteTexture(sk.boneTex);
    for (const pr of m.primitives) {
      if (pr.vao) gl.deleteVertexArray(pr.vao);
      for (const b of pr.buffers) gl.deleteBuffer(b);
    }
  }

  async _parseVrm(arrayBuffer, restylePreset) {
    const dv = new DataView(arrayBuffer);
    if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("Not a valid binary .vrm / .glb file");
    const jLen = dv.getUint32(12, true);
    const json = JSON.parse(new TextDecoder("utf-8").decode(new Uint8Array(arrayBuffer, 20, jLen)));
    const binOff = 20 + jLen + 8;
    const binLen = dv.getUint32(20 + jLen, true);
    const binBuf = arrayBuffer.slice(binOff, binOff + binLen);

    const vrm0 = json.extensions?.VRM || null;
    const vrm1 = json.extensions?.VRMC_vrm || null;
    const isVrm0 = Boolean(vrm0 && !vrm1);
    const title = vrm0?.meta?.title || vrm1?.meta?.name || "Anime Avatar";

    // 1. Decode all embedded images to ImageBitmap
    const rawBitmaps = [];
    for (const imgDef of json.images || []) {
      if (imgDef.bufferView === undefined) { rawBitmaps.push(null); continue; }
      const bv = json.bufferViews[imgDef.bufferView];
      const slice = new Uint8Array(binBuf, bv.byteOffset || 0, bv.byteLength);
      const blob = new Blob([slice], { type: imgDef.mimeType || "image/png" });
      try {
        rawBitmaps.push(await createImageBitmap(blob));
      } catch {
        // Fallback for older mobile WebViews lacking createImageBitmap(Blob)
        try {
          const url = URL.createObjectURL(blob);
          const img = await new Promise((res, rej) => {
            const el = new Image();
            el.onload = () => res(el);
            el.onerror = rej;
            el.src = url;
          });
          URL.revokeObjectURL(url);
          rawBitmaps.push(img);
        } catch {
          rawBitmaps.push(null);
        }
      }
    }

    // 2. Build materials & upload restyled (or untouched custom) WebGL2 textures
    const gl = this.gl;
    const textures = [];
    const uploadTex = (src, matName, isBase) => {
      if (!src) return this.whiteTex;
      const canvas = isBase && restylePreset ? restyleTextureCanvas(src, matName, restylePreset) : src;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4));
      textures.push(tex);
      return tex;
    };

    const mtoonProps = vrm0?.materialProperties || [];
    const materials = (json.materials || []).map((gm, idx) => {
      const mp = mtoonProps[idx] || {};
      const mtoon1 = gm.extensions?.VRMC_materials_mtoon || null;
      const pbr = gm.pbrMetallicRoughness || {};
      const texIdx = pbr.baseColorTexture?.index ?? mp.textureProperties?._MainTex ?? -1;
      const shTexIdx = mp.textureProperties?._ShadeTexture ?? mtoon1?.shadeMultiplyTexture?.index ?? texIdx;
      const imgIdx = texIdx >= 0 ? json.textures?.[texIdx]?.source : -1;
      const shImgIdx = shTexIdx >= 0 ? json.textures?.[shTexIdx]?.source : imgIdx;
      const baseTex = uploadTex(imgIdx >= 0 ? rawBitmaps[imgIdx] : null, gm.name, true);
      const shadeTex = shImgIdx === imgIdx ? baseTex : uploadTex(shImgIdx >= 0 ? rawBitmaps[shImgIdx] : null, gm.name, true);

      const alphaStr = gm.alphaMode || "OPAQUE";
      const alphaMode = alphaStr === "BLEND" ? 2 : (alphaStr === "MASK" ? 1 : 0);
      const cls = classifyMaterial(gm.name, alphaMode);

      // Honor VRM 0.x MToon _Color FIRST (many VRoid hair/cloth materials use a white texture tinted by _Color!)
      const baseCol = mp.vectorProperties?._Color || pbr.baseColorFactor || [1, 1, 1, 1];
      const shColRaw = mp.vectorProperties?._ShadeColor || mtoon1?.shadeColorFactor || [0.82, 0.78, 0.84];
      const shCol = [shColRaw[0], shColRaw[1], shColRaw[2]];
      if (restylePreset === "han_li" && cls.matType === 0) {
        shCol[0] = 0.68; shCol[1] = 0.80; shCol[2] = 0.84;
      } else if (restylePreset === "rival" && cls.matType === 0) {
        shCol[0] = 0.78; shCol[1] = 0.54; shCol[2] = 0.68;
      } else if (restylePreset === "blood_cult" && cls.matType === 0) {
        shCol[0] = 0.82; shCol[1] = 0.58; shCol[2] = 0.62;
      } else if (restylePreset === "wraith" && cls.matType === 0) {
        shCol[0] = 0.68; shCol[1] = 0.82; shCol[2] = 0.88;
      } else if (restylePreset === "nangong" && cls.matType === 0) {
        shCol[0] = 0.88; shCol[1] = 0.72; shCol[2] = 0.78;
      } else if (restylePreset === "elder" && cls.matType === 0) {
        shCol[0] = 0.74; shCol[1] = 0.76; shCol[2] = 0.86;
      }
      const emissive = gm.emissiveFactor ? [...gm.emissiveFactor] : [0, 0, 0];
      // Add subtle spectral/demonic glow on restyled enemy & rival eyes
      if (restylePreset === "rival" && (gm.name || "").toLowerCase().includes("eyeiris")) {
        emissive[0] = Math.max(emissive[0], 0.34); emissive[1] = Math.max(emissive[1], 0.14); emissive[2] = Math.max(emissive[2], 0.42);
      } else if (restylePreset === "blood_cult" && (gm.name || "").toLowerCase().includes("eyeiris")) {
        emissive[0] = Math.max(emissive[0], 0.55); emissive[1] = Math.max(emissive[1], 0.12);
      } else if (restylePreset === "wraith" && (gm.name || "").toLowerCase().includes("eyeiris")) {
        emissive[1] = Math.max(emissive[1], 0.45); emissive[2] = Math.max(emissive[2], 0.48);
      }

      const cullMode = mp.floatProperties?._CullMode;
      const doubleSided = gm.doubleSided || cullMode === 0 || cls.matType === 2;
      const cutoff = gm.alphaCutoff ?? mp.floatProperties?._Cutoff ?? 0.5;
      const outlineWidth = cls.matType === 1 ? 0.0011 : (cls.matType === 2 ? 0.0017 : 0.0020);

      return {
        name: gm.name || `mat_${idx}`,
        baseTex,
        shadeTex,
        baseColor: [baseCol[0], baseCol[1], baseCol[2], baseCol[3] ?? 1.0],
        shadeColor: [shCol[0], shCol[1], shCol[2]],
        emissive,
        alphaMode,
        alphaCutoff: alphaMode === 1 ? cutoff : 0.0,
        doubleSided,
        matType: cls.matType,
        sortOrder: cls.sortOrder,
        outline: cls.outline,
        outlineWidth,
      };
    });
    for (const bmp of rawBitmaps) if (bmp && bmp.close) bmp.close();

    // 3. Build Scene Graph Nodes
    const nodes = (json.nodes || []).map((gn, idx) => ({
      idx,
      name: gn.name || `node_${idx}`,
      children: gn.children ? [...gn.children] : [],
      parent: -1,
      bindT: gn.translation ? new Float32Array(gn.translation) : new Float32Array([0, 0, 0]),
      bindR: gn.rotation ? new Float32Array(gn.rotation) : new Float32Array([0, 0, 0, 1]),
      bindS: gn.scale ? new Float32Array(gn.scale) : new Float32Array([1, 1, 1]),
      animT: new Float32Array(3),
      animR: new Float32Array([0, 0, 0, 1]),
      localMat: new Float32Array(16),
      worldMat: new Float32Array(16),
      mesh: gn.mesh ?? -1,
      skin: gn.skin ?? -1,
    }));
    for (const n of nodes) {
      for (const ch of n.children) if (nodes[ch]) nodes[ch].parent = n.idx;
    }
    const rootNodes = nodes.filter((n) => n.parent === -1).map((n) => n.idx);

    // 4. Parse Skins & Allocate RGBA32F Bone Textures (supports up to 256 joints!)
    const skins = (json.skins || []).map((gs) => {
      const joints = gs.joints || [];
      const ibmFlat = gs.inverseBindMatrices !== undefined
        ? decodeAccessor(json, binBuf, gs.inverseBindMatrices, true)
        : null;
      const ibms = joints.map((_, i) => {
        const m = new Float32Array(16);
        if (ibmFlat) m.set(ibmFlat.subarray(i * 16, i * 16 + 16));
        else mat4Identity(m);
        return m;
      });
      const boneData = new Float32Array(MAX_JOINTS * 16);
      for (let i = 0; i < MAX_JOINTS; i++) {
        boneData[i * 16] = boneData[i * 16 + 5] = boneData[i * 16 + 10] = boneData[i * 16 + 15] = 1;
      }
      const boneTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, boneTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, MAX_JOINTS, 0, gl.RGBA, gl.FLOAT, boneData);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return { joints, ibms, boneData, boneTex };
    });

    // 5. Extract Facial Expression Morph Bindings (blink, angry, sorrow, joy)
    const exprBindings = { blink: [], angry: [], sorrow: [], joy: [] };
    if (vrm0?.blendShapeMaster?.blendShapeGroups) {
      for (const g of vrm0.blendShapeMaster.blendShapeGroups) {
        const nm = (g.presetName || g.name || "").toLowerCase();
        const key = nm === "blink" ? "blink" : nm === "angry" ? "angry" : nm === "sorrow" ? "sorrow" : nm === "joy" ? "joy" : null;
        if (key && g.binds) {
          for (const b of g.binds) exprBindings[key].push({ mesh: b.mesh, targetIdx: b.index, weight: (b.weight ?? 100) / 100 });
        }
      }
    } else if (vrm1?.expressions?.preset) {
      const map1 = { blink: "blink", angry: "angry", sad: "sorrow", happy: "joy" };
      for (const [k1, k0] of Object.entries(map1)) {
        const exp = vrm1.expressions.preset[k1];
        if (exp?.morphTargetBinds) {
          for (const b of exp.morphTargetBinds) {
            const meshIdx = nodes[b.node]?.mesh ?? -1;
            if (meshIdx >= 0) exprBindings[k0].push({ mesh: meshIdx, targetIdx: b.index, weight: b.weight ?? 1.0 });
          }
        }
      }
    }
    const neededTargets = new Set();
    for (const list of Object.values(exprBindings)) for (const b of list) neededTargets.add(`${b.mesh}:${b.targetIdx}`);

    // 6. Build & Merge Non-Morph Primitives by (skinIdx, nodeIdx, materialIdx) for ~8x VRM draw-call reduction!
    const rawStandalone = [];
    const mergeBuckets = new Map();
    let minY = Infinity, maxY = -Infinity;
    for (const node of nodes) {
      if (node.mesh < 0) continue;
      const gm = json.meshes[node.mesh];
      for (const pr of gm.primitives || []) {
        const pos = decodeAccessor(json, binBuf, pr.attributes.POSITION, true);
        const vCount = pos.length / 3;
        for (let i = 1; i < pos.length; i += 3) {
          if (pos[i] < minY) minY = pos[i];
          if (pos[i] > maxY) maxY = pos[i];
        }
        const norm = pr.attributes.NORMAL !== undefined
          ? decodeAccessor(json, binBuf, pr.attributes.NORMAL, true)
          : new Float32Array(vCount * 3);
        const uv = pr.attributes.TEXCOORD_0 !== undefined
          ? decodeAccessor(json, binBuf, pr.attributes.TEXCOORD_0, true)
          : new Float32Array(vCount * 2);
        const joints = pr.attributes.JOINTS_0 !== undefined
          ? decodeAccessor(json, binBuf, pr.attributes.JOINTS_0, true)
          : new Float32Array(vCount * 4);
        const weights = pr.attributes.WEIGHTS_0 !== undefined
          ? decodeAccessor(json, binBuf, pr.attributes.WEIGHTS_0, true)
          : new Float32Array(vCount * 4);
        const idxRaw = pr.indices !== undefined ? decodeAccessor(json, binBuf, pr.indices, false) : null;
        const indices = idxRaw instanceof Uint32Array ? idxRaw : new Uint32Array(idxRaw || Array.from({ length: vCount }, (_, i) => i));

        // Pre-extract compact sparse morph deltas ONLY for the 4 active expressions!
        const morphs = {};
        if (pr.targets) {
          for (let ti = 0; ti < pr.targets.length; ti++) {
            if (!neededTargets.has(`${node.mesh}:${ti}`)) continue;
            const tAcc = pr.targets[ti].POSITION;
            if (tAcc === undefined) continue;
            const delta = decodeAccessor(json, binBuf, tAcc, true);
            const idxs = [];
            const vals = [];
            for (let vi = 0; vi < vCount; vi++) {
              const dx = delta[vi * 3], dy = delta[vi * 3 + 1], dz = delta[vi * 3 + 2];
              if (dx * dx + dy * dy + dz * dz > 1e-10) {
                idxs.push(vi);
                vals.push(dx, dy, dz);
              }
            }
            if (idxs.length > 0) morphs[ti] = { idxs: new Uint32Array(idxs), vals: new Float32Array(vals) };
          }
        }
        const hasMorphs = Object.keys(morphs).length > 0;
        const matIdx = pr.material ?? -1;
        const mat = materials[pr.material ?? 0] || {
          name: "default", baseTex: this.whiteTex, shadeTex: this.whiteTex,
          baseColor: [1, 1, 1, 1], shadeColor: [0.8, 0.78, 0.82], emissive: [0, 0, 0],
          alphaMode: 0, alphaCutoff: 0, doubleSided: false, matType: 0, sortOrder: 0, outline: true, outlineWidth: 0.002,
        };
        const entry = {
          pos, norm, uv, joints, weights, indices, vCount,
          morphs, hasMorphs, meshIdx: node.mesh, nodeIdx: node.idx, skinIdx: node.skin, mat,
        };
        if (hasMorphs) {
          rawStandalone.push(entry);
        } else {
          const key = `${node.skin}:${node.skin >= 0 ? -1 : node.idx}:${matIdx}`;
          let arr = mergeBuckets.get(key);
          if (!arr) { arr = []; mergeBuckets.set(key, arr); }
          arr.push(entry);
        }
      }
    }

    const buildVaoPrim = (e) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buffers = [];
      const makeBuf = (locIdx, data, size, usage = gl.STATIC_DRAW) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, usage);
        gl.enableVertexAttribArray(locIdx);
        gl.vertexAttribPointer(locIdx, size, gl.FLOAT, false, 0, 0);
        buffers.push(b);
        return b;
      };
      const posBuf = makeBuf(0, e.pos, 3, e.hasMorphs ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      makeBuf(1, e.norm, 3);
      makeBuf(2, e.uv, 2);
      makeBuf(3, e.joints, 4);
      makeBuf(4, e.weights, 4);

      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, e.indices, gl.STATIC_DRAW);
      buffers.push(ibo);
      gl.bindVertexArray(null);

      return {
        vao, buffers, posBuf,
        basePos: e.hasMorphs ? new Float32Array(e.pos) : null,
        workPos: e.hasMorphs ? new Float32Array(e.pos) : null,
        morphs: e.morphs,
        hasMorphs: e.hasMorphs,
        meshIdx: e.meshIdx,
        nodeIdx: e.nodeIdx,
        skinIdx: e.skinIdx,
        indexCount: e.indices.length,
        mat: e.mat,
      };
    };

    const primitives = [];
    for (const e of rawStandalone) primitives.push(buildVaoPrim(e));
    for (const list of mergeBuckets.values()) {
      if (list.length === 1) {
        primitives.push(buildVaoPrim(list[0]));
        continue;
      }
      let totalV = 0, totalI = 0;
      for (const e of list) { totalV += e.vCount; totalI += e.indices.length; }
      const pos = new Float32Array(totalV * 3);
      const norm = new Float32Array(totalV * 3);
      const uv = new Float32Array(totalV * 2);
      const joints = new Float32Array(totalV * 4);
      const weights = new Float32Array(totalV * 4);
      const indices = new Uint32Array(totalI);
      let vOff = 0, iOff = 0;
      for (const e of list) {
        pos.set(e.pos, vOff * 3);
        norm.set(e.norm, vOff * 3);
        uv.set(e.uv, vOff * 2);
        joints.set(e.joints, vOff * 4);
        weights.set(e.weights, vOff * 4);
        for (let k = 0; k < e.indices.length; k++) indices[iOff + k] = e.indices[k] + vOff;
        vOff += e.vCount;
        iOff += e.indices.length;
      }
      const first = list[0];
      primitives.push(buildVaoPrim({
        pos, norm, uv, joints, weights, indices, vCount: totalV,
        morphs: {}, hasMorphs: false,
        meshIdx: first.meshIdx, nodeIdx: first.nodeIdx, skinIdx: first.skinIdx, mat: first.mat,
      }));
    }
    // Sort primitives cleanly: OPAQUE/MASK first, then BLEND overlays (HairBack -> Eyeline -> Eyelash -> Brow -> EyeHighlight)!
    primitives.sort((a, b) => (a.mat.alphaMode === 2 ? 1 : 0) - (b.mat.alphaMode === 2 ? 1 : 0) || a.mat.sortOrder - b.mat.sortOrder);

    // 7. Humanoid Bone Map (VRM 0.x, VRM 1.0, or auto-detected generic GLB)
    const bones = {};
    if (vrm0?.humanoid?.humanBones) {
      for (const hb of vrm0.humanoid.humanBones) bones[hb.bone] = hb.node;
    } else if (vrm1?.humanoid?.humanBones) {
      for (const [k, v] of Object.entries(vrm1.humanoid.humanBones)) bones[k] = v.node;
    } else {
      Object.assign(bones, autoMapHumanoidBones(nodes));
    }

    // Detect VRM arm X sign directly from bind pose (-1 for VRM 0.x facing -Z, +1 for VRM 1.0 facing +Z)
    const lArmNode = bones.leftUpperArm !== undefined ? nodes[bones.leftUpperArm] : null;
    const armSign = lArmNode && lArmNode.bindT[0] < 0 ? -1 : 1;

    // 8. SpringBone Secondary Chains (hair locks, long hair, skirts, ribbons!)
    const springChains = [];
    const collectChain = (rootIdx, stiffness, depth = 0) => {
      if (rootIdx === undefined || !nodes[rootIdx]) return;
      springChains.push({ nodeIdx: rootIdx, depth, stiffness, seed: (rootIdx * 1.73) % 6.28 });
      for (const ch of nodes[rootIdx].children) collectChain(ch, stiffness, depth + 1);
    };
    if (vrm0?.secondaryAnimation?.boneGroups) {
      for (const bg of vrm0.secondaryAnimation.boneGroups) {
        const st = bg.stiffiness ?? bg.stiffness ?? 1.0;
        for (const r of bg.bones || []) collectChain(r, st, 0);
      }
    } else if (vrm1?.springBone?.springs || json.extensions?.VRMC_springBone?.springs) {
      const sp = vrm1?.springBone?.springs || json.extensions?.VRMC_springBone?.springs;
      for (const s of sp) {
        for (let di = 0; di < (s.joints || []).length; di++) {
          const j = s.joints[di];
          springChains.push({ nodeIdx: j.node, depth: di, stiffness: j.stiffness ?? 1.0, seed: (j.node * 1.73) % 6.28 });
        }
      }
    }

    const rawH = Math.max(0.5, maxY - minY);
    // Normalize height neatly to heroic Xianxia scale (~1.82m) with feet squarely at y = 0!
    const normScale = rawH > 1.45 && rawH < 2.05 ? (1.82 / rawH) : (1.78 / rawH);
    const footOffsetY = -minY * normScale;

    return {
      title, isVrm0, armSign, normScale, footOffsetY,
      nodes, rootNodes, skins, primitives, textures,
      bones, exprBindings, springChains,
      lastExpr: { blink: -1, angry: -1, sorrow: -1, joy: -1 },
    };
  }

  // ---- Procedural VRM Humanoid Skeletal Animation + Per-Bone Quaternion Slerp Cross-Fade + SpringBone Dynamics ----
  poseModel(model, state) {
    const {
      time = 0, moveSpeed = 0, walkPhase = 0, flying = false, meditating = false,
      dashing = false, grounded = true, vy = 0, yawVel = 0,
      casting = 0, arrayActive = false, hitFlash = 0, archetype = "han_li", phaseOffset = 0,
      attackProgress = 0, isBoss = false,
      castSkill = 0, castProgress = 0, attackSeq = 0,
      comboStep = 0, heavyCharge = 0, isTitle = false,
    } = state;

    const { nodes, rootNodes, skins, bones, springChains, armSign } = model;
    // Reset every node to bind pose
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.animT.set(n.bindT);
      n.animR.set(n.bindR);
    }

    // Helper: apply local Euler delta rotation on a humanoid bone
    // Convention verified for VRM 0.x (armSign = -1, faces -Z) & VRM 1.0 (armSign = +1, faces +Z):
    //   fwdPitch > 0 swings limb FORWARD (toward facing direction)
    //   armDown  > 0 lowers arm from T-pose down toward hip
    //   yawIn    > 0 twists limb inward toward body centerline
    const sFwd = -armSign; // +1 for VRM 0.x (Rx+ moves -Y toward -Z), -1 for VRM 1.0
    const rotBone = (name, rx, ry, rz) => {
      const idx = bones[name];
      if (idx === undefined) return;
      const n = nodes[idx];
      quatFromEuler(rx, ry, rz, this._qTmp1);
      quatMul(n.animR, this._qTmp1, this._qTmp2);
      n.animR.set(this._qTmp2);
    };
    const moveBoneY = (name, dy, dz = 0) => {
      const idx = bones[name];
      if (idx === undefined) return;
      nodes[idx].animT[1] += dy;
      nodes[idx].animT[2] += dz * (-sFwd);
    };

    const t = time + phaseOffset;
    const breath = Math.sin(t * 2.1);
    const sp = Math.min(1.0, moveSpeed);
    const ss = (a, b, x) => {
      const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return u * u * (3 - 2 * u);
    };
    const atkWind = attackProgress > 0.001 ? ss(0.0, 0.34, attackProgress) * (1 - ss(0.34, 0.46, attackProgress)) : 0;
    const atkStrike = attackProgress > 0.001 ? ss(0.32, 0.44, attackProgress) * (1 - ss(0.56, 1.0, attackProgress)) : 0;
    const castEnv = castSkill > 0
      ? ss(0.0, castSkill === 1 ? 0.20 : 0.16, castProgress) * (1 - ss(castSkill === 1 ? 0.56 : 0.72, 1.0, castProgress))
      : 0;
    const isGrandCast = castSkill >= 2 && castEnv > 0.05;

    // Helper: gently curl fingers toward palm (or hold 2-finger Xianxia sword mudra 劍訣!)
    const curlFingers = (side, amt, mudra = false) => {
      const sign = side === "left" ? sFwd : -sFwd;
      const fingers = ["Index", "Middle", "Ring", "Little"];
      for (let fi = 0; fi < fingers.length; fi++) {
        const c = mudra && fi < 2 ? 0.04 : (amt * (0.88 + fi * 0.09));
        rotBone(`${side}${fingers[fi]}Proximal`, 0, 0, sign * c);
        rotBone(`${side}${fingers[fi]}Intermediate`, 0, 0, sign * c * 0.95);
        rotBone(`${side}${fingers[fi]}Distal`, 0, 0, sign * c * 0.65);
      }
      rotBone(`${side}ThumbProximal`, 0, -sign * amt * 0.35, sign * amt * 0.28);
    };

    // 1. Choose Pose by Archetype & Live Blood WASM Gameplay State!
    // Verified right-hand-rule axes (quatFromEuler = Rx * Ry * Rz; VRM 0.x: sFwd = +1, facing -Z):
    //   Upper-body (+Y):  Rx(-sFwd * tilt) leans FORWARD
    //   Legs (-Y):        Rx(+sFwd * swing) swings FORWARD; knee Rx(-sFwd * bend) bends BACK
    //   Upper Arms:       Rz(±sFwd * down) lowers arm to side FIRST, then Rx(+sFwd * fwd) swings lowered arm FORWARD!
    //   Elbows:           rightLowerArm Ry(+sFwd * elbow), leftLowerArm Ry(-sFwd * elbow) flex forearm FORWARD!
    if (archetype === "blood_cult") {
      // Blood-Cult Sorcerer (grounded menacing walk + ritual Soul Banner hoist & Blood Flame hurl!)
      // Abyss Sovereign Boss (isBoss=true) glides ominously with commanding banner slam & 7-way barrage!
      const sw = Math.sin(walkPhase);
      const cw = Math.cos(walkPhase);
      const atkMix = Math.min(1, atkWind + atkStrike);
      if (!isBoss) {
        const bounce = Math.abs(sw) * 0.042 * sp;
        moveBoneY("hips", bounce + breath * 0.007 * (1 - sp), atkStrike * 0.08 - atkWind * 0.05);
        rotBone("hips", 0, sw * 0.11 * sp - atkWind * 0.14 + atkStrike * 0.24, 0);
        const lHip = sw * 0.58 * sp;
        const rHip = -sw * 0.58 * sp;
        const lKnee = -Math.max(0, -cw * 0.80 + 0.24) * sp - 0.04 * (1 - sp);
        const rKnee = -Math.max(0, cw * 0.80 + 0.24) * sp - 0.04 * (1 - sp);
        rotBone("leftUpperLeg", sFwd * lHip, 0, -sFwd * 0.04 * (1 - sp));
        rotBone("rightUpperLeg", sFwd * rHip, 0, sFwd * 0.04 * (1 - sp));
        rotBone("leftLowerLeg", sFwd * lKnee, 0, 0);
        rotBone("rightLowerLeg", sFwd * rKnee, 0, 0);
      } else {
        moveBoneY("hips", Math.sin(t * 2.4) * 0.045 + atkWind * 0.07, atkStrike * 0.10 - atkWind * 0.05);
        rotBone("hips", 0, sw * 0.08 * sp - atkWind * 0.14 + atkStrike * 0.24, 0);
        rotBone("leftUpperLeg", sFwd * (-0.10 + sw * 0.24 * sp), 0, sFwd * 0.04);
        rotBone("rightUpperLeg", sFwd * (0.08 - sw * 0.24 * sp), 0, -sFwd * 0.04);
        rotBone("leftLowerLeg", sFwd * (-0.22 - 0.14 * sp), 0, 0);
        rotBone("rightLowerLeg", sFwd * (-0.16 - 0.14 * sp), 0, 0);
      }
      rotBone("spine", -sFwd * (0.04 + 0.12 * sp + breath * 0.02 - atkWind * 0.12 + atkStrike * 0.20), -sw * 0.09 * sp - atkWind * 0.16 + atkStrike * 0.26, 0);
      rotBone("chest", -sFwd * (0.04 + 0.05 * sp - atkWind * 0.06 + atkStrike * 0.12), -atkWind * 0.10 + atkStrike * 0.16, 0);
      rotBone("head", sFwd * (-0.02 + 0.06 * sp + atkWind * 0.10 + atkStrike * 0.12), Math.sin(t * 0.8) * 0.06 * (1 - atkMix), 0);
      // Right arm: keeps Soul Banner cleanly upright at her side during walk & wind-up -> plants forward on release!
      const rArmDown = 1.24 - atkStrike * 0.06;
      const rArmFwd = 0.24 - 0.20 * sw * sp - atkWind * 0.08 + atkStrike * 0.34;
      rotBone("rightUpperArm", sFwd * rArmFwd, -sFwd * 0.14, -sFwd * rArmDown);
      rotBone("rightLowerArm", 0, sFwd * (0.74 + atkWind * 0.12 - atkStrike * 0.14), 0);
      curlFingers("right", 0.92, false);
      // Left arm: cradles Blood Flame -> draws back to chest charging -> thrusts straight forward hurling crimson orb!
      const lArmDown = 1.24 - atkWind * 0.06 - atkStrike * 0.14;
      const lArmFwd = 0.54 + 0.26 * sw * sp - atkWind * 0.34 + atkStrike * 0.86;
      const lElbow = 0.82 + atkWind * 0.44 - atkStrike * 0.66;
      rotBone("leftUpperArm", sFwd * lArmFwd, sFwd * (0.24 - atkStrike * 0.18), sFwd * lArmDown);
      rotBone("leftLowerArm", 0, -sFwd * lElbow, 0);
      rotBone("leftHand", 0, 0, -sFwd * (0.24 - atkStrike * 0.26));
      curlFingers("left", Math.max(0.05, 0.32 + atkWind * 0.45 - atkStrike * 0.28), false);
    } else if (archetype === "wraith") {
      // Drowned-Bride Wraith & Frost Sovereign: haunted gliding stride -> arched twin-claw wind-up -> fierce slash/burst!
      const sw = Math.sin(walkPhase);
      const cw = Math.cos(walkPhase);
      const atkMix = Math.min(1, atkWind + atkStrike);
      moveBoneY("hips", Math.sin(t * 2.1) * 0.045 + Math.abs(sw) * 0.025 * sp + atkWind * 0.08, -atkWind * 0.08 + atkStrike * 0.14);
      rotBone("hips", -sFwd * (0.04 * sp - atkWind * 0.10 + atkStrike * 0.08), sw * 0.09 * sp, Math.sin(t * 1.4) * 0.03);
      rotBone("spine", -sFwd * (0.05 + 0.16 * sp + breath * 0.02 - atkWind * 0.22 + atkStrike * 0.18), -sw * 0.08 * sp, Math.sin(t * 1.3) * 0.03);
      rotBone("chest", -sFwd * (0.04 + 0.07 * sp - atkWind * 0.14 + atkStrike * 0.10), 0, 0);
      // Eyes stay locked hauntingly on Han Li throughout the forward lunge!
      rotBone("head", sFwd * (-0.06 + 0.10 * sp + atkWind * 0.18 + atkStrike * 0.24), Math.sin(t * 0.9) * 0.05 * (1 - atkMix), 0.08 * (1 - atkStrike));
      // Arms: haunted drifting sway -> raised wide claws on wind-up -> forward crossed twin-claw rip (or Frost Boss wide release!)
      const lArmDown = 1.26 - atkWind * 0.68 - atkStrike * 0.10;
      const rArmDown = 1.26 - atkWind * 0.68 - atkStrike * 0.10;
      const lArmFwd = 0.34 + 0.28 * sw * sp + atkWind * 0.36 + atkStrike * 0.92;
      const rArmFwd = 0.30 - 0.28 * sw * sp + atkWind * 0.36 + atkStrike * 0.92;
      const clawIn = isBoss ? (-0.24 * atkStrike) : (0.34 * atkStrike);
      rotBone("leftUpperArm", sFwd * lArmFwd, sFwd * (0.14 - atkWind * 0.24 + clawIn), sFwd * lArmDown);
      rotBone("leftLowerArm", 0, -sFwd * (0.54 + atkWind * 0.40 - atkStrike * 0.18), 0);
      rotBone("leftHand", 0, 0, sFwd * (0.34 - atkWind * 0.22 - atkStrike * 0.28));
      curlFingers("left", Math.max(0.08, 0.26 + atkWind * 0.58 + (isBoss ? -0.18 * atkStrike : 0.46 * atkStrike)), false);
      rotBone("rightUpperArm", sFwd * rArmFwd, -sFwd * (0.14 - atkWind * 0.24 + clawIn), -sFwd * rArmDown);
      rotBone("rightLowerArm", 0, sFwd * (0.50 + atkWind * 0.40 - atkStrike * 0.18), 0);
      rotBone("rightHand", 0, 0, -sFwd * (0.34 - atkWind * 0.22 - atkStrike * 0.28));
      curlFingers("right", Math.max(0.08, 0.26 + atkWind * 0.58 + (isBoss ? -0.18 * atkStrike : 0.46 * atkStrike)), false);
      // Legs: alternating gliding step + swooping trail during lunge
      const lHip = (-0.12 - 0.14 * sp) + sw * 0.42 * sp - atkStrike * 0.30;
      const rHip = (-0.04 - 0.14 * sp) - sw * 0.42 * sp - atkStrike * 0.18;
      rotBone("leftUpperLeg", sFwd * lHip, 0, sFwd * 0.04);
      rotBone("rightUpperLeg", sFwd * rHip, 0, -sFwd * 0.04);
      rotBone("leftLowerLeg", sFwd * (-0.24 - Math.max(0, -cw) * 0.38 * sp - atkStrike * 0.26), 0, 0);
      rotBone("rightLowerLeg", sFwd * (-0.18 - Math.max(0, cw) * 0.38 * sp - atkStrike * 0.20), 0, 0);
      rotBone("leftFoot", sFwd * -0.44, 0, 0);
      rotBone("rightFoot", sFwd * -0.44, 0, 0);
    } else if (archetype === "nangong" || archetype === "elder") {
      // Friendly Xianxia NPC graceful standing & gentle Daoist greeting sway!
      const sway = Math.sin(t * 1.15 + phaseOffset);
      moveBoneY("hips", breath * 0.008, 0);
      rotBone("hips", 0, sway * 0.04, 0);
      rotBone("spine", -sFwd * (0.02 + breath * 0.018), -sway * 0.03, 0);
      rotBone("chest", -sFwd * 0.02, 0, 0);
      rotBone("head", sFwd * (0.02 + Math.sin(t * 0.9) * 0.03), Math.sin(t * 0.65) * 0.09, archetype === "nangong" ? 0.04 : 0);
      rotBone("leftUpperLeg", 0, 0, -sFwd * 0.03);
      rotBone("rightUpperLeg", 0, 0, sFwd * 0.03);
      if (archetype === "nangong") {
        // Poised immortal heroine: hands gracefully folded/resting near waist
        rotBone("leftUpperArm", sFwd * 0.24, sFwd * 0.14, sFwd * 1.16);
        rotBone("leftLowerArm", 0, -sFwd * 0.76, 0);
        curlFingers("left", 0.24, false);
        rotBone("rightUpperArm", sFwd * 0.28, -sFwd * 0.16, -sFwd * 1.16);
        rotBone("rightLowerArm", 0, sFwd * 0.82, 0);
        curlFingers("right", 0.22, false);
      } else {
        // Wise Sect Elder: left hand behind back, right hand gently raised in Daoist salute
        rotBone("leftUpperArm", sFwd * -0.18, sFwd * -0.16, sFwd * 1.24);
        rotBone("leftLowerArm", 0, -sFwd * 0.62, 0);
        curlFingers("left", 0.40, false);
        rotBone("rightUpperArm", sFwd * (0.42 + sway * 0.06), -sFwd * 0.18, -sFwd * 1.14);
        rotBone("rightLowerArm", 0, sFwd * 0.92, 0);
        curlFingers("right", 0.26, false);
      }
    } else if (meditating) {
      // Han Li Seated Lotus Meditation (盤腿打坐): hips lowered, legs splayed outward & shins crossed in lotus, hands on knees!
      moveBoneY("hips", -0.64);
      rotBone("spine", -sFwd * 0.03, 0, 0);
      rotBone("chest", -sFwd * (0.02 + breath * 0.02), 0, 0);
      rotBone("head", -sFwd * 0.06, 0, 0);
      // In VRM 0.x (sFwd = +1): left leg is -X -> Rz(-sFwd) splays OUTWARD; right leg is +X -> Rz(+sFwd) splays OUTWARD!
      rotBone("leftUpperLeg", sFwd * 1.42, -sFwd * 0.24, -sFwd * 0.68);
      rotBone("rightUpperLeg", sFwd * 1.42, sFwd * 0.24, sFwd * 0.68);
      rotBone("leftLowerLeg", sFwd * -2.18, 0, sFwd * 0.38);
      rotBone("rightLowerLeg", sFwd * -2.18, 0, -sFwd * 0.38);
      rotBone("leftUpperArm", sFwd * 0.28, -sFwd * 0.26, sFwd * 1.18);
      rotBone("leftLowerArm", 0, -sFwd * 0.62, 0);
      curlFingers("left", 0.18, false);
      rotBone("rightUpperArm", sFwd * 0.28, sFwd * 0.26, -sFwd * 1.18);
      rotBone("rightLowerArm", 0, sFwd * 0.62, 0);
      curlFingers("right", 0.18, false);
    } else if (flying) {
      // Han Li Wind-Thunder Wing Flight (風雷翼飛): aerodynamic forward-gliding airborne stance (zero surfboard twist!)
      const bank = Math.max(-0.28, Math.min(0.28, -yawVel * 0.095));
      const glidePitch = 0.14 + sp * 0.22 + (dashing ? 0.18 : 0);
      const hoverBob = Math.sin(time * 3.8) * 0.04;
      rotBone("hips", -sFwd * glidePitch, 0, bank);
      rotBone("spine", -sFwd * (0.06 + sp * 0.10 + (dashing ? 0.10 : 0)), 0, bank * 0.55);
      rotBone("chest", -sFwd * 0.05, 0, bank * 0.35);
      rotBone("head", sFwd * (glidePitch * 0.68 + 0.06), 0, -bank * 0.55);
      // Graceful swept-back airborne legs (left knee gently poised, right leg trailing smoothly in slipstream!)
      rotBone("leftUpperLeg", sFwd * (0.28 - sp * 0.18 + hoverBob), 0, -sFwd * 0.06);
      rotBone("leftLowerLeg", sFwd * (-0.54 - sp * 0.16), 0, 0);
      rotBone("rightUpperLeg", sFwd * (-0.22 - sp * 0.20 - hoverBob), 0, sFwd * 0.06);
      rotBone("rightLowerLeg", sFwd * (-0.34 - sp * 0.14), 0, 0);
      // Arms swept heroically for winged soaring (right hand ready in Xianxia two-finger sword mudra!)
      let rDownF = 1.02, rFwdF = 0.52 - sp * 0.18, rElbF = 0.72, rMudraF = true;
      let lDownF = 1.08, lFwdF = -0.36 - sp * 0.22, lElbF = 0.32, lMudraF = false;
      if (castSkill === 3 && castEnv > 0.04) {
        // 神劍御雷真訣 mid-flight: right sword-finger straight skyward, left hand Taiji chest seal!
        rDownF = 1.06 * (1 - castEnv) + 1.24 * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + 2.78 * castEnv;
        rElbF = 0.88 * (1 - castEnv) + 0.14 * castEnv;
        lDownF = 1.24 * (1 - castEnv) + 1.18 * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + 0.74 * castEnv;
        lElbF = 0.34 * (1 - castEnv) + 1.32 * castEnv;
        lMudraF = true;
      } else if (castSkill === 2 && castEnv > 0.04) {
        rDownF = 1.06 * (1 - castEnv) + 1.20 * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + 2.52 * castEnv;
        rElbF = 0.88 * (1 - castEnv) + 0.20 * castEnv;
        lDownF = 1.24 * (1 - castEnv) + 1.04 * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + 1.35 * castEnv;
        lElbF = 0.34 * (1 - castEnv) + 0.34 * castEnv;
      } else if (castSkill === 4 && castEnv > 0.04) {
        rDownF = 1.06 * (1 - castEnv) + 1.12 * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + 1.95 * castEnv;
        rElbF = 0.88 * (1 - castEnv) + 0.68 * castEnv;
        rMudraF = false;
        lDownF = 1.24 * (1 - castEnv) + 1.12 * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + 1.95 * castEnv;
        lElbF = 0.34 * (1 - castEnv) + 0.68 * castEnv;
      } else if (castSkill === 5 && castEnv > 0.04) {
        rDownF = 1.06 * (1 - castEnv) + 0.98 * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + 1.48 * castEnv;
        rElbF = 0.88 * (1 - castEnv) + 0.20 * castEnv;
        rMudraF = false;
        lDownF = 1.24 * (1 - castEnv) + 0.98 * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + 1.48 * castEnv;
        lElbF = 0.34 * (1 - castEnv) + 0.20 * castEnv;
      } else if (castSkill === 9 && castEnv > 0.04) {
        // 虛天鼎鎮壓 mid-flight: twin palms summon overhead then press down!
        const slam = ss(0.24, 0.54, castProgress);
        const aF = 2.45 * (1 - slam) + 0.72 * slam;
        const aD = 0.92 * (1 - slam) + 1.10 * slam;
        rDownF = 1.06 * (1 - castEnv) + aD * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + aF * castEnv;
        rElbF = 0.88 * (1 - castEnv) + 0.28 * castEnv;
        rMudraF = false;
        lDownF = 1.24 * (1 - castEnv) + aD * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + aF * castEnv;
        lElbF = 0.34 * (1 - castEnv) + 0.28 * castEnv;
      } else if (castSkill === 10 && castEnv > 0.04) {
        // 元磁神光 mid-flight: sweeping wide horizontal dome release!
        const open = ss(0.16, 0.44, castProgress);
        const aD = 1.18 * (1 - open) + 0.36 * open;
        const aF = 0.95 * (1 - open) + 0.32 * open;
        rDownF = 1.06 * (1 - castEnv) + aD * castEnv;
        rFwdF = 0.68 * (1 - castEnv) + aF * castEnv;
        rElbF = 0.88 * (1 - castEnv) + (1.28 * (1 - open) + 0.16 * open) * castEnv;
        rMudraF = false;
        lDownF = 1.24 * (1 - castEnv) + aD * castEnv;
        lFwdF = -0.22 * (1 - castEnv) + aF * castEnv;
        lElbF = 0.34 * (1 - castEnv) + (1.28 * (1 - open) + 0.16 * open) * castEnv;
      }
      rotBone("rightUpperArm", sFwd * rFwdF, -sFwd * 0.08, -sFwd * rDownF);
      rotBone("rightLowerArm", 0, sFwd * rElbF, 0);
      curlFingers("right", rMudraF ? 0.88 : 0.24, rMudraF);
      rotBone("leftUpperArm", sFwd * lFwdF, sFwd * 0.08, sFwd * lDownF);
      rotBone("leftLowerArm", 0, -sFwd * lElbF, 0);
      curlFingers("left", lMudraF ? 0.88 : 0.28, lMudraF);
    } else {
      // Han Li Standing Idle + Title Hero Stance + Athletic Run + Airborne Jump/Fall + Aero Dash + 10 AAA Martial Skill Stances!
      const sw = Math.sin(walkPhase);
      const cw = Math.cos(walkPhase);
      const airborne = !grounded && !isTitle;
      const dashBlend = dashing && castSkill === 0 ? 1.0 : 0.0;
      const bank = Math.max(-0.20, Math.min(0.20, -yawVel * 0.065 * sp));
      const bounce = Math.abs(sw) * 0.045 * sp * (airborne ? 0 : 1) * (1 - dashBlend);
      const comboFinisherHover = (castSkill === 1 && comboStep === 4) ? castEnv * 0.72 : 0;
      const hoverBlend = Math.min(1.0, (castSkill === 3 ? castEnv : (castSkill === 7 ? castEnv * 0.92 : (castSkill === 4 || castSkill === 10 ? castEnv * 0.55 : comboFinisherHover))) * (1 - sp * 0.65));
      moveBoneY("hips", bounce * (1 - hoverBlend) + breath * 0.006 * (1 - sp) + (castSkill === 7 ? castEnv * 0.24 : 0) - dashBlend * 0.09);

      // Torso & head express dramatic martial twist, combo arcs, parry guard, heavy cleave, cauldron slam or skyward arch
      const alt = (attackSeq % 2 === 0) ? 1 : -1;
      const cStep = comboStep >= 1 && comboStep <= 4 ? comboStep : (alt > 0 ? 1 : 2);
      let spPitch = -(0.02 + 0.14 * sp + breath * 0.015) - dashBlend * 0.30;
      let spYaw = -sw * 0.10 * sp * (1 - dashBlend);
      let hdPitch = 0.02 + 0.08 * sp - breath * 0.012 + dashBlend * 0.24;
      if (airborne && castSkill === 0) {
        spPitch += vy > 0.8 ? 0.08 : -0.10;
        hdPitch += vy > 0.8 ? -0.05 : 0.12;
      }
      if (isTitle && sp < 0.05 && castSkill === 0) {
        // Frameless AAA Title Hero Stance: poised 3/4 silhouette facing sunset breeze on Taiji Altar!
        spPitch = 0.02 + breath * 0.012;
        spYaw = -0.14;
        hdPitch = 0.05 - breath * 0.01;
      } else if (castSkill === 1 && castEnv > 0.02) {
        if (cStep === 1) {
          spYaw += 0.34 * castEnv;
          spPitch -= 0.08 * castEnv;
        } else if (cStep === 2) {
          spYaw -= 0.38 * castEnv;
          spPitch -= 0.06 * castEnv;
        } else if (cStep === 3) {
          // Stage 3: forward piercing twin-finger thrust lunge!
          spPitch -= 0.22 * castEnv;
          spYaw += 0.16 * castEnv;
          hdPitch += 0.12 * castEnv;
        } else {
          // Stage 4: 青竹劍花爆 soaring spinning flower burst!
          spPitch += 0.16 * castEnv;
          spYaw += Math.sin(castProgress * Math.PI * 2.0) * 0.45 * castEnv;
          hdPitch += 0.16 * castEnv;
        }
      } else if (castSkill === 6 && castEnv > 0.02) {
        // 禦劍化勁 (Sword Deflect / Parry): grounded diagonal sword-seal guard snap!
        spPitch -= 0.08 * castEnv;
        spYaw -= 0.26 * castEnv;
        hdPitch += 0.06 * castEnv;
      } else if (castSkill === 7 && castEnv > 0.02) {
        // 七十二劍誅魔處決 (72-Sword Execution Finisher): sovereign levitation -> judgment drop!
        const drop = ss(0.48, 0.72, castProgress);
        spPitch += (0.24 * (1 - drop) - 0.18 * drop) * castEnv;
        hdPitch += (0.20 * (1 - drop) - 0.08 * drop) * castEnv;
      } else if (castSkill === 8 && castEnv > 0.02) {
        // 大庚重劍斬 (Charged Heavy Cleave): high overhead gather -> devastating downward cleave!
        const slam = ss(0.24, 0.50, castProgress);
        spPitch += (0.20 * (1 - slam) - 0.28 * slam) * castEnv;
        spYaw += (-0.24 * (1 - slam) + 0.32 * slam) * castEnv;
        hdPitch += (0.12 * (1 - slam) + 0.06 * slam) * castEnv;
      } else if (castSkill === 9 && castEnv > 0.02) {
        // 虛天鼎鎮壓 (Xu Tian Cauldron Suppression Slam): rise skyward then drive earthward!
        const slam = ss(0.22, 0.52, castProgress);
        spPitch += (0.22 * (1 - slam) - 0.26 * slam) * castEnv;
        hdPitch += (0.20 * (1 - slam) + 0.08 * slam) * castEnv;
      } else if (castSkill === 10 && castEnv > 0.02) {
        // 元磁神光 (Five-Element Magnetic Dome): chest gather then grand chest-open expansion!
        const open = ss(0.18, 0.44, castProgress);
        spPitch += (-0.12 * (1 - open) + 0.18 * open) * castEnv;
        hdPitch += (0.04 * (1 - open) + 0.14 * open) * castEnv;
      } else if (castSkill === 2 && castEnv > 0.02) {
        spPitch += 0.14 * castEnv;
        spYaw -= 0.22 * castEnv;
        hdPitch += 0.12 * castEnv;
      } else if (castSkill === 3 && castEnv > 0.02) {
        // 神劍御雷真訣: heroic arched torso gazing skyward to command heavenly thunder!
        spPitch += 0.20 * castEnv;
        spYaw -= 0.18 * castEnv;
        hdPitch += 0.24 * castEnv;
      } else if (castSkill === 4 && castEnv > 0.02) {
        spPitch += 0.08 * castEnv;
        hdPitch += 0.14 * castEnv;
      } else if (castSkill === 5 && castEnv > 0.02) {
        spPitch -= 0.10 * castEnv;
      } else if (heavyCharge > 0.08) {
        // Gathering sword qi before Charged Heavy Cleave release!
        const hc = Math.min(1.0, heavyCharge);
        spPitch += 0.12 * hc;
        spYaw -= 0.28 * hc;
      }
      rotBone("hips", 0, sw * 0.12 * sp * (1 - hoverBlend) * (1 - dashBlend) + (castSkill === 3 ? 0.18 * castEnv : (isTitle && sp < 0.05 ? 0.16 : 0)), bank);
      rotBone("spine", sFwd * spPitch, spYaw, bank * 0.55);
      rotBone("chest", -sFwd * (0.02 + 0.06 * sp + breath * 0.015 - (castSkill === 3 || castSkill === 7 || castSkill === 10 ? 0.10 * castEnv : 0)), -sw * 0.08 * sp * (1 - dashBlend) + spYaw * 0.35, bank * 0.35);
      rotBone("head", sFwd * hdPitch, isTitle && sp < 0.05 ? (0.12 + Math.sin(t * 0.55) * 0.05) : (Math.sin(t * 0.6) * 0.05 * (1 - sp) * (1 - castEnv)), -bank * 0.45);

      // Legs: grounded stance -> athletic sprint -> aero-dash lunge -> airborne jump/fall -> ethereal hover!
      const lHipRun = sw * 0.62 * sp;
      const rHipRun = -sw * 0.62 * sp;
      const lKneeRun = -Math.max(0, -cw * 0.85 + 0.28) * sp - 0.03 * (1 - sp);
      const rKneeRun = -Math.max(0, cw * 0.85 + 0.28) * sp - 0.03 * (1 - sp);
      let lHip = lHipRun * (1 - hoverBlend) + 0.26 * hoverBlend;
      let rHip = rHipRun * (1 - hoverBlend) - 0.18 * hoverBlend;
      let lKnee = lKneeRun * (1 - hoverBlend) - 0.44 * hoverBlend;
      let rKnee = rKneeRun * (1 - hoverBlend) - 0.26 * hoverBlend;
      if (dashBlend > 0.5) {
        lHip = 0.62; rHip = -0.54; lKnee = -0.68; rKnee = -0.52;
      } else if (airborne && hoverBlend < 0.4) {
        const rise = vy > 0.5 ? 1.0 : 0.0;
        lHip = 0.56 * rise + 0.24 * (1 - rise);
        rHip = -0.22 * rise - 0.14 * (1 - rise);
        lKnee = -0.88 * rise - 0.46 * (1 - rise);
        rKnee = -0.44 * rise - 0.34 * (1 - rise);
      }
      rotBone("leftUpperLeg", sFwd * lHip, 0, -sFwd * (0.04 * (1 - sp) + 0.06 * hoverBlend));
      rotBone("rightUpperLeg", sFwd * rHip, 0, sFwd * (0.04 * (1 - sp) + 0.06 * hoverBlend));
      rotBone("leftLowerLeg", sFwd * lKnee, 0, 0);
      rotBone("rightLowerLeg", sFwd * rKnee, 0, 0);
      if (hoverBlend > 0.05 || airborne || dashBlend > 0.5) {
        const toeAmt = Math.max(hoverBlend, airborne ? 0.85 : 0, dashBlend * 0.75);
        rotBone("leftFoot", sFwd * -0.36 * toeAmt, 0, 0);
        rotBone("rightFoot", sFwd * -0.36 * toeAmt, 0, 0);
      }

      // Arms: base relaxed/run posture cleanly blended into each AAA martial stance!
      const baseCast = Math.min(1.0, Math.max(casting > 0.02 ? 0.85 : 0.0, arrayActive ? 0.80 : 0.0));
      let rDown = 1.33 - baseCast * 0.26 - sp * 0.06;
      let rFwd = (0.06 + 0.56 * sw * sp) * (1 - baseCast) + 0.76 * baseCast;
      let rTwist = -sFwd * (0.08 + baseCast * 0.06);
      let rElb = (0.24 + 0.42 * sp) * (1 - baseCast) + 0.92 * baseCast;
      let rMudra = baseCast > 0.3;
      let rCurl = rMudra ? 0.88 : 0.28;

      let lDown = 1.34 - sp * 0.06 - (arrayActive ? 0.22 : 0);
      let lFwd = (0.04 - 0.56 * sw * sp) * (1 - (arrayActive ? 0.85 : 0)) + (arrayActive ? 0.52 : 0);
      let lTwist = sFwd * (0.08 + (arrayActive ? 0.06 : 0));
      let lElb = 0.22 + 0.42 * sp + (arrayActive ? 0.74 : 0);
      let lMudra = false;
      let lCurl = arrayActive ? 0.55 : 0.28;

      if (isTitle && sp < 0.05 && castSkill === 0) {
        // Confident Immortal Swordsman Title Portrait: left hand behind waist, right hand crisp sword-mudra!
        rDown = 1.12; rFwd = 0.58 + breath * 0.03; rElb = 1.02; rMudra = true; rCurl = 0.90;
        lDown = 1.24; lFwd = -0.26; lElb = 0.68; lMudra = false; lCurl = 0.36;
      } else if (castSkill === 1 && castEnv > 0.02) {
        // 4-Stage Azure Bamboo Sword Art (青竹蜂雲劍四連斬)!
        if (cStep === 1) {
          // Stage 1: Crisp right diagonal downward sword-finger sweep
          rDown = rDown * (1 - castEnv) + 1.02 * castEnv;
          rFwd = rFwd * (1 - castEnv) + 1.62 * castEnv;
          rElb = rElb * (1 - castEnv) + 0.26 * castEnv;
          rMudra = true; rCurl = 0.92;
          lDown = lDown * (1 - castEnv) + 1.22 * castEnv;
          lFwd = lFwd * (1 - castEnv) - 0.40 * castEnv;
          lElb = lElb * (1 - castEnv) + 0.46 * castEnv;
        } else if (cStep === 2) {
          // Stage 2: Reverse left horizontal cross-cut + right Taiji guard
          lDown = lDown * (1 - castEnv) + 0.96 * castEnv;
          lFwd = lFwd * (1 - castEnv) + 1.58 * castEnv;
          lElb = lElb * (1 - castEnv) + 0.28 * castEnv;
          lMudra = true; lCurl = 0.92;
          rDown = rDown * (1 - castEnv) + 1.18 * castEnv;
          rFwd = rFwd * (1 - castEnv) + 0.66 * castEnv;
          rElb = rElb * (1 - castEnv) + 1.28 * castEnv;
          rMudra = true; rCurl = 0.92;
        } else if (cStep === 3) {
          // Stage 3: Twin-sword forward piercing thrust!
          rDown = rDown * (1 - castEnv) + 1.14 * castEnv;
          rFwd = rFwd * (1 - castEnv) + 1.72 * castEnv;
          rElb = rElb * (1 - castEnv) + 0.14 * castEnv;
          rMudra = true; rCurl = 0.94;
          lDown = lDown * (1 - castEnv) + 1.14 * castEnv;
          lFwd = lFwd * (1 - castEnv) + 1.60 * castEnv;
          lElb = lElb * (1 - castEnv) + 0.18 * castEnv;
          lMudra = true; lCurl = 0.94;
        } else {
          // Stage 4: 青竹劍花爆 — arms sweep high & wide bursting 4 converging spirit swords!
          rDown = rDown * (1 - castEnv) + 0.56 * castEnv;
          rFwd = rFwd * (1 - castEnv) + 2.10 * castEnv;
          rElb = rElb * (1 - castEnv) + 0.16 * castEnv;
          rMudra = true; rCurl = 0.94;
          lDown = lDown * (1 - castEnv) + 0.56 * castEnv;
          lFwd = lFwd * (1 - castEnv) + 2.10 * castEnv;
          lElb = lElb * (1 - castEnv) + 0.16 * castEnv;
          lMudra = true; lCurl = 0.94;
        }
      } else if (castSkill === 6 && castEnv > 0.02) {
        // 禦劍化勁 (Parry Deflect Guard): crisp diagonal sword-seal brace in front of chest!
        rDown = rDown * (1 - castEnv) + 1.06 * castEnv;
        rFwd = rFwd * (1 - castEnv) + 1.24 * castEnv;
        rElb = rElb * (1 - castEnv) + 1.38 * castEnv;
        rMudra = true; rCurl = 0.94;
        lDown = lDown * (1 - castEnv) + 1.14 * castEnv;
        lFwd = lFwd * (1 - castEnv) + 0.98 * castEnv;
        lElb = lElb * (1 - castEnv) + 1.22 * castEnv;
        lMudra = false; lCurl = 0.18;
      } else if (castSkill === 7 && castEnv > 0.02) {
        // 七十二劍誅魔處決 (72-Sword Execution Finisher): spread heaven-commanding wings -> downward sword-drop snap!
        const drop = ss(0.45, 0.72, castProgress);
        const armD = 0.44 * (1 - drop) + 1.08 * drop;
        const armF = 2.25 * (1 - drop) + 1.48 * drop;
        const elb = 0.14 * (1 - drop) + 0.24 * drop;
        rDown = rDown * (1 - castEnv) + armD * castEnv;
        rFwd = rFwd * (1 - castEnv) + armF * castEnv;
        rElb = rElb * (1 - castEnv) + elb * castEnv;
        rMudra = true; rCurl = 0.95;
        lDown = lDown * (1 - castEnv) + armD * castEnv;
        lFwd = lFwd * (1 - castEnv) + armF * castEnv;
        lElb = lElb * (1 - castEnv) + elb * castEnv;
        lMudra = true; lCurl = 0.95;
      } else if (castSkill === 8 && castEnv > 0.02) {
        // 大庚重劍斬 (Charged Heavy Cleave): raise sword-seal overhead -> cleave forcefully forward-down!
        const slam = ss(0.20, 0.52, castProgress);
        rDown = rDown * (1 - castEnv) + (1.16 * (1 - slam) + 1.04 * slam) * castEnv;
        rFwd = rFwd * (1 - castEnv) + (2.78 * (1 - slam) + 0.95 * slam) * castEnv;
        rElb = rElb * (1 - castEnv) + (0.22 * (1 - slam) + 0.16 * slam) * castEnv;
        rMudra = true; rCurl = 0.95;
        lDown = lDown * (1 - castEnv) + (1.16 * (1 - slam) + 1.20 * slam) * castEnv;
        lFwd = lFwd * (1 - castEnv) + (2.40 * (1 - slam) - 0.35 * slam) * castEnv;
        lElb = lElb * (1 - castEnv) + (0.34 * (1 - slam) + 0.48 * slam) * castEnv;
        lMudra = true; lCurl = 0.92;
      } else if (heavyCharge > 0.08 && castSkill === 0) {
        // Charging Qi wind-up while holding LMB!
        const hc = Math.min(1.0, heavyCharge);
        rDown = rDown * (1 - hc) + 1.12 * hc;
        rFwd = rFwd * (1 - hc) + 2.48 * hc;
        rElb = rElb * (1 - hc) + 0.42 * hc;
        rMudra = true; rCurl = 0.94;
        lDown = lDown * (1 - hc) + 1.14 * hc;
        lFwd = lFwd * (1 - hc) + 1.10 * hc;
        lElb = lElb * (1 - hc) + 1.18 * hc;
        lMudra = true; lCurl = 0.92;
      } else if (castSkill === 2 && castEnv > 0.02) {
        // 大庚劍陣 / 萬劍歸宗: right sword-finger thrusts high skyward, left sweeps forward formation arc!
        rDown = rDown * (1 - castEnv) + 1.20 * castEnv;
        rFwd = rFwd * (1 - castEnv) + 2.55 * castEnv;
        rElb = rElb * (1 - castEnv) + 0.18 * castEnv;
        rMudra = true; rCurl = 0.92;
        lDown = lDown * (1 - castEnv) + 1.04 * castEnv;
        lFwd = lFwd * (1 - castEnv) + 1.38 * castEnv;
        lElb = lElb * (1 - castEnv) + 0.32 * castEnv;
        lCurl = 0.16;
      } else if (castSkill === 3 && castEnv > 0.02) {
        // 神劍御雷真訣: levitating heaven-pointing right sword-seal (straight skyward!) + left Taiji chest mudra!
        rDown = rDown * (1 - castEnv) + 1.24 * castEnv;
        rFwd = rFwd * (1 - castEnv) + 2.80 * castEnv;
        rElb = rElb * (1 - castEnv) + 0.12 * castEnv;
        rMudra = true; rCurl = 0.94;
        lDown = lDown * (1 - castEnv) + 1.18 * castEnv;
        lFwd = lFwd * (1 - castEnv) + 0.74 * castEnv;
        lElb = lElb * (1 - castEnv) + 1.32 * castEnv;
        lMudra = true; lCurl = 0.92;
      } else if (castSkill === 4 && castEnv > 0.02) {
        // 掌天瓶 · 法寶催動: both arms lift symmetrically forward-up cupping radiant emerald light overhead!
        rDown = rDown * (1 - castEnv) + 1.12 * castEnv;
        rFwd = rFwd * (1 - castEnv) + 1.96 * castEnv;
        rElb = rElb * (1 - castEnv) + 0.68 * castEnv;
        rMudra = false; rCurl = 0.14;
        lDown = lDown * (1 - castEnv) + 1.12 * castEnv;
        lFwd = lFwd * (1 - castEnv) + 1.96 * castEnv;
        lElb = lElb * (1 - castEnv) + 0.68 * castEnv;
        lMudra = false; lCurl = 0.14;
      } else if (castSkill === 5 && castEnv > 0.02) {
        // 梵聖金光護體 · 真元護體: gather inward at chest then explosive dual-palm Vajra push forward-outward!
        const push = ss(0.18, 0.42, castProgress);
        const armD = 1.18 * (1 - push) + 0.98 * push;
        const armF = 0.90 * (1 - push) + 1.48 * push;
        const elb = 1.34 * (1 - push) + 0.18 * push;
        rDown = rDown * (1 - castEnv) + armD * castEnv;
        rFwd = rFwd * (1 - castEnv) + armF * castEnv;
        rElb = rElb * (1 - castEnv) + elb * castEnv;
        rMudra = false; rCurl = 0.10;
        lDown = lDown * (1 - castEnv) + armD * castEnv;
        lFwd = lFwd * (1 - castEnv) + armF * castEnv;
        lElb = lElb * (1 - castEnv) + elb * castEnv;
        lMudra = false; lCurl = 0.10;
      } else if (castSkill === 9 && castEnv > 0.02) {
        // 虛天鼎鎮壓: hoist twin hands skyward summoning the giant bronze cauldron -> fierce downward palm suppression!
        const slam = ss(0.22, 0.52, castProgress);
        const armD = 0.88 * (1 - slam) + 1.12 * slam;
        const armF = 2.52 * (1 - slam) + 0.68 * slam;
        const elb = 0.34 * (1 - slam) + 0.22 * slam;
        rDown = rDown * (1 - castEnv) + armD * castEnv;
        rFwd = rFwd * (1 - castEnv) + armF * castEnv;
        rElb = rElb * (1 - castEnv) + elb * castEnv;
        rMudra = false; rCurl = 0.08;
        lDown = lDown * (1 - castEnv) + armD * castEnv;
        lFwd = lFwd * (1 - castEnv) + armF * castEnv;
        lElb = lElb * (1 - castEnv) + elb * castEnv;
        lMudra = false; lCurl = 0.08;
      } else if (castSkill === 10 && castEnv > 0.02) {
        // 元磁神光: cross palms inward at heart -> sweep arms wide horizontally expanding the 5-Element Magnetic Dome!
        const open = ss(0.16, 0.44, castProgress);
        const armD = 1.18 * (1 - open) + 0.34 * open;
        const armF = 0.98 * (1 - open) + 0.30 * open;
        const elb = 1.32 * (1 - open) + 0.14 * open;
        rDown = rDown * (1 - castEnv) + armD * castEnv;
        rFwd = rFwd * (1 - castEnv) + armF * castEnv;
        rElb = rElb * (1 - castEnv) + elb * castEnv;
        rMudra = false; rCurl = 0.06;
        lDown = lDown * (1 - castEnv) + armD * castEnv;
        lFwd = lFwd * (1 - castEnv) + armF * castEnv;
        lElb = lElb * (1 - castEnv) + elb * castEnv;
        lMudra = false; lCurl = 0.06;
      } else if (dashBlend > 0.5) {
        // 風雷瞬閃 Aero-Dash: wind-slicing aerodynamic forward lunge with sword-hand ready!
        rDown = 1.12; rFwd = -0.62; rElb = 0.34; rMudra = true; rCurl = 0.90;
        lDown = 1.10; lFwd = -0.58; lElb = 0.38; lMudra = false; lCurl = 0.35;
      } else if (airborne && castSkill === 0) {
        // Airborne Jump/Fall poise: balanced flowing martial arts arms
        rDown = 0.84; rFwd = 0.52; rElb = 0.72; rMudra = true; rCurl = 0.85;
        lDown = 0.88; lFwd = 0.24; lElb = 0.62; lMudra = false; lCurl = 0.28;
      }

      rotBone("rightUpperArm", sFwd * rFwd, rTwist, -sFwd * rDown);
      rotBone("rightLowerArm", 0, sFwd * rElb, 0);
      curlFingers("right", rCurl, rMudra);

      rotBone("leftUpperArm", sFwd * lFwd, lTwist, sFwd * lDown);
      rotBone("leftLowerArm", 0, -sFwd * lElb, 0);
      curlFingers("left", lCurl, lMudra);
    }

    // 2. SpringBone Hair & Cloth Secondary Velocity-Driven Wind / Flight / Jump / Dash / Qi-Burst Whip Motion!
    const castWind = isGrandCast ? ((castSkill === 3 || castSkill === 9 || castSkill === 10) ? 0.30 : 0.18) * castEnv : (castSkill === 1 ? 0.08 * castEnv : 0.0);
    const windAmp = 0.032 + sp * 0.10 + (flying ? 0.13 : 0.0) + (dashing ? 0.18 : 0.0) + (atkWind * 0.08 + atkStrike * 0.18) + castWind;
    const vyLift = (!grounded && !flying) ? Math.max(-0.22, Math.min(0.28, -vy * 0.022)) : 0;
    for (let i = 0; i < springChains.length; i++) {
      const sc = springChains[i];
      const n = nodes[sc.nodeIdx];
      const depthF = Math.min(2.2, 0.55 + sc.depth * 0.45) / Math.max(0.5, sc.stiffness);
      const gust = Math.sin(t * 3.1 + sc.seed + sc.depth * 0.7) * windAmp * depthF;
      const swayZ = Math.cos(t * 2.4 + sc.seed * 1.4) * windAmp * 0.65 * depthF - (yawVel || 0) * 0.045 * depthF;
      // Trail gracefully backward when running, dashing, or riding sword; billow upward when falling!
      const lag = -sFwd * (sp * 0.17 + (flying ? 0.25 : 0.0) + (dashing ? 0.36 : 0.0) + vyLift) * depthF;
      quatFromEuler(lag + gust * 0.55, 0, swayZ, this._qTmp1);
      quatMul(n.animR, this._qTmp1, this._qTmp2);
      n.animR.set(this._qTmp2);
    }

    // 2.5. Per-Bone Quaternion Slerp + Translation Lerp Cross-Fade Blending (ZERO 1-frame stance snapping!)
    if (!model._poseCache) model._poseCache = new Map();
    const cacheKey = `${archetype}_${Math.round(phaseOffset * 100)}`;
    let pCache = model._poseCache.get(cacheKey);
    if (!pCache || pCache.n !== nodes.length) {
      pCache = {
        n: nodes.length,
        lastTime: time,
        t: new Float32Array(nodes.length * 3),
        r: new Float32Array(nodes.length * 4),
      };
      for (let i = 0; i < nodes.length; i++) {
        pCache.t.set(nodes[i].animT, i * 3);
        pCache.r.set(nodes[i].animR, i * 4);
      }
      model._poseCache.set(cacheKey, pCache);
    } else {
      const dtPose = time - pCache.lastTime;
      if (dtPose > 0.0005 && dtPose < 0.35) {
        const fastCombat = dashing || castSkill === 1 || castSkill === 6 || castSkill === 7 || castSkill === 8 || castSkill === 9 || castSkill === 10 || atkStrike > 0.05;
        const rate = fastCombat ? 24.0 : 12.5;
        const alpha = 1.0 - Math.exp(-rate * dtPose);
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const to = i * 3;
          const ro = i * 4;
          pCache.t[to]     += (n.animT[0] - pCache.t[to]) * alpha;
          pCache.t[to + 1] += (n.animT[1] - pCache.t[to + 1]) * alpha;
          pCache.t[to + 2] += (n.animT[2] - pCache.t[to + 2]) * alpha;
          n.animT[0] = pCache.t[to];
          n.animT[1] = pCache.t[to + 1];
          n.animT[2] = pCache.t[to + 2];
          this._qTmp1[0] = pCache.r[ro];
          this._qTmp1[1] = pCache.r[ro + 1];
          this._qTmp1[2] = pCache.r[ro + 2];
          this._qTmp1[3] = pCache.r[ro + 3];
          quatSlerp(this._qTmp1, n.animR, alpha, this._qTmp2);
          pCache.r.set(this._qTmp2, ro);
          n.animR.set(this._qTmp2);
        }
        pCache.lastTime = time;
      } else if (dtPose <= 0.0005) {
        // Same-frame second pass (Shadow Pass -> Main Pass): reuse exact smoothed pose cleanly!
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const to = i * 3;
          const ro = i * 4;
          n.animT[0] = pCache.t[to];
          n.animT[1] = pCache.t[to + 1];
          n.animT[2] = pCache.t[to + 2];
          n.animR[0] = pCache.r[ro];
          n.animR[1] = pCache.r[ro + 1];
          n.animR[2] = pCache.r[ro + 2];
          n.animR[3] = pCache.r[ro + 3];
        }
      } else {
        // Large time jump (e.g. restart / scene cut): snap cleanly without rubber-banding
        for (let i = 0; i < nodes.length; i++) {
          pCache.t.set(nodes[i].animT, i * 3);
          pCache.r.set(nodes[i].animR, i * 4);
        }
        pCache.lastTime = time;
      }
    }

    // 3. Propagate World Transforms Down Scene Hierarchy
    const updateSubtree = (nodeIdx, parentMat) => {
      const n = nodes[nodeIdx];
      mat4FromTRS(n.animT, n.animR, n.bindS, n.localMat);
      if (parentMat) mat4Mul(parentMat, n.localMat, n.worldMat);
      else n.worldMat.set(n.localMat);
      for (let i = 0; i < n.children.length; i++) updateSubtree(n.children[i], n.worldMat);
    };
    for (let i = 0; i < rootNodes.length; i++) updateSubtree(rootNodes[i], null);

    // 4. Upload Skinned Joint Matrices to RGBA32F Bone Textures
    const gl = this.gl;
    for (let si = 0; si < skins.length; si++) {
      const sk = skins[si];
      const jCount = Math.min(MAX_JOINTS, sk.joints.length);
      for (let j = 0; j < jCount; j++) {
        mat4Mul(nodes[sk.joints[j]].worldMat, sk.ibms[j], this._mTmp1);
        sk.boneData.set(this._mTmp1, j * 16);
      }
      gl.bindTexture(gl.TEXTURE_2D, sk.boneTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, jCount, gl.RGBA, gl.FLOAT, sk.boneData.subarray(0, jCount * 16));
    }

    // 5. Update Live Facial Expressions (Natural Blink, Meditation Closed Eyes, Combat Fierce Look!)
    const bc = (t * 0.23) % 1.0;
    const autoBlink = bc > 0.955 && bc < 0.992 ? Math.sin(((bc - 0.955) / 0.037) * Math.PI) : 0.0;
    const expr = {
      blink: meditating ? 0.92 : (archetype === "blood_cult" ? 0.0 : autoBlink),
      angry: (archetype === "blood_cult" ? (0.72 + Math.min(0.28, (atkWind + atkStrike) * 0.35)) : (archetype === "wraith" && (atkWind + atkStrike) > 0.08 ? 0.92 : (casting > 0.02 || arrayActive || castSkill >= 2 || heavyCharge > 0.15 ? 0.78 : 0.0))),
      sorrow: (archetype === "wraith" ? Math.max(0.0, 0.72 - (atkWind + atkStrike) * 0.68) : (hitFlash > 0.02 ? 0.85 : 0.0)),
      joy: 0.0,
    };
    const changed =
      Math.abs(expr.blink - model.lastExpr.blink) > 0.015 ||
      Math.abs(expr.angry - model.lastExpr.angry) > 0.015 ||
      Math.abs(expr.sorrow - model.lastExpr.sorrow) > 0.015;
    if (changed) {
      model.lastExpr = expr;
      for (const pr of model.primitives) {
        if (!pr.hasMorphs) continue;
        pr.workPos.set(pr.basePos);
        for (const [key, wVal] of Object.entries(expr)) {
          if (wVal < 0.01) continue;
          for (const b of model.exprBindings[key] || []) {
            if (b.mesh !== pr.meshIdx) continue;
            const mData = pr.morphs[b.targetIdx];
            if (!mData) continue;
            const w = wVal * b.weight;
            const idxs = mData.idxs;
            const vals = mData.vals;
            for (let k = 0; k < idxs.length; k++) {
              const vo = idxs[k] * 3;
              pr.workPos[vo]     += vals[k * 3] * w;
              pr.workPos[vo + 1] += vals[k * 3 + 1] * w;
              pr.workPos[vo + 2] += vals[k * 3 + 2] * w;
            }
          }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, pr.posBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, pr.workPos);
      }
    }
  }

  // Compute Root Matrix combining Blood WASM instance transform + VRM 0.x 180° flip + foot ground offset
  _computeRootMat(model, instanceMat) {
    const s = model.normScale;
    const flip = model.isVrm0 ? -1 : 1;
    this._mTmp1.fill(0);
    this._mTmp1[0] = flip * s;
    this._mTmp1[5] = s;
    this._mTmp1[10] = flip * s;
    this._mTmp1[13] = model.footOffsetY;
    this._mTmp1[15] = 1;
    return mat4Mul(instanceMat, this._mTmp1, this._mWorldRoot);
  }

  // Compute world matrix of a named VRM humanoid bone with local offset (for attaching Xianxia accessories!)
  getBoneWorldMat(model, instanceMat, boneName, offT, offEuler, offScale) {
    const bIdx = model.bones[boneName];
    if (bIdx === undefined) return null;
    const rootM = this._computeRootMat(model, instanceMat);
    mat4Mul(rootM, model.nodes[bIdx].worldMat, this._mTmp2);
    // Flip local Z/X inside VRM 0.x bone frame so Blood +Z forward accessories align naturally!
    const flip = model.isVrm0 ? Math.PI : 0;
    quatFromEuler(offEuler[0], offEuler[1] + flip, offEuler[2], this._qTmp1);
    mat4FromTRS(offT, this._qTmp1, offScale, this._mOff);
    return mat4Mul(this._mTmp2, this._mOff, this._mAcc);
  }

  // ---- Render Shadow Pass for one posed VRM ----
  drawShadow(model, instanceMat, lightVp, lod = 0) {
    const gl = this.gl;
    const rootM = this._computeRootMat(model, instanceMat);
    gl.useProgram(this.shadowProg);
    gl.uniformMatrix4fv(this.shU.uLightVP, false, lightVp);
    gl.uniform1i(this.shU.uBoneTex, 7);
    gl.uniform1i(this.shU.uBaseTex, 8);

    for (const pr of model.primitives) {
      if (pr.mat.alphaMode === 2) continue;
      // LOD shadow optimization: skip microscopic eye/eyelash/brow primitives that never affect directional shadows
      if (pr.mat.matType === 3) continue;
      if (lod >= 1 && pr.mat.alphaMode === 1 && pr.mat.matType === 1) continue;
      const sk = pr.skinIdx >= 0 ? model.skins[pr.skinIdx] : null;
      const drawM = sk ? rootM : mat4Mul(rootM, model.nodes[pr.nodeIdx].worldMat, this._mTmp2);
      gl.uniformMatrix4fv(this.shU.uModel, false, drawM);
      gl.uniform1f(this.shU.uSkinned, sk ? 1.0 : 0.0);
      if (sk) {
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D, sk.boneTex);
      }
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, pr.mat.baseTex);
      gl.uniform1f(this.shU.uAlphaCutoff, pr.mat.alphaCutoff);
      gl.bindVertexArray(pr.vao);
      gl.drawElements(gl.TRIANGLES, pr.indexCount, gl.UNSIGNED_INT, 0);
    }
  }

  // ---- Render Main MToon / Genshin Pass + Crisp Thin Ink Outline Pass for one posed VRM ----
  drawMain(model, instanceMat, hitFlash, env, opts = null) {
    const gl = this.gl;
    const drawOutlines = opts ? opts.drawOutlines !== false : true;
    const drawBlendOverlays = opts ? opts.drawBlendOverlays !== false : true;
    const rootM = this._computeRootMat(model, instanceMat);

    // 1. Main MToon Pass (Opaque & Mask first, then sorted Blend eyelash/brow/highlight overlays!)
    gl.useProgram(this.mainProg);
    gl.uniformMatrix4fv(this.mnU.uViewProj, false, env.vp);
    gl.uniformMatrix4fv(this.mnU.uLightVP, false, env.lightVp);
    gl.uniformMatrix4fv(this.mnU.uModel, false, rootM);
    gl.uniform3fv(this.mnU.uCamPos, env.camPos);
    gl.uniform3fv(this.mnU.uSunDir, env.sunDir);
    gl.uniform3fv(this.mnU.uSunColor, env.sunColor);
    gl.uniform3fv(this.mnU.uSkyZenith, env.skyZenith);
    gl.uniform3fv(this.mnU.uSkyHorizon, env.skyHorizon);
    gl.uniform3fv(this.mnU.uFogColor, env.fogColor);
    gl.uniform1f(this.mnU.uFogDensity, env.fogDensity);
    gl.uniform1f(this.mnU.uTime, env.time);
    gl.uniform1f(this.mnU.uHitFlash, hitFlash ? 1.0 : 0.0);
    const tc = opts?.tintColor;
    gl.uniform3f(this.mnU.uTintColor, tc ? tc[0] : 1.0, tc ? tc[1] : 1.0, tc ? tc[2] : 1.0);
    gl.uniform1i(this.mnU.uLightCount, env.lightCount);
    gl.uniform4fv(this.mnU.uLightPosRad, env.lightPosRad);
    gl.uniform4fv(this.mnU.uLightColInt, env.lightColInt);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, env.shadowTex);
    gl.uniform1i(this.mnU.uShadowMap, 0);
    gl.uniform1i(this.mnU.uBoneTex, 7);
    gl.uniform1i(this.mnU.uBaseTex, 8);
    gl.uniform1i(this.mnU.uShadeTex, 9);
    if (env.silkNormal && env.silkWeave) {
      gl.activeTexture(gl.TEXTURE10);
      gl.bindTexture(gl.TEXTURE_2D, env.silkNormal);
      gl.uniform1i(this.mnU.uSilkNormal, 10);
      gl.activeTexture(gl.TEXTURE11);
      gl.bindTexture(gl.TEXTURE_2D, env.silkWeave);
      gl.uniform1i(this.mnU.uSilkWeave, 11);
      gl.uniform1f(this.mnU.uHasSilk, env.hasSilk ? 1.0 : 0.0);
    } else {
      gl.uniform1f(this.mnU.uHasSilk, 0.0);
    }

    let inBlend = false;
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    for (const pr of model.primitives) {
      const isBlend = pr.mat.alphaMode === 2;
      if (isBlend && !drawBlendOverlays) continue;
      if (isBlend && !inBlend) {
        inBlend = true;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      }
      if (pr.mat.doubleSided) gl.disable(gl.CULL_FACE);
      else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }

      const sk = pr.skinIdx >= 0 ? model.skins[pr.skinIdx] : null;
      const drawM = sk ? rootM : mat4Mul(rootM, model.nodes[pr.nodeIdx].worldMat, this._mTmp2);
      gl.uniformMatrix4fv(this.mnU.uModel, false, drawM);
      gl.uniform1f(this.mnU.uSkinned, sk ? 1.0 : 0.0);
      if (sk) {
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D, sk.boneTex);
      }
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, pr.mat.baseTex);
      gl.activeTexture(gl.TEXTURE9);
      gl.bindTexture(gl.TEXTURE_2D, pr.mat.shadeTex);
      gl.uniform4fv(this.mnU.uBaseColor, pr.mat.baseColor);
      gl.uniform3fv(this.mnU.uShadeColor, pr.mat.shadeColor);
      gl.uniform3fv(this.mnU.uEmissive, pr.mat.emissive);
      gl.uniform1f(this.mnU.uAlphaCutoff, pr.mat.alphaCutoff);
      gl.uniform1f(this.mnU.uAlphaMode, pr.mat.alphaMode);
      gl.uniform1f(this.mnU.uMatType, pr.mat.matType);

      gl.bindVertexArray(pr.vao);
      gl.drawElements(gl.TRIANGLES, pr.indexCount, gl.UNSIGNED_INT, 0);
    }

    // 2. Crisp Thin Inverted-Hull Anime Ink Outline Pass (LOD-culled at distance or when disabled in Settings!)
    if (!drawOutlines) {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.cullFace(gl.BACK);
      gl.disable(gl.CULL_FACE);
      return;
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.useProgram(this.outlineProg);
    gl.uniformMatrix4fv(this.olU.uViewProj, false, env.vp);
    gl.uniformMatrix4fv(this.olU.uModel, false, rootM);
    gl.uniform3fv(this.olU.uCamPos, env.camPos);
    gl.uniform3fv(this.olU.uFogColor, env.fogColor);
    gl.uniform1f(this.olU.uFogDensity, env.fogDensity);
    gl.uniform1i(this.olU.uBoneTex, 7);
    gl.uniform1i(this.olU.uBaseTex, 8);

    for (const pr of model.primitives) {
      if (!pr.mat.outline || pr.mat.alphaMode === 2) continue;
      const sk = pr.skinIdx >= 0 ? model.skins[pr.skinIdx] : null;
      const drawM = sk ? rootM : mat4Mul(rootM, model.nodes[pr.nodeIdx].worldMat, this._mTmp2);
      gl.uniformMatrix4fv(this.olU.uModel, false, drawM);
      gl.uniform1f(this.olU.uSkinned, sk ? 1.0 : 0.0);
      if (sk) {
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D, sk.boneTex);
      }
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, pr.mat.baseTex);
      gl.uniform4fv(this.olU.uBaseColor, pr.mat.baseColor);
      gl.uniform1f(this.olU.uAlphaCutoff, pr.mat.alphaCutoff);
      gl.uniform1f(this.olU.uMatType, pr.mat.matType);
      gl.uniform1f(this.olU.uOutlineWidth, pr.mat.outlineWidth);
      gl.bindVertexArray(pr.vao);
      gl.drawElements(gl.TRIANGLES, pr.indexCount, gl.UNSIGNED_INT, 0);
    }

    gl.cullFace(gl.BACK);
    gl.disable(gl.CULL_FACE);
  }

  // Snapshot the posed joint arrays of a VRM for Wind-Thunder Blink / Execution Afterimage Clones!
  snapshotBones(model) {
    return model.skins.map((sk) => new Float32Array(sk.boneData));
  }

  // Render translucent glowing Fresnel silhouette afterimage clone (雷遁殘影分身)
  drawGhost(model, instanceMat, boneSnapshots, env, color = [0.28, 0.96, 0.88], alpha = 0.55) {
    const gl = this.gl;
    const rootM = this._computeRootMat(model, instanceMat);
    gl.useProgram(this.ghostProg);
    gl.uniformMatrix4fv(this.ghU.uViewProj, false, env.vp);
    gl.uniformMatrix4fv(this.ghU.uLightVP, false, env.lightVp);
    gl.uniform3fv(this.ghU.uCamPos, env.camPos);
    gl.uniform3f(this.ghU.uGhostColor, color[0], color[1], color[2]);
    gl.uniform1f(this.ghU.uGhostAlpha, alpha);
    gl.uniform1f(this.ghU.uTime, env.time);
    gl.uniform1i(this.ghU.uBoneTex, 7);
    gl.uniform1i(this.ghU.uBaseTex, 8);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);

    let lastSkin = -1;
    for (const pr of model.primitives) {
      if (pr.mat.alphaMode === 2 || pr.mat.matType >= 3) continue;
      const skIdx = pr.skinIdx;
      const hasSk = skIdx >= 0 && boneSnapshots && boneSnapshots[skIdx];
      const drawM = hasSk ? rootM : mat4Mul(rootM, model.nodes[pr.nodeIdx].worldMat, this._mTmp2);
      gl.uniformMatrix4fv(this.ghU.uModel, false, drawM);
      gl.uniform1f(this.ghU.uSkinned, hasSk ? 1.0 : 0.0);
      if (hasSk && skIdx !== lastSkin) {
        lastSkin = skIdx;
        const snap = boneSnapshots[skIdx];
        const jCount = Math.min(MAX_JOINTS, Math.floor(snap.length / 16));
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D, this._ghostBoneTex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, jCount, gl.RGBA, gl.FLOAT, snap.subarray(0, jCount * 16));
      }
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D, pr.mat.baseTex);
      gl.uniform1f(this.ghU.uAlphaCutoff, pr.mat.alphaCutoff);
      gl.uniform1f(this.ghU.uAlphaMode, pr.mat.alphaMode);
      gl.bindVertexArray(pr.vao);
      gl.drawElements(gl.TRIANGLES, pr.indexCount, gl.UNSIGNED_INT, 0);
    }
  }
}

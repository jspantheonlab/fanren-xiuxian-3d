// Binary GLB/VRM Accessor Decoder, Material Classifier & Auto-Rig Mapper

const COMP_ARRAY = {
  5120: Int8Array, 5121: Uint8Array, 5122: Int16Array,
  5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array,
};
const COMP_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };


export function decodeAccessor(json, binBuf, accIdx, forceFloat = false) {
  const acc = json.accessors[accIdx];
  const nComps = TYPE_COMPS[acc.type];
  const count = acc.count;
  const total = count * nComps;
  const Ctor = forceFloat ? Float32Array : COMP_ARRAY[acc.componentType];
  const out = new Ctor(total);

  if (acc.bufferView !== undefined) {
    const bv = json.bufferViews[acc.bufferView];
    const baseOff = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const elemBytes = COMP_BYTES[acc.componentType];
    const tightStride = elemBytes * nComps;
    const stride = bv.byteStride || tightStride;
    const SrcCtor = COMP_ARRAY[acc.componentType];
    const normDiv = acc.normalized
      ? (acc.componentType === 5121 ? 255 : acc.componentType === 5123 ? 65535 : acc.componentType === 5120 ? 127 : 32767)
      : 1;

    if (stride === tightStride && !acc.normalized && (Ctor === SrcCtor)) {
      out.set(new SrcCtor(binBuf, baseOff, total));
    } else {
      const dv = new DataView(binBuf);
      for (let i = 0; i < count; i++) {
        const ro = baseOff + i * stride;
        for (let k = 0; k < nComps; k++) {
          const o = ro + k * elemBytes;
          let v = 0;
          if (acc.componentType === 5126) v = dv.getFloat32(o, true);
          else if (acc.componentType === 5123) v = dv.getUint16(o, true);
          else if (acc.componentType === 5121) v = dv.getUint8(o);
          else if (acc.componentType === 5125) v = dv.getUint32(o, true);
          else if (acc.componentType === 5122) v = dv.getInt16(o, true);
          else if (acc.componentType === 5120) v = dv.getInt8(o);
          out[i * nComps + k] = normDiv > 1 ? v / normDiv : v;
        }
      }
    }
  }

  // Apply glTF sparse override if present (common for VRM facial morph targets!)
  if (acc.sparse) {
    const sp = acc.sparse;
    const ibv = json.bufferViews[sp.indices.bufferView];
    const vbv = json.bufferViews[sp.values.bufferView];
    const iOff = (ibv.byteOffset || 0) + (sp.indices.byteOffset || 0);
    const vOff = (vbv.byteOffset || 0) + (sp.values.byteOffset || 0);
    const IdxCtor = COMP_ARRAY[sp.indices.componentType];
    const ValCtor = COMP_ARRAY[acc.componentType];
    const idxs = new IdxCtor(binBuf, iOff, sp.count);
    const vals = new ValCtor(binBuf, vOff, sp.count * nComps);
    for (let i = 0; i < sp.count; i++) {
      const dst = idxs[i] * nComps;
      for (let k = 0; k < nComps; k++) out[dst + k] = vals[i * nComps + k];
    }
  }
  return out;
}

// ---- Runtime Xianxia Palette Restyling (Built-In CC0 Defaults Only; Custom VRMs Untouched!) ----
export function restyleTextureCanvas(bmp, matName, preset) {
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  const g = c.getContext("2d");
  g.drawImage(bmp, 0, 0);
  if (!preset) return c;

  const nm = (matName || "").toLowerCase();
  const isCloth = nm.includes("tops") || nm.includes("bottom") || nm.includes("cloth") || nm.includes("shoe") || nm.includes("accessory");
  const isHair = nm.includes("hair");
  const isIris = nm.includes("eyeiris");
  const isFace = nm.includes("face_00_skin") || nm.includes("body_00_skin");
  if (!isCloth && !isHair && !isIris && !isFace) return c;

  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const len = d.length;

  if (preset === "han_li") {
    // Han Li (韓立 · 黃楓谷青衫): Smooth deep Yellow Maple Valley Azure-Jade silk tunic, ink-jade trousers & boots,
    // lustrous ink-black hair & resolute obsidian-amber cultivator eyes (100% smooth, ZERO threshold blotches!).
    if (nm.includes("tops")) {
      for (let i = 0; i < len; i += 4) {
        const a = d[i + 3];
        if (a < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
        // Smooth rich azure-jade silk curve preserving every hand-painted crease & fold!
        const t = Math.pow(Math.max(0.02, lum), 1.05);
        d[i] = Math.min(255, Math.round((0.04 + t * 0.17) * 255));
        d[i + 1] = Math.min(255, Math.round((0.14 + t * 0.36) * 255));
        d[i + 2] = Math.min(255, Math.round((0.15 + t * 0.34) * 255));
      }
      g.putImageData(img, 0, 0);
      return c;
    } else if (nm.includes("bottom") || nm.includes("shoe")) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.round((0.03 + lum * 0.12) * 255);
        d[i + 1] = Math.round((0.06 + lum * 0.18) * 255);
        d[i + 2] = Math.round((0.08 + lum * 0.21) * 255);
      }
    } else if (isHair) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        d[i] = Math.round(d[i] * 0.58);
        d[i + 1] = Math.round(d[i + 1] * 0.64);
        d[i + 2] = Math.round(Math.min(255, d[i + 2] * 0.74));
      }
    } else if (isIris) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
        if (b > r + 0.08) {
          d[i] = Math.min(255, Math.round((0.18 + lum * 0.72) * 255));
          d[i + 1] = Math.min(255, Math.round((0.14 + lum * 0.56) * 255));
          d[i + 2] = Math.min(255, Math.round((0.08 + lum * 0.34) * 255));
        }
      }
    }
  } else if (preset === "rival") {
    // Rival Sword-Saint (天南論劍對手 · 赤玄雲袍): Imperial obsidian-crimson silk tunic, indigo trousers,
    // silver-slate cultivator hair & blazing violet-gold eyes — crisp visual contrast against Han Li's azure-jade!
    if (nm.includes("tops")) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        const t = Math.pow(Math.max(0.02, lum), 1.05);
        d[i] = Math.min(255, Math.round((0.14 + t * 0.44) * 255));
        d[i + 1] = Math.min(255, Math.round((0.04 + t * 0.14) * 255));
        d[i + 2] = Math.min(255, Math.round((0.08 + t * 0.22) * 255));
      }
      g.putImageData(img, 0, 0);
      return c;
    } else if (nm.includes("bottom") || nm.includes("shoe")) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.round((0.05 + lum * 0.14) * 255);
        d[i + 1] = Math.round((0.04 + lum * 0.10) * 255);
        d[i + 2] = Math.round((0.09 + lum * 0.20) * 255);
      }
    } else if (isHair) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        d[i] = Math.min(255, Math.round(d[i] * 0.78 + 34));
        d[i + 1] = Math.min(255, Math.round(d[i + 1] * 0.80 + 36));
        d[i + 2] = Math.min(255, Math.round(d[i + 2] * 0.90 + 48));
      }
    } else if (isIris) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.36 + lum * 0.60) * 255));
        d[i + 1] = Math.min(255, Math.round((0.12 + lum * 0.36) * 255));
        d[i + 2] = Math.min(255, Math.round((0.40 + lum * 0.55) * 255));
      }
    }
  } else if (preset === "nangong") {
    // 南宮婉 (Nangong Wan · Masked Moon Sect): Radiant lotus-white & rose-crimson silk robes,
    // silky dark ink-chestnut hair, warm porcelain skin, and luminous warm amber-jade eyes!
    if (isCloth) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
        if (lum > 0.56) {
          // Lotus-ivory silk with soft warm rose sheen
          d[i] = Math.min(255, Math.round((0.86 + (lum - 0.56) * 0.30) * 255));
          d[i + 1] = Math.min(255, Math.round((0.76 + (lum - 0.56) * 0.36) * 255));
          d[i + 2] = Math.min(255, Math.round((0.78 + (lum - 0.56) * 0.34) * 255));
        } else {
          // Masked-Moon royal crimson-rose sash & trim
          const t = lum / 0.56;
          d[i] = Math.min(255, Math.round((0.36 + t * 0.54) * 255));
          d[i + 1] = Math.min(255, Math.round((0.10 + t * 0.28) * 255));
          d[i + 2] = Math.min(255, Math.round((0.18 + t * 0.32) * 255));
        }
      }
    } else if (isHair) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.08 + lum * 0.26) * 255));
        d[i + 1] = Math.min(255, Math.round((0.06 + lum * 0.20) * 255));
        d[i + 2] = Math.min(255, Math.round((0.09 + lum * 0.24) * 255));
      }
    } else if (isIris) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.34 + lum * 0.58) * 255));
        d[i + 1] = Math.min(255, Math.round((0.20 + lum * 0.44) * 255));
        d[i + 2] = Math.min(255, Math.round((0.12 + lum * 0.28) * 255));
      }
    }
  } else if (preset === "elder") {
    // 黃楓坊市執事 (Yellow Maple Pavilion Elder): Wise slate-indigo & imperial gold robes, silver-grey hair!
    if (nm.includes("tops")) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        const t = Math.pow(Math.max(0.02, lum), 1.05);
        d[i] = Math.min(255, Math.round((0.16 + t * 0.36) * 255));
        d[i + 1] = Math.min(255, Math.round((0.18 + t * 0.36) * 255));
        d[i + 2] = Math.min(255, Math.round((0.26 + t * 0.38) * 255));
      }
      g.putImageData(img, 0, 0);
      return c;
    } else if (nm.includes("bottom") || nm.includes("shoe")) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.round((0.08 + lum * 0.16) * 255);
        d[i + 1] = Math.round((0.08 + lum * 0.16) * 255);
        d[i + 2] = Math.round((0.12 + lum * 0.22) * 255);
      }
    } else if (isHair) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.52 + lum * 0.38) * 255));
        d[i + 1] = Math.min(255, Math.round((0.54 + lum * 0.38) * 255));
        d[i + 2] = Math.min(255, Math.round((0.58 + lum * 0.38) * 255));
      }
    }
  } else if (preset === "blood_cult") {
    // Blood-Cult Sorcerer (血禁妖修 · Vita base): Obsidian-Crimson Robes, Blazing Red Eyes, Cinnabar Cheek Runes!
    if (isCloth) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
        const accent = Math.max(0, Math.min(1, (Math.max(gr, b) - r - 0.06) * 4.5));
        const dr = (0.08 + lum * 0.34) * (1 - accent) + (0.72 + lum * 0.28) * accent;
        const dg = (0.03 + lum * 0.08) * (1 - accent) + (0.14 + lum * 0.24) * accent;
        const db = (0.05 + lum * 0.10) * (1 - accent) + (0.08 + lum * 0.10) * accent;
        d[i] = Math.min(255, Math.round(dr * 255));
        d[i + 1] = Math.min(255, Math.round(dg * 255));
        d[i + 2] = Math.min(255, Math.round(db * 255));
      }
    } else if (isIris) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.28 + lum * 0.72) * 255));
        d[i + 1] = Math.min(255, Math.round(Math.pow(lum, 1.6) * 0.45 * 255));
        d[i + 2] = Math.min(255, Math.round(Math.pow(lum, 2.2) * 0.18 * 255));
      }
    } else if (isFace) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        if (gr > r + 0.08 || b > r + 0.08) {
          const m = Math.max(gr, b);
          d[i] = Math.min(255, Math.round((0.58 + m * 0.40) * 255));
          d[i + 1] = Math.round(m * 0.14 * 255);
          d[i + 2] = Math.round(m * 0.14 * 255);
        } else {
          d[i] = Math.round(d[i] * 0.94);
          d[i + 1] = Math.round(d[i + 1] * 0.90);
          d[i + 2] = Math.round(d[i + 2] * 0.92);
        }
      }
    } else if (isHair) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        if (gr > r + 0.10 || b > r + 0.12) {
          const m = Math.max(gr, b);
          d[i] = Math.min(255, Math.round((0.62 + m * 0.36) * 255));
          d[i + 1] = Math.round(m * 0.18 * 255);
          d[i + 2] = Math.round(m * 0.14 * 255);
        }
      }
    }
  } else if (preset === "wraith") {
    // Drowned-Bride Wraith (幽魂水魅 · Shino base): Moonlit Porcelain Skin, Spectral Cyan Eyes, Ethereal Mist-Silk Robe!
    if (isCloth) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        // Blend pale & dark fabrics into a cohesive abyssal-teal & moonlit-mist spectral silk garment
        const hi = Math.max(0, Math.min(1, (lum - 0.50) / 0.36));
        const s = hi * hi * (3 - 2 * hi);
        const dr = (0.04 + lum * 0.16) * (1 - s) + (0.42 + lum * 0.24) * s;
        const dg = (0.14 + lum * 0.34) * (1 - s) + (0.64 + lum * 0.24) * s;
        const db = (0.20 + lum * 0.42) * (1 - s) + (0.72 + lum * 0.22) * s;
        d[i] = Math.min(255, Math.round(dr * 255));
        d[i + 1] = Math.min(255, Math.round(dg * 255));
        d[i + 2] = Math.min(255, Math.round(db * 255));
      }
    } else if (isIris) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.min(255, Math.round((0.10 + lum * 0.40) * 255));
        d[i + 1] = Math.min(255, Math.round((0.36 + lum * 0.64) * 255));
        d[i + 2] = Math.min(255, Math.round((0.38 + lum * 0.62) * 255));
      }
    } else if (isFace) {
      for (let i = 0; i < len; i += 4) {
        if (d[i + 3] < 4) continue;
        d[i] = Math.round(d[i] * 0.90);
        d[i + 1] = Math.min(255, Math.round(d[i + 1] * 0.96));
        d[i + 2] = Math.min(255, Math.round(d[i + 2] * 1.03));
      }
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function classifyMaterial(name, alphaMode) {
  const n = (name || "").toLowerCase();
  if (n.includes("eyehighlight")) return { matType: 4, sortOrder: 60, outline: false };
  if (n.includes("faceeyelash")) return { matType: 3, sortOrder: 50, outline: false };
  if (n.includes("faceeyeline")) return { matType: 3, sortOrder: 45, outline: false };
  if (n.includes("facebrow")) return { matType: 3, sortOrder: 55, outline: false };
  if (n.includes("eyeextra")) return { matType: 3, sortOrder: 42, outline: false };
  if (n.includes("eyeiris") || n.includes("eyewhite") || n.includes("facemouth")) {
    return { matType: 3, sortOrder: 10, outline: false };
  }
  if (n.includes("hairback")) return { matType: 2, sortOrder: 30, outline: false };
  if (n.includes("hair")) return { matType: 2, sortOrder: 15, outline: true };
  if (n.includes("face") || n.includes("skin")) return { matType: 1, sortOrder: 5, outline: true };
  return { matType: 0, sortOrder: alphaMode === 2 ? 35 : 0, outline: alphaMode !== 2 };
}

// Auto-map common humanoid bone names for non-VRM rigged GLBs as fallback
export function autoMapHumanoidBones(nodes) {
  const map = {};
  const rules = [
    ["hips", /(^|[_:\s])(hips|pelvis|mixamorig:?hips)$/i],
    ["spine", /(^|[_:\s])(spine|spine0?1|mixamorig:?spine)$/i],
    ["chest", /(^|[_:\s])(chest|spine1|spine0?2|mixamorig:?spine1)$/i],
    ["upperChest", /(^|[_:\s])(upperchest|spine2|spine0?3|mixamorig:?spine2)$/i],
    ["neck", /(^|[_:\s])(neck|mixamorig:?neck)$/i],
    ["head", /(^|[_:\s])(head|mixamorig:?head)$/i],
    ["leftShoulder", /(l|left)[_.\s:-]*(shoulder|clavicle)/i],
    ["rightShoulder", /(r|right)[_.\s:-]*(shoulder|clavicle)/i],
    ["leftUpperArm", /(l|left)[_.\s:-]*(upperarm|arm|upper_arm)$/i],
    ["rightUpperArm", /(r|right)[_.\s:-]*(upperarm|arm|upper_arm)$/i],
    ["leftLowerArm", /(l|left)[_.\s:-]*(lowerarm|forearm|lower_arm)$/i],
    ["rightLowerArm", /(r|right)[_.\s:-]*(lowerarm|forearm|lower_arm)$/i],
    ["leftHand", /(l|left)[_.\s:-]*(hand|wrist)$/i],
    ["rightHand", /(r|right)[_.\s:-]*(hand|wrist)$/i],
    ["leftUpperLeg", /(l|left)[_.\s:-]*(upperleg|upleg|thigh|upper_leg)$/i],
    ["rightUpperLeg", /(r|right)[_.\s:-]*(upperleg|upleg|thigh|upper_leg)$/i],
    ["leftLowerLeg", /(l|left)[_.\s:-]*(lowerleg|leg|shin|calf|lower_leg)$/i],
    ["rightLowerLeg", /(r|right)[_.\s:-]*(lowerleg|leg|shin|calf|lower_leg)$/i],
    ["leftFoot", /(l|left)[_.\s:-]*(foot|ankle)$/i],
    ["rightFoot", /(r|right)[_.\s:-]*(foot|ankle)$/i],
  ];
  for (let i = 0; i < nodes.length; i++) {
    const nm = nodes[i].name || "";
    for (const [key, rx] of rules) {
      if (map[key] === undefined && rx.test(nm)) map[key] = i;
    }
  }
  return map;
}


// Bloodshot Studio Asset Loader for 《凡人修仙傳 · 黃楓血禁》
// Zero-dependency static binary glTF 2.0 (.glb) parser + WebP PBR texture & sky panorama uploader.

function mat4Identity() {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const o = c * 4;
    const b0 = b[o], b1 = b[o + 1], b2 = b[o + 2], b3 = b[o + 3];
    out[o]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[o + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[o + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[o + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4FromNode(node) {
  if (node.matrix && node.matrix.length === 16) {
    return new Float32Array(node.matrix);
  }
  const t = node.translation || [0, 0, 0];
  const q = node.rotation || [0, 0, 0, 1];
  const s = node.scale || [1, 1, 1];
  const x = q[0], y = q[1], z = q[2], w = q[3];
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return new Float32Array([
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ]);
}

function readAccessor(json, binBuf, binByteOffset, accIdx) {
  const acc = json.accessors[accIdx];
  const bv = json.bufferViews[acc.bufferView];
  const compCounts = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const numComps = compCounts[acc.type] || 1;
  const compBytes = acc.componentType === 5126 ? 4 : acc.componentType === 5125 ? 4 : acc.componentType === 5123 ? 2 : 1;
  const stride = bv.byteStride || numComps * compBytes;
  const base = binByteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const dv = new DataView(binBuf);
  const count = acc.count;

  if (acc.componentType === 5126) {
    const out = new Float32Array(count * numComps);
    for (let i = 0; i < count; i++) {
      const p = base + i * stride;
      for (let k = 0; k < numComps; k++) out[i * numComps + k] = dv.getFloat32(p + k * 4, true);
    }
    return out;
  }
  const out = new Uint32Array(count * numComps);
  for (let i = 0; i < count; i++) {
    const p = base + i * stride;
    for (let k = 0; k < numComps; k++) {
      out[i * numComps + k] = acc.componentType === 5125
        ? dv.getUint32(p + k * 4, true)
        : acc.componentType === 5123
        ? dv.getUint16(p + k * 2, true)
        : dv.getUint8(p + k);
    }
  }
  return out;
}

// Convert linear glTF PBR reflectance to sRGB vertex color so XianxiaRenderer's pow(vColor, 2.2) stays accurate
function linToSrgb(c) {
  const x = Math.max(0, Math.min(1, c));
  return Math.pow(x, 1 / 2.2);
}

/**
 * Parses a binary glTF 2.0 (.glb) exported by bloodshot into XianxiaRenderer's
 * 12-float interleaved vertex layout: (px, py, pz, nx, ny, nz, r, g, b, mat, u, v).
 */
export function parseStaticGlbToRendererMesh(buf) {
  const dv = new DataView(buf);
  const magic = dv.getUint32(0, true);
  if (magic !== 0x46546c67) throw new Error("Not a valid GLB file");
  const jsonLen = dv.getUint32(12, true);
  const jsonText = new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen));
  const json = JSON.parse(jsonText);

  const binChunkOff = 20 + jsonLen;
  const binByteOffset = binChunkOff + 8;

  const nodes = json.nodes || [];
  const sceneIdx = json.scene ?? 0;
  const roots = (json.scenes && json.scenes[sceneIdx] && json.scenes[sceneIdx].nodes) || [];

  const draws = [];
  function visit(nodeIdx, parentMat) {
    const node = nodes[nodeIdx];
    if (!node) return;
    const worldMat = mat4Mul(parentMat, mat4FromNode(node));
    if (node.mesh !== undefined) draws.push({ meshIdx: node.mesh, mat: worldMat });
    if (node.children) {
      for (const ch of node.children) visit(ch, worldMat);
    }
  }
  const ident = mat4Identity();
  for (const r of roots) visit(r, ident);
  if (draws.length === 0 && nodes.length > 0) {
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i].mesh !== undefined) draws.push({ meshIdx: nodes[i].mesh, mat: mat4FromNode(nodes[i]) });
    }
  }

  let totalVerts = 0;
  let totalIdx = 0;
  const cachedPrims = [];

  for (const d of draws) {
    const mesh = json.meshes[d.meshIdx];
    if (!mesh) continue;
    for (const prim of mesh.primitives || []) {
      if (prim.attributes.POSITION === undefined) continue;
      const pos = readAccessor(json, buf, binByteOffset, prim.attributes.POSITION);
      const nrm = prim.attributes.NORMAL !== undefined
        ? readAccessor(json, buf, binByteOffset, prim.attributes.NORMAL)
        : null;
      const uv = prim.attributes.TEXCOORD_0 !== undefined
        ? readAccessor(json, buf, binByteOffset, prim.attributes.TEXCOORD_0)
        : null;
      const idx = prim.indices !== undefined
        ? readAccessor(json, buf, binByteOffset, prim.indices)
        : null;
      const vc = pos.length / 3;
      const ic = idx ? idx.length : vc;
      const matDef = (prim.material !== undefined && json.materials) ? json.materials[prim.material] : null;
      cachedPrims.push({ pos, nrm, uv, idx, vc, ic, mat: d.mat, matDef });
      totalVerts += vc;
      totalIdx += ic;
    }
  }

  const verts = new Float32Array(totalVerts * 12);
  const indices = new Uint32Array(totalIdx);
  let vOff = 0;
  let iOff = 0;

  for (const pr of cachedPrims) {
    const m = pr.mat;
    // Upper-left 3x3 inverse-transpose approximation (handles non-uniform scales accurately!)
    const sx2 = m[0] * m[0] + m[1] * m[1] + m[2] * m[2] || 1;
    const sy2 = m[4] * m[4] + m[5] * m[5] + m[6] * m[6] || 1;
    const sz2 = m[8] * m[8] + m[9] * m[9] + m[10] * m[10] || 1;
    const nm0 = m[0] / sx2, nm1 = m[1] / sx2, nm2 = m[2] / sx2;
    const nm4 = m[4] / sy2, nm5 = m[5] / sy2, nm6 = m[6] / sy2;
    const nm8 = m[8] / sz2, nm9 = m[9] / sz2, nm10 = m[10] / sz2;

    // Map glTF PBR Metallic-Roughness + Emissive + Clearcoat -> XianxiaRenderer (sRGB color, mat)
    const pbr = (pr.matDef && pr.matDef.pbrMetallicRoughness) || {};
    const bcf = pbr.baseColorFactor || [0.85, 0.85, 0.85, 1.0];
    const metallic = pbr.metallicFactor ?? 0.0;
    const rough = pbr.roughnessFactor ?? 0.5;
    const em = (pr.matDef && pr.matDef.emissiveFactor) || [0, 0, 0];
    const emMax = Math.max(em[0] || 0, em[1] || 0, em[2] || 0);
    const coat = pr.matDef?.extensions?.KHR_materials_clearcoat?.clearcoatFactor || 0;

    let cr = linToSrgb(bcf[0]);
    let cg = linToSrgb(bcf[1]);
    let cb = linToSrgb(bcf[2]);
    let matVal;
    if (emMax > 0.08) {
      // Luminous fuller / jade seal / stopper / elixir core -> feeds HDR Bloom cleanly!
      cr = linToSrgb(Math.min(1.0, bcf[0] * 0.5 + em[0] * 0.75));
      cg = linToSrgb(Math.min(1.0, bcf[1] * 0.5 + em[1] * 0.75));
      cb = linToSrgb(Math.min(1.0, bcf[2] * 0.5 + em[2] * 0.75));
      matVal = Math.min(0.98, 0.86 + Math.min(emMax, 1.0) * 0.12);
    } else if (metallic >= 0.45) {
      matVal = 0.62 + (1.0 - rough) * 0.14;
    } else if (coat >= 0.35) {
      matVal = 0.44 + (1.0 - rough) * 0.12;
    } else {
      matVal = Math.max(0.12, Math.min(0.42, 0.14 + (1.0 - rough) * 0.24));
    }

    for (let i = 0; i < pr.vc; i++) {
      const px = pr.pos[i * 3], py = pr.pos[i * 3 + 1], pz = pr.pos[i * 3 + 2];
      const wx = m[0] * px + m[4] * py + m[8]  * pz + m[12];
      const wy = m[1] * px + m[5] * py + m[9]  * pz + m[13];
      const wz = m[2] * px + m[6] * py + m[10] * pz + m[14];

      let nx = 0, ny = 1, nz = 0;
      if (pr.nrm) {
        const lnx = pr.nrm[i * 3], lny = pr.nrm[i * 3 + 1], lnz = pr.nrm[i * 3 + 2];
        nx = nm0 * lnx + nm4 * lny + nm8  * lnz;
        ny = nm1 * lnx + nm5 * lny + nm9  * lnz;
        nz = nm2 * lnx + nm6 * lny + nm10 * lnz;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
      }

      const o = (vOff + i) * 12;
      verts[o]     = wx;
      verts[o + 1] = wy;
      verts[o + 2] = wz;
      verts[o + 3] = nx;
      verts[o + 4] = ny;
      verts[o + 5] = nz;
      verts[o + 6] = cr;
      verts[o + 7] = cg;
      verts[o + 8] = cb;
      verts[o + 9] = matVal;
      verts[o + 10] = pr.uv ? pr.uv[i * 2] : 0;
      verts[o + 11] = pr.uv ? pr.uv[i * 2 + 1] : 0;
    }

    if (pr.idx) {
      for (let i = 0; i < pr.ic; i++) indices[iOff + i] = pr.idx[i] + vOff;
    } else {
      for (let i = 0; i < pr.ic; i++) indices[iOff + i] = i + vOff;
    }
    vOff += pr.vc;
    iOff += pr.ic;
  }

  return { verts, vCount: totalVerts, indices, iCount: totalIdx };
}

export function createSolidTex(gl, r, g, b, a = 255) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b, a]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return t;
}

async function loadImageIntoTex(gl, tex, url, opts = {}) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
  const blob = await resp.blob();
  const bmp = await createImageBitmap(blob);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
  if (opts.wrapClampT) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    if (aniso) {
      const maxA = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4;
      gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maxA));
    }
  }
  bmp.close();
}

export function mirrorRendererMeshX(parsed) {
  const srcV = parsed.verts;
  const verts = new Float32Array(srcV.length);
  for (let i = 0; i < srcV.length; i += 12) {
    verts[i]      = -srcV[i];
    verts[i + 1]  =  srcV[i + 1];
    verts[i + 2]  =  srcV[i + 2];
    verts[i + 3]  = -srcV[i + 3];
    verts[i + 4]  =  srcV[i + 4];
    verts[i + 5]  =  srcV[i + 5];
    verts[i + 6]  =  srcV[i + 6];
    verts[i + 7]  =  srcV[i + 7];
    verts[i + 8]  =  srcV[i + 8];
    verts[i + 9]  =  srcV[i + 9];
    verts[i + 10] =  srcV[i + 10];
    verts[i + 11] =  srcV[i + 11];
  }
  const srcI = parsed.indices;
  const indices = new Uint32Array(srcI.length);
  for (let i = 0; i < srcI.length; i += 3) {
    indices[i]     = srcI[i];
    indices[i + 1] = srcI[i + 2];
    indices[i + 2] = srcI[i + 1];
  }
  return { verts, vCount: parsed.vCount, indices, iCount: parsed.iCount };
}

/**
 * Asynchronously loads all bloodshot-baked studio assets:
 *  - 6 sculpted hero artifact GLBs -> uploaded straight into renderer.meshes[]
 *    (incl. canonical asymmetric 《凡人修仙傳》 風雷翅: Left Thunder Wing at 53 & Right Wind Wing at 54)
 *  - 7 seamless tileable WebP PBR surface maps (stone, silk, timber)
 *  - 4 physical equirectangular sky panoramas (dawn, noon, dusk, night)
 */
export async function loadBloodshotStudioAssets(gl, renderer, assetsRoot = "./assets") {
  const glbTargets = [
    [3,  `${assetsRoot}/models/flying_sword.glb`],
    [14, `${assetsRoot}/models/heaven_bottle.glb`],
    [49, `${assetsRoot}/models/spirit_chest.glb`],
    [52, `${assetsRoot}/models/xutian_cauldron.glb`],
    [53, `${assetsRoot}/models/wind_thunder_wing_left.glb`],
    [54, `${assetsRoot}/models/wind_thunder_wing_right.glb`],
  ];

  const tex = renderer.studioTex;
  const jobs = [
    ...glbTargets.map(async ([meshId, url]) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
      const parsed = parseStaticGlbToRendererMesh(await r.arrayBuffer());
      renderer.uploadMesh(meshId, parsed.verts, parsed.indices);
      return { meshId, tris: parsed.iCount / 3 };
    }),
    loadImageIntoTex(gl, tex.stoneAlbedo,  `${assetsRoot}/textures/stone_albedo.webp`),
    loadImageIntoTex(gl, tex.stoneNormal,  `${assetsRoot}/textures/stone_normal.webp`),
    loadImageIntoTex(gl, tex.stoneRough,   `${assetsRoot}/textures/stone_rough.webp`),
    loadImageIntoTex(gl, tex.timberAlbedo, `${assetsRoot}/textures/timber_albedo.webp`),
    loadImageIntoTex(gl, tex.timberNormal, `${assetsRoot}/textures/timber_normal.webp`),
    loadImageIntoTex(gl, tex.silkNormal,   `${assetsRoot}/textures/silk_normal.webp`),
    loadImageIntoTex(gl, tex.silkWeave,    `${assetsRoot}/textures/silk_weave.webp`),
    loadImageIntoTex(gl, tex.skyDawn,  `${assetsRoot}/skies/sky_dawn.webp`,  { wrapClampT: true }),
    loadImageIntoTex(gl, tex.skyNoon,  `${assetsRoot}/skies/sky_noon.webp`,  { wrapClampT: true }),
    loadImageIntoTex(gl, tex.skyDusk,  `${assetsRoot}/skies/sky_dusk.webp`,  { wrapClampT: true }),
    loadImageIntoTex(gl, tex.skyNight, `${assetsRoot}/skies/sky_night.webp`, { wrapClampT: true }),
  ];

  const results = await Promise.allSettled(jobs);
  const okSkies = results.slice(-4).every((r) => r.status === "fulfilled");
  const okPbr = results.slice(6, 13).every((r) => r.status === "fulfilled");
  renderer.hasStudioSkies = okSkies;
  renderer.hasStudioPbr = okPbr;
  return {
    glbsLoaded: results.slice(0, 6).filter((r) => r.status === "fulfilled").length,
    pbrLoaded: okPbr,
    skiesLoaded: okSkies,
  };
}

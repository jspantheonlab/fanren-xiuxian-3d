// Procedural High-Resolution Donghua / Stylized Xianxia Character Texture Suite
// Generates 1024x1024 painted faces (Han Li, Blood-Cult Sorcerer, Drowned-Bride Wraith),
// a 512x512 Genshin-style Face SDF shadow map, a 512x1024 alpha-cutout feathered hair card
// strand + anisotropic shift texture, and a 1024x1024 Song/Xianxia silk damask & gold brocade atlas.

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function uploadCanvasTex(gl, canvas, wrapS, wrapT, linearMips = true) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
  if (linearMips) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  if (aniso) {
    const maxA = Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4);
    gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxA);
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  return tex;
}

function hash1(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// ---- 1. Painted 1024x1024 Donghua Character Face Textures ----
// UV coordinate system matching src/mesh_human.blood:
//   u = 0.5 + x / 0.156    (eye centers at x = +/-0.0290m -> u = 0.5 +/- 0.186)
//   v = (y + 0.098) / 0.204 (chin y = -0.088 -> v = 0.049, eye-line y = -0.001 -> v = 0.475, crown y = +0.106 -> v = 1.0)
function paintFaceCanvas(kind) {
  const S = 1024;
  const c = makeCanvas(S, S);
  const g = c.getContext("2d");

  const uToX = (u) => u * S;
  const vToY = (v) => (1.0 - v) * S;

  // Rich, naturally warm skin tones (calibrated for linear ACES filmic grading — NEVER chalky white!)
  const pal = kind === 1
    ? {
        skin: "#ccb0a4", skinWarm: "#b89088", blush: "rgba(165, 58, 62, 0.24)",
        socket: "rgba(72, 34, 44, 0.42)", brow: "#160e12", lash: "#0b0608",
        irisTop: "#4e060a", irisMid: "#c81814", irisBot: "#ff7a28", limbal: "#220305",
        pupil: "#0e0204", sclera: "#e4d8d5", scleraShade: "#a28584",
        lipTop: "rgba(128, 48, 54, 0.72)", lipBot: "rgba(146, 66, 68, 0.56)", lipLine: "#521a22",
        eyeH: 0.94, eyeSlant: 1.38, pupilScale: 0.36,
      }
    : kind === 2
    ? {
        skin: "#d8e0e4", skinWarm: "#b8c6ce", blush: "rgba(196, 86, 108, 0.24)",
        socket: "rgba(62, 82, 100, 0.34)", brow: "#161c26", lash: "#0a0e16",
        irisTop: "#0a3640", irisMid: "#22969c", irisBot: "#8cfaf0", limbal: "#081c24",
        pupil: "#051016", sclera: "#ebf4f6", scleraShade: "#a8bec8",
        lipTop: "rgba(186, 36, 54, 0.86)", lipBot: "rgba(202, 54, 70, 0.74)", lipLine: "#761020",
        eyeH: 1.12, eyeSlant: 0.84, pupilScale: 0.42,
      }
    : {
        // Han Li (韓立 · 《凡人修仙傳》): noble warm ivory-peach male cultivator, sleek resolute obsidian-amber gaze
        skin: "#e6c0a4", skinWarm: "#d29d80", blush: "rgba(224, 128, 114, 0.13)",
        socket: "rgba(138, 92, 74, 0.18)", brow: "#141114", lash: "#0b080a",
        irisTop: "#0e0b0f", irisMid: "#2d201a", irisBot: "#8d6842", limbal: "#080608",
        pupil: "#040305", sclera: "#f5f0ea", scleraShade: "#c4b6ae",
        lipTop: "rgba(176, 98, 86, 0.64)", lipBot: "rgba(190, 118, 106, 0.48)", lipLine: "#7c3f36",
        eyeH: 0.90, eyeSlant: 1.18, pupilScale: 0.44,
      };

  // 1. Base skin tone (matches MAT_SKIN in src/mesh_creatures.blood identically!)
  g.fillStyle = pal.skin;
  g.fillRect(0, 0, S, S);

  const addRad = (u, v, rx, ry, col0, col1 = "rgba(0,0,0,0)") => {
    g.save();
    g.translate(uToX(u), vToY(v));
    g.scale(rx, ry);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, col0);
    gr.addColorStop(1, col1);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, 1, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };

  // Sculpted painterly facial planes (kills flat egg-look immediately!)
  // Soft luminous T-zone (forehead center, nose bridge, upper cheek apple, chin tip)
  addRad(0.50, 0.67, 210, 130, "rgba(255, 242, 228, 0.20)");
  addRad(0.50, 0.43, 155, 110, "rgba(255, 240, 224, 0.14)");
  addRad(0.50, 0.14, 92, 56, "rgba(255, 240, 226, 0.14)");
  // Subtle warm contour along temples & outer jaw for chiseled 3D framing
  addRad(0.11, 0.42, 130, 280, "rgba(128, 76, 58, 0.16)");
  addRad(0.89, 0.42, 130, 280, "rgba(128, 76, 58, 0.16)");
  // Soft jawline underside shadow
  addRad(0.50, 0.04, 300, 82, "rgba(116, 70, 56, 0.18)");
  // Feathered hairline shadow across upper forehead
  const hlGrad = g.createLinearGradient(0, vToY(0.96), 0, vToY(0.73));
  hlGrad.addColorStop(0, "rgba(24, 18, 24, 0.30)");
  hlGrad.addColorStop(1, "rgba(24, 18, 24, 0.0)");
  g.fillStyle = hlGrad;
  g.fillRect(0, 0, S, vToY(0.72));

  // Healthy warm blush across cheekbones, under-eye apple & nose tip
  addRad(0.28, 0.38, 126, 74, pal.blush);
  addRad(0.72, 0.38, 126, 74, pal.blush);
  addRad(0.50, 0.34, 52, 38, pal.blush);

  // Expressive sculpted eye-socket & brow-arch depth (山根 & 眉骨陰影)
  addRad(0.32, 0.515, 110, 56, pal.socket);
  addRad(0.68, 0.515, 110, 56, pal.socket);
  addRad(0.452, 0.468, 30, 62, pal.socket);
  addRad(0.548, 0.468, 30, 62, pal.socket);

  // 2. Refined Sculpted Donghua Nose (v = 0.335 .. 0.495)
  // Crisp side-of-nose subtle contour + glowing pearl nose-bridge line!
  addRad(0.50, 0.435, 14, 78, "rgba(255, 248, 238, 0.42)");
  addRad(0.50, 0.348, 18, 15, "rgba(255, 248, 240, 0.50)");
  // Delicate warm shadow triangle right beneath nose tip (gives instant 3D read from front!)
  g.save();
  g.fillStyle = kind === 1 ? "rgba(82, 42, 46, 0.42)" : "rgba(132, 78, 58, 0.36)";
  g.beginPath();
  g.moveTo(uToX(0.50), vToY(0.336));
  g.quadraticCurveTo(uToX(0.472), vToY(0.322), uToX(0.462), vToY(0.334));
  g.quadraticCurveTo(uToX(0.50), vToY(0.312), uToX(0.538), vToY(0.334));
  g.quadraticCurveTo(uToX(0.528), vToY(0.322), uToX(0.50), vToY(0.336));
  g.fill();
  g.restore();
  // Crisp calligraphic nostril accents
  g.fillStyle = kind === 1 ? "rgba(64, 28, 34, 0.58)" : "rgba(104, 56, 44, 0.52)";
  for (const sd of [-1, 1]) {
    g.save();
    g.translate(uToX(0.50 + sd * 0.024), vToY(0.329));
    g.rotate(sd * -0.32);
    g.beginPath();
    g.ellipse(0, 0, 12.5, 4.8, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // Subtle philtrum dimple
  addRad(0.50, 0.292, 12, 18, "rgba(128, 76, 58, 0.18)");

  // 3. Handsome Sculpted Donghua Lips (v = 0.242)
  const my = vToY(0.242);
  const mx = uToX(0.50);
  const mw = 66;
  g.save();
  // Upper lip sculpted Cupid's bow
  g.beginPath();
  g.moveTo(mx - mw, my + 2);
  g.bezierCurveTo(mx - mw * 0.54, my - 16, mx - mw * 0.22, my - 17, mx, my - 9);
  g.bezierCurveTo(mx + mw * 0.22, my - 17, mx + mw * 0.54, my - 16, mx + mw, my + 2);
  g.bezierCurveTo(mx + mw * 0.42, my + 5, mx - mw * 0.42, my + 5, mx - mw, my + 2);
  g.closePath();
  g.fillStyle = pal.lipTop;
  g.fill();

  // Lower lip natural fullness
  g.beginPath();
  g.moveTo(mx - mw * 0.88, my + 2);
  g.bezierCurveTo(mx - mw * 0.48, my + 28, mx + mw * 0.48, my + 28, mx + mw * 0.88, my + 2);
  g.closePath();
  const llGrad = g.createLinearGradient(0, my, 0, my + 28);
  llGrad.addColorStop(0, pal.lipBot);
  llGrad.addColorStop(1, "rgba(186, 108, 96, 0.0)");
  g.fillStyle = llGrad;
  g.fill();

  // Crisp calligraphic mouth parting line with subtle composed corners
  g.strokeStyle = pal.lipLine;
  g.lineWidth = 4.2;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(mx - mw * 0.98, my + 1.5);
  g.quadraticCurveTo(mx - mw * 0.46, my + 5.8, mx, my + 1.2);
  g.quadraticCurveTo(mx + mw * 0.46, my + 5.8, mx + mw * 0.98, my + 1.5);
  g.stroke();

  // Defined mouth corners, warm lip highlight & crisp under-lip chin shadow
  addRad(0.50 - 0.064, 0.240, 14, 8, "rgba(88, 38, 34, 0.36)");
  addRad(0.50 + 0.064, 0.240, 14, 8, "rgba(88, 38, 34, 0.36)");
  addRad(0.50, 0.226, 24, 6.5, "rgba(255, 244, 238, 0.44)");
  addRad(0.50, 0.194, 44, 15, "rgba(122, 68, 54, 0.34)");
  g.restore();

  // 4. Bold, Expressive Donghua / Honkai: Star Rail Phoenix-Almond Eyes (丹鳳劍目)!
  // Positioned at iconic golden face center: u = 0.5 +/- 0.186, v = 0.478!
  const drawEye = (sd) => {
    const cx = uToX(0.50 + sd * 0.184);
    const cy = vToY(0.478);
    const ew = 82; // ~164px wide bold expressive Donghua eye!
    const eh = 40 * pal.eyeH;
    const sl = 10.0 * pal.eyeSlant; // heroic upward outer phoenix sweep

    const ix = cx - sd * ew; // inner corner
    const iy = cy + 6;
    const ox = cx + sd * ew; // outer corner
    const oy = cy - sl;

    const eyePath = () => {
      g.beginPath();
      g.moveTo(ix, iy);
      g.bezierCurveTo(
        cx - sd * ew * 0.44, cy - eh * 1.12,
        cx + sd * ew * 0.46, cy - eh * 1.16 - sl * 0.32,
        ox, oy
      );
      g.bezierCurveTo(
        cx + sd * ew * 0.48, cy + eh * 0.68 - sl * 0.15,
        cx - sd * ew * 0.42, cy + eh * 0.72,
        ix, iy
      );
      g.closePath();
    };

    // Delicate inner eye corner warmth (淚阜)
    addRad(0.50 + sd * 0.108, 0.472, 22, 13, "rgba(198, 108, 98, 0.36)");

    // Fill sclera + rich multi-layer glowing iris inside clipped aperture
    g.save();
    eyePath();
    g.clip();

    const scGrad = g.createLinearGradient(0, cy - eh, 0, cy + eh);
    scGrad.addColorStop(0.0, pal.scleraShade);
    scGrad.addColorStop(0.42, pal.sclera);
    scGrad.addColorStop(1.0, pal.sclera);
    g.fillStyle = scGrad;
    g.fillRect(cx - ew - 14, cy - eh - 24, ew * 2 + 28, eh * 2 + 48);

    const sideGrad = g.createLinearGradient(ix, cy, ox, cy);
    sideGrad.addColorStop(0.0, "rgba(132, 92, 86, 0.38)");
    sideGrad.addColorStop(0.18, "rgba(132, 92, 86, 0.0)");
    sideGrad.addColorStop(0.84, "rgba(110, 84, 82, 0.0)");
    sideGrad.addColorStop(1.0, "rgba(110, 84, 82, 0.32)");
    g.fillStyle = sideGrad;
    g.fillRect(cx - ew - 14, cy - eh - 24, ew * 2 + 28, eh * 2 + 48);

    // Rich expressive Iris (~78px diameter, gently tucked under upper lid for calm resolute gaze!)
    const icx = cx - sd * 4.5;
    const icy = cy - 4.0;
    const ir = 39.0;

    g.beginPath();
    g.arc(icx, icy, ir, 0, Math.PI * 2);
    g.fillStyle = pal.limbal;
    g.fill();

    const irGrad = g.createLinearGradient(icx, icy - ir, icx, icy + ir);
    irGrad.addColorStop(0.0, pal.irisTop);
    irGrad.addColorStop(0.42, pal.irisMid);
    irGrad.addColorStop(0.84, pal.irisBot);
    irGrad.addColorStop(1.0, pal.irisMid);
    g.beginPath();
    g.arc(icx, icy, ir * 0.87, 0, Math.PI * 2);
    g.fillStyle = irGrad;
    g.fill();

    // Fine luminous radial iris fibers
    g.save();
    g.translate(icx, icy);
    g.strokeStyle = kind === 1 ? "rgba(255, 185, 95, 0.36)" : kind === 2 ? "rgba(180, 255, 250, 0.38)" : "rgba(224, 178, 122, 0.34)";
    g.lineWidth = 1.9;
    for (let k = 0; k < 32; k++) {
      const ang = (k / 32) * Math.PI * 2;
      const r0 = ir * (0.40 + hash1(k * 3.1) * 0.10);
      const r1 = ir * (0.82 + hash1(k * 7.7) * 0.07);
      g.beginPath();
      g.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
      g.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      g.stroke();
    }
    g.restore();

    // Iconic lower-crescent luminous bounce light inside iris (Genshin/Donghua signature!)
    const bounceG = g.createRadialGradient(icx, icy + ir * 0.44, 3, icx, icy + ir * 0.44, ir * 0.68);
    bounceG.addColorStop(0, kind === 1 ? "rgba(255, 210, 96, 0.85)" : kind === 2 ? "rgba(175, 255, 248, 0.88)" : "rgba(218, 176, 118, 0.72)");
    bounceG.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = bounceG;
    g.beginPath();
    g.arc(icx, icy, ir * 0.86, 0, Math.PI * 2);
    g.fill();

    // Crisp pupil
    g.beginPath();
    g.arc(icx, icy - 0.5, ir * pal.pupilScale, 0, Math.PI * 2);
    g.fillStyle = pal.pupil;
    g.fill();

    // Deep upper eyelid cast shadow across top 36% of eye
    const lidSh = g.createLinearGradient(0, cy - eh * 1.1, 0, cy + 7);
    lidSh.addColorStop(0.0, "rgba(10, 6, 12, 0.76)");
    lidSh.addColorStop(0.55, "rgba(16, 10, 20, 0.30)");
    lidSh.addColorStop(1.0, "rgba(16, 10, 20, 0.0)");
    g.fillStyle = lidSh;
    g.fillRect(cx - ew - 14, cy - eh - 24, ew * 2 + 28, eh * 1.65);

    // Dual sparkling anime/Donghua specular catchlights!
    g.fillStyle = "rgba(255, 255, 255, 0.98)";
    g.beginPath();
    g.ellipse(icx - 13.5, icy - 10.5, 9.2, 7.6, -0.35, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255, 250, 240, 0.86)";
    g.beginPath();
    g.arc(icx + 15.0, icy + 12.0, 4.2, 0, Math.PI * 2);
    g.fill();

    g.restore();

    // Bold, lush tapered ink-black upper eyelash line + winged outer phoenix flick!
    g.save();
    g.fillStyle = pal.lash;
    g.beginPath();
    g.moveTo(ix - sd * 6, iy + 2);
    g.bezierCurveTo(
      cx - sd * ew * 0.45, cy - eh * 1.44,
      cx + sd * ew * 0.52, cy - eh * 1.52 - sl * 0.36,
      ox + sd * 22, oy - 12
    );
    g.quadraticCurveTo(ox + sd * 8, oy + 3.5, ox - sd * 3, oy + 3.5);
    g.bezierCurveTo(
      cx + sd * ew * 0.44, cy - eh * 0.94 - sl * 0.25,
      cx - sd * ew * 0.40, cy - eh * 0.94,
      ix, iy + 3
    );
    g.closePath();
    g.fill();

    // Crisp outer lower-lash accent
    g.strokeStyle = "rgba(32, 20, 22, 0.68)";
    g.lineWidth = 3.6;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(cx + sd * ew * 0.08, cy + eh * 0.68);
    g.quadraticCurveTo(cx + sd * ew * 0.68, cy + eh * 0.48 - sl * 0.2, ox + sd * 3, oy + 2);
    g.stroke();

    // Clean defined double-eyelid crease (雙眼皮褶)
    g.strokeStyle = kind === 1 ? "rgba(68, 32, 36, 0.68)" : "rgba(104, 62, 48, 0.68)";
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(ix + sd * 8, iy - 16);
    g.bezierCurveTo(
      cx - sd * ew * 0.30, cy - eh * 1.64,
      cx + sd * ew * 0.50, cy - eh * 1.70 - sl * 0.36,
      ox + sd * 8, oy - 18
    );
    g.stroke();

    // Subtle warm sleeping-silkworm lower lid highlight (臥蠶)
    g.strokeStyle = "rgba(255, 244, 232, 0.34)";
    g.lineWidth = 5.5;
    g.beginPath();
    g.moveTo(cx - sd * ew * 0.38, cy + eh * 0.94);
    g.quadraticCurveTo(cx, cy + eh * 1.08, cx + sd * ew * 0.46, cy + eh * 0.82);
    g.stroke();

    // 5. Bold Heroic Sword-Brows (劍眉入鬢) at v = 0.588!
    const by0 = vToY(0.588);
    g.fillStyle = pal.brow;
    g.beginPath();
    if (kind === 2) {
      g.moveTo(cx - sd * 86, by0 + 12);
      g.quadraticCurveTo(cx + sd * 6, by0 - 22, cx + sd * 98, by0 + 2);
      g.quadraticCurveTo(cx + sd * 10, by0 - 6, cx - sd * 82, by0 + 24);
    } else {
      const lift = kind === 1 ? 34 : 24;
      g.moveTo(cx - sd * 92, by0 + 16);
      g.quadraticCurveTo(cx - sd * 8, by0 - 6, cx + sd * 104, by0 - lift);
      g.quadraticCurveTo(cx + sd * 42, by0 - lift * 0.14 + 8, cx - sd * 84, by0 + 32);
    }
    g.closePath();
    g.globalAlpha = 0.90;
    g.fill();
    g.globalAlpha = 1.0;

    // Fine calligraphic brow hairs
    g.strokeStyle = pal.brow;
    g.lineWidth = 2.0;
    g.globalAlpha = 0.52;
    for (let k = 0; k < 12; k++) {
      const f = k / 11;
      const bx = cx - sd * (86 - f * 158);
      const by = by0 + 22 - f * (kind === 2 ? 14 : 34);
      g.beginPath();
      g.moveTo(bx, by + 6);
      g.lineTo(bx + sd * 18, by - 6);
      g.stroke();
    }
    g.globalAlpha = 1.0;
    g.restore();
  };

  drawEye(-1);
  drawEye(1);

  // 6. Archetype special facial markings
  if (kind === 1) {
    g.save();
    g.strokeStyle = "#a8141c";
    g.lineWidth = 6.5;
    g.lineCap = "round";
    for (const sd of [-1, 1]) {
      const sx = uToX(0.50 + sd * 0.195);
      const sy = vToY(0.415);
      g.beginPath();
      g.moveTo(sx, sy);
      g.bezierCurveTo(sx + sd * 16, sy + 46, sx + sd * 30, sy + 88, sx + sd * 8, sy + 136);
      g.stroke();
      g.lineWidth = 3.8;
      g.beginPath();
      g.moveTo(sx + sd * 20, sy + 52);
      g.lineTo(sx + sd * 48, sy + 76);
      g.stroke();
      g.lineWidth = 6.5;
    }
    g.fillStyle = "#e8281c";
    const fx = uToX(0.50), fy = vToY(0.65);
    g.beginPath();
    g.moveTo(fx, fy - 38);
    g.quadraticCurveTo(fx + 20, fy - 4, fx, fy + 28);
    g.quadraticCurveTo(fx - 20, fy - 4, fx, fy - 38);
    g.fill();
    g.restore();
  } else if (kind === 2) {
    g.save();
    const fx = uToX(0.50), fy = vToY(0.625);
    g.fillStyle = "#c82236";
    for (const ang of [0, -0.58, 0.58]) {
      g.save();
      g.translate(fx, fy);
      g.rotate(ang);
      g.beginPath();
      g.moveTo(0, -28);
      g.quadraticCurveTo(10, -7, 0, 12);
      g.quadraticCurveTo(-10, -7, 0, -28);
      g.fill();
      g.restore();
    }
    g.fillStyle = "#ffd68a";
    g.beginPath();
    g.arc(fx, fy + 2, 4.8, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Encode eye-gloss wetness mask & lip satin mask cleanly into Alpha channel
  const img = g.getImageData(0, 0, S, S);
  const d = img.data;
  for (let py = 0; py < S; py++) {
    const v = 1.0 - py / S;
    for (let px = 0; px < S; px++) {
      const u = px / S;
      let gloss = 40;
      for (const sd of [-1, 1]) {
        const dx = (u - (0.50 + sd * 0.184)) / 0.078;
        const dy = (v - 0.478) / (0.038 * pal.eyeH);
        if (dx * dx + dy * dy < 1.0) gloss = 255;
      }
      const ldx = (u - 0.50) / 0.062;
      const ldy = (v - 0.242) / 0.022;
      if (ldx * ldx + ldy * ldy < 1.0) gloss = Math.max(gloss, 165);
      d[(py * S + px) * 4 + 3] = gloss;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// ---- 2. Genshin-Style 512x512 Face SDF Shadow Threshold Map ----
function paintFaceSdfCanvas() {
  const S = 512;
  const c = makeCanvas(S, S);
  const g = c.getContext("2d");
  const img = g.createImageData(S, S);
  const d = img.data;

  const smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const gauss = (dx, dy, sx, sy) => Math.exp(-((dx * dx) / (sx * sx) + (dy * dy) / (sy * sy)));

  for (let py = 0; py < S; py++) {
    const v = 1.0 - py / S;
    for (let px = 0; px < S; px++) {
      const u = px / S;
      let thr = 0.06 + 0.86 * smooth(0.08, 0.92, u);

      // Iconic crisp anime nose-bridge shadow carve (v = 0.32 .. 0.56)
      const noseBand = smooth(0.30, 0.36, v) * (1.0 - smooth(0.52, 0.60, v));
      const noseStep = (smooth(0.475, 0.520, u) - 0.5) * 0.26 * noseBand;
      thr += noseStep;

      // Rembrandt lit cheek triangle on shadow side
      thr += gauss(u - 0.34, v - 0.39, 0.12, 0.085) * 0.16;
      // Cleanly sculpted forehead & chin highlights
      thr += gauss(u - 0.53, v - 0.70, 0.22, 0.13) * 0.10;
      // Crisp shadow tuck right beneath nose tip, lower lip & chin underside
      thr -= gauss(u - 0.49, v - 0.32, 0.048, 0.022) * 0.16;
      thr -= gauss(u - 0.49, v - 0.195, 0.058, 0.022) * 0.14;
      thr -= (1.0 - smooth(0.05, 0.16, v)) * 0.18;
      // Soft brow-arch overhang shadow on shadow side
      thr -= gauss(u - 0.32, v - 0.53, 0.10, 0.036) * 0.12;

      const val = Math.round(Math.max(0, Math.min(1, thr)) * 255);
      const o = (py * S + px) * 4;
      d[o] = val;
      d[o + 1] = val;
      d[o + 2] = val;
      d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// ---- 3. 512x1024 Painted Alpha-Cutout Multi-Wisp Hair Card Texture ----
function paintHairCardCanvas() {
  const W = 512, H = 1024;
  const c = makeCanvas(W, H);
  const g = c.getContext("2d");
  const img = g.createImageData(W, H);
  const d = img.data;

  // Sleek tapered multi-wisp silk hair lock: central sculpted spear point + staggered delicate feather wisps!
  const wisps = [
    { c: 0.18, hw: 0.17, tip: 0.34, shift: 0.32 },
    { c: 0.35, hw: 0.20, tip: 0.16, shift: 0.66 },
    { c: 0.50, hw: 0.24, tip: 0.01, shift: 0.46 },
    { c: 0.65, hw: 0.20, tip: 0.18, shift: 0.70 },
    { c: 0.82, hw: 0.17, tip: 0.36, shift: 0.28 },
  ];

  const smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  for (let py = 0; py < H; py++) {
    const v = 1.0 - py / (H - 1);
    for (let px = 0; px < W; px++) {
      const u = px / (W - 1);

      // Solid seamless root top band (v > 0.54) tapering gracefully into pointed feathered tips below!
      let maxA = smooth(0.48, 0.74, v);
      let shiftVal = 0.5;

      for (let i = 0; i < wisps.length; i++) {
        const w = wisps[i];
        if (v < w.tip) continue;
        const wt = Math.min(1.0, (v - w.tip) / Math.max(0.01, 0.78 - w.tip));
        const sway = Math.sin(v * 6.5 + i * 1.7) * 0.014 * (1.0 - wt);
        // Smooth pointed taper toward each feather tip (eliminates blunt comb-tooth cuts!)
        const halfW = w.hw * Math.pow(wt, 0.88);
        const dist = Math.abs(u - (w.c + sway));
        const a = 1.0 - smooth(halfW * 0.52, halfW, dist);
        if (a > maxA) {
          maxA = a;
          shiftVal = w.shift;
        }
      }

      // Rich high-contrast silk strand fibers
      const f1 = Math.sin(u * Math.PI * 36.0 + Math.sin(v * 5.0) * 1.4) * 0.5 + 0.5;
      const f2 = Math.sin(u * Math.PI * 78.0 + 1.7 + Math.cos(v * 8.0) * 0.9) * 0.5 + 0.5;
      const f3 = Math.sin(u * Math.PI * 10.0 + 0.4) * 0.5 + 0.5;
      const strandLum = 0.36 + 0.36 * f1 + 0.18 * f2 + 0.10 * f3;
      const anisoShift = Math.max(0, Math.min(1, shiftVal * 0.55 + f3 * 0.30 + f1 * 0.15));
      const ao = 0.62 + 0.38 * smooth(0.0, 0.40, 1.0 - v) * (0.80 + 0.20 * smooth(0.0, 0.25, v));

      const o = (py * W + px) * 4;
      d[o] = Math.round(Math.max(0, Math.min(1, strandLum)) * 255);
      d[o + 1] = Math.round(anisoShift * 255);
      d[o + 2] = Math.round(Math.max(0, Math.min(1, ao)) * 255);
      d[o + 3] = Math.round(Math.max(0, Math.min(1, maxA)) * 255);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// ---- 4. 1024x1024 Xianxia Silk Damask & Crisp Antique-Gold Cloud Embroidery Atlas ----
function paintBrocadeCanvas() {
  const S = 1024;
  const c = makeCanvas(S, S);
  const g = c.getContext("2d");

  g.fillStyle = "rgb(142, 128, 0)";
  g.fillRect(0, 0, S, S);

  g.strokeStyle = "rgba(195, 165, 0, 0.14)";
  g.lineWidth = 1.5;
  for (let i = -S; i < S * 2; i += 8) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke();
  }
  g.strokeStyle = "rgba(92, 96, 0, 0.12)";
  for (let i = 0; i < S; i += 10) {
    g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke();
  }

  g.save();
  g.strokeStyle = "rgba(225, 190, 0, 0.30)";
  g.lineWidth = 4.0;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = (col + (row % 2) * 0.5) * 256;
      const cy = 92 + row * 176;
      g.beginPath(); g.arc(cx, cy, 48, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(cx, cy, 34, 0.3, Math.PI * 1.75); g.stroke();
      for (let p = 0; p < 4; p++) {
        const a = p * Math.PI * 0.5 + Math.PI * 0.25;
        g.beginPath();
        g.arc(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58, 16, a - 1.2, a + 1.8);
        g.stroke();
      }
    }
  }
  g.restore();

  const borderTop = 740;
  g.fillStyle = "rgb(86, 110, 0)";
  g.fillRect(0, borderTop, S, S - borderTop);

  const goldStroke = (lw) => {
    g.strokeStyle = "rgb(255, 225, 255)";
    g.lineWidth = lw;
    g.lineCap = "round";
    g.lineJoin = "round";
  };

  goldStroke(7);
  g.beginPath(); g.moveTo(0, borderTop + 12); g.lineTo(S, borderTop + 12); g.stroke();
  goldStroke(3.5);
  g.beginPath(); g.moveTo(0, borderTop + 26); g.lineTo(S, borderTop + 26); g.stroke();

  goldStroke(5.5);
  const step = 64;
  for (let x = 0; x < S; x += step) {
    const y0 = borderTop + 38;
    const h = 44;
    g.beginPath();
    g.moveTo(x, y0 + h);
    g.lineTo(x + 8, y0 + h);
    g.lineTo(x + 8, y0);
    g.lineTo(x + step - 8, y0);
    g.lineTo(x + step - 8, y0 + h - 10);
    g.lineTo(x + 22, y0 + h - 10);
    g.lineTo(x + 22, y0 + 14);
    g.lineTo(x + step - 22, y0 + 14);
    g.lineTo(x + step - 22, y0 + h - 22);
    g.lineTo(x + 34, y0 + h - 22);
    g.stroke();
  }

  goldStroke(4);
  g.beginPath(); g.moveTo(0, borderTop + 96); g.lineTo(S, borderTop + 96); g.stroke();

  goldStroke(6.5);
  const waveStep = 128;
  for (let x = -waveStep; x <= S + waveStep; x += waveStep) {
    const wy = borderTop + 168;
    g.beginPath();
    g.moveTo(x, wy + 22);
    g.bezierCurveTo(x + 32, wy - 44, x + 78, wy - 44, x + 96, wy + 4);
    g.bezierCurveTo(x + 108, wy + 34, x + 76, wy + 44, x + 64, wy + 20);
    g.bezierCurveTo(x + 56, wy + 4, x + 74, wy - 8, x + 84, wy + 6);
    g.stroke();

    goldStroke(3.8);
    g.beginPath();
    g.moveTo(x + 14, wy + 32);
    g.bezierCurveTo(x + 38, wy - 18, x + 68, wy - 18, x + 80, wy + 12);
    g.stroke();

    g.fillStyle = "rgb(255, 235, 255)";
    g.beginPath();
    g.moveTo(x + 114, wy - 28);
    g.lineTo(x + 122, wy - 20);
    g.lineTo(x + 114, wy - 12);
    g.lineTo(x + 106, wy - 20);
    g.closePath();
    g.fill();
    goldStroke(6.5);
  }

  goldStroke(4);
  g.beginPath(); g.moveTo(0, S - 36); g.lineTo(S, S - 36); g.stroke();
  goldStroke(9);
  g.beginPath(); g.moveTo(0, S - 14); g.lineTo(S, S - 14); g.stroke();

  return c;
}

export function createDonghuaTextures(gl) {
  const faceCanvases = [paintFaceCanvas(0), paintFaceCanvas(1), paintFaceCanvas(2)];
  const sdfCanvas = paintFaceSdfCanvas();
  const hairCanvas = paintHairCardCanvas();
  const brocadeCanvas = paintBrocadeCanvas();

  return {
    faces: faceCanvases.map((c) => uploadCanvasTex(gl, c, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, true)),
    faceSdf: uploadCanvasTex(gl, sdfCanvas, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, false),
    hair: uploadCanvasTex(gl, hairCanvas, gl.REPEAT, gl.CLAMP_TO_EDGE, true),
    brocade: uploadCanvasTex(gl, brocadeCanvas, gl.REPEAT, gl.CLAMP_TO_EDGE, true),
  };
}

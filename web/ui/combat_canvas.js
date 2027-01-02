// 3D->2D Combat Overlay Canvas Renderer (Floating Damage Popups, Overhead HP/Posture Bars, Lock-On Reticle & Telegraphs)

import { t } from "../i18n.js";
import { REALMS, MAT_NAMES, ENEMY_SHORT_NAMES } from "./locale_helpers.js";

export function projectToScreen(vp, x, y, z, w, h) {
  const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
  const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
  const cz = vp[2] * x + vp[6] * y + vp[10] * z + vp[14];
  const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  if (cw <= 0.15) return null;
  const invW = 1 / cw;
  const nz = cz * invW;
  if (nz < -1.05 || nz > 1.02) return null;
  return {
    sx: (cx * invW * 0.5 + 0.5) * w,
    sy: (0.5 - cy * invW * 0.5) * h,
    depth: cw,
  };
}

export class CombatOverlayRenderer {
  constructor(canvas, settingsManager = null) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.settings = settingsManager;
    this.popups = [];
    this.cw = 0;
    this.ch = 0;
  }

  pushEvent(kind, val, x, y, z, aux) {
    const v = Math.max(1, Math.round(val));
    let text = `-${v}`;
    let color = "#eefaf4";
    let stroke = "rgba(8, 16, 22, 0.92)";
    let size = 16;
    let life = 0.88;
    let rise = 1.45;
    let big = false;
    if (kind === 2) {
      text = t("vfx.crit", { v }); color = "#ffd954"; stroke = "rgba(92, 24, 10, 0.96)"; size = 23; life = 1.12; rise = 1.95; big = true;
    } else if (kind === 3) {
      text = t("vfx.frost", { v }); color = "#6ef0ff"; stroke = "rgba(8, 34, 52, 0.95)"; size = 19; life = 1.05; rise = 1.7; big = true;
    } else if (kind === 4) {
      text = t("vfx.chain", { v }); color = "#e8b4ff"; stroke = "rgba(42, 14, 66, 0.95)"; size = 18; life = 1.0; rise = 1.7;
    } else if (kind === 5) {
      text = t("vfx.hp", { v }); color = "#54f5a8"; size = 17; life = 1.0; rise = 1.6;
    } else if (kind === 6) {
      text = aux === 1 ? t("vfx.xp", { v }) : t("vfx.qi", { v }); color = "#7de6ff"; size = 17; life = 1.0; rise = 1.6;
    } else if (kind === 7) {
      text = t("vfx.dodgeCounter", { v }); color = "#ffe47a"; stroke = "rgba(88, 32, 8, 0.96)"; size = 24; life = 1.35; rise = 2.1; big = true;
    } else if (kind === 8) {
      text = t("vfx.stones", { v }); color = "#f6d274"; size = 15; life = 1.1; rise = 1.5;
    } else if (kind === 9) {
      text = `-${v}`; color = "#ff5a64"; stroke = "rgba(46, 6, 12, 0.96)"; size = 19; life = 0.95; rise = 1.55;
    } else if (kind === 10) {
      text = t("vfx.phase2"); color = "#ff8a4c"; stroke = "rgba(74, 8, 14, 0.96)"; size = 26; life = 1.55; rise = 2.2; big = true;
    } else if (kind === 11) {
      text = t("vfx.silverMoon", { v }); color = "#b8f0ff"; stroke = "rgba(18, 34, 62, 0.96)"; size = 18; life = 0.98; rise = 1.75;
    } else if (kind === 12) {
      text = t("vfx.parry", { v }); color = "#ffe678"; stroke = "rgba(68, 28, 6, 0.98)"; size = 26; life = 1.38; rise = 2.15; big = true;
    } else if (kind === 13) {
      text = t("vfx.stagger"); color = "#ffbe48"; stroke = "rgba(86, 18, 8, 0.98)"; size = 25; life = 1.50; rise = 2.0; big = true;
    } else if (kind === 14) {
      text = t("vfx.execute", { v }); color = "#ff684a"; stroke = "rgba(62, 4, 8, 0.98)"; size = 30; life = 1.65; rise = 2.35; big = true;
    } else if (kind === 15) {
      text = t("vfx.heavy", { v }); color = "#74ffda"; stroke = "rgba(10, 38, 36, 0.98)"; size = 24; life = 1.25; rise = 1.95; big = true;
    } else if (kind === 16) {
      const rInfo = REALMS[Math.min(REALMS.length - 1, Math.max(0, Math.round(val)))];
      text = aux === 1 ? t("vfx.realmMax") : t("vfx.realmUp", { realm: rInfo.zh });
      color = "#ffea78"; stroke = "rgba(84, 24, 6, 0.98)"; size = 28; life = 1.85; rise = 2.15; big = true;
    } else if (kind === 17) {
      text = t("vfx.beetle", { v }); color = "#ffd95e"; stroke = "rgba(68, 38, 4, 0.95)"; size = 18; life = 0.95; rise = 1.65;
    } else if (kind === 18) {
      text = t("vfx.cauldron", { v }); color = "#ffe170"; stroke = "rgba(74, 26, 6, 0.98)"; size = 25; life = 1.35; rise = 2.05; big = true;
    } else if (kind === 19) {
      text = aux > 0 ? t("vfx.magnetReflect", { n: aux }) : t("vfx.magnetPulse", { v });
      color = "#70e8ff"; stroke = "rgba(8, 36, 56, 0.98)"; size = 23; life = 1.25; rise = 1.95; big = true;
    } else if (kind === 20) {
      const mName = MAT_NAMES[Math.min(2, Math.max(0, aux))] || t("mat.fallback");
      text = `⛏ +${v} ${mName}`; color = aux === 2 ? "#ff9ef2" : (aux === 1 ? "#78ffbe" : "#ffd278");
      stroke = "rgba(28, 18, 42, 0.95)"; size = 19; life = 1.35; rise = 1.75;
    } else if (kind === 21) {
      text = t("vfx.quhunGuard"); color = "#f6cb70";
      stroke = "rgba(56, 30, 6, 0.98)"; size = 23; life = 1.45; rise = 2.05; big = true;
    } else if (kind === 22) {
      text = t("vfx.ambush", { v }); color = "#7cf7be";
      stroke = "rgba(10, 42, 28, 0.98)"; size = 22; life = 1.25; rise = 1.95; big = true;
    }
    this.popups.push({
      text, color, stroke, size, big,
      x: x + (Math.random() - 0.5) * 0.75,
      y,
      z: z + (Math.random() - 0.5) * 0.75,
      vx: (Math.random() - 0.5) * 0.85,
      vy: rise,
      vz: (Math.random() - 0.5) * 0.85,
      age: 0,
      life,
    });
    if (this.popups.length > 48) this.popups.splice(0, this.popups.length - 48);
  }

  render(header, hud, enemiesArr, enemyCount, eventsArr, eventCount, dt, lmbChargeFrac = 0, storyCtx = null) {
    if (!this.canvas || !this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pw = Math.floor(w * dpr);
    const ph = Math.floor(h * dpr);
    if (this.cw !== pw || this.ch !== ph) {
      this.cw = pw;
      this.ch = ph;
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (storyCtx?.photoMode) return;

    const acc = this.settings?.get("accessibility") || {};
    const showDmg = acc.showDamageNumbers !== false;
    const hcTele = Boolean(acc.highContrastTelegraph);
    const showBeacon = acc.showObjectiveBeacon !== false;

    for (let i = 0; i < eventCount; i++) {
      const o = i * 6;
      if (showDmg) {
        this.pushEvent(Math.round(eventsArr[o]), eventsArr[o + 1], eventsArr[o + 2], eventsArr[o + 3], eventsArr[o + 4], Math.round(eventsArr[o + 5]));
      }
    }

    const state = Math.round(hud[0]);
    if (state === 0) return;

    // 1. Perfect-Dodge Golden Edge Pulse Vignette
    const pdFlash = hud[175] || 0;
    if (pdFlash > 0.02) {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      grad.addColorStop(0, "rgba(255, 220, 110, 0)");
      grad.addColorStop(1, `rgba(255, 212, 92, ${(pdFlash * 0.34).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    const nowSec = header[51] || 0;
    const curZone = Math.round(hud[150] || 0);
    const sqDone = storyCtx?.chronicle?.sideQuests || {};
    const ngStage = Math.round(hud[184] || 0);

    // 1b. Living 3D NPC Overhead Nameplates & Pulsing Quest Markers across All Realms!
    let npcs = null;
    if (curZone === 0) {
      npcs = [
        { name: t("vfx.npcNangong"), x: 5.4, y: 4.45, z: -3.8, col: "#ffc8dc", quest: ngStage < 3 },
        { name: t("vfx.npcElder"), x: -5.4, y: 7.15, z: -22.2, col: "#ffe494", quest: false },
        { name: t("vfx.npcQuhun"), x: 17.5, y: 5.35, z: 53.0, col: "#e8c488", quest: !sqDone.sq_quhun },
        { name: t("vfx.npcLifeiyu"), x: 22.5, y: 5.55, z: 57.5, col: "#ffb878", quest: !sqDone.sq_lifeiyu },
      ];
    } else if (curZone === 5) {
      npcs = [
        { name: t("vfx.npcZiling"), x: 8.5, y: 6.45, z: -5.5, col: "#e2abff", quest: !sqDone.sq_ziling },
        { name: t("vfx.npcYuanyao"), x: 54.0, y: 5.45, z: 10.0, col: "#7df5ea", quest: !sqDone.sq_yuanyao },
        { name: t("vfx.npcJiyin"), x: -52.0, y: 5.75, z: -4.0, col: "#74f5a8", quest: !sqDone.sq_jiyin },
        { name: t("vfx.npcQuhun"), x: -8.0, y: 5.25, z: 52.0, col: "#e8c488", quest: !sqDone.sq_quhun },
      ];
    } else if (curZone === 1 && (hud[210] || 0) < 0.5) {
      npcs = [
        { name: t("vfx.npcJiyin"), x: -10.5, y: 5.15, z: 31.0, col: "#74f5a8", quest: !sqDone.sq_jiyin },
      ];
    }
    const renderedNpcBoxes = [];
    if (npcs) {
      ctx.font = "700 12px 'Noto Serif TC', 'PingFang TC', serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const npc of npcs) {
        const pt = projectToScreen(header, npc.x, npc.y, npc.z, w, h);
        if (!pt || pt.depth > 46) continue;
        const tw = ctx.measureText(npc.name).width;
        const pw0 = tw + 16;
        const ph0 = 20;
        renderedNpcBoxes.push({ sx: pt.sx, sy: pt.sy, hw: pw0 * 0.5, hasQuest: Boolean(npc.quest) });
        const fade = pt.depth > 34 ? Math.max(0.25, 1 - (pt.depth - 34) / 14) : 1;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = "rgba(8, 15, 22, 0.72)";
        ctx.strokeStyle = npc.col;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.roundRect(pt.sx - pw0 * 0.5, pt.sy - ph0 * 0.5, pw0, ph0, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = npc.col;
        ctx.fillText(npc.name, pt.sx, pt.sy + 0.5);
        if (npc.quest) {
          const bob = Math.sin(nowSec * 4.5) * 3.0;
          ctx.font = "900 14px 'Noto Serif TC', serif";
          ctx.fillStyle = "#ffe272";
          ctx.shadowColor = "rgba(255, 210, 74, 0.9)";
          ctx.shadowBlur = 8;
          ctx.fillText("✦", pt.sx, pt.sy - 19 + bob);
          ctx.font = "700 12px 'Noto Serif TC', 'PingFang TC', serif";
        }
        ctx.restore();
      }
    }

    // 1b-2. Toggleable 3D Objective Distance Beacon (◈ 48m) guiding Han Li to the active story waypoint!
    const wp = storyCtx?.objective?.waypoint;
    if (showBeacon && wp && (wp.zone === undefined || wp.zone === curZone) && (hud[210] || 0) < 0.5) {
      const px = hud[33] || 0, py = hud[241] || 2.4, pz = hud[34] || 0;
      const distM = Math.round(Math.hypot(wp.x - px, wp.z - pz));
      if (distM >= 6) {
        const wy = py + 2.8;
        const cx = header[0] * wp.x + header[4] * wy + header[8] * wp.z + header[12];
        const cy = header[1] * wp.x + header[5] * wy + header[9] * wp.z + header[13];
        const cw = header[3] * wp.x + header[7] * wy + header[11] * wp.z + header[15];
        const padX = Math.max(54, w * 0.06);
        const padTop = 76;
        const padBot = Math.min(148, h * 0.24);
        let bx, by, clamped = false;
        if (cw > 0.15) {
          bx = (cx / cw * 0.5 + 0.5) * w;
          by = (0.5 - cy / cw * 0.5) * h;
        } else {
          // Waypoint is behind camera: mirror to screen edge pointing player to turn around
          const dx = cx / Math.max(0.01, Math.abs(cw));
          bx = dx >= 0 ? padX : (w - padX);
          by = h * 0.52;
          clamped = true;
        }
        if (bx < padX || bx > w - padX || by < padTop || by > h - padBot) {
          clamped = true;
          bx = Math.max(padX, Math.min(w - padX, bx));
          by = Math.max(padTop, Math.min(h - padBot, by));
        }
        // Prevent overlap with any rendered 3D NPC nameplate + quest star right underneath
        if (!clamped && renderedNpcBoxes.length > 0) {
          for (const box of renderedNpcBoxes) {
            if (Math.abs(bx - box.sx) < box.hw + 42 && Math.abs(by - box.sy) < 48) {
              const lift = box.hasQuest ? 58 : 44;
              by = Math.max(padTop, Math.min(by, box.sy - lift));
            }
          }
        }
        const label = `${wp.label ? `${wp.label} · ` : ""}${distM}m`;
        const pulse = 0.86 + 0.14 * Math.sin(nowSec * 5.0);
        ctx.save();
        ctx.translate(bx, by);
        ctx.globalAlpha = clamped ? 0.82 : 0.96;
        // Luminous jade-gold diamond marker
        ctx.fillStyle = "rgba(10, 22, 28, 0.82)";
        ctx.strokeStyle = "#f2cf78";
        ctx.lineWidth = 1.6;
        ctx.shadowColor = "rgba(92, 240, 198, 0.72)";
        ctx.shadowBlur = 9;
        ctx.beginPath();
        ctx.moveTo(0, -10 * pulse);
        ctx.lineTo(10 * pulse, 0);
        ctx.lineTo(0, 10 * pulse);
        ctx.lineTo(-10 * pulse, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#5cf0c6";
        ctx.beginPath();
        ctx.arc(0, 0, 3.0, 0, Math.PI * 2);
        ctx.fill();
        // Distance pill underneath
        ctx.shadowBlur = 0;
        ctx.font = "700 11px ui-sans-serif, system-ui, 'Noto Serif TC', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const lw = ctx.measureText(label).width + 14;
        ctx.fillStyle = "rgba(8, 16, 24, 0.78)";
        ctx.strokeStyle = "rgba(242, 207, 120, 0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-lw * 0.5, 13, lw, 17, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f7e3a6";
        ctx.fillText(label, 0, 22);
        ctx.restore();
      }
    }

    // 1c. Charged Heavy Sword Cleave Arc
    if (lmbChargeFrac > 0.04) {
      const cx0 = w * 0.5, cy0 = h * 0.5, r0 = 24;
      ctx.save();
      ctx.strokeStyle = "rgba(12, 22, 28, 0.58)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx0, cy0, r0, 0, Math.PI * 2); ctx.stroke();
      const ready = lmbChargeFrac >= 0.99;
      ctx.strokeStyle = ready ? "#ffd95c" : "#62f2c8";
      ctx.lineWidth = ready ? 4.2 : 3.2;
      ctx.shadowColor = ready ? "rgba(255, 217, 92, 0.9)" : "rgba(98, 242, 200, 0.7)";
      ctx.shadowBlur = ready ? 12 : 6;
      ctx.beginPath();
      ctx.arc(cx0, cy0, r0, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.min(1, lmbChargeFrac));
      ctx.stroke();
      if (ready) {
        ctx.font = "800 12px 'Noto Serif TC', serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffe684";
        ctx.fillText(t("vfx.chargeRelease"), cx0, cy0 + r0 + 16);
      }
      ctx.restore();
    }

    // 2. Overhead Enemy HP/Posture Bars, Lock-On Reticle, Gold/Crimson Telegraphs & Execution Seal
    for (let i = 0; i < enemyCount; i++) {
      const o = i * 10;
      const ek = Math.round(enemiesArr[o + 1]);
      const ex = enemiesArr[o + 2], eyTop = enemiesArr[o + 3], ez = enemiesArr[o + 4];
      const hp = Math.max(0, enemiesArr[o + 5]);
      const maxHp = Math.max(1, enemiesArr[o + 6]);
      const flags = Math.round(enemiesArr[o + 7]);
      const posRatio = Math.max(0, Math.min(1, enemiesArr[o + 8] || 0));
      const staggerSec = enemiesArr[o + 9] || 0;
      const isAimed = (flags & 1) !== 0;
      const isFrosted = (flags & 2) !== 0;
      const isDamaged = (flags & 8) !== 0;
      const isLocked = (flags & 16) !== 0;
      const isParryable = (flags & 32) !== 0;
      const isUnblockable = (flags & 64) !== 0;
      const isStaggered = (flags & 128) !== 0 || staggerSec > 0.05;
      const isBoss = ek >= 4;

      const centerY = eyTop - (isBoss ? 1.7 : 1.15);
      const pc = (isLocked || isAimed || isStaggered || isParryable || isUnblockable)
        ? projectToScreen(header, ex, centerY, ez, w, h)
        : null;

      if (pc && pc.depth < 52) {
        if (isLocked) {
          const pulse = 1 + Math.sin(nowSec * 8.0) * 0.08;
          const r = Math.max(19, Math.min(34, 320 / Math.max(6, pc.depth))) * pulse;
          ctx.save();
          ctx.translate(pc.sx, pc.sy);
          ctx.rotate(nowSec * 1.4);
          ctx.strokeStyle = "rgba(255, 224, 114, 0.96)";
          ctx.lineWidth = 2.2;
          ctx.shadowColor = "rgba(255, 196, 68, 0.85)";
          ctx.shadowBlur = 10;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.rotate(-nowSec * 3.1);
          ctx.strokeStyle = "rgba(92, 245, 200, 0.94)";
          ctx.lineWidth = 1.6;
          ctx.strokeRect(-r * 0.44, -r * 0.44, r * 0.88, r * 0.88);
          ctx.restore();
          ctx.fillStyle = "#fff4bd";
          ctx.beginPath(); ctx.arc(pc.sx, pc.sy, 3.0, 0, Math.PI * 2); ctx.fill();
        } else if (isAimed) {
          const pulse = 1 + Math.sin(nowSec * 9.5) * 0.10;
          const r = Math.max(13, Math.min(25, 250 / Math.max(6, pc.depth))) * pulse;
          ctx.save();
          ctx.translate(pc.sx, pc.sy);
          ctx.rotate(Math.PI * 0.25);
          ctx.strokeStyle = "rgba(255, 224, 118, 0.85)";
          ctx.lineWidth = 1.8;
          ctx.shadowColor = "rgba(60, 232, 181, 0.78)";
          ctx.shadowBlur = 7;
          ctx.strokeRect(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24);
          ctx.restore();
          ctx.fillStyle = "#59f2c8";
          ctx.beginPath(); ctx.arc(pc.sx, pc.sy, 2.4, 0, Math.PI * 2); ctx.fill();
        }

        const hcMul = hcTele ? 1.28 : 1.0;
        if (isStaggered) {
          const ep = (1 + Math.sin(nowSec * 14.0) * 0.12) * hcMul;
          ctx.save();
          ctx.translate(pc.sx, pc.sy);
          ctx.scale(ep, ep);
          ctx.fillStyle = "rgba(176, 22, 28, 0.92)";
          ctx.strokeStyle = "#ffe482";
          ctx.lineWidth = 2.4;
          ctx.shadowColor = "rgba(255, 92, 62, 0.95)";
          ctx.shadowBlur = 16;
          ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "900 20px 'Noto Serif TC', serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillStyle = "#fff5d0";
          ctx.fillText(t("vfx.execGlyph"), 0, -1);
          ctx.font = "800 11px ui-sans-serif, system-ui, sans-serif";
          ctx.fillStyle = "#ffd966";
          ctx.strokeStyle = "rgba(8, 12, 16, 0.94)";
          ctx.lineWidth = 3;
          const execPrompt = t("vfx.execPrompt");
          ctx.strokeText(execPrompt, 0, 30);
          ctx.fillText(execPrompt, 0, 30);
          ctx.restore();
        } else if (isUnblockable) {
          const up = (1 + Math.sin(nowSec * 18.0) * 0.14) * hcMul;
          ctx.save();
          ctx.translate(pc.sx, pc.sy - 34);
          ctx.scale(up, up);
          ctx.font = "900 30px 'Noto Serif TC', serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.lineWidth = 5;
          ctx.strokeStyle = "rgba(42, 4, 8, 0.96)";
          ctx.shadowColor = "rgba(255, 42, 52, 0.95)";
          ctx.shadowBlur = 16;
          const dGlyph = t("vfx.dangerGlyph");
          ctx.strokeText(dGlyph, 0, 0);
          ctx.fillStyle = "#ff3c46";
          ctx.fillText(dGlyph, 0, 0);
          ctx.restore();
        } else if (isParryable && pc.depth < 34) {
          const gp = (0.85 + Math.sin(nowSec * 22.0) * 0.20) * hcMul;
          ctx.save();
          ctx.translate(pc.sx, pc.sy - 28);
          ctx.scale(gp, gp);
          ctx.strokeStyle = "#ffe678";
          ctx.lineWidth = 2.4;
          ctx.shadowColor = "rgba(255, 214, 72, 0.95)";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(-18, 0); ctx.lineTo(18, 0);
          ctx.moveTo(0, -14); ctx.lineTo(0, 14);
          ctx.stroke();
          ctx.font = "800 11px 'Noto Serif TC', serif";
          ctx.textAlign = "center";
          ctx.lineWidth = 3;
          ctx.strokeStyle = "rgba(12, 16, 20, 0.94)";
          const parryPrompt = t("vfx.parryPrompt");
          ctx.strokeText(parryPrompt, 0, -18);
          ctx.fillStyle = "#ffe98c";
          ctx.fillText(parryPrompt, 0, -18);
          ctx.restore();
        }
      }

      if (!isBoss && (isAimed || isLocked || isDamaged || isFrosted || posRatio > 0.04)) {
        const pt = projectToScreen(header, ex, eyTop + 0.30, ez, w, h);
        if (pt && pt.depth < 44) {
          const bw = (isAimed || isLocked) ? 70 : 54;
          const bh = (isAimed || isLocked) ? 6 : 5;
          const bx = pt.sx - bw * 0.5;
          const by = pt.sy - bh;
          const ratio = Math.max(0, Math.min(1, hp / maxHp));
          if (isAimed || isLocked || isFrosted || isStaggered) {
            const label = (isStaggered ? t("vfx.tagStaggered") : isFrosted ? "❄ " : "") + (ENEMY_SHORT_NAMES[ek] || t("enemy.fallback"));
            ctx.font = "600 11px 'Noto Serif TC', 'Songti TC', serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 3;
            ctx.strokeStyle = "rgba(6, 12, 18, 0.88)";
            ctx.strokeText(label, pt.sx, by - 4);
            ctx.fillStyle = isStaggered ? "#ffd966" : isFrosted ? "#86f3ff" : "#ffe9b8";
            ctx.fillText(label, pt.sx, by - 4);
          }
          ctx.fillStyle = "rgba(8, 14, 20, 0.82)";
          ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
          ctx.fillStyle = isFrosted ? "#4ce4ff" : (ratio > 0.35 ? "#ea4b42" : "#ff923a");
          ctx.fillRect(bx, by, bw * ratio, bh);
          ctx.strokeStyle = (isLocked || isAimed) ? "rgba(255, 224, 122, 0.88)" : "rgba(255, 255, 255, 0.22)";
          ctx.lineWidth = 1;
          ctx.strokeRect(bx - 0.5, by - 0.5, bw + 1, bh + 1);
          if (posRatio > 0.01 || isStaggered) {
            const py = by + bh + 2;
            ctx.fillStyle = "rgba(8, 12, 18, 0.78)";
            ctx.fillRect(bx - 0.5, py, bw + 1, 3.5);
            ctx.fillStyle = isStaggered ? "#ff6e42" : "#ffd654";
            ctx.fillRect(bx, py + 0.5, bw * (isStaggered ? 1.0 : posRatio), 2.5);
          }
        }
      }
    }

    // 3. 3D-Projected Floating Combat Text Popups
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.popups.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy *= Math.max(0.2, 1 - dt * 1.4);

      const proj = projectToScreen(header, p.x, p.y, p.z, w, h);
      if (!proj) continue;
      const frac = p.age / p.life;
      const alpha = frac < 0.14 ? frac / 0.14 : (frac > 0.65 ? Math.max(0, 1 - (frac - 0.65) / 0.35) : 1);
      const popScale = p.big
        ? (frac < 0.14 ? 0.7 + (frac / 0.14) * 0.62 : Math.max(1.0, 1.32 - (frac - 0.14) * 1.1))
        : (frac < 0.12 ? 0.82 + (frac / 0.12) * 0.24 : 1.0);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(proj.sx, proj.sy);
      ctx.scale(popScale, popScale);
      ctx.font = `800 ${p.size}px 'Noto Serif TC', 'PingFang TC', system-ui, sans-serif`;
      ctx.lineWidth = p.big ? 4.2 : 3.2;
      ctx.lineJoin = "round";
      ctx.strokeStyle = p.stroke;
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
  }
}

// HiDPI Ink-Wash Cartography & Interactive Fast-Travel Controller
// Renders all 6 Realms (Overworld 112m, Starry Sea 5-Island Archipelago, 3 Bespoke Dungeons, PvP Arena),
// Biome Fog-of-War, Exploration %, Pin Filters, Hover Tooltips & Clickable Waypoint Stele Fast-Travel!

import { t } from "../i18n.js";
import { MAP_WAYPOINTS, WORLD_REGIONS } from "../content/zones.js";
import { HUD } from "../engine/abi_layout.js";

export class MinimapController {
  constructor({ p2p, getStoryObjective, getStoryState, onToggleModal, onFastTravel }) {
    this.p2p = p2p;
    this.getStoryObjective = getStoryObjective;
    this.getStoryState = getStoryState;
    this.onToggleModal = onToggleModal;
    this.onFastTravel = onFastTravel;

    this.minimapCanvas = document.getElementById("minimap");
    this.fullmapCanvas = document.getElementById("fullmap");
    this.minimapCtx = this.minimapCanvas ? this.minimapCanvas.getContext("2d") : null;
    this.fullmapCtx = this.fullmapCanvas ? this.fullmapCanvas.getContext("2d") : null;
    this.mapModal = document.getElementById("map-modal");
    this.fullmapZoneTitle = document.getElementById("fullmap-zone-title");
    this.fullmapCoords = document.getElementById("fullmap-coords");
    this.fullmapExplore = document.getElementById("fullmap-explore");
    this.fullmapTooltip = document.getElementById("fullmap-tooltip");
    this.fullmapWaypointsBar = document.getElementById("fullmap-waypoints");

    this.northLock = false;
    this.viewZone = null; // null => follow live zone; number => previewing another realm in [M] map
    this.pinFilter = "all"; // all | waypoints | story | loot | foes
    this.hoverWaypoint = null;
    this._hitWaypoints = [];
    this._lastHud = null;

    this._bindEvents();
    this.syncLockButtons();
  }

  _bindEvents() {
    if (this.minimapCanvas) {
      this.minimapCanvas.addEventListener("click", () => this.onToggleModal?.());
      this.minimapCanvas.addEventListener("keydown", (e) => {
        if (e.code === "Enter" || e.code === "Space") { e.preventDefault(); this.onToggleModal?.(); }
      });
    }
    document.getElementById("btn-map-expand")?.addEventListener("click", () => this.onToggleModal?.());
    const toggleNorth = (e) => {
      e?.stopPropagation();
      this.northLock = !this.northLock;
      this.syncLockButtons();
    };
    document.getElementById("btn-map-north")?.addEventListener("click", toggleNorth);
    document.getElementById("btn-fullmap-lock")?.addEventListener("click", toggleNorth);

    // Full-Map Realm Switcher Tabs
    document.querySelectorAll("[data-map-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const z = Number(btn.dataset.mapZone);
        if (!Number.isFinite(z)) return;
        this.viewZone = z;
        this.syncMapTabs();
        this.renderWaypointStrip();
      });
    });

    // Pin Filter Chips
    document.querySelectorAll("[data-map-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.pinFilter = btn.dataset.mapFilter || "all";
        document.querySelectorAll("[data-map-filter]").forEach((b) => {
          b.classList.toggle("active", b.dataset.mapFilter === this.pinFilter);
        });
      });
    });

    // Interactive Canvas Hover & Click-to-Fast-Travel on 640x640 Full Map!
    if (this.fullmapCanvas) {
      const getCanvasPos = (ev) => {
        const rect = this.fullmapCanvas.getBoundingClientRect();
        return {
          x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * this.fullmapCanvas.width,
          y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * this.fullmapCanvas.height,
          clientX: ev.clientX - rect.left,
          clientY: ev.clientY - rect.top,
        };
      };
      this.fullmapCanvas.addEventListener("mousemove", (ev) => {
        const pt = getCanvasPos(ev);
        let found = null;
        let bestD = 26;
        for (const h of this._hitWaypoints) {
          const d = Math.hypot(pt.x - h.sx, pt.y - h.sy);
          if (d < bestD) { bestD = d; found = h; }
        }
        this.hoverWaypoint = found;
        this.fullmapCanvas.style.cursor = found ? "pointer" : "default";
        if (this.fullmapTooltip) {
          if (found) {
            this.fullmapTooltip.textContent = `${t(found.wp.labelKey)} · ${t("map.clickTravel")}`;
            this.fullmapTooltip.style.left = `${Math.round(pt.clientX + 12)}px`;
            this.fullmapTooltip.style.top = `${Math.round(pt.clientY - 12)}px`;
            this.fullmapTooltip.classList.remove("hidden");
          } else {
            this.fullmapTooltip.classList.add("hidden");
          }
        }
      });
      this.fullmapCanvas.addEventListener("mouseleave", () => {
        this.hoverWaypoint = null;
        this.fullmapTooltip?.classList.add("hidden");
      });
      this.fullmapCanvas.addEventListener("click", (ev) => {
        const pt = getCanvasPos(ev);
        let found = null;
        let bestD = 28;
        for (const h of this._hitWaypoints) {
          const d = Math.hypot(pt.x - h.sx, pt.y - h.sy);
          if (d < bestD) { bestD = d; found = h; }
        }
        if (found) {
          this.onFastTravel?.(found.wp.zone, found.wp.x, found.wp.z, found.wp);
        }
      });
    }
  }

  onOpenFullMap(liveZone) {
    this.viewZone = liveZone;
    this.syncMapTabs();
    this.renderWaypointStrip();
  }

  syncMapTabs() {
    const activeZ = this.viewZone ?? (this._lastHud ? Math.round(this._lastHud[150] || 0) : 0);
    document.querySelectorAll("[data-map-zone]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.mapZone) === activeZ);
    });
  }

  renderWaypointStrip() {
    const bar = this.fullmapWaypointsBar;
    if (!bar) return;
    const z = this.viewZone ?? (this._lastHud ? Math.round(this._lastHud[150] || 0) : 0);
    const wps = MAP_WAYPOINTS.filter((w) => w.zone === z);
    bar.innerHTML = "";
    if (wps.length === 0) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    const lbl = document.createElement("span");
    lbl.className = "fm-wp-lbl";
    lbl.textContent = t("map.wpStrip");
    bar.appendChild(lbl);
    for (const wp of wps) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fm-wp-btn";
      btn.dataset.wpId = wp.id;
      btn.textContent = `✦ ${t(wp.labelKey)}`;
      btn.addEventListener("click", () => {
        this.onFastTravel?.(wp.zone, wp.x, wp.z, wp);
      });
      bar.appendChild(btn);
    }
  }

  toggleNorthLock() {
    this.northLock = !this.northLock;
    this.syncLockButtons();
    return this.northLock;
  }

  syncLockButtons() {
    const btnNorth = document.getElementById("btn-map-north");
    const btnFullLock = document.getElementById("btn-fullmap-lock");
    if (btnNorth) {
      btnNorth.textContent = this.northLock ? t("map.northShort") : t("map.rotShort");
      btnNorth.classList.toggle("locked", this.northLock);
      btnNorth.title = this.northLock ? t("map.northTip") : t("map.rotTip");
    }
    if (btnFullLock) {
      btnFullLock.textContent = this.northLock ? t("map.fullNorth") : t("map.fullRot");
    }
    this.renderWaypointStrip();
  }

  _showCategory(cat) {
    return this.pinFilter === "all" || this.pinFilter === cat;
  }

  renderInkMap(ctx, size, hud, opts = {}) {
    if (!ctx) return;
    const isFull = Boolean(opts.full);
    const liveZone = Math.round(hud[150] || 0);
    const zone = isFull && this.viewZone !== null ? this.viewZone : liveZone;
    const viewingLiveZone = zone === liveZone;
    const rotateWorld = !isFull && !this.northLock;
    const cx = size * 0.5;
    const cy = size * 0.5;
    const rClip = isFull ? size * 0.48 : size * 0.485;
    const pxW = hud[33] || 0;
    const pzW = hud[34] || 0;
    const camYaw = hud[35] || 0;

    // Fit expanded 112m Overworld & 105m Starry Sea cleanly inside full map!
    const baseScale = zone === 0 ? (isFull ? 0.56 : 0.72)
      : zone === 5 ? (isFull ? 0.58 : 0.74)
      : zone === 4 ? 1.72
      : 0.96;
    const scale = baseScale * (size / 144) * (isFull ? 1.05 : (rotateWorld ? 1.15 : 0.94));
    const nowPulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);
    const storyState = this.getStoryState ? this.getStoryState() : null;
    const discovered = new Set(storyState?.discoveredRegions || [0]);
    if (isFull) this._hitWaypoints = [];

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    if (!isFull) {
      ctx.beginPath();
      ctx.arc(cx, cy, rClip, 0, Math.PI * 2);
      ctx.clip();
    }

    // Realm-themed ink-wash backdrop
    const bgGrad = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.52);
    if (zone === 1) {
      bgGrad.addColorStop(0, "rgba(18, 44, 62, 0.88)"); bgGrad.addColorStop(1, "rgba(6, 14, 24, 0.97)");
    } else if (zone === 2) {
      bgGrad.addColorStop(0, "rgba(44, 16, 28, 0.88)"); bgGrad.addColorStop(1, "rgba(10, 6, 12, 0.97)");
    } else if (zone === 3) {
      bgGrad.addColorStop(0, "rgba(40, 32, 18, 0.88)"); bgGrad.addColorStop(1, "rgba(10, 10, 16, 0.97)");
    } else if (zone === 5) {
      bgGrad.addColorStop(0, "rgba(22, 26, 62, 0.90)"); bgGrad.addColorStop(1, "rgba(7, 10, 26, 0.98)");
    } else {
      bgGrad.addColorStop(0, "rgba(18, 34, 38, 0.86)"); bgGrad.addColorStop(1, "rgba(6, 12, 18, 0.96)");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = zone === 5 ? "rgba(164, 128, 255, 0.18)"
      : zone === 1 ? "rgba(86, 224, 248, 0.16)"
      : zone === 2 ? "rgba(230, 68, 122, 0.16)"
      : "rgba(232, 198, 120, 0.13)";
    ctx.lineWidth = isFull ? 1.2 : 1.0;
    for (const frac of [0.18, 0.34, 0.45]) {
      ctx.beginPath(); ctx.arc(cx, cy, size * frac, 0, Math.PI * 2); ctx.stroke();
    }
    if (isFull) {
      ctx.strokeStyle = "rgba(232, 198, 120, 0.07)";
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * size * 0.06, cy + Math.sin(ang) * size * 0.06);
        ctx.lineTo(cx + Math.cos(ang) * size * 0.46, cy + Math.sin(ang) * size * 0.46);
        ctx.stroke();
      }
    }

    const toScreen = (wx, wz) => {
      if (rotateWorld) {
        const dx = (wx - pxW) * scale, dz = (wz - pzW) * scale;
        const c = Math.cos(camYaw), s = Math.sin(camYaw);
        return [cx + dx * c - dz * s, cy + dx * s + dz * c];
      }
      return [cx + wx * scale, cy + wz * scale];
    };

    // Draw Realm Topography in World Space
    ctx.save();
    if (rotateWorld) {
      ctx.translate(cx, cy); ctx.rotate(camYaw); ctx.translate(-pxW * scale, -pzW * scale);
    } else {
      ctx.translate(cx, cy);
    }
    const u = scale;

    if (zone === 0) {
      // Expanded 112m Overworld with 6 Biomes!
      ctx.strokeStyle = "rgba(210, 198, 168, 0.15)";
      ctx.lineWidth = isFull ? 2.2 : 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 108 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(89, 212, 176, 0.10)";
      ctx.beginPath(); ctx.arc(0, 0, 62 * u, 0, Math.PI * 2); ctx.stroke();

      // Pilgrimage Road (Altar -> Pagoda -> Ancient Ruins)
      ctx.strokeStyle = "rgba(232, 198, 120, 0.24)";
      ctx.lineWidth = Math.max(2, 4.2 * u);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -36 * u); ctx.lineTo(-28 * u, -68 * u); ctx.stroke();

      // Misty Bamboo Lake
      const pondG = ctx.createRadialGradient(24 * u, 12 * u, 2 * u, 24 * u, 12 * u, 17 * u);
      pondG.addColorStop(0, "rgba(62, 210, 214, 0.44)"); pondG.addColorStop(1, "rgba(32, 122, 134, 0.08)");
      ctx.fillStyle = pondG;
      ctx.beginPath(); ctx.arc(24 * u, 12 * u, 16 * u, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(89, 212, 176, 0.48)"; ctx.lineWidth = 1.2; ctx.stroke();

      // Western Blood Forbidden Ridge
      const brG = ctx.createRadialGradient(-34 * u, -6 * u, 2 * u, -34 * u, -6 * u, 16 * u);
      brG.addColorStop(0, "rgba(236, 62, 72, 0.38)"); brG.addColorStop(1, "rgba(180, 32, 42, 0.02)");
      ctx.fillStyle = brG;
      ctx.beginPath(); ctx.arc(-34 * u, -6 * u, 15 * u, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(242, 86, 86, 0.62)"; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);

      // Biome 5: Seven Mysteries Memorial Glen (SE)
      ctx.fillStyle = "rgba(235, 164, 72, 0.22)";
      ctx.beginPath(); ctx.arc(20 * u, 56 * u, 14 * u, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(240, 184, 92, 0.45)"; ctx.lineWidth = 1.2; ctx.stroke();

      // Biome 6: Northern Ancient Teleportation Ruins (NW -> Starry Sea Gate!)
      ctx.fillStyle = "rgba(116, 142, 255, 0.26)";
      ctx.beginPath(); ctx.arc(-28 * u, -68 * u, 14 * u, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(146, 174, 255, 0.72)"; ctx.lineWidth = 1.5; ctx.stroke();

      // Pagoda & Central Taiji Altar
      const pgR = Math.max(3.5, 4.2 * u);
      ctx.fillStyle = "#f2cb6e"; ctx.strokeStyle = "#3c2408"; ctx.lineWidth = 1.2;
      ctx.fillRect(-pgR, -36 * u - pgR, pgR * 2, pgR * 2);
      ctx.strokeRect(-pgR, -36 * u - pgR, pgR * 2, pgR * 2);

      ctx.fillStyle = "rgba(60, 232, 181, 0.26)";
      ctx.beginPath(); ctx.arc(0, 0, 8.5 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#48f2c2";
      ctx.beginPath(); ctx.arc(0, 0, Math.max(3.2, 3.6 * u), 0, Math.PI * 2); ctx.fill();
    } else if (zone === 5) {
      // Realm 5: 亂星海 · 天星城 5-Island Archipelago & Starlight Causeways!
      ctx.strokeStyle = "rgba(144, 168, 255, 0.16)";
      ctx.lineWidth = isFull ? 2.0 : 1.3;
      ctx.beginPath(); ctx.arc(0, 0, 102 * u, 0, Math.PI * 2); ctx.stroke();

      // Luminous Star-Jade Causeways linking Central Spire to N / S / E / W Isles
      ctx.strokeStyle = "rgba(182, 152, 255, 0.42)";
      ctx.lineWidth = Math.max(2.4, 5.2 * u);
      ctx.beginPath();
      ctx.moveTo(0, -64 * u); ctx.lineTo(0, 56 * u);
      ctx.moveTo(-56 * u, -8 * u); ctx.lineTo(0, 0); ctx.lineTo(56 * u, 8 * u);
      ctx.stroke();

      const drawIsle = (ix, iz, rad, fill, stroke) => {
        ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(ix * u, iz * u, rad * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      };
      drawIsle(0, 0, 22, "rgba(176, 134, 255, 0.34)", "rgba(218, 186, 255, 0.78)");     // Central Spire
      drawIsle(56, 8, 17, "rgba(64, 224, 208, 0.28)", "rgba(104, 246, 232, 0.68)");     // East Ghost Isle
      drawIsle(-56, -8, 18, "rgba(218, 72, 128, 0.30)", "rgba(255, 104, 156, 0.68)");   // West Starfall Reef
      drawIsle(0, -64, 17, "rgba(86, 198, 255, 0.32)", "rgba(140, 228, 255, 0.74)");    // North Xu Tian Sea Gate
      drawIsle(0, 56, 16, "rgba(242, 206, 118, 0.26)", "rgba(252, 222, 148, 0.66)");    // South Kuixing Harbor
    } else if (zone === 4) {
      ctx.strokeStyle = "rgba(255, 212, 88, 0.68)"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 33 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(89, 212, 176, 0.30)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, 14 * u, 0, Math.PI * 2); ctx.stroke();
    } else {
      // Bespoke Multi-Stage Secret-Realm Dungeons (Zones 1..3)
      const accent = zone === 1 ? "rgba(80, 225, 255, 0.64)" : zone === 2 ? "rgba(240, 74, 126, 0.64)" : "rgba(255, 214, 92, 0.66)";
      ctx.strokeStyle = accent; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 60 * u, 0, Math.PI * 2); ctx.stroke();
      if (zone === 1) {
        // Sunken Glacial Mirror Moat & Ice Bridge
        ctx.fillStyle = "rgba(52, 192, 240, 0.28)";
        ctx.fillRect(-26 * u, 18 * u, 17 * u, 16 * u);
        ctx.fillRect(9 * u, 18 * u, 17 * u, 16 * u);
      } else if (zone === 2) {
        // Walkable Crashed Ancient Sky-Ark Deck across Lava Chasm
        ctx.fillStyle = "rgba(255, 78, 42, 0.22)";
        ctx.beginPath(); ctx.arc(0, 0, 24 * u, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(182, 118, 72, 0.42)";
        ctx.fillRect(-8 * u, -17 * u, 16 * u, 34 * u);
      }
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, 22.5 * u, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(232, 198, 120, 0.22)"; ctx.lineWidth = Math.max(2, 4 * u);
      ctx.beginPath(); ctx.moveTo(-42 * u, 0); ctx.lineTo(42 * u, 0); ctx.moveTo(0, 44 * u); ctx.lineTo(0, -44 * u); ctx.stroke();
      for (const sx of [-42, 42]) {
        ctx.fillStyle = zone === 1 && sx > 0 ? "rgba(255, 118, 56, 0.30)" : "rgba(60, 232, 181, 0.28)";
        ctx.strokeStyle = zone === 1 && sx > 0 ? "#ff8844" : "#3ce8b5";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(sx * u, 0, 8.2 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = zone === 1 ? "rgba(72, 218, 255, 0.45)" : zone === 2 ? "rgba(255, 62, 108, 0.45)" : "rgba(255, 212, 82, 0.48)";
      ctx.fillRect(-8 * u, -44 * u - 6 * u, 16 * u, 12 * u);
    }

    // Subtle Ink-Mist Fog-of-War over undiscovered outer regions (in Full Map)
    if (isFull) {
      for (const reg of WORLD_REGIONS) {
        if (reg.zone !== zone || reg.id === 6 || discovered.has(reg.id)) continue;
        const fg = ctx.createRadialGradient(reg.x * u, reg.z * u, reg.r * 0.2 * u, reg.x * u, reg.z * u, reg.r * 1.18 * u);
        fg.addColorStop(0, "rgba(7, 11, 18, 0.72)");
        fg.addColorStop(1, "rgba(7, 11, 18, 0.0)");
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(reg.x * u, reg.z * u, reg.r * 1.18 * u, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();

    // Live Blips (only when viewing active zone)
    const dprK = isFull ? (size / 275) : (size / 144);
    if (viewingLiveZone) {
      const blips = Math.floor(hud[47]);
      for (let i = 0; i < blips; i++) {
        const o = 48 + i * 3;
        const [mx, mz] = toScreen(hud[o], hud[o + 1]);
        const kind = Math.round(hud[o + 2]);
        if (kind === 3) {
          if (isFull && !this._showCategory("loot")) continue;
          ctx.fillStyle = "#8bf970"; ctx.beginPath(); ctx.arc(mx, mz, 2.2 * dprK, 0, Math.PI * 2); ctx.fill();
        } else if (kind === 1) {
          if (isFull && !this._showCategory("foes")) continue;
          ctx.fillStyle = "#ff7654"; ctx.beginPath(); ctx.arc(mx, mz, 2.5 * dprK, 0, Math.PI * 2); ctx.fill();
        } else if (kind === 2) {
          if (isFull && !this._showCategory("foes")) continue;
          const br = (5.0 + nowPulse * 1.4) * dprK;
          ctx.fillStyle = "rgba(255, 36, 72, 0.28)"; ctx.beginPath(); ctx.arc(mx, mz, br * 1.35, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ff2446"; ctx.strokeStyle = "#ffd6a0"; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(mx, mz - br); ctx.lineTo(mx + br, mz); ctx.lineTo(mx, mz + br); ctx.lineTo(mx - br, mz); ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else if ((kind >= 4 && kind <= 7) || kind === 11) {
          ctx.strokeStyle = kind === 4 ? "#4ee8ff" : kind === 5 ? "#f452d6" : kind === 6 ? "#ffd954" : kind === 11 ? "#b68cff" : "#3ce8b5";
          ctx.lineWidth = 1.8 * Math.min(1.5, dprK * 0.7);
          ctx.beginPath(); ctx.arc(mx, mz, 4.2 * dprK, 0, Math.PI * 2); ctx.stroke();
        } else if (kind === 8) {
          const rr = 4.8 * dprK;
          ctx.fillStyle = this.p2p?.isPvp ? "#ff466e" : "#4ef2ff"; ctx.strokeStyle = "#fff4d2"; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(mx, mz - rr); ctx.lineTo(mx + rr, mz); ctx.lineTo(mx, mz + rr); ctx.lineTo(mx - rr, mz); ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else if (kind === 9) {
          if (isFull && !this._showCategory("loot")) continue;
          const cr = 2.6 * dprK;
          ctx.fillStyle = "#ffd954"; ctx.strokeStyle = "#4b2c08"; ctx.lineWidth = 1;
          ctx.fillRect(mx - cr, mz - cr, cr * 2, cr * 2); ctx.strokeRect(mx - cr, mz - cr, cr * 2, cr * 2);
        } else if (kind === 10) {
          if (isFull && !this._showCategory("story")) continue;
          ctx.fillStyle = "#ff9ec4"; ctx.strokeStyle = "#fff4dd"; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.arc(mx, mz, 3.2 * dprK, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (kind === 12) {
          // Unbroken Dungeon Spirit Lock crystal pin!
          const sr = (3.8 + nowPulse * 0.9) * dprK;
          ctx.fillStyle = "#5eeeff"; ctx.strokeStyle = "#ffe68a"; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(mx, mz - sr); ctx.lineTo(mx + sr * 0.8, mz); ctx.lineTo(mx, mz + sr); ctx.lineTo(mx - sr * 0.8, mz); ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
      }
    }

    // Clickable Waypoint Steles (Fast-Travel nodes on Full Map!)
    if (isFull && this._showCategory("waypoints")) {
      const wps = MAP_WAYPOINTS.filter((w) => w.zone === zone);
      for (const wp of wps) {
        const [wx, wy] = toScreen(wp.x, wp.z);
        const hovered = this.hoverWaypoint && this.hoverWaypoint.wp.id === wp.id;
        this._hitWaypoints.push({ wp, sx: wx, sy: wy });
        ctx.save();
        const rad = hovered ? 11.5 : 8.5;
        ctx.fillStyle = hovered ? "rgba(92, 248, 212, 0.34)" : "rgba(72, 216, 186, 0.18)";
        ctx.beginPath(); ctx.arc(wx, wy, rad + 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = hovered ? "#9efee8" : "#4ef2c8";
        ctx.strokeStyle = "#fff8dc";
        ctx.lineWidth = hovered ? 2.0 : 1.4;
        ctx.beginPath();
        ctx.moveTo(wx, wy - rad); ctx.lineTo(wx + rad * 0.68, wy);
        ctx.lineTo(wx, wy + rad); ctx.lineTo(wx - rad * 0.68, wy);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    // Landmark Calligraphic Labels (Full Map)
    if (isFull) {
      ctx.save();
      ctx.font = '600 13px "Noto Serif TC", "PingFang TC", serif';
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const drawLabel = (wx, wz, txt, col = "rgba(245, 218, 148, 0.96)") => {
        const [lx, ly] = toScreen(wx, wz);
        const tw = ctx.measureText(txt).width + 12;
        ctx.fillStyle = "rgba(6, 11, 16, 0.80)";
        ctx.beginPath(); ctx.roundRect(lx - tw * 0.5, ly - 10, tw, 20, 4); ctx.fill();
        ctx.strokeStyle = "rgba(232, 198, 120, 0.28)"; ctx.lineWidth = 0.8; ctx.stroke();
        ctx.fillStyle = col; ctx.fillText(txt, lx, ly);
      };
      if (zone === 0) {
        drawLabel(0, -48, t("map.lm.pagoda"), "#f7da88");
        drawLabel(0, 14, t("map.lm.altar"), "#72f5cc");
        drawLabel(26, 28, t("map.lm.pond"), "#7aeef5");
        drawLabel(-38, 12, t("map.lm.ridge"), "#ff9696");
        drawLabel(22, 72, t("map.lm.seven"), "#f7c278");
        drawLabel(-28, -84, t("map.lm.ruins"), "#a8c4ff");
      } else if (zone === 5) {
        drawLabel(0, -16, t("map.lm.spire"), "#dfbeff");
        drawLabel(56, 26, t("map.lm.ghost"), "#7ef5ea");
        drawLabel(-56, 12, t("map.lm.reef"), "#ff9ab8");
        drawLabel(0, -82, t("map.lm.seagate"), "#8ce0ff");
        drawLabel(0, 74, t("map.lm.harbor"), "#f7da88");
      } else if (zone === 4) {
        drawLabel(0, -39, t("map.lm.arena"), "#f7da88");
      } else {
        drawLabel(0, -54, t("map.lm.boss"), "#ffa4aa");
        drawLabel(-42, 14, t("map.lm.westLey"), "#72f5cc");
        drawLabel(42, 14, t("map.lm.eastLey"), zone === 1 ? "#ffaa72" : "#72f5cc");
        drawLabel(0, 50, t("map.lm.exit"), "#90f5d4");
      }
      ctx.restore();
    }

    // Active Story Objective Diamond Waypoint
    const activeStoryObj = this.getStoryObjective ? this.getStoryObjective() : null;
    if (activeStoryObj && activeStoryObj.waypoint && activeStoryObj.waypoint.zone === zone && (!isFull || this._showCategory("story"))) {
      let [wx, wy] = toScreen(activeStoryObj.waypoint.x, activeStoryObj.waypoint.z);
      const dx = wx - cx, dy = wy - cy, dist = Math.hypot(dx, dy);
      const edgeR = isFull ? size * 0.45 : size * 0.39;
      if (!isFull && dist > edgeR) {
        wx = cx + (dx / dist) * edgeR;
        wy = cy + (dy / dist) * edgeR;
      }
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0055);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 128, ${0.42 + pulse * 0.48})`;
      ctx.lineWidth = (isFull ? 1.8 : 1.5) * dprK * 0.72;
      ctx.beginPath(); ctx.arc(wx, wy, (6.2 + pulse * 4.2) * (size / 312), 0, Math.PI * 2); ctx.stroke();
      const sr = (isFull ? 5.6 : 4.8) * (size / 312);
      ctx.fillStyle = "#ffe68a"; ctx.strokeStyle = "#4d2f07"; ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(wx, wy - sr * 1.45); ctx.lineTo(wx + sr * 0.55, wy - sr * 0.55);
      ctx.lineTo(wx + sr * 1.45, wy); ctx.lineTo(wx + sr * 0.55, wy + sr * 0.55);
      ctx.lineTo(wx, wy + sr * 1.45); ctx.lineTo(wx - sr * 0.55, wy + sr * 0.55);
      ctx.lineTo(wx - sr * 1.45, wy); ctx.lineTo(wx - sr * 0.55, wy - sr * 0.55);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Player Arrow & View Cone (only if viewing player's live realm)
    if (viewingLiveZone) {
      const [plx, plz] = toScreen(pxW, pzW);
      const arrowRot = rotateWorld ? 0 : -camYaw;
      const fovR = (isFull ? 54 : 42) * (size / 312);
      ctx.save();
      ctx.translate(plx, plz); ctx.rotate(arrowRot);
      const coneG = ctx.createRadialGradient(0, 0, 2, 0, 0, fovR);
      coneG.addColorStop(0, "rgba(116, 240, 206, 0.36)");
      coneG.addColorStop(0.65, "rgba(232, 198, 120, 0.14)");
      coneG.addColorStop(1, "rgba(89, 212, 176, 0)");
      ctx.fillStyle = coneG;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, fovR, -Math.PI * 0.5 - 0.52, -Math.PI * 0.5 + 0.52); ctx.closePath(); ctx.fill();
      const ar = (isFull ? 9.5 : 8.5) * (size / 312);
      ctx.fillStyle = "#fff9e6"; ctx.strokeStyle = "#165c52"; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -ar * 1.15); ctx.lineTo(ar * 0.78, ar * 0.85); ctx.lineTo(0, ar * 0.42); ctx.lineTo(-ar * 0.78, ar * 0.85);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Cardinals
    const cardinals = [
      { ch: t("map.compass.n"), ang: -Math.PI / 2, north: true },
      { ch: t("map.compass.e"), ang: 0, north: false },
      { ch: t("map.compass.s"), ang: Math.PI / 2, north: false },
      { ch: t("map.compass.w"), ang: Math.PI, north: false },
    ];
    const cardR = isFull ? size * 0.455 : size * 0.422;
    const rotOffset = rotateWorld ? camYaw : 0;
    ctx.font = `700 ${Math.round(size * (isFull ? 0.025 : 0.056))}px "Noto Serif TC", "PingFang TC", serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const c of cardinals) {
      const a = c.ang + rotOffset;
      const tx = cx + Math.cos(a) * cardR, ty = cy + Math.sin(a) * cardR;
      ctx.fillStyle = "rgba(4, 8, 13, 0.82)"; ctx.fillText(c.ch, tx + 1, ty + 1);
      ctx.fillStyle = c.north ? "#f5947a" : "rgba(232, 198, 120, 0.78)"; ctx.fillText(c.ch, tx, ty);
    }
    ctx.restore();
  }

  draw(hud) {
    this._lastHud = hud;
    this.renderInkMap(this.minimapCtx, 312, hud, { full: false });
    if (this.fullmapCtx && this.mapModal && !this.mapModal.classList.contains("hidden")) {
      const liveZ = Math.round(hud[150] || 0);
      const activeZ = this.viewZone !== null ? this.viewZone : liveZ;
      this.renderInkMap(this.fullmapCtx, 640, hud, { full: true });
      if (this.fullmapZoneTitle) this.fullmapZoneTitle.textContent = t(`zone.full.${Math.max(0, Math.min(5, activeZ))}`);
      if (this.fullmapCoords) this.fullmapCoords.textContent = t("map.coords", { x: Math.round(hud[33] || 0), z: Math.round(hud[34] || 0) });
      if (this.fullmapExplore) {
        const storyState = this.getStoryState ? this.getStoryState() : null;
        const discCnt = (storyState?.discoveredRegions || [0]).length;
        const chests = Math.round(hud[HUD.CHESTS_TOTAL] || hud[190] || 0);
        const stelesMask = Math.round(hud[HUD.STELES_READ] || 0);
        let steles = 0;
        for (let b = 0; b < 12; b++) if (stelesMask & (1 << b)) steles++;
        const pct = Math.min(100, Math.round(((discCnt + chests + steles) / (16 + 16 + 12)) * 100));
        this.fullmapExplore.textContent = t("map.explore", { pct, regions: discCnt, chests, steles });
      }
    }
  }
}

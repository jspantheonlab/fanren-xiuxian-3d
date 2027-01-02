// Live FPS & WebGL2 RenderGraph Performance Metrics Controller ([F3] / Click Pill)

import { t } from "../i18n.js";
import { QUALITY_NAMES } from "./locale_helpers.js";

const PERF_HISTORY = 60;

function formatCompactCount(n) {
  return n >= 1000000 ? `${(n / 1000000).toFixed(2)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);
}

export class PerfHudController {
  constructor(renderer, settingsManager) {
    this.renderer = renderer;
    this.settings = settingsManager;

    this.root = document.getElementById("perf-metrics");
    this.spark = document.getElementById("perf-spark");
    this.sparkCtx = this.spark ? this.spark.getContext("2d") : null;
    this.sysBtn = document.getElementById("btn-perf-toggle");
    this.sysLbl = document.getElementById("btn-perf-lbl");

    this.el = {
      dot: document.getElementById("pm-dot"),
      fps: document.getElementById("pm-fps"),
      ms: document.getElementById("pm-ms"),
      miniTris: document.getElementById("pm-mini-tris"),
      low1: document.getElementById("pm-low1"),
      frame: document.getElementById("pm-frame"),
      sim: document.getElementById("pm-sim"),
      render: document.getElementById("pm-render"),
      draws: document.getElementById("pm-draws"),
      tris: document.getElementById("pm-tris"),
      inst: document.getElementById("pm-inst"),
      parts: document.getElementById("pm-parts"),
      res: document.getElementById("pm-res"),
      preset: document.getElementById("pm-preset"),
      heapK: document.getElementById("pm-heap-k"),
      heap: document.getElementById("pm-heap"),
      gpu: document.getElementById("pm-gpu"),
    };

    const rawMode = settingsManager?.get("graphics")?.perfMode || "compact";
    this.mode = rawMode === "detailed" ? "expanded" : rawMode;
    this.frameRing = new Float32Array(PERF_HISTORY);
    this.frameIdx = 0;
    this.frameFilled = 0;
    this.smoothFps = 60;
    this.low1Fps = 60;
    this.smoothMs = 16.7;
    this.smoothSim = 0.2;
    this.smoothRender = 1.0;
    this.lastUiUpdate = 0;

    if (this.root) {
      let lastTouchTs = 0;
      this.root.addEventListener("touchstart", (e) => {
        e.stopPropagation();
        e.preventDefault();
        lastTouchTs = performance.now();
        this.cycleMode();
      }, { passive: false });
      this.root.addEventListener("click", (e) => {
        e.stopPropagation();
        if (performance.now() - lastTouchTs < 400) return;
        this.cycleMode();
      });
      this.root.addEventListener("keydown", (e) => {
        if (e.code === "Enter" || e.code === "Space") { e.preventDefault(); this.cycleMode(); }
      });
    }
    this.sysBtn?.addEventListener("click", () => this.cycleMode());

    this.syncModeUi(false);
  }

  setMode(mode, persist = true) {
    const norm = mode === "detailed" ? "expanded" : mode;
    if (norm !== "compact" && norm !== "expanded" && norm !== "hidden") return;
    this.mode = norm;
    this.lastUiUpdate = 0;
    this.syncModeUi(persist);
  }

  cycleMode() {
    const next = this.mode === "compact" ? "expanded" : (this.mode === "expanded" ? "hidden" : "compact");
    this.setMode(next, true);
  }

  syncModeUi(persist = false) {
    if (this.root) {
      this.root.classList.toggle("perf-hidden", this.mode === "hidden");
      this.root.classList.toggle("expanded", this.mode === "expanded");
    }
    if (this.sysBtn) this.sysBtn.classList.toggle("active", this.mode !== "hidden");
    if (this.sysLbl) {
      this.sysLbl.textContent = this.mode === "expanded"
        ? t("perf.sysFull")
        : this.mode === "hidden"
        ? t("perf.sysOff")
        : t("perf.sysOn");
    }
    if (persist && this.settings) {
      this.settings.update("graphics", { perfMode: this.mode });
    }
  }

  _drawSparkline() {
    if (!this.sparkCtx || !this.spark || this.frameFilled < 2) return;
    const ctx = this.sparkCtx;
    const w = this.spark.width;
    const h = this.spark.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(232, 198, 120, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.25); ctx.lineTo(w, h * 0.25);
    ctx.moveTo(0, h * 0.625); ctx.lineTo(w, h * 0.625);
    ctx.stroke();

    const n = this.frameFilled;
    const start = (this.frameIdx - n + PERF_HISTORY) % PERF_HISTORY;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const fms = this.frameRing[(start + i) % PERF_HISTORY];
      const fpsVal = Math.min(80, 1000 / Math.max(4, fms));
      const x = (i / (PERF_HISTORY - 1)) * w;
      const y = h - 2 - (fpsVal / 80) * (h - 4);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = this.smoothFps >= 52 ? "#64f0c4" : this.smoothFps >= 32 ? "#f4cc66" : "#ff6c6c";
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  recordFrame(now, rawDtMs, simMs, renderMs) {
    const clampedMs = Math.max(1, Math.min(250, rawDtMs));
    this.frameRing[this.frameIdx] = clampedMs;
    this.frameIdx = (this.frameIdx + 1) % PERF_HISTORY;
    if (this.frameFilled < PERF_HISTORY) this.frameFilled++;

    const alpha = 0.12;
    this.smoothMs += (clampedMs - this.smoothMs) * alpha;
    this.smoothFps = 1000 / Math.max(1, this.smoothMs);
    this.smoothSim += (simMs - this.smoothSim) * alpha;
    this.smoothRender += (renderMs - this.smoothRender) * alpha;

    if (this.mode === "hidden" || now - this.lastUiUpdate < 180) return;
    this.lastUiUpdate = now;

    if (this.frameFilled >= 4) {
      const sorted = Array.from(this.frameRing.subarray(0, this.frameFilled)).sort((a, b) => b - a);
      const worstMs = sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * 0.03)))];
      this.low1Fps = 1000 / Math.max(1, worstMs);
    } else {
      this.low1Fps = this.smoothFps;
    }

    const st = this.renderer.frameStats;
    const fpsRound = Math.round(this.smoothFps);
    const tierCls = fpsRound >= 52 ? "" : fpsRound >= 32 ? "warn" : "crit";
    if (this.el.dot) this.el.dot.className = `perf-dot ${tierCls}`.trim();
    if (this.el.fps) {
      this.el.fps.className = `perf-fps-val ${tierCls}`.trim();
      this.el.fps.textContent = `${fpsRound} FPS`;
    }
    if (this.el.ms) this.el.ms.textContent = `${this.smoothMs.toFixed(1)}ms`;
    if (this.el.miniTris) this.el.miniTris.textContent = `${formatCompactCount(st.triangles)} tris`;
    this._drawSparkline();

    if (this.mode === "expanded") {
      if (this.el.low1) this.el.low1.textContent = `${Math.round(this.low1Fps)} FPS`;
      if (this.el.frame) this.el.frame.textContent = `${this.smoothMs.toFixed(2)} ms`;
      if (this.el.sim) this.el.sim.textContent = `${this.smoothSim.toFixed(2)} ms`;
      if (this.el.render) this.el.render.textContent = `${this.smoothRender.toFixed(2)} ms`;
      if (this.el.draws) this.el.draws.textContent = `${st.drawCalls} (${st.instancedBatches || 0} inst)`;
      if (this.el.tris) this.el.tris.textContent = formatCompactCount(st.triangles);
      if (this.el.inst) {
        const vis = st.instances - (st.culledInstances || 0);
        const vrmVis = st.vrmVisible !== undefined ? st.vrmVisible : st.vrmModels;
        this.el.inst.textContent = `${vis}/${st.instances} (${vrmVis}/${st.vrmModels} VRM)`;
      }
      if (this.el.parts) this.el.parts.textContent = `${st.particles} / ${st.lights}`;
      if (this.el.res) this.el.res.textContent = `${st.width}×${st.height} @${Number(st.dpr).toFixed(1)}x`;
      if (this.el.preset) this.el.preset.textContent = QUALITY_NAMES[this.renderer.qualityTier] || QUALITY_NAMES[2];
      const memInfo = performance && performance.memory;
      if (this.el.heap && this.el.heapK) {
        if (memInfo && memInfo.usedJSHeapSize) {
          this.el.heapK.style.display = "";
          this.el.heap.style.display = "";
          this.el.heap.textContent = `${(memInfo.usedJSHeapSize / 1048576).toFixed(1)} MB`;
        } else {
          this.el.heapK.style.display = "none";
          this.el.heap.style.display = "none";
        }
      }
      if (this.el.gpu) this.el.gpu.textContent = `${t("perf.gpu")}: ${st.gpu}`;
    }
  }

  getStats() {
    return {
      mode: this.mode,
      fps: Math.round(this.smoothFps),
      low1Fps: Math.round(this.low1Fps),
      frameMs: Number(this.smoothMs.toFixed(2)),
      simMs: Number(this.smoothSim.toFixed(2)),
      renderMs: Number(this.smoothRender.toFixed(2)),
      ...this.renderer.frameStats,
    };
  }
}

// 3D Photo Mode Controller (仙境留影 · [F9])
// Freezes simulation while allowing free-orbit / wheel-zoom, live Film Stock & Sky Preset switching,
// Hide-UI toggle ([H]), and direct high-resolution PNG snapshot capture from the WebGL2 canvas!

import { t } from "../i18n.js";

export class PhotoModeController {
  constructor({
    canvas,
    renderer,
    bridge,
    onSetFilmStock,
    onSetSkyPreset,
    onExitPointerLock,
    onSyncFpsUi,
    onRenderFrame,
  }) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.bridge = bridge;
    this.onSetFilmStock = onSetFilmStock;
    this.onSetSkyPreset = onSetSkyPreset;
    this.onExitPointerLock = onExitPointerLock;
    this.onSyncFpsUi = onSyncFpsUi;
    this.onRenderFrame = onRenderFrame;

    this.active = false;
    this.toolbarHidden = false;
    this._statusTimer = null;

    this._mountDom();
    this._bindEvents();
  }

  _mountDom() {
    if (typeof document === "undefined") return;
    if (!document.getElementById("photo-shutter-flash")) {
      const flash = document.createElement("div");
      flash.id = "photo-shutter-flash";
      flash.className = "photo-shutter-flash";
      document.body.appendChild(flash);
    }
    if (!document.getElementById("photo-mode-hint")) {
      const hint = document.createElement("div");
      hint.id = "photo-mode-hint";
      hint.className = "photo-mode-hint hidden";
      hint.setAttribute("data-i18n", "photo.hiddenHint");
      hint.textContent = "按 [H] 顯示工具列 · 按 [F9 / ESC] 退出留影";
      document.body.appendChild(hint);
    }
    if (!document.getElementById("photo-mode-bar")) {
      const bar = document.createElement("div");
      bar.id = "photo-mode-bar";
      bar.className = "photo-mode-bar hidden";
      bar.setAttribute("role", "toolbar");
      bar.setAttribute("aria-label", "Photo Mode");
      bar.innerHTML = `
        <div class="photo-bar-head">
          <span class="photo-badge" data-i18n="photo.badge">📷 仙境留影</span>
          <span class="photo-tip" data-i18n="photo.orbitHint">拖曳旋轉視角 · 滾輪縮放焦距</span>
          <span id="photo-status-toast" class="photo-status-toast"></span>
        </div>
        <div class="photo-bar-controls">
          <div class="photo-group">
            <span class="photo-grp-lbl" data-i18n="photo.filmLbl">膠片</span>
            <button type="button" class="photo-chip active" data-photo-film="0" data-i18n="film.0">AgX 影院</button>
            <button type="button" class="photo-chip" data-photo-film="1" data-i18n="film.1">水墨仙卷</button>
            <button type="button" class="photo-chip" data-photo-film="2" data-i18n="film.2">國漫鮮彩</button>
          </div>
          <div class="photo-group">
            <span class="photo-grp-lbl" data-i18n="photo.skyLbl">天象</span>
            <button type="button" class="photo-chip" data-photo-sky="0" data-i18n="style.s0">自動</button>
            <button type="button" class="photo-chip" data-photo-sky="1" data-i18n="style.s1">🌅 晨曦</button>
            <button type="button" class="photo-chip" data-photo-sky="2" data-i18n="style.s2">☀ 碧晝</button>
            <button type="button" class="photo-chip" data-photo-sky="3" data-i18n="style.s3">🍁 楓霞</button>
            <button type="button" class="photo-chip" data-photo-sky="4" data-i18n="style.s4">🌙 霜月</button>
            <button type="button" class="photo-chip" data-photo-sky="5" data-i18n="style.s5">🌧 靈雨</button>
          </div>
          <div class="photo-group photo-actions">
            <button type="button" id="btn-photo-hide" class="photo-btn" data-i18n="photo.hideUi">隱藏工具 [H]</button>
            <button type="button" id="btn-photo-snap" class="photo-btn primary" data-i18n="photo.snap">📷 截取原圖 PNG</button>
            <button type="button" id="btn-photo-exit" class="photo-btn danger" data-i18n="photo.exit">退出 [F9]</button>
          </div>
        </div>
      `;
      document.body.appendChild(bar);
    }

    this.bar = document.getElementById("photo-mode-bar");
    this.hint = document.getElementById("photo-mode-hint");
    this.flash = document.getElementById("photo-shutter-flash");
    this.toast = document.getElementById("photo-status-toast");
  }

  _bindEvents() {
    if (!this.bar) return;
    this.bar.querySelectorAll("[data-photo-film]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.photoFilm) | 0;
        this.onSetFilmStock?.(idx);
        this.syncState();
      });
    });
    this.bar.querySelectorAll("[data-photo-sky]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.photoSky) >>> 0;
        this.onSetSkyPreset?.(idx);
        this.syncState();
      });
    });
    document.getElementById("btn-photo-hide")?.addEventListener("click", () => this.toggleToolbarHidden());
    document.getElementById("btn-photo-snap")?.addEventListener("click", () => this.captureSnapshot());
    document.getElementById("btn-photo-exit")?.addEventListener("click", () => this.exit());
  }

  syncState(hud = null) {
    if (!this.bar) return;
    const film = this.renderer?.filmStock ?? 0;
    const sky = Math.round(hud?.[188] ?? this.bridge?.hud?.[188] ?? 0);
    this.bar.querySelectorAll("[data-photo-film]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.photoFilm) === film);
    });
    this.bar.querySelectorAll("[data-photo-sky]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.photoSky) === sky);
    });
  }

  enter() {
    if (this.active) return true;
    this.active = true;
    this.toolbarHidden = false;
    document.body.classList.add("photo-mode");
    this.bar?.classList.remove("hidden");
    this.hint?.classList.add("hidden");
    this.onExitPointerLock?.();
    this.syncState();
    this.onSyncFpsUi?.();
    return true;
  }

  exit() {
    if (!this.active) return false;
    this.active = false;
    this.toolbarHidden = false;
    document.body.classList.remove("photo-mode");
    this.bar?.classList.add("hidden");
    this.hint?.classList.add("hidden");
    this.onSyncFpsUi?.();
    return true;
  }

  toggle(force) {
    const next = force !== undefined ? Boolean(force) : !this.active;
    return next ? this.enter() : this.exit();
  }

  toggleToolbarHidden() {
    if (!this.active) return;
    this.toolbarHidden = !this.toolbarHidden;
    this.bar?.classList.toggle("hidden", this.toolbarHidden);
    this.hint?.classList.toggle("hidden", !this.toolbarHidden);
  }

  captureSnapshot() {
    if (!this.canvas) return false;
    try {
      // Force an immediate fresh WebGL2 frame before reading back the default drawing buffer!
      this.onRenderFrame?.();
      const dataUrl = this.canvas.toDataURL("image/png");
      const now = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `fanren_photo_${stamp}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      if (this.flash) {
        this.flash.classList.remove("fire");
        void this.flash.offsetWidth;
        this.flash.classList.add("fire");
      }
      if (this.toast) {
        this.toast.textContent = t("photo.saved");
        clearTimeout(this._statusTimer);
        this._statusTimer = setTimeout(() => {
          if (this.toast) this.toast.textContent = "";
        }, 2400);
      }
      return true;
    } catch (err) {
      console.error("Photo snapshot failed:", err);
      return false;
    }
  }
}

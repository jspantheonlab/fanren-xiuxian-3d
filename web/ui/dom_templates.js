// Modular DOM Template Injector for AAA Subsystems
// Keeps web/index.html lean while mounting the Settings/Keybind Modal,
// Multi-Slot Save Manager Modal, Boss Telegraph Director HUD & Quick Buttons cleanly!

export function mountAaaTemplates() {
  if (typeof document === "undefined") return;

  // 1. Boss Encounter Telegraph HUD + Pattern Pill
  if (!document.getElementById("boss-telegraph-hud")) {
    const hudEl = document.getElementById("hud");
    if (hudEl) {
      const tele = document.createElement("div");
      tele.id = "boss-telegraph-hud";
      tele.className = "boss-telegraph-hud hidden";
      tele.innerHTML = `
        <div class="boss-telegraph-row">
          <span id="boss-tele-icon" class="boss-telegraph-icon">✦</span>
          <span id="boss-tele-label" data-i18n="tele.parry">破綻 · 化勁彈反</span>
        </div>
        <div class="boss-telegraph-bar"><div id="boss-tele-fill" class="boss-telegraph-fill"></div></div>
      `;
      hudEl.appendChild(tele);
    }
    const bossHead = document.querySelector("#boss-panel .boss-head") || document.getElementById("boss-phase-tag")?.parentElement;
    if (bossHead && !document.getElementById("boss-pattern-pill")) {
      const pill = document.createElement("span");
      pill.id = "boss-pattern-pill";
      pill.className = "boss-pattern-pill hidden";
      bossHead.appendChild(pill);
    }
  }

  // 2. Inject Settings & Save Slots buttons into Title Action Row and System Drawer
  const titleActions = document.querySelector("#title-overlay .title-actions") || document.getElementById("btn-start")?.parentElement;
  if (titleActions && !document.getElementById("btn-title-saves")) {
    const btnSaves = document.createElement("button");
    btnSaves.id = "btn-title-saves";
    btnSaves.className = "jade-btn";
    btnSaves.setAttribute("data-i18n", "saves.titleBtn");
    btnSaves.textContent = "存檔管理 · Saves";
    titleActions.appendChild(btnSaves);

    const btnSet = document.createElement("button");
    btnSet.id = "btn-title-settings";
    btnSet.className = "jade-btn";
    btnSet.setAttribute("data-i18n", "settings.titleBtn");
    btnSet.textContent = "⚙ 設定 · Settings";
    titleActions.appendChild(btnSet);
  }

  const sysDrawer = document.getElementById("sys-drawer");
  if (sysDrawer && !document.getElementById("btn-open-settings")) {
    const btnSet = document.createElement("button");
    btnSet.id = "btn-open-settings";
    btnSet.className = "sys-item";
    btnSet.type = "button";
    btnSet.innerHTML = `<svg class="sys-svg" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg><span data-i18n="settings.drawerBtn">系統設定 [O]</span>`;
    const btnSaves = document.createElement("button");
    btnSaves.id = "btn-open-saves";
    btnSaves.className = "sys-item";
    btnSaves.type = "button";
    btnSaves.innerHTML = `<svg class="sys-svg" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 3.5h8.5l2.5 2.5v10.5h-11z" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/><path d="M7 3.5v4h5v-4M7 16.5v-4.5h6v4.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg><span data-i18n="saves.drawerBtn">多槽存檔管理</span>`;
    const btnPhoto = document.createElement("button");
    btnPhoto.id = "btn-open-photo";
    btnPhoto.className = "sys-item";
    btnPhoto.type = "button";
    btnPhoto.innerHTML = `<svg class="sys-svg" viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="5.5" width="15" height="10.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.45"/><path d="M6.8 5.5l1.3-2h3.8l1.3 2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="10.7" r="2.8" fill="none" stroke="currentColor" stroke-width="1.4"/></svg><span data-i18n="photo.drawerBtn">仙境留影 [F9]</span>`;
    const localeRow = sysDrawer.querySelector(".sys-locale-row");
    if (localeRow && localeRow.nextSibling) {
      sysDrawer.insertBefore(btnSet, localeRow.nextSibling);
      sysDrawer.insertBefore(btnSaves, btnSet.nextSibling);
      sysDrawer.insertBefore(btnPhoto, btnSaves.nextSibling);
    } else {
      sysDrawer.prepend(btnPhoto);
      sysDrawer.prepend(btnSaves);
      sysDrawer.prepend(btnSet);
    }
  }

  // 3. AAA Settings & Keybind/Gamepad Remapping Modal (#settings-modal)
  if (!document.getElementById("settings-modal")) {
    const modal = document.createElement("div");
    modal.id = "settings-modal";
    modal.className = "modal-backdrop hidden";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = `
      <div class="aaa-modal-card">
        <div class="aaa-modal-head">
          <div>
            <h2 class="aaa-modal-title" data-i18n="settings.heading">系統設定 · AAA Engine Settings</h2>
            <div class="aaa-modal-sub" data-i18n="settings.sub">畫質渲染管線 · 空間3D音效 · 鍵位手把改鍵 · 模組與內容包</div>
          </div>
          <button id="btn-settings-close" class="jade-btn modal-close-btn" aria-label="Close">✕</button>
        </div>

        <div class="aaa-tabs" role="tablist">
          <button class="aaa-tab-btn active" data-stab="graphics" data-i18n="settings.tab.graphics">畫質渲染</button>
          <button class="aaa-tab-btn" data-stab="audio" data-i18n="settings.tab.audio">3D 音效</button>
          <button class="aaa-tab-btn" data-stab="controls" data-i18n="settings.tab.controls">鍵位與手把</button>
          <button class="aaa-tab-btn" data-stab="access" data-i18n="settings.tab.access">無障礙輔助</button>
          <button class="aaa-tab-btn" data-stab="modules" data-i18n="settings.tab.modules">模組與內容包</button>
        </div>

        <div class="aaa-modal-body">
          <!-- Graphics Tab -->
          <div class="aaa-tab-pane" data-spane="graphics">
            <div class="aaa-setting-grid">
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.gfx.quality">畫質檔位</span>
                <select id="set-quality" class="aaa-select">
                  <option value="2" data-i18n="quality.2">極致 Ultra</option>
                  <option value="1" data-i18n="quality.1">高畫質 High</option>
                  <option value="0" data-i18n="quality.0">流暢 Medium</option>
                </select>
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.gfx.scale">渲染解析度縮放</span>
                <div class="aaa-range-wrap">
                  <input id="set-render-scale" class="aaa-range" type="range" min="0.5" max="1.5" step="0.05" value="1.0" />
                  <span id="set-render-scale-val" class="aaa-setting-val">100%</span>
                </div>
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.gfx.shadows">即時日光陰影</span>
                <input id="set-shadows" class="aaa-toggle" type="checkbox" checked />
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.gfx.shadowRes">陰影解析度</span>
                <select id="set-shadow-res" class="aaa-select">
                  <option value="2048">2048 px</option>
                  <option value="1024">1024 px</option>
                  <option value="512">512 px</option>
                </select>
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.gfx.outlines">動漫水墨描邊</span>
                <input id="set-outlines" class="aaa-toggle" type="checkbox" checked />
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.gfx.bloom">HDR 劍氣輝光 (Bloom)</span>
                <input id="set-bloom" class="aaa-toggle" type="checkbox" checked />
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.gfx.film">膠片色彩風格</span>
                <select id="set-film" class="aaa-select">
                  <option value="0" data-i18n="film.0">AgX 影院</option>
                  <option value="1" data-i18n="film.1">水墨仙卷</option>
                  <option value="2" data-i18n="film.2">國漫鮮彩</option>
                </select>
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.gfx.perf">FPS 效能監控面板</span>
                <select id="set-perf-mode" class="aaa-select">
                  <option value="compact" data-i18n="settings.perf.compact">精簡顯示</option>
                  <option value="expanded" data-i18n="settings.perf.detailed">完整監控</option>
                  <option value="hidden" data-i18n="settings.perf.hidden">隱藏</option>
                </select>
              </div>
            </div>
          </div>

          <!-- Audio Tab -->
          <div class="aaa-tab-pane hidden" data-spane="audio">
            <div class="aaa-setting-grid">
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.aud.mute">全局靜音</span>
                <input id="set-mute" class="aaa-toggle" type="checkbox" />
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.aud.spatial">3D 空間 HRTF 音場</span>
                <input id="set-spatial" class="aaa-toggle" type="checkbox" checked />
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.aud.master">主音量 Master</span>
                <div class="aaa-range-wrap">
                  <input id="set-vol-master" class="aaa-range" type="range" min="0" max="1" step="0.05" value="0.85" />
                  <span id="set-vol-master-val" class="aaa-setting-val">85%</span>
                </div>
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.aud.bgm">配樂音量 BGM</span>
                <div class="aaa-range-wrap">
                  <input id="set-vol-bgm" class="aaa-range" type="range" min="0" max="1" step="0.05" value="0.65" />
                  <span id="set-vol-bgm-val" class="aaa-setting-val">65%</span>
                </div>
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.aud.sfx">戰鬥音效 SFX</span>
                <div class="aaa-range-wrap">
                  <input id="set-vol-sfx" class="aaa-range" type="range" min="0" max="1" step="0.05" value="0.90" />
                  <span id="set-vol-sfx-val" class="aaa-setting-val">90%</span>
                </div>
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.aud.amb">山谷環境音 Ambience</span>
                <div class="aaa-range-wrap">
                  <input id="set-vol-amb" class="aaa-range" type="range" min="0" max="1" step="0.05" value="0.55" />
                  <span id="set-vol-amb-val" class="aaa-setting-val">55%</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Controls & Keybinds Tab -->
          <div class="aaa-tab-pane hidden" data-spane="controls">
            <div class="aaa-gp-banner">
              <span id="set-gp-status" data-i18n="settings.ctrl.gpWait">手把狀態：未偵測（插入 Xbox / PlayStation 手把即自動啟用）</span>
              <label style="display:flex;align-items:center;gap:6px;">
                <span data-i18n="settings.ctrl.gpEnable">啟用手把</span>
                <input id="set-gamepad" class="aaa-toggle" type="checkbox" checked />
              </label>
            </div>
            <div class="aaa-setting-grid">
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.ctrl.mouseSens">滑鼠視角靈敏度</span>
                <div class="aaa-range-wrap">
                  <input id="set-mouse-sens" class="aaa-range" type="range" min="0.3" max="2.5" step="0.05" value="1.0" />
                  <span id="set-mouse-sens-val" class="aaa-setting-val">1.00×</span>
                </div>
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.ctrl.touchSens">觸控視角靈敏度</span>
                <div class="aaa-range-wrap">
                  <input id="set-touch-sens" class="aaa-range" type="range" min="0.4" max="2.5" step="0.05" value="1.0" />
                  <span id="set-touch-sens-val" class="aaa-setting-val">1.00×</span>
                </div>
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.ctrl.invertY">反轉垂直視角 (Invert Y)</span>
                <input id="set-invert-y" class="aaa-toggle" type="checkbox" />
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.ctrl.rebindHint">點擊任意鍵位後按下新按鍵改鍵</span>
                <button id="btn-reset-keybinds" class="aaa-sm-btn" data-i18n="settings.ctrl.resetKeys">恢復預設鍵位</button>
              </div>
            </div>
            <div id="set-keybind-grid" class="aaa-keybind-grid"></div>
          </div>

          <!-- Accessibility Tab -->
          <div class="aaa-tab-pane hidden" data-spane="access">
            <div class="aaa-setting-grid">
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.acc.uiScale">介面字體縮放</span>
                <div class="aaa-range-wrap">
                  <input id="set-ui-scale" class="aaa-range" type="range" min="0.85" max="1.20" step="0.05" value="1.0" />
                  <span id="set-ui-scale-val" class="aaa-setting-val">100%</span>
                </div>
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.acc.dmgNum">顯示3D浮動傷害數字</span>
                <input id="set-dmg-nums" class="aaa-toggle" type="checkbox" checked />
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.acc.reducedShake">減輕鏡頭震動</span>
                <input id="set-reduced-shake" class="aaa-toggle" type="checkbox" />
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.acc.hcTele">高對比破綻／紅光警示</span>
                <input id="set-hc-tele" class="aaa-toggle" type="checkbox" />
              </div>
              <div class="aaa-setting-row">
                <span class="aaa-setting-lbl" data-i18n="settings.acc.objBeacon">顯示 3D 任務目標距離指針</span>
                <input id="set-obj-beacon" class="aaa-toggle" type="checkbox" checked />
              </div>
            </div>
          </div>

          <!-- Modules & Content Packs Tab -->
          <div class="aaa-tab-pane hidden" data-spane="modules">
            <div id="aaa-mod-summary" class="aaa-mod-summary"></div>
            <div class="aaa-pack-box">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <strong data-i18n="settings.mod.packTitle">動態載入內容包 / Mod Manifest (JSON)</strong>
                <button id="btn-load-sample-pack" class="aaa-sm-btn" data-i18n="settings.mod.sample">填入範例 Pack</button>
              </div>
              <textarea id="aaa-pack-json" class="aaa-pack-textarea" placeholder='{"id":"custom.pack","name":"My Pack","version":"1.0.0","artifacts":[]}'></textarea>
              <div style="display:flex;gap:8px;align-items:center;">
                <button id="btn-apply-pack" class="aaa-sm-btn primary" data-i18n="settings.mod.load">載入並註冊內容包</button>
                <span id="aaa-pack-status" class="aaa-pack-status"></span>
              </div>
              <div id="aaa-pack-list" class="aaa-pack-list"></div>
            </div>
          </div>
        </div>

        <div class="aaa-modal-foot">
          <button id="btn-settings-reset" class="aaa-sm-btn danger" data-i18n="settings.resetAll">全部恢復預設</button>
          <button id="btn-settings-done" class="aaa-sm-btn primary" data-i18n="settings.done">完成並返回</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  // 4. Multi-Slot Save Manager Modal (#saves-modal)
  if (!document.getElementById("saves-modal")) {
    const modal = document.createElement("div");
    modal.id = "saves-modal";
    modal.className = "modal-backdrop hidden";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = `
      <div class="aaa-modal-card">
        <div class="aaa-modal-head">
          <div>
            <h2 class="aaa-modal-title" data-i18n="saves.heading">仙途玉簡 · 多槽存檔管理</h2>
            <div class="aaa-modal-sub" data-i18n="saves.sub">支援 3 個獨立修仙存檔槽 + 自動存檔，以及 JSON 備份匯出／匯入</div>
          </div>
          <button id="btn-saves-close" class="jade-btn modal-close-btn" aria-label="Close">✕</button>
        </div>
        <div class="aaa-modal-body">
          <div id="save-slot-list" class="save-slot-list"></div>
          <input id="save-import-file" type="file" accept=".json,application/json" class="hidden" />
        </div>
        <div class="aaa-modal-foot">
          <span id="saves-status" class="aaa-pack-status"></span>
          <button id="btn-saves-done" class="aaa-sm-btn primary" data-i18n="saves.done">關閉</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }
}

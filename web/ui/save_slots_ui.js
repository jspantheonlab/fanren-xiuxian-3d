// AAA Multi-Slot Save Manager Modal UI Controller
// Displays 3 Cultivation Slots + Auto-Save, handles Save/Load/Export JSON/Import JSON/Delete.

import { t } from "../i18n.js";
import { REALMS, ZONES, formatTimerClock } from "./locale_helpers.js";

export class SaveSlotsUI {
  constructor({ saveManager, bridge, getStory, onSlotLoaded, onClose }) {
    this.saveManager = saveManager;
    this.bridge = bridge;
    this.getStory = getStory;
    this.onSlotLoaded = onSlotLoaded;
    this.onClose = onClose;

    this.modal = document.getElementById("saves-modal");
    this.listEl = document.getElementById("save-slot-list");
    this.statusEl = document.getElementById("saves-status");
    this.importInput = document.getElementById("save-import-file");
    this._importTargetSlot = "slot-1";
    this._canSaveNow = false;

    this._bindEvents();
  }

  isOpen() {
    return Boolean(this.modal && !this.modal.classList.contains("hidden"));
  }

  open(canSaveNow = false) {
    if (!this.modal) return;
    this._canSaveNow = Boolean(canSaveNow);
    if (this.statusEl) this.statusEl.textContent = "";
    this.modal.classList.remove("hidden");
    this.render();
  }

  close() {
    if (!this.modal) return;
    this.modal.classList.add("hidden");
    if (this.onClose) this.onClose();
  }

  _bindEvents() {
    if (!this.modal) return;
    const close = () => this.close();
    document.getElementById("btn-saves-close")?.addEventListener("click", close);
    document.getElementById("btn-saves-done")?.addEventListener("click", close);
    this.modal.addEventListener("click", (e) => {
      if (e.target === this.modal) close();
    });

    this.importInput?.addEventListener("change", async () => {
      const file = this.importInput.files?.[0];
      this.importInput.value = "";
      if (!file) return;
      try {
        const text = await file.text();
        this.saveManager.importSlotJson(text, this._importTargetSlot);
        if (this.statusEl) this.statusEl.textContent = t("saves.importedOk");
        this.render();
      } catch (err) {
        if (this.statusEl) this.statusEl.textContent = `⚠ ${err.message}`;
      }
    });
  }

  _slotDisplayName(slotId) {
    if (slotId === "autosave") return t("saves.slot.auto");
    const num = slotId.split("-")[1] || "1";
    return t("saves.slot.named", { num });
  }

  render() {
    if (!this.listEl) return;
    const slots = this.saveManager.listSlots();
    this.listEl.innerHTML = "";

    for (const s of slots) {
      const card = document.createElement("div");
      card.className = "save-slot-card"
        + (s.active ? " active-slot" : "")
        + (s.isAuto ? " auto-slot" : "");

      const meta = document.createElement("div");
      meta.className = "save-slot-meta";

      const title = document.createElement("div");
      title.className = "save-slot-name";
      title.textContent = this._slotDisplayName(s.slotId);
      if (s.active) {
        const badge = document.createElement("span");
        badge.className = "save-slot-badge";
        badge.textContent = t("saves.activeBadge");
        title.appendChild(badge);
      }
      meta.appendChild(title);

      if (s.record) {
        const sm = s.record.summary || {};
        const realm = REALMS[Math.min(REALMS.length - 1, Math.max(0, sm.realm || 0))];
        const zone = ZONES[Math.min(ZONES.length - 1, Math.max(0, sm.zone || 0))];
        const dtStr = s.record.updatedAt ? new Date(s.record.updatedAt).toLocaleString() : "";
        const info = document.createElement("div");
        info.className = "save-slot-info";
        info.textContent = `${realm.zh} · ${zone.zh} · ${t("res.stones")} ${sm.stones || 0} · ${t("saves.playtime")} ${formatTimerClock(s.record.playtimeSec || 0)} · ${dtStr}`;
        meta.appendChild(info);
      } else {
        const empty = document.createElement("div");
        empty.className = "save-slot-empty";
        empty.textContent = t("saves.empty");
        meta.appendChild(empty);
      }

      const actions = document.createElement("div");
      actions.className = "save-slot-actions";

      if (!s.isAuto) {
        const btnSave = document.createElement("button");
        btnSave.className = "aaa-sm-btn primary";
        btnSave.textContent = t("saves.btn.save");
        btnSave.disabled = !this._canSaveNow;
        btnSave.addEventListener("click", () => {
          const story = this.getStory ? this.getStory() : null;
          this.saveManager.saveToSlot(s.slotId, this.bridge, story?.chronicle || null);
          if (this.statusEl) this.statusEl.textContent = t("saves.savedOk", { slot: this._slotDisplayName(s.slotId) });
          this.render();
        });
        actions.appendChild(btnSave);
      }

      const btnLoad = document.createElement("button");
      btnLoad.className = "aaa-sm-btn";
      btnLoad.textContent = t("saves.btn.load");
      btnLoad.disabled = !s.record;
      btnLoad.addEventListener("click", () => {
        const story = this.getStory ? this.getStory() : null;
        const ok = this.saveManager.loadFromSlot(s.slotId, this.bridge, story);
        if (ok) {
          this.close();
          if (this.onSlotLoaded) this.onSlotLoaded(s.slotId);
        }
      });
      actions.appendChild(btnLoad);

      const btnExport = document.createElement("button");
      btnExport.className = "aaa-sm-btn";
      btnExport.textContent = t("saves.btn.export");
      btnExport.disabled = !s.record;
      btnExport.addEventListener("click", () => {
        const json = this.saveManager.exportSlotJson(s.slotId);
        if (!json) return;
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `fanren-${s.slotId}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (this.statusEl) this.statusEl.textContent = t("saves.exportedOk");
      });
      actions.appendChild(btnExport);

      if (!s.isAuto) {
        const btnImport = document.createElement("button");
        btnImport.className = "aaa-sm-btn";
        btnImport.textContent = t("saves.btn.import");
        btnImport.addEventListener("click", () => {
          this._importTargetSlot = s.slotId;
          this.importInput?.click();
        });
        actions.appendChild(btnImport);
      }

      const btnDel = document.createElement("button");
      btnDel.className = "aaa-sm-btn danger";
      btnDel.textContent = t("saves.btn.delete");
      btnDel.disabled = !s.record;
      btnDel.addEventListener("click", () => {
        this.saveManager.deleteSlot(s.slotId);
        if (this.statusEl) this.statusEl.textContent = t("saves.deletedOk");
        this.render();
      });
      actions.appendChild(btnDel);

      card.appendChild(meta);
      card.appendChild(actions);
      this.listEl.appendChild(card);
    }
  }
}

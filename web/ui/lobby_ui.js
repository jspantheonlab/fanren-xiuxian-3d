// WebRTC P2P Multiplayer Battle (1v1 PvP) & Co-op Lobby Controller

import { t } from "../i18n.js";
import { P2PBattleNet, normalizeRoomCode } from "../p2p_net.js";
import { IN } from "../engine/abi_layout.js";

export class LobbyController {
  constructor({
    bridge,
    audio,
    input,
    closeAllModals,
    exitPointerLock,
    requestPointerLock,
    isDesktopMode,
    syncFpsUi,
  }) {
    this.bridge = bridge;
    this.audio = audio;
    this.input = input;
    this.closeAllModals = closeAllModals;
    this.exitPointerLock = exitPointerLock;
    this.requestPointerLock = requestPointerLock;
    this.isDesktopMode = isDesktopMode;
    this.syncFpsUi = syncFpsUi;

    this.selectedMode = "pvp";
    this.localKoSentForRound = false;
    this.lastSyncedZone = 0;
    this.suppressZoneBroadcast = false;
    this.wasRemoteConnected = false;
    this._prevPx = 0;
    this._prevPz = 0;

    this.modal = document.getElementById("p2p-modal");
    this.statusEl = document.getElementById("p2p-status");
    this.nameInput = document.getElementById("p2p-name-input");
    this.joinInput = document.getElementById("p2p-join-input");
    this.roomBox = document.getElementById("p2p-room-box");
    this.roomCodeEl = document.getElementById("p2p-room-code");
    this.connectedBar = document.getElementById("p2p-connected-bar");
    this.sdpBox = document.getElementById("p2p-sdp-box");
    this.btnOpen = document.getElementById("btn-p2p");
    this.btnBadge = document.getElementById("p2p-btn-badge");

    this.hudEl = {
      pvpHud: document.getElementById("pvp-hud"),
      meName: document.getElementById("pvp-me-name"),
      peerName: document.getElementById("pvp-peer-name"),
      scoreMe: document.getElementById("pvp-score-me"),
      scorePeer: document.getElementById("pvp-score-peer"),
      modeLbl: document.getElementById("pvp-mode-lbl"),
      rivalStatus: document.getElementById("pvp-rival-status"),
      rivalShield: document.getElementById("pvp-rival-shield"),
      rivalHpText: document.getElementById("pvp-rival-hp-text"),
      rivalFill: document.getElementById("pvp-rival-fill"),
      countdown: document.getElementById("pvp-countdown"),
      result: document.getElementById("pvp-result"),
      resultTitle: document.getElementById("pvp-result-title"),
      resultSub: document.getElementById("pvp-result-sub"),
    };

    this.p2p = new P2PBattleNet({
      onStatus: (summary) => this._updateP2pUi(summary),
      onConnect: () => {
        this.audio.init();
        this.modal?.classList.add("hidden");
      },
      onStartRound: (isHost, isPvp) => {
        this.localKoSentForRound = false;
        this.audio.init();
        this.modal?.classList.add("hidden");
        this.bridge.pvpStartRound(isHost, isPvp);
        this.lastSyncedZone = isPvp ? 4 : 0;
      },
      onPvpHit: (dmg, fx, x, z) => {
        const newHp = this.bridge.pvpApplyHit(dmg, fx >>> 0, x, z);
        if (newHp <= 0.001 && !this.localKoSentForRound) {
          this.localKoSentForRound = true;
          this.p2p.sendLocalKo();
        }
      },
      onRemoteKo: () => {
        this.bridge.pvpLocalWin();
      },
      onCoopEnemyDmg: (idx, dmg) => {
        this.bridge.coopApplyEnemyDmg(idx | 0, dmg);
      },
      onCoopZone: (zone) => {
        if (zone >= 0 && zone <= 3) {
          this.suppressZoneBroadcast = true;
          this.bridge.enterZone(zone);
          this.lastSyncedZone = zone;
          this.suppressZoneBroadcast = false;
        }
      },
      onDisconnect: () => {
        this.localKoSentForRound = false;
        this.roomBox?.classList.add("hidden");
        this.bridge.netSetRemote(null);
      },
    });

    this._bindAll();
    this._checkInviteUrl();
  }

  _updateP2pUi(summary) {
    if (this.statusEl) this.statusEl.textContent = summary.statusText;
    if (this.connectedBar) this.connectedBar.classList.toggle("hidden", !summary.connected);
    if (this.btnOpen) this.btnOpen.classList.toggle("connected", summary.connected);
    if (this.btnBadge) {
      this.btnBadge.textContent = summary.connected
        ? (summary.rttMs > 0 ? `${summary.rttMs}ms` : "LIVE")
        : "P2P";
    }
    const rttEl = document.getElementById("pvp-rtt");
    if (rttEl) rttEl.textContent = summary.rttMs > 0 ? `P2P ${summary.rttMs} ms` : "P2P LIVE";
  }

  _buildInviteUrl() {
    const param = this.p2p.mode === "coop" ? "coop" : "duel";
    return `${location.origin}${location.pathname}?${param}=${encodeURIComponent(this.p2p.roomCode)}`;
  }

  openModal() {
    if (!this.modal) return;
    this.closeAllModals();
    this.modal.classList.remove("hidden");
    this.exitPointerLock();
    this.syncFpsUi();
  }

  _bindAll() {
    this.btnOpen?.addEventListener("click", () => {
      this.audio.init();
      const wasHidden = this.modal?.classList.contains("hidden");
      this.closeAllModals();
      if (wasHidden && this.modal) {
        this.modal.classList.remove("hidden");
        this.exitPointerLock();
      }
      this.syncFpsUi();
    });

    document.querySelectorAll("[data-p2p-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.selectedMode = btn.dataset.p2pMode === "coop" ? "coop" : "pvp";
        document.querySelectorAll("[data-p2p-mode]").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    document.getElementById("btn-p2p-host")?.addEventListener("click", async () => {
      this.audio.init();
      try {
        const code = await this.p2p.hostRoom(this.selectedMode, this.nameInput?.value);
        if (this.roomCodeEl) this.roomCodeEl.textContent = code;
        this.roomBox?.classList.remove("hidden");
      } catch (err) {
        if (this.statusEl) this.statusEl.textContent = t("p2p.hostFail", { err: err.message || err });
      }
    });

    document.getElementById("btn-p2p-copy")?.addEventListener("click", async () => {
      if (!this.p2p.roomCode) return;
      const url = this._buildInviteUrl();
      try {
        await navigator.clipboard.writeText(url);
        if (this.statusEl) this.statusEl.textContent = t("p2p.copied", { code: this.p2p.roomCode });
      } catch {
        if (this.statusEl) this.statusEl.textContent = t("p2p.shareManual", { url });
      }
    });

    document.getElementById("btn-p2p-dualtab")?.addEventListener("click", () => {
      if (!this.p2p.roomCode) return;
      window.open(this._buildInviteUrl(), "_blank", "noopener");
    });

    document.getElementById("btn-p2p-join")?.addEventListener("click", async () => {
      this.audio.init();
      const code = normalizeRoomCode(this.joinInput?.value || "");
      if (this.joinInput) this.joinInput.value = code;
      try {
        await this.p2p.joinRoom(code, this.nameInput?.value);
      } catch (err) {
        if (this.statusEl) this.statusEl.textContent = t("p2p.joinFail", { err: err.message || err });
      }
    });

    document.getElementById("btn-p2p-start-pvp")?.addEventListener("click", () => {
      this.p2p.startRound("pvp");
      if (this.isDesktopMode()) { this.modal?.classList.add("hidden"); this.requestPointerLock(); this.syncFpsUi(); }
    });
    document.getElementById("btn-p2p-start-coop")?.addEventListener("click", () => {
      this.p2p.startRound("coop");
      if (this.isDesktopMode()) { this.modal?.classList.add("hidden"); this.requestPointerLock(); this.syncFpsUi(); }
    });
    document.getElementById("btn-p2p-disconnect")?.addEventListener("click", () => {
      this.p2p.disconnect();
      this.bridge.enterZone(0);
    });
    document.getElementById("btn-pvp-rematch")?.addEventListener("click", () => {
      if (this.p2p.isConnected) {
        this.p2p.startRound("pvp");
        if (this.isDesktopMode()) { this.hudEl.result?.classList.add("hidden"); this.requestPointerLock(); this.syncFpsUi(); }
      }
    });
    document.getElementById("btn-pvp-leave")?.addEventListener("click", () => {
      this.p2p.disconnect();
      this.bridge.enterZone(0);
    });

    // Offline Manual Compressed SDP Direct Connect (Zero Internet / LAN / Tailscale)
    document.getElementById("btn-p2p-off-offer")?.addEventListener("click", async () => {
      this.audio.init();
      try {
        const token = await this.p2p.createOfflineOffer(this.selectedMode, this.nameInput?.value);
        if (this.sdpBox) { this.sdpBox.value = token; this.sdpBox.select(); }
        try { await navigator.clipboard.writeText(token); } catch {}
      } catch (err) {
        if (this.statusEl) this.statusEl.textContent = t("p2p.genFail", { err: err.message || err });
      }
    });
    document.getElementById("btn-p2p-off-accept")?.addEventListener("click", async () => {
      this.audio.init();
      try {
        const ans = await this.p2p.acceptOfflineOffer(this.sdpBox?.value || "", this.nameInput?.value);
        if (this.sdpBox) { this.sdpBox.value = ans; this.sdpBox.select(); }
        try { await navigator.clipboard.writeText(ans); } catch {}
      } catch (err) {
        if (this.statusEl) this.statusEl.textContent = t("p2p.decodeFail", { err: err.message || err });
      }
    });
    document.getElementById("btn-p2p-off-apply")?.addEventListener("click", async () => {
      this.audio.init();
      try {
        await this.p2p.applyOfflineAnswer(this.sdpBox?.value || "");
      } catch (err) {
        if (this.statusEl) this.statusEl.textContent = t("p2p.applyFail", { err: err.message || err });
      }
    });
  }

  _checkInviteUrl() {
    const urlParams = new URLSearchParams(location.search);
    const inviteCode = normalizeRoomCode(urlParams.get("duel") || urlParams.get("coop") || "");
    if (inviteCode.length >= 4) {
      const isCoopLink = Boolean(urlParams.get("coop") && !urlParams.get("duel"));
      this.selectedMode = isCoopLink ? "coop" : "pvp";
      if (this.nameInput) this.nameInput.value = isCoopLink ? t("p2p.defaultCoopJoiner") : t("p2p.defaultJoiner");
      if (this.joinInput) this.joinInput.value = inviteCode;
      this.input.pulseBit(IN.START_GAME);
      this.modal?.classList.remove("hidden");
      this.p2p.joinRoom(inviteCode, this.nameInput?.value).catch((err) => {
        if (this.statusEl) this.statusEl.textContent = t("p2p.autoJoinFail", { err: err.message || err });
      });
    }
  }

  syncLocale() {
    if (this.nameInput && (this.nameInput.value === "韓立" || this.nameInput.value === "韩立" || this.nameInput.value === "Han Li")) {
      this.nameInput.value = t("p2p.defaultMe");
    }
  }

  stepIncoming(dt) {
    if (this.p2p.isConnected) {
      this.wasRemoteConnected = true;
      this.bridge.netSetRemote(this.p2p.stepInterpolation(dt));
    } else if (this.wasRemoteConnected) {
      this.wasRemoteConnected = false;
      this.bridge.netSetRemote(null);
    }
  }

  stepOutgoing() {
    if (!this.p2p.isConnected) return;
    const out = this.bridge.pvpConsumeOut();
    if (out) {
      if (out[0] > 0.01) this.p2p.sendPvpHit(out[0], out[1], out[2], out[3]);
      if (out[5] > 0.01 && out[4] >= 0) this.p2p.sendCoopEnemyDmg(Math.round(out[4]), out[5]);
    }
  }

  broadcastLocal(hud, header, dt, now) {
    const px = header[58], py = header[59], pz = header[60];
    const vx = (px - this._prevPx) / dt;
    const vz = (pz - this._prevPz) / dt;
    this._prevPx = px;
    this._prevPz = pz;

    if (!this.p2p.isConnected) return;
    const curZone = Math.round(hud[150] || 0);
    if (!this.suppressZoneBroadcast && !this.p2p.isPvp && curZone !== this.lastSyncedZone && curZone <= 3) {
      this.lastSyncedZone = curZone;
      this.p2p.sendZoneSync(curZone);
    }
    this.p2p.sendLocalState({
      zone: curZone,
      alive: hud[1] > 0.01,
      x: px, y: py, z: pz,
      vx, vz,
      yaw: hud[46],
      hp: hud[1], maxHp: hud[2],
      qi: hud[3], maxQi: hud[4],
      realm: Math.round(hud[7]),
      flying: hud[11] > 0.5,
      meditating: hud[12] > 0.5,
      wingsActive: (Math.round(hud[191] || 0) & 1) !== 0,
      shieldTimer: hud[156] || 0,
      arrayActive: hud[42] > 0.5,
      arrayX: hud[157] || px,
      arrayY: hud[158] || py,
      arrayZ: hud[159] || pz,
      attackCd: hud[40] || 0,
      hitFlash: hud[41] || 0,
      walkPhase: header[61] || 0,
      moveSpeed: header[57] || 0,
    }, now);
  }

  updateHud(hud) {
    const el = this.hudEl;
    const netOn = hud[138] > 0.5 && this.p2p.isConnected;
    const isPvpMode = hud[139] > 0.5;
    const matchState = Math.round(hud[140] || 0);
    const matchTimer = hud[141] || 0;

    if (el.pvpHud) {
      el.pvpHud.classList.toggle("hidden", !netOn);
      el.pvpHud.classList.toggle("coop-mode", !isPvpMode);
      if (netOn) {
        if (el.meName) el.meName.textContent = this.p2p.localName;
        if (el.peerName) el.peerName.textContent = this.p2p.peerName;
        if (el.scoreMe) el.scoreMe.textContent = String(Math.round(hud[142] || 0));
        if (el.scorePeer) el.scorePeer.textContent = String(Math.round(hud[143] || 0));
        if (el.modeLbl) el.modeLbl.textContent = isPvpMode ? "VS" : t("hud.pvpModeCoop");
        const rHp = Math.max(0, hud[144] || 0);
        const rMax = Math.max(1, hud[145] || 600);
        if (el.rivalStatus) el.rivalStatus.textContent = isPvpMode ? t("hud.pvpRivalPvp") : t("hud.pvpRivalCoop");
        if (el.rivalShield) el.rivalShield.classList.toggle("hidden", (hud[148] || 0) <= 0.05);
        if (el.rivalHpText) el.rivalHpText.textContent = `${Math.round(rHp)} / ${Math.round(rMax)}`;
        if (el.rivalFill) el.rivalFill.style.width = `${Math.min(100, (rHp / rMax) * 100)}%`;
      }
    }
    if (el.countdown) {
      const showCd = netOn && isPvpMode && matchState === 1;
      el.countdown.classList.toggle("hidden", !showCd);
      if (showCd) el.countdown.textContent = String(Math.max(1, Math.ceil(matchTimer)));
    }
    if (el.result) {
      const showRes = netOn && isPvpMode && (matchState === 3 || matchState === 4);
      el.result.classList.toggle("hidden", !showRes);
      if (showRes) {
        this.exitPointerLock();
        const won = matchState === 3;
        if (el.resultTitle) el.resultTitle.textContent = won ? t("hud.pvpWin") : t("hud.pvpLose");
        if (el.resultSub) {
          el.resultSub.textContent = won
            ? t("hud.pvpWinSub", { me: this.p2p.localName, peer: this.p2p.peerName })
            : t("hud.pvpLoseSub", { peer: this.p2p.peerName });
        }
      }
    }
  }
}

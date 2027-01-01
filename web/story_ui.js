// 《凡人修仙傳 · 黃楓血禁》 五卷劇情引擎：破框半身立繪劇院、側翼竹簡抉擇、水墨神識傳音與雙欄仙途卷宗 [N]
import { t, onLocaleChange } from "./i18n.js";
import {
  STORY_STORAGE_KEY,
  CHARACTERS,
  STORY_VOLUMES,
  STORY_SCENES,
  JADE_SLIPS,
  STORY_WHISPERS,
  ASCENSION_ENDINGS,
  resolveStoryObjective,
  buildNpcConversation,
  resolveAscensionEnding,
} from "./story_data.js";

const CAST_ORDER = ["hanli", "nangong", "lihuayuan", "yinyue", "mojiaowang", "xuangu", "xueyan", "leijiao"];
const getVolKanji = (i) => t(`story.volKanji.${i}`);
const getSlipKanji = (i) => t(`story.slipKanji.${i}`);

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderPortraitImg(char, cls = "story-portrait-img", faceCrop = false) {
  if (!char || !char.portraitSrc) return "";
  const style = faceCrop
    ? `style="--face-pos:${char.facePos || "50% 35%"};--face-zoom:${char.faceZoom || 1.36}"`
    : "";
  return `<img class="${cls}" src="${char.portraitSrc}" alt="${escapeHtml(char.name)}" draggable="false" decoding="async" ${style} />`;
}

function defaultChronicle() {
  return {
    version: 1,
    currentVolume: 1,
    completedScenes: [],
    choices: {},
    dao: { cautious: 0, sword: 0, bond: 0 },
    flags: {
      talkedNangong: false,
      talkedLi: false,
      whispersSeen: {},
    },
  };
}

function loadChronicle() {
  try {
    const raw = localStorage.getItem(STORY_STORAGE_KEY);
    if (!raw) return defaultChronicle();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return defaultChronicle();
    const base = defaultChronicle();
    return {
      version: 1,
      currentVolume: Math.min(5, Math.max(1, Number(parsed.currentVolume) || 1)),
      completedScenes: Array.isArray(parsed.completedScenes) ? parsed.completedScenes.slice(0, 32) : [],
      choices: parsed.choices && typeof parsed.choices === "object" ? { ...parsed.choices } : {},
      dao: {
        cautious: Number(parsed.dao?.cautious) || 0,
        sword: Number(parsed.dao?.sword) || 0,
        bond: Number(parsed.dao?.bond) || 0,
      },
      flags: {
        talkedNangong: Boolean(parsed.flags?.talkedNangong),
        talkedLi: Boolean(parsed.flags?.talkedLi),
        whispersSeen: parsed.flags?.whispersSeen && typeof parsed.flags.whispersSeen === "object"
          ? { ...parsed.flags.whispersSeen }
          : {},
      },
    };
  } catch {
    return defaultChronicle();
  }
}

export class StoryController {
  constructor(hooks) {
    this.hooks = hooks; // { audio, grantReward, saveNow, exitPointerLock, syncFpsUi, closeOtherModals, openPavilion, claimNangong, triggerInkPulse }
    this.chronicle = loadChronicle();
    this.lastHud = null;

    // Live runtime tracking for organic triggers
    this.prevState = -1;
    this.prevZone = 0;
    this.prevBossKind = 0;
    this.prevBossPhase = 0;
    this.prevBossesSlain = -1;
    this.prevClearedMask = -1;
    this.prevChestsMask = -1;
    this.prevRealm = -1;
    this.prevTrib = 0;
    this.prevNoticeCode = 0;
    this.pendingScenes = [];
    this.delayUntil = 0;

    // Active UI state
    this.chapterCardTimer = null;
    this.chapterCardCallback = null;
    this.activeScene = null;       // { id, lines, idx, choices, replay, replyLine, nextVolume, npcMode, npcActions }
    this.lastDlgSpeaker = null;
    this.typingFull = "";
    this.typingShown = 0;
    this.typingTimer = null;
    this.whisperTimer = null;
    this.chronicleTab = "volumes";
    this.selectedChronVol = this.chronicle.currentVolume || 1;
    this.showcaseCharId = null;

    // DOM elements
    this.dom = {
      chapterCard: document.getElementById("chapter-card"),
      chapterNum: document.getElementById("chapter-card-num"),
      chapterTitle: document.getElementById("chapter-card-title"),
      chapterCouplet1: document.getElementById("chapter-card-c1"),
      chapterCouplet2: document.getElementById("chapter-card-c2"),
      chapterEn: document.getElementById("chapter-card-en"),

      dlgWrap: document.getElementById("story-dialogue"),
      dlgStage: document.querySelector("#story-dialogue .story-stage"),
      dlgPortraitStage: document.getElementById("story-dlg-portrait-stage"),
      dlgPortrait: document.getElementById("story-dlg-portrait"),
      dlgSeal: document.getElementById("story-dlg-seal"),
      dlgName: document.getElementById("story-dlg-name"),
      dlgRole: document.getElementById("story-dlg-role"),
      dlgTag: document.getElementById("story-dlg-tag"),
      dlgText: document.getElementById("story-dlg-text"),
      dlgChoices: document.getElementById("story-dlg-choices"),
      dlgNext: document.getElementById("story-dlg-next"),
      dlgSkip: document.getElementById("story-dlg-skip"),

      whisperWrap: document.getElementById("story-whisper"),
      whisperPortrait: document.getElementById("story-whisper-portrait"),
      whisperSpeaker: document.getElementById("story-whisper-speaker"),
      whisperText: document.getElementById("story-whisper-text"),

      chronicleModal: document.getElementById("chronicle-modal"),
      chronicleBody: document.getElementById("chronicle-body"),
      chronicleShowcase: document.getElementById("chronicle-showcase"),
      chronicleVolBadge: document.getElementById("chronicle-vol-badge"),
      chronicleDaoCautious: document.getElementById("chronicle-dao-c"),
      chronicleDaoSword: document.getElementById("chronicle-dao-s"),
      chronicleDaoMarker: document.getElementById("chronicle-dao-marker"),
      chronicleDaoVerdict: document.getElementById("chronicle-dao-verdict"),
      chronicleSlipsCount: document.getElementById("chronicle-slips-count"),
      chronicleCastCount: document.getElementById("chronicle-cast-count"),
    };

    this._bindEvents();
    this._preloadPortraits();
    onLocaleChange(() => this.refreshLocale());
  }

  refreshLocale() {
    if (this.dom.chronicleModal && !this.dom.chronicleModal.classList.contains("hidden")) {
      this.renderChronicle();
      if (this.showcaseCharId) this.openShowcase(this.showcaseCharId);
    }
    if (this.activeScene && this.dom.dlgWrap && !this.dom.dlgWrap.classList.contains("hidden")) {
      if (this.activeScene.npcMode && this.activeScene.npcId && this.lastHud) {
        const convo = buildNpcConversation(this.activeScene.npcId, this.lastHud, this.chronicle);
        this.activeScene.title = convo.title;
        this.activeScene.lines = [{ speaker: convo.speaker, text: convo.text }];
        this.activeScene.npcActions = convo.actions;
        this._renderCurrentLine();
      } else if (STORY_SCENES[this.activeScene.id]) {
        const sc = STORY_SCENES[this.activeScene.id];
        this.activeScene.title = sc.title;
        if (this.activeScene.idx < sc.lines.length) {
          this.activeScene.lines = sc.lines.map((l) => ({ ...l }));
        }
        if (Array.isArray(sc.choices)) this.activeScene.choices = sc.choices;
        this._renderCurrentLine();
      }
    }
    if (this.activeChapterVol && this.dom.chapterCard && !this.dom.chapterCard.classList.contains("hidden")) {
      const vObj = STORY_VOLUMES[Math.min(4, Math.max(0, this.activeChapterVol - 1))];
      if (vObj) {
        if (this.dom.chapterNum) this.dom.chapterNum.textContent = vObj.numeral;
        if (this.dom.chapterTitle) this.dom.chapterTitle.textContent = vObj.title;
        if (this.dom.chapterCouplet1) this.dom.chapterCouplet1.textContent = vObj.couplet[0] || "";
        if (this.dom.chapterCouplet2) this.dom.chapterCouplet2.textContent = vObj.couplet[1] || "";
        if (this.dom.chapterEn) this.dom.chapterEn.textContent = vObj.en || "";
      }
    }
  }

  _preloadPortraits() {
    for (const id of CAST_ORDER) {
      const src = CHARACTERS[id]?.portraitSrc;
      if (!src) continue;
      const img = new Image();
      img.decoding = "async";
      img.src = src;
    }
  }

  _bindEvents() {
    if (this.dom.chapterCard) {
      this.dom.chapterCard.addEventListener("click", () => this.finishChapterCard());
    }
    if (this.dom.dlgNext) {
      this.dom.dlgNext.addEventListener("click", (e) => {
        e.stopPropagation();
        this.advanceDialogue();
      });
    }
    if (this.dom.dlgSkip) {
      this.dom.dlgSkip.addEventListener("click", (e) => {
        e.stopPropagation();
        this.skipDialogue();
      });
    }
    if (this.dom.dlgWrap) {
      this.dom.dlgWrap.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        if (!this.activeScene) return;
        const showingChoices = this.dom.dlgChoices && !this.dom.dlgChoices.classList.contains("hidden");
        if (!showingChoices || this.typingShown < this.typingFull.length) {
          this.advanceDialogue();
        }
      });
    }
    if (this.dom.whisperWrap) {
      this.dom.whisperWrap.addEventListener("click", () => this.hideWhisper());
    }
    if (this.dom.chronicleShowcase) {
      this.dom.chronicleShowcase.addEventListener("click", (e) => {
        if (e.target === this.dom.chronicleShowcase) this.closeShowcase();
      });
    }
    document.querySelectorAll("[data-chron-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.closeShowcase();
        this.chronicleTab = btn.dataset.chronTab || "volumes";
        document.querySelectorAll("[data-chron-tab]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        this.renderChronicle();
      });
    });
  }

  saveChronicle() {
    try {
      localStorage.setItem(STORY_STORAGE_KEY, JSON.stringify(this.chronicle));
    } catch {}
  }

  resetChronicle() {
    this.chronicle = defaultChronicle();
    this.pendingScenes = [];
    this.prevState = -1;
    this.prevBossesSlain = -1;
    this.prevClearedMask = -1;
    this.prevChestsMask = -1;
    this.prevRealm = -1;
    this.closeAllStoryOverlays();
    try { localStorage.removeItem(STORY_STORAGE_KEY); } catch {}
  }

  isBlockingOpen() {
    const chOpen = this.dom.chapterCard && !this.dom.chapterCard.classList.contains("hidden");
    const dlgOpen = this.dom.dlgWrap && !this.dom.dlgWrap.classList.contains("hidden");
    const crOpen = this.dom.chronicleModal && !this.dom.chronicleModal.classList.contains("hidden");
    return Boolean(chOpen || dlgOpen || crOpen);
  }

  isDialogueOrCardOpen() {
    const chOpen = this.dom.chapterCard && !this.dom.chapterCard.classList.contains("hidden");
    const dlgOpen = this.dom.dlgWrap && !this.dom.dlgWrap.classList.contains("hidden");
    return Boolean(chOpen || dlgOpen);
  }

  closeAllStoryOverlays() {
    this.finishChapterCard(true);
    this.closeDialogue(true);
    this.closeChronicle();
  }

  // Gentle synthesized Xianxia pentatonic tone using existing WebAudio context (offline!)
  _playTone(kind = "tick") {
    const audio = this.hooks.audio;
    if (!audio || !audio.ctx || audio.muted) return;
    const ctx = audio.ctx;
    if (ctx.state === "suspended") return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (kind === "chapter") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(293.66, now); // D4 bronze chime
      osc.frequency.exponentialRampToValueAtTime(292.0, now + 1.15);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.3);
      // Shimmering fifth overtone
      const o2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      o2.type = "sine";
      o2.frequency.setValueAtTime(440.0, now);
      g2.gain.setValueAtTime(0.001, now);
      g2.gain.linearRampToValueAtTime(0.055, now + 0.04);
      g2.gain.exponentialRampToValueAtTime(0.0006, now + 1.1);
      o2.connect(g2);
      g2.connect(ctx.destination);
      o2.start(now);
      o2.stop(now + 1.15);
      return;
    }
    if (kind === "choice") {
      [587.33, 880.0].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(freq, now + i * 0.06);
        g.gain.setValueAtTime(0.001, now + i * 0.06);
        g.gain.linearRampToValueAtTime(0.065, now + i * 0.06 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.06 + 0.42);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + i * 0.06);
        o.stop(now + i * 0.06 + 0.45);
      });
      return;
    }
    if (kind === "whisper") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(739.99, now);
      osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.24);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.30);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
      return;
    }
    // Subtle guzheng pluck tick on dialogue line start
    const penta = [587.33, 659.25, 739.99, 880.0, 987.77];
    osc.type = "triangle";
    osc.frequency.setValueAtTime(penta[Math.floor(Math.random() * penta.length)], now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0007, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  // ---- Volume Title Card ----
  showChapterCard(volNum, onDone) {
    const v = STORY_VOLUMES[Math.min(STORY_VOLUMES.length - 1, Math.max(0, volNum - 1))];
    if (!this.dom.chapterCard || !v) {
      if (onDone) onDone();
      return;
    }
    this.closeChronicle();
    this.hooks.closeOtherModals?.();
    this.hooks.exitPointerLock?.();
    this.activeChapterVol = volNum;
    this.chapterCardCallback = onDone || null;
    if (this.dom.chapterNum) this.dom.chapterNum.textContent = v.numeral;
    if (this.dom.chapterTitle) this.dom.chapterTitle.textContent = v.title;
    if (this.dom.chapterCouplet1) this.dom.chapterCouplet1.textContent = v.couplet[0] || "";
    if (this.dom.chapterCouplet2) this.dom.chapterCouplet2.textContent = v.couplet[1] || "";
    if (this.dom.chapterEn) this.dom.chapterEn.textContent = v.en;
    this.dom.chapterCard.style.setProperty("--ch-accent", v.accent || "#e8c678");
    this.dom.chapterCard.classList.remove("hidden");
    document.body.classList.add("story-dialogue-open");
    this._playTone("chapter");
    this.hooks.triggerInkPulse?.(0.08, 0.24, 0.22, 0.55);
    this.hooks.syncFpsUi?.();
    clearTimeout(this.chapterCardTimer);
    this.chapterCardTimer = setTimeout(() => this.finishChapterCard(), 2800);
  }

  finishChapterCard(silent = false) {
    clearTimeout(this.chapterCardTimer);
    this.chapterCardTimer = null;
    if (this.dom.chapterCard && !this.dom.chapterCard.classList.contains("hidden")) {
      this.dom.chapterCard.classList.add("hidden");
    }
    const cb = this.chapterCardCallback;
    this.chapterCardCallback = null;
    if (!silent && cb) {
      cb();
    } else {
      if (!this.activeScene) document.body.classList.remove("story-dialogue-open");
      if (!silent) this.hooks.syncFpsUi?.();
    }
  }

  // ---- Interactive Story Scene Playback ----
  playScene(sceneId, { replay = false } = {}) {
    const scene = STORY_SCENES[sceneId];
    if (!scene) return false;
    if (!replay && this.chronicle.completedScenes.includes(sceneId)) return false;

    const startDialog = () => {
      this.closeChronicle();
      this.hooks.closeOtherModals?.();
      this.hooks.exitPointerLock?.();
      this.hideWhisper();
      document.body.classList.add("story-dialogue-open");
      this.activeScene = {
        id: scene.id,
        vol: scene.vol,
        title: scene.title,
        lines: scene.lines.slice(),
        idx: 0,
        choices: scene.choices || null,
        replay,
        choiceDone: false,
        nextVolume: scene.nextVolume || null,
        npcMode: false,
        npcActions: null,
      };
      this._renderDialogueLine();
      this.hooks.syncFpsUi?.();
    };

    if (scene.showChapterCard) {
      this.showChapterCard(scene.vol, startDialog);
    } else {
      startDialog();
    }
    return true;
  }

  openNpcDialogue(npcId, hud) {
    if (npcId === "nangong") this.chronicle.flags.talkedNangong = true;
    if (npcId === "lihuayuan") this.chronicle.flags.talkedLi = true;
    this.saveChronicle();

    const conv = buildNpcConversation(npcId, hud || this.lastHud || [], this.chronicle);
    this.closeChronicle();
    this.hooks.closeOtherModals?.();
    this.hooks.exitPointerLock?.();
    this.hideWhisper();
    document.body.classList.add("story-dialogue-open");
    this.activeScene = {
      id: `npc_${npcId}`,
      npcId,
      vol: this.chronicle.currentVolume,
      title: conv.title,
      lines: [{ speaker: conv.speaker, text: conv.text }],
      idx: 0,
      choices: null,
      replay: true,
      choiceDone: true,
      nextVolume: null,
      npcMode: true,
      npcId,
      npcActions: conv.actions,
    };
    this._renderDialogueLine();
    this.hooks.syncFpsUi?.();
  }

  _renderDialogueLine() {
    if (!this.activeScene || !this.dom.dlgWrap) return;
    const line = this.activeScene.lines[this.activeScene.idx];
    if (!line) {
      this._completeActiveScene();
      return;
    }
    const char = CHARACTERS[line.speaker] || CHARACTERS.hanli;
    this.dom.dlgWrap.style.setProperty("--dlg-accent", char.accent || "#e8c678");
    const speakerChanged = this.lastDlgSpeaker !== char.id;
    this.lastDlgSpeaker = char.id;
    if (this.dom.dlgPortrait) {
      this.dom.dlgPortrait.innerHTML = renderPortraitImg(char, "story-portrait-img", false);
    }
    if (speakerChanged && this.dom.dlgPortraitStage) {
      this.dom.dlgPortraitStage.classList.remove("speaker-enter");
      void this.dom.dlgPortraitStage.offsetWidth;
      this.dom.dlgPortraitStage.classList.add("speaker-enter");
    }
    if (this.dom.dlgSeal) this.dom.dlgSeal.textContent = char.seal;
    if (this.dom.dlgName) this.dom.dlgName.textContent = char.name;
    if (this.dom.dlgRole) this.dom.dlgRole.textContent = char.title;
    if (this.dom.dlgTag) {
      const volObj = STORY_VOLUMES[Math.max(0, (this.activeScene.vol || 1) - 1)];
      this.dom.dlgTag.textContent = this.activeScene.npcMode
        ? this.activeScene.title
        : `${volObj ? volObj.numeral : t("story.tagFallback")} · ${this.activeScene.title}`;
    }

    // Reset choices & start crisp typewriter reveal
    if (this.dom.dlgChoices) {
      this.dom.dlgChoices.innerHTML = "";
      this.dom.dlgChoices.classList.add("hidden");
    }
    if (this.dom.dlgStage) this.dom.dlgStage.classList.remove("has-choices");
    if (this.dom.dlgSkip) {
      this.dom.dlgSkip.classList.toggle("hidden", Boolean(this.activeScene.npcMode));
    }
    this.dom.dlgWrap.classList.remove("hidden");

    clearInterval(this.typingTimer);
    this.typingFull = line.text || "";
    this.typingShown = 0;
    if (this.dom.dlgText) this.dom.dlgText.textContent = "";
    this._playTone("tick");

    const isLastBeforeChoice =
      this.activeScene.idx === this.activeScene.lines.length - 1 &&
      !this.activeScene.choiceDone &&
      Array.isArray(this.activeScene.choices) &&
      this.activeScene.choices.length > 0;

    if (this.dom.dlgNext) {
      this.dom.dlgNext.classList.toggle("hidden", Boolean(this.activeScene.npcMode));
      this.dom.dlgNext.classList.remove("ready");
      this.dom.dlgNext.textContent = isLastBeforeChoice
        ? t("story.btnChoose")
        : (this.activeScene.idx < this.activeScene.lines.length - 1 ? t("story.btnNext") : t("story.btnEnd"));
    }

    this.typingTimer = setInterval(() => {
      this.typingShown = Math.min(this.typingFull.length, this.typingShown + 2);
      if (this.dom.dlgText) this.dom.dlgText.textContent = this.typingFull.slice(0, this.typingShown);
      if (this.typingShown >= this.typingFull.length) {
        clearInterval(this.typingTimer);
        this.typingTimer = null;
        this._onLineFullyRevealed();
      }
    }, 18);
  }

  _onLineFullyRevealed() {
    if (!this.activeScene) return;
    if (this.activeScene.npcMode && Array.isArray(this.activeScene.npcActions)) {
      this._renderNpcActionButtons(this.activeScene.npcActions);
      return;
    }
    const isLast = this.activeScene.idx === this.activeScene.lines.length - 1;
    if (isLast && !this.activeScene.choiceDone && Array.isArray(this.activeScene.choices)) {
      this._renderChoiceButtons(this.activeScene.choices);
      return;
    }
    if (this.dom.dlgNext) this.dom.dlgNext.classList.add("ready");
  }

  _renderNpcActionButtons(actions) {
    if (!this.dom.dlgChoices) return;
    this.dom.dlgChoices.innerHTML = `<div class="sc-rack-head"><span>${escapeHtml(t("story.rackNpc"))}</span></div>`;
    for (const act of actions) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `story-choice-btn npc-act-${act.style || "ghost"}`;
      btn.disabled = Boolean(act.disabled);
      btn.innerHTML = `
        <span class="sc-seal">${escapeHtml(act.tag || t("npc.nangong.s0.tag"))}</span>
        <span class="sc-body">
          <span class="sc-label">${escapeHtml(act.label)}</span>
          ${act.sub ? `<span class="sc-effect">${escapeHtml(act.sub)}</span>` : ""}
        </span>
      `;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (act.id === "open_pavilion") {
          this.closeDialogue();
          this.hooks.openPavilion?.();
        } else if (act.id === "claim_nangong") {
          const ok = this.hooks.claimNangong?.();
          if (ok) {
            this._playTone("choice");
            this.hooks.saveNow?.(true);
            this.closeDialogue();
            this.showWhisper("nangong", t("story.nangongGiftWhisper"));
          }
        } else {
          this.closeDialogue();
        }
      });
      this.dom.dlgChoices.appendChild(btn);
    }
    this.dom.dlgChoices.classList.remove("hidden");
    if (this.dom.dlgStage) this.dom.dlgStage.classList.add("has-choices");
    if (this.dom.dlgNext) this.dom.dlgNext.classList.add("hidden");
  }

  _renderChoiceButtons(choices) {
    if (!this.dom.dlgChoices) return;
    this.dom.dlgChoices.innerHTML = `<div class="sc-rack-head"><span>${escapeHtml(t("story.rackChoice"))}</span></div>`;
    for (const ch of choices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `story-choice-btn dao-${ch.style}`;
      const prevPicked = this.chronicle.choices[this.activeScene.id] === ch.id;
      btn.innerHTML = `
        <span class="sc-seal">${escapeHtml(ch.tag)}</span>
        <span class="sc-body">
          <span class="sc-label">${escapeHtml(ch.label)}${prevPicked ? ` <em>${escapeHtml(t("story.prevChoice"))}</em>` : ""}</span>
          <span class="sc-effect">${this.activeScene.replay ? escapeHtml(t("story.replayNoReward")) : escapeHtml(ch.effectText)}</span>
        </span>
      `;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this._pickChoice(ch);
      });
      this.dom.dlgChoices.appendChild(btn);
    }
    this.dom.dlgChoices.classList.remove("hidden");
    if (this.dom.dlgStage) this.dom.dlgStage.classList.add("has-choices");
    if (this.dom.dlgNext) this.dom.dlgNext.classList.add("hidden");
  }

  _pickChoice(choice) {
    if (!this.activeScene || this.activeScene.choiceDone) return;
    this.activeScene.choiceDone = true;
    this._playTone("choice");

    if (!this.activeScene.replay) {
      this.chronicle.choices[this.activeScene.id] = choice.id;
      if (choice.dao) {
        this.chronicle.dao.cautious += choice.dao.cautious || 0;
        this.chronicle.dao.sword += choice.dao.sword || 0;
        this.chronicle.dao.bond += choice.dao.bond || 0;
      }
      if (choice.reward && this.hooks.grantReward) {
        this.hooks.grantReward(choice.reward);
      }
      this.saveChronicle();
      this.hooks.saveNow?.(true);
    }

    if (choice.reply) {
      this.activeScene.lines.push(choice.reply);
      this.activeScene.idx = this.activeScene.lines.length - 1;
      this._renderDialogueLine();
    } else {
      this._completeActiveScene();
    }
  }

  advanceDialogue() {
    if (!this.activeScene) return;
    if (this.typingShown < this.typingFull.length) {
      clearInterval(this.typingTimer);
      this.typingTimer = null;
      this.typingShown = this.typingFull.length;
      if (this.dom.dlgText) this.dom.dlgText.textContent = this.typingFull;
      this._onLineFullyRevealed();
      return;
    }
    if (this.activeScene.npcMode) {
      this.closeDialogue();
      return;
    }
    const isLast = this.activeScene.idx === this.activeScene.lines.length - 1;
    if (isLast && !this.activeScene.choiceDone && Array.isArray(this.activeScene.choices)) {
      this._renderChoiceButtons(this.activeScene.choices);
      return;
    }
    if (this.activeScene.idx < this.activeScene.lines.length - 1) {
      this.activeScene.idx += 1;
      this._renderDialogueLine();
    } else {
      this._completeActiveScene();
    }
  }

  skipDialogue() {
    if (!this.activeScene) return;
    // If there is an unresolved first-time choice, jump straight to the choice line instead of dropping rewards
    if (!this.activeScene.replay && !this.activeScene.choiceDone && Array.isArray(this.activeScene.choices)) {
      clearInterval(this.typingTimer);
      this.typingTimer = null;
      this.activeScene.idx = this.activeScene.lines.length - 1;
      const line = this.activeScene.lines[this.activeScene.idx];
      this.typingFull = line.text || "";
      this.typingShown = this.typingFull.length;
      this._renderDialogueLine();
      clearInterval(this.typingTimer);
      this.typingTimer = null;
      this.typingShown = this.typingFull.length;
      if (this.dom.dlgText) this.dom.dlgText.textContent = this.typingFull;
      this._renderChoiceButtons(this.activeScene.choices);
      return;
    }
    this._completeActiveScene();
  }

  _completeActiveScene() {
    const sc = this.activeScene;
    this.closeDialogue(true);
    if (!sc) return;

    if (!sc.replay && !sc.npcMode) {
      if (!this.chronicle.completedScenes.includes(sc.id)) {
        this.chronicle.completedScenes.push(sc.id);
      }
      if (sc.nextVolume && sc.nextVolume > this.chronicle.currentVolume) {
        this.chronicle.currentVolume = sc.nextVolume;
        // Level up Han Li's cultivation realm upon completing every Story Act / Stage!
        this.hooks.grantReward?.({ flags: 32 });
        const nextVol = STORY_VOLUMES[sc.nextVolume - 1];
        if (nextVol && nextVol.openingSceneId && !this.chronicle.completedScenes.includes(nextVol.openingSceneId)) {
          this.pendingScenes.push(nextVol.openingSceneId);
        }
      }
      this.saveChronicle();
      this.hooks.saveNow?.(true);
    }

    // Drain chained volume opening smoothly
    if (this.pendingScenes.length > 0) {
      const nextId = this.pendingScenes.shift();
      this.playScene(nextId);
      return;
    }
    this.hooks.syncFpsUi?.();
  }

  closeDialogue(silent = false) {
    clearInterval(this.typingTimer);
    this.typingTimer = null;
    this.activeScene = null;
    this.lastDlgSpeaker = null;
    if (this.dom.dlgWrap) this.dom.dlgWrap.classList.add("hidden");
    if (this.dom.dlgPortrait) this.dom.dlgPortrait.innerHTML = "";
    if (this.dom.dlgChoices) this.dom.dlgChoices.classList.add("hidden");
    if (this.dom.dlgStage) this.dom.dlgStage.classList.remove("has-choices");
    document.body.classList.remove("story-dialogue-open");
    if (!silent) this.hooks.syncFpsUi?.();
  }

  // ---- Non-Blocking Real-Time Spiritual-Sense Transmissions ----
  showWhisper(speakerId, text, durationMs = 5200) {
    if (!this.dom.whisperWrap || this.isDialogueOrCardOpen()) return;
    const char = CHARACTERS[speakerId] || CHARACTERS.yinyue;
    this.dom.whisperWrap.style.setProperty("--wh-accent", char.accent || "#9be4ff");
    if (this.dom.whisperPortrait) {
      this.dom.whisperPortrait.innerHTML = renderPortraitImg(char, "story-whisper-img", true);
    }
    if (this.dom.whisperSpeaker) this.dom.whisperSpeaker.textContent = t("story.whisperTitle", { name: char.name });
    if (this.dom.whisperText) this.dom.whisperText.textContent = text;
    this.dom.whisperWrap.classList.remove("hidden");
    this._playTone("whisper");
    clearTimeout(this.whisperTimer);
    this.whisperTimer = setTimeout(() => this.hideWhisper(), durationMs);
  }

  showWhisperOnce(key, durationMs = 5200) {
    if (this.chronicle.flags.whispersSeen[key]) return;
    const w = STORY_WHISPERS[key];
    if (!w) return;
    this.chronicle.flags.whispersSeen[key] = true;
    this.saveChronicle();
    this.showWhisper(w.speaker, w.text, durationMs);
  }

  hideWhisper() {
    clearTimeout(this.whisperTimer);
    this.whisperTimer = null;
    if (this.dom.whisperWrap) this.dom.whisperWrap.classList.add("hidden");
    if (this.dom.whisperPortrait) this.dom.whisperPortrait.innerHTML = "";
  }

  // ---- [N] 仙途卷宗 (Classic Two-Column Xianxia Scroll Codex & Portrait Gallery) ----
  _isCastUnlocked(id, hud) {
    const vol = this.chronicle.currentVolume || 1;
    const clearedMask = Math.round(hud[153] || 0);
    const silverOn = (hud[183] || 0) > 0.5;
    return (
      id === "hanli" || id === "nangong" || id === "lihuayuan" || id === "mojiaowang" ||
      (id === "yinyue" && (silverOn || vol >= 2)) ||
      (id === "xuangu" && (vol >= 2 || (clearedMask & 1) !== 0)) ||
      (id === "xueyan" && (vol >= 3 || (clearedMask & 2) !== 0)) ||
      (id === "leijiao" && (vol >= 4 || (clearedMask & 4) !== 0))
    );
  }

  isShowcaseOpen() {
    return Boolean(this.dom.chronicleShowcase && !this.dom.chronicleShowcase.classList.contains("hidden"));
  }

  openShowcase(charId) {
    const ch = CHARACTERS[charId];
    if (!ch || !this.dom.chronicleShowcase) return;
    const hud = this.lastHud || new Float32Array(192);
    const unlockedIds = CAST_ORDER.filter((id) => this._isCastUnlocked(id, hud));
    if (!unlockedIds.includes(charId)) return;
    this.showcaseCharId = charId;
    const idx = unlockedIds.indexOf(charId);
    const prevId = unlockedIds[(idx - 1 + unlockedIds.length) % unlockedIds.length];
    const nextId = unlockedIds[(idx + 1) % unlockedIds.length];

    this.dom.chronicleShowcase.style.setProperty("--sc-accent", ch.accent || "#e8c678");
    this.dom.chronicleShowcase.innerHTML = `
      <div class="chron-showcase-card">
        <div class="chron-sc-art-col">
          <div class="chron-sc-scroll-rod top" aria-hidden="true"></div>
          <div class="chron-sc-art-frame">
            ${renderPortraitImg(ch, "chron-sc-img", false)}
            <span class="chron-sc-seal">${escapeHtml(ch.seal)}</span>
          </div>
          <div class="chron-sc-scroll-rod bot" aria-hidden="true"></div>
        </div>
        <div class="chron-sc-info-col">
          <div class="chron-sc-top">
            <div>
              <h3 class="chron-sc-name">${escapeHtml(ch.name)}</h3>
              <div class="chron-sc-role">${escapeHtml(ch.title)}</div>
            </div>
            <button type="button" class="chron-sc-back" data-sc-close>${escapeHtml(t("story.scBack"))}</button>
          </div>
          <div class="chron-sc-meta">
            <div class="chron-sc-meta-item"><span>${escapeHtml(t("story.scFaction"))}</span><b>${escapeHtml(ch.faction || t("story.scFactionFallback"))}</b></div>
            <div class="chron-sc-meta-item"><span>${escapeHtml(t("story.scTreasure"))}</span><b>${escapeHtml(ch.treasure || t("story.scTreasureFallback"))}</b></div>
          </div>
          <blockquote class="chron-sc-quote">${escapeHtml(ch.quote || "")}</blockquote>
          <p class="chron-sc-bio">${escapeHtml(ch.bio)}</p>
          <div class="chron-sc-nav">
            <button type="button" class="chron-sc-nav-btn" data-sc-jump="${prevId}">${escapeHtml(t("story.scPrev", { name: CHARACTERS[prevId].name }))}</button>
            <span class="chron-sc-idx">${idx + 1} / ${unlockedIds.length}</span>
            <button type="button" class="chron-sc-nav-btn" data-sc-jump="${nextId}">${escapeHtml(t("story.scNext", { name: CHARACTERS[nextId].name }))}</button>
          </div>
        </div>
      </div>
    `;
    this.dom.chronicleShowcase.querySelector("[data-sc-close]")?.addEventListener("click", () => this.closeShowcase());
    this.dom.chronicleShowcase.querySelectorAll("[data-sc-jump]").forEach((btn) => {
      btn.addEventListener("click", () => this.openShowcase(btn.dataset.scJump));
    });
    this.dom.chronicleShowcase.classList.remove("hidden");
    this._playTone("tick");
  }

  closeShowcase() {
    this.showcaseCharId = null;
    if (this.dom.chronicleShowcase) {
      this.dom.chronicleShowcase.classList.add("hidden");
      this.dom.chronicleShowcase.innerHTML = "";
    }
  }

  openChronicle(tab = null) {
    if (!this.dom.chronicleModal) return;
    if (tab) this.chronicleTab = tab;
    this.selectedChronVol = this.chronicle.currentVolume || 1;
    this.closeShowcase();
    this.hideWhisper();
    this.hooks.closeOtherModals?.();
    this.hooks.exitPointerLock?.();
    document.querySelectorAll("[data-chron-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.chronTab === this.chronicleTab);
    });
    this.renderChronicle();
    this.dom.chronicleModal.classList.remove("hidden");
    this.hooks.syncFpsUi?.();
  }

  closeChronicle() {
    this.closeShowcase();
    if (this.dom.chronicleModal) this.dom.chronicleModal.classList.add("hidden");
  }

  toggleChronicle() {
    if (!this.dom.chronicleModal) return;
    if (this.dom.chronicleModal.classList.contains("hidden")) {
      this.openChronicle();
    } else {
      this.closeChronicle();
      this.hooks.syncFpsUi?.();
    }
  }

  _collectVolumeChoices(volNum) {
    const picked = [];
    for (const scene of Object.values(STORY_SCENES)) {
      if (scene.vol !== volNum || !Array.isArray(scene.choices)) continue;
      const cid = this.chronicle.choices[scene.id];
      if (!cid) continue;
      const found = scene.choices.find((ch) => ch.id === cid);
      if (found) picked.push({ sceneTitle: scene.title, choice: found });
    }
    return picked;
  }

  renderChronicle() {
    if (!this.dom.chronicleBody) return;
    const hud = this.lastHud || new Float32Array(192);
    const chestsMask = Math.round(hud[182] || 0);
    const realm = Math.round(hud[7] || 0);
    const vol = this.chronicle.currentVolume;
    const obj = resolveStoryObjective(hud, this.chronicle);

    if (this.dom.chronicleVolBadge) {
      const vObj = STORY_VOLUMES[Math.min(4, Math.max(0, vol - 1))];
      this.dom.chronicleVolBadge.textContent = `${vObj.numeral} · ${vObj.title}`;
    }

    const c = this.chronicle.dao.cautious || 0;
    const s = this.chronicle.dao.sword || 0;
    const total = c + s;
    const pct = total > 0 ? Math.min(94, Math.max(6, Math.round((s / total) * 100))) : 50;
    if (this.dom.chronicleDaoCautious) this.dom.chronicleDaoCautious.textContent = t("story.daoCautious", { n: c });
    if (this.dom.chronicleDaoSword) this.dom.chronicleDaoSword.textContent = t("story.daoSword", { n: s });
    if (this.dom.chronicleDaoMarker) this.dom.chronicleDaoMarker.style.left = `${pct}%`;
    if (this.dom.chronicleDaoVerdict) {
      const ending = resolveAscensionEnding(hud, this.chronicle);
      const verdictTxt = total === 0
        ? t("story.daoUnset")
        : (c > s
          ? t("story.daoLeanCautious", { title: ending.daoTitle })
          : (s > c
            ? t("story.daoLeanSword", { title: ending.daoTitle })
            : t("story.daoLeanBalanced", { title: ending.daoTitle })));
      this.dom.chronicleDaoVerdict.textContent = verdictTxt;
    }

    let slipFound = 0;
    for (let i = 0; i < 8; i++) if ((chestsMask & (1 << i)) !== 0) slipFound++;
    if (this.dom.chronicleSlipsCount) this.dom.chronicleSlipsCount.textContent = `${slipFound}/8`;

    const castUnlockedCount = CAST_ORDER.filter((id) => this._isCastUnlocked(id, hud)).length;
    if (this.dom.chronicleCastCount) this.dom.chronicleCastCount.textContent = `${castUnlockedCount}/8`;

    if (this.chronicleTab === "volumes") {
      const selVolNum = Math.min(5, Math.max(1, this.selectedChronVol || vol));
      const selVol = STORY_VOLUMES[selVolNum - 1];
      const isDone = selVol.vol < vol || (selVol.vol === 5 && realm >= 9);
      const isCur = selVol.vol === vol && !(selVol.vol === 5 && realm >= 9);
      const isLocked = selVol.vol > vol;
      const canReplayOpen = !isLocked && selVol.openingSceneId && this.chronicle.completedScenes.includes(selVol.openingSceneId);
      const canReplayClimax = !isLocked && selVol.climaxSceneId && this.chronicle.completedScenes.includes(selVol.climaxSceneId);
      const volChoices = this._collectVolumeChoices(selVol.vol);

      const bookmarks = STORY_VOLUMES.map((v) => {
        const vDone = v.vol < vol || (v.vol === 5 && realm >= 9);
        const vCur = v.vol === vol && !(v.vol === 5 && realm >= 9);
        const vLocked = v.vol > vol;
        const stCls = vDone ? "done" : (vCur ? "current" : "locked");
        const stSeal = vDone ? t("story.volStateDone") : (vCur ? t("story.volStateCur") : t("story.volStateLock"));
        return `
          <button type="button" class="chron-bm-item ${stCls} ${v.vol === selVolNum ? "selected" : ""}" data-select-vol="${v.vol}" style="--vol-accent:${v.accent}">
            <span class="chron-bm-kanji">${escapeHtml(getVolKanji(v.vol - 1))}</span>
            <span class="chron-bm-meta">
              <em>${escapeHtml(v.numeral)}</em>
              <strong>${escapeHtml(v.title)}</strong>
            </span>
            <span class="chron-bm-seal ${stCls}">${escapeHtml(stSeal)}</span>
          </button>
        `;
      }).join("");

      const choiceLedger = volChoices.length > 0
        ? volChoices.map(({ sceneTitle, choice }) => `
            <div class="chron-ledger-row dao-${choice.style}">
              <span class="chron-ledger-seal">${escapeHtml(choice.tag)}</span>
              <div>
                <div class="chron-ledger-scene">${escapeHtml(sceneTitle)}</div>
                <div class="chron-ledger-text">${escapeHtml(choice.label)}</div>
              </div>
            </div>
          `).join("")
        : `<div class="chron-ledger-empty">${escapeHtml(isLocked ? t("story.ledgerLocked") : (selVol.vol === 5 ? t("story.ledgerVol5", { title: resolveAscensionEnding(hud, this.chronicle).daoTitle }) : t("story.ledgerEmpty")))}</div>`;

      const liveObjBanner = isCur
        ? `
          <div class="chron-folio-objective">
            <span class="chron-folio-obj-tag">${escapeHtml(t("story.folioObjTag"))}</span>
            <span class="chron-folio-obj-txt">${escapeHtml(obj.zh)}</span>
            ${obj.waypoint ? `<span class="chron-folio-obj-wp">◈ ${escapeHtml(obj.waypoint.label)}</span>` : ""}
          </div>
        `
        : "";

      const folioHtml = `
        <div class="chron-folio ${isLocked ? "locked" : ""}" style="--vol-accent:${selVol.accent}">
          <div class="chron-folio-wm" aria-hidden="true">${escapeHtml(getVolKanji(selVol.vol - 1))}</div>
          ${liveObjBanner}
          <div class="chron-folio-head">
            <div>
              <div class="chron-folio-num">${escapeHtml(selVol.numeral)} · ${escapeHtml(selVol.en)}</div>
              <h3 class="chron-folio-title">${escapeHtml(selVol.title)}</h3>
            </div>
            <span class="chron-status ${isDone ? "done" : (isCur ? "current" : "locked")}">
              ${escapeHtml(isDone ? t("story.volStatusDone") : (isCur ? t("story.volStatusCur") : t("story.volStatusLock")))}
            </span>
          </div>
          <div class="chron-folio-couplet">
            <span>「${escapeHtml(selVol.couplet[0])}」</span>
            <i>·</i>
            <span>「${escapeHtml(selVol.couplet[1])}」</span>
          </div>
          <p class="chron-folio-desc">${escapeHtml(isLocked ? t("story.folioLockedDesc") : selVol.summary)}</p>
          <div class="chron-folio-block">
            <div class="chron-folio-label">${escapeHtml(t("story.folioChoicesLbl"))}</div>
            <div class="chron-ledger-list">${choiceLedger}</div>
          </div>
          <div class="chron-folio-foot">
            <div class="chron-folio-awake"><span>${escapeHtml(t("story.folioAwakeLbl"))}</span><b>${escapeHtml(selVol.awakening)}</b></div>
            <div class="chron-vol-btns">
              ${canReplayOpen ? `<button type="button" class="chron-replay-btn" data-replay-scene="${selVol.openingSceneId}">${escapeHtml(t("story.replayOpen"))}</button>` : ""}
              ${canReplayClimax ? `<button type="button" class="chron-replay-btn" data-replay-scene="${selVol.climaxSceneId}">${escapeHtml(t("story.replayClimax"))}</button>` : ""}
            </div>
          </div>
        </div>
      `;

      this.dom.chronicleBody.innerHTML = `
        <div class="chron-codex-split">
          <div class="chron-bm-rail" role="listbox" aria-label="${escapeHtml(t("story.bmAria"))}">${bookmarks}</div>
          <div class="chron-folio-pane">${folioHtml}</div>
        </div>
      `;
      this.dom.chronicleBody.querySelectorAll("[data-select-vol]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.selectedChronVol = Number(btn.dataset.selectVol) || 1;
          this.renderChronicle();
        });
      });
      this.dom.chronicleBody.querySelectorAll("[data-replay-scene]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sid = btn.dataset.replayScene;
          this.closeChronicle();
          this.playScene(sid, { replay: true });
        });
      });
      return;
    }

    if (this.chronicleTab === "slips") {
      const items = JADE_SLIPS.map((sl) => {
        const owned = (chestsMask & (1 << sl.id)) !== 0;
        return `
          <div class="chron-slip-card ${owned ? "owned" : "sealed"}">
            <div class="chron-slip-rail" aria-hidden="true">${escapeHtml(getSlipKanji(sl.id))}</div>
            <div class="chron-slip-inner">
              <div class="chron-slip-head">
                <strong>${escapeHtml(owned ? sl.title : t("story.slipLockedTitle", { n: sl.id + 1 }))}</strong>
                <span>${escapeHtml(sl.location)}</span>
              </div>
              <p>${escapeHtml(owned ? sl.body : t("story.slipLockedBody", { loc: sl.location }))}</p>
            </div>
          </div>
        `;
      }).join("");
      this.dom.chronicleBody.innerHTML = `<div class="chron-slip-grid">${items}</div>`;
      return;
    }

    // Cast Hanging-Scroll Portrait Gallery (click any unlocked scroll to inspect in full lightbox!)
    const castHtml = CAST_ORDER.map((id) => {
      const ch = CHARACTERS[id];
      const unlocked = this._isCastUnlocked(id, hud);
      return `
        <button type="button" class="chron-scroll-card ${unlocked ? "unlocked" : "sealed"}" data-inspect-char="${id}" ${unlocked ? "" : "disabled"} style="--cast-accent:${ch.accent}">
          <span class="chron-scroll-rod top" aria-hidden="true"></span>
          <div class="chron-scroll-art">
            ${renderPortraitImg(ch, "chron-scroll-img", false)}
            <div class="chron-scroll-veil" aria-hidden="true"></div>
            ${unlocked ? `<span class="chron-scroll-seal">${escapeHtml(ch.seal)}</span>` : `<span class="chron-scroll-lock">${escapeHtml(t("story.castUnmet"))}</span>`}
            <div class="chron-scroll-cap">
              <strong>${unlocked ? escapeHtml(ch.name) : "？？？"}</strong>
              <span>${unlocked ? escapeHtml(ch.title) : escapeHtml(t("story.castLockedRole"))}</span>
            </div>
          </div>
          <span class="chron-scroll-rod bot" aria-hidden="true"></span>
        </button>
      `;
    }).join("");
    this.dom.chronicleBody.innerHTML = `
      <div class="chron-cast-hint">${escapeHtml(t("story.castHint"))}</div>
      <div class="chron-scroll-grid">${castHtml}</div>
    `;
    this.dom.chronicleBody.querySelectorAll("[data-inspect-char]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        this.openShowcase(btn.dataset.inspectChar);
      });
    });
  }

  // ---- Main Per-Frame Telemetry Sync & Automatic Story Event Triggering ----
  syncFromHud(hud, { anyOtherModalOpen = false, pvpConnected = false } = {}) {
    this.lastHud = hud;
    const state = Math.round(hud[0] || 0);
    const realm = Math.round(hud[7] || 0);
    const bossesSlain = Math.round(hud[23] || 0);
    const tribOn = hud[25] > 0.5 ? 1 : 0;
    const noticeCode = Math.round(hud[30] || 0);
    const bossOn = hud[36] > 0.5;
    const bossKind = bossOn ? Math.round(hud[155] || 1) : 0;
    const bossPhase = bossOn ? Math.round(hud[174] || 1) : 0;
    const zone = Math.round(hud[150] || 0);
    const wave = Math.round(hud[151] || 0);
    const clearedMask = Math.round(hud[153] || 0);
    const chestsMask = Math.round(hud[182] || 0);
    const now = performance.now();

    // First sync: baseline counters + gracefully catch up volume for older saves
    if (this.prevState === -1) {
      this.prevState = state;
      this.prevZone = zone;
      this.prevBossKind = bossKind;
      this.prevBossPhase = bossPhase;
      this.prevBossesSlain = bossesSlain;
      this.prevClearedMask = clearedMask;
      this.prevChestsMask = chestsMask;
      this.prevRealm = realm;
      this.prevTrib = tribOn;
      this.prevNoticeCode = noticeCode;
      this._syncLegacyProgress(realm, bossesSlain, clearedMask);
      if (state === 1 && !pvpConnected && this.chronicle.currentVolume === 1 && !this.chronicle.completedScenes.includes("v1_intro")) {
        this.delayUntil = now + 500;
        this.pendingScenes.push("v1_intro");
      }
      return resolveStoryObjective(hud, this.chronicle);
    }

    // Entered gameplay from Title screen
    if (this.prevState === 0 && state === 1 && !pvpConnected) {
      this._syncLegacyProgress(realm, bossesSlain, clearedMask);
      if (this.chronicle.currentVolume === 1 && !this.chronicle.completedScenes.includes("v1_intro")) {
        this.delayUntil = now + 550;
        this.pendingScenes.push("v1_intro");
      }
    }

    // Only trigger story progression during normal solo/co-op play (never interrupt PvP duel!)
    if (state === 1 && !pvpConnected && zone !== 4) {
      // 1. Entering a Secret-Realm Dungeon -> non-blocking Silver Moon / Han Li transmission
      if (zone !== this.prevZone) {
        if (zone === 1) this.showWhisperOnce("enter_frost", 5600);
        else if (zone === 2) this.showWhisperOnce("enter_abyss", 5600);
        else if (zone === 3) this.showWhisperOnce("enter_tomb", 5600);
      }

      // 2. Boss Awakening & Phase 2 Enrage transmissions
      if (bossKind > 0 && bossKind !== this.prevBossKind) {
        const w = STORY_WHISPERS[`boss_awaken_${bossKind}`];
        if (w) this.showWhisper(w.speaker, w.text, 5200);
      }
      if (bossKind > 0 && bossPhase >= 2 && this.prevBossPhase < 2) {
        const w = STORY_WHISPERS[`boss_phase2_${bossKind}`];
        if (w) this.showWhisper(w.speaker, w.text, 5200);
      }

      // 3. Boss Slain / Dungeon Clear whispers & Climax Scene queueing
      if (bossesSlain > this.prevBossesSlain) {
        if (zone === 0) {
          const w = STORY_WHISPERS.boss_slain_1;
          if (w) this.showWhisper(w.speaker, w.text, 5000);
        }
      }
      if (clearedMask !== this.prevClearedMask) {
        const added = clearedMask & ~this.prevClearedMask;
        if ((added & 1) !== 0) {
          this.showWhisper(STORY_WHISPERS.boss_slain_2.speaker, STORY_WHISPERS.boss_slain_2.text, 5400);
        } else if ((added & 2) !== 0) {
          this.showWhisper(STORY_WHISPERS.boss_slain_3.speaker, STORY_WHISPERS.boss_slain_3.text, 5400);
        } else if ((added & 4) !== 0) {
          this.showWhisper(STORY_WHISPERS.boss_slain_4.speaker, STORY_WHISPERS.boss_slain_4.text, 5400);
        }
      }

      // 4. Chest opened -> reveal exact Ancient Jade Slip name!
      if (chestsMask !== this.prevChestsMask) {
        const diff = chestsMask & ~this.prevChestsMask;
        for (let i = 0; i < 8; i++) {
          if ((diff & (1 << i)) !== 0) {
            const slip = JADE_SLIPS[i];
            if (slip) {
              this.showWhisper("hanli", t("story.slipFoundWhisper", { title: slip.title }), 5600);
            }
            break;
          }
        }
      }

      // 5. Realm breakthrough & Tribulation & First Signature Skill whispers
      if (realm > this.prevRealm) {
        if (realm === 3) this.showWhisperOnce("realm_foundation", 5400);
        else if (realm === 5) this.showWhisperOnce("realm_core", 5400);
        else if (realm === 7) this.showWhisperOnce("realm_nascent", 5400);
      }
      if (tribOn === 1 && this.prevTrib === 0) {
        this.showWhisperOnce("tribulation_start", 5200);
      }
      if (noticeCode !== this.prevNoticeCode) {
        if (noticeCode === 10) this.showWhisperOnce("first_array", 4600);
        else if (noticeCode === 11) this.showWhisperOnce("first_thunder", 4600);
        else if (noticeCode === 30) this.showWhisperOnce("first_wings", 4800);
      }

      // 6. Queue Volume Climax scenes safely (triggered in Overworld or post-clear when not mid-boss/tribulation!)
      const safeToTriggerClimax =
        !anyOtherModalOpen &&
        !this.isBlockingOpen() &&
        tribOn === 0 &&
        (!bossOn || zone === 0 && wave === 0) &&
        now >= this.delayUntil;

      if (safeToTriggerClimax) {
        if (
          this.chronicle.currentVolume === 1 &&
          this.chronicle.completedScenes.includes("v1_intro") &&
          !this.chronicle.completedScenes.includes("v1_climax") &&
          zone === 0 &&
          (bossesSlain >= 1 || realm >= 3)
        ) {
          this.pendingScenes.push("v1_climax");
        } else if (
          this.chronicle.currentVolume === 2 &&
          !this.chronicle.completedScenes.includes("v2_climax") &&
          (clearedMask & 1) !== 0 &&
          (zone === 0 || wave >= 4)
        ) {
          this.pendingScenes.push("v2_climax");
        } else if (
          this.chronicle.currentVolume === 3 &&
          !this.chronicle.completedScenes.includes("v3_climax") &&
          (clearedMask & 2) !== 0 &&
          (zone === 0 || wave >= 4)
        ) {
          this.pendingScenes.push("v3_climax");
        } else if (
          this.chronicle.currentVolume === 4 &&
          !this.chronicle.completedScenes.includes("v4_climax") &&
          (clearedMask & 4) !== 0 &&
          (zone === 0 || wave >= 4)
        ) {
          this.pendingScenes.push("v4_climax");
        }

        if (this.pendingScenes.length > 0 && !this.isBlockingOpen()) {
          const nextId = this.pendingScenes.shift();
          this.playScene(nextId);
        }
      }
    }

    this.prevState = state;
    this.prevZone = zone;
    this.prevBossKind = bossKind;
    this.prevBossPhase = bossPhase;
    this.prevBossesSlain = bossesSlain;
    this.prevClearedMask = clearedMask;
    this.prevChestsMask = chestsMask;
    this.prevRealm = realm;
    this.prevTrib = tribOn;
    this.prevNoticeCode = noticeCode;

    return resolveStoryObjective(hud, this.chronicle);
  }

  _syncLegacyProgress(realm, bossesSlain, clearedMask) {
    // Backwards compatibility: if loading an older save with dungeons already cleared, advance chronicle cleanly
    let targetVol = this.chronicle.currentVolume;
    if ((clearedMask & 4) !== 0 || realm >= 9) targetVol = Math.max(targetVol, 5);
    else if ((clearedMask & 2) !== 0) targetVol = Math.max(targetVol, 4);
    else if ((clearedMask & 1) !== 0) targetVol = Math.max(targetVol, 3);
    else if (bossesSlain >= 1 && realm >= 3) targetVol = Math.max(targetVol, 2);

    if (targetVol > this.chronicle.currentVolume) {
      for (let v = 1; v < targetVol; v++) {
        const vo = STORY_VOLUMES[v - 1];
        if (vo.openingSceneId && !this.chronicle.completedScenes.includes(vo.openingSceneId)) {
          this.chronicle.completedScenes.push(vo.openingSceneId);
        }
        if (vo.climaxSceneId && !this.chronicle.completedScenes.includes(vo.climaxSceneId)) {
          this.chronicle.completedScenes.push(vo.climaxSceneId);
        }
      }
      this.chronicle.currentVolume = targetVol;
      this.saveChronicle();
    }
  }

  getAscensionEnding(hud) {
    return resolveAscensionEnding(hud || this.lastHud || [], this.chronicle);
  }
}

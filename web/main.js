import { XianxiaRenderer } from "./renderer.js";

// Input bitflags matching src/world.blood
const IN_FORWARD = 1;
const IN_BACK = 2;
const IN_LEFT = 4;
const IN_RIGHT = 8;
const IN_JUMP = 16;
const IN_DESCEND = 32;
const IN_DASH = 64;
const IN_ATTACK = 128;
const IN_SKILL_ARRAY = 256;
const IN_SKILL_THUNDER = 512;
const IN_SKILL_BOTTLE = 1024;
const IN_SKILL_SHIELD = 2048;
const IN_TOGGLE_FLIGHT = 4096;
const IN_TOGGLE_MEDITATE = 8192;
const IN_BREAKTHROUGH = 16384;
const IN_START_GAME = 32768;
const IN_RESTART = 65536;

// Cultivation realm progression table (classic Daoist cultivation stages)
const REALMS = [
  { seal: "煉氣", zh: "煉氣一層", en: "Qi Condensation I" },
  { seal: "煉氣", zh: "煉氣五層", en: "Qi Condensation V" },
  { seal: "煉氣", zh: "煉氣大圓滿", en: "Qi Condensation Peak" },
  { seal: "築基", zh: "築基初期", en: "Foundation Establishment I" },
  { seal: "築基", zh: "築基後期", en: "Foundation Establishment II" },
  { seal: "結丹", zh: "結丹初期", en: "Core Formation Early" },
  { seal: "結丹", zh: "結丹後期", en: "Core Formation Late" },
  { seal: "元嬰", zh: "元嬰初期", en: "Nascent Soul" },
  { seal: "元嬰", zh: "元嬰大圓滿", en: "Nascent Soul Peak" },
  { seal: "化神", zh: "化神飛升", en: "Immortal Ascension" },
];

const QUESTS = [
  {
    zh: "採集千年靈草並御劍斬妖，積蓄修為踏入仙途",
    en: "Harvest Millennium Spirit Herbs & slay Forbidden Ground fiends to gather Cultivation XP.",
  },
  {
    zh: "前往中央太極靈台打坐 [C] 或繼續獵妖，突破「築基期」天劫 [B]",
    en: "Meditate at the Taiji Altar [C] & press [B] to survive Foundation Tribulation.",
  },
  {
    zh: "御劍飛行 [F] 探索懸空仙山，並赴西方血色禁地斬殺「墨蛟王」",
    en: "Ride your Flying Sword [F] to Floating Peaks & defeat the Ink-Blood Dragon in the West.",
  },
  {
    zh: "以掌天瓶 [3] 催熟靈草突破「元嬰期」，迎接九霄化神飛升大劫",
    en: "Mature Spirit Herbs [3], ascend through Nascent Soul & conquer the Ascension Tribulation.",
  },
  {
    zh: "化神大圓滿！已成靈界劍尊，可自由御劍遨遊並再戰墨蛟王",
    en: "Immortal Ascension complete! Roam the realm freely or challenge the reborn Ink-Blood Dragon.",
  },
];

const ZONES = [
  { id: 0, zh: "黃楓谷", en: "Yellow Maple Valley" },
  { id: 1, zh: "虛天冰殿", en: "Xu Tian Frost Palace" },
  { id: 2, zh: "墜魔古淵", en: "Fallen Demon Abyss" },
  { id: 3, zh: "九霄劍塚", en: "Nine-Heavens Sword Tomb" },
];

const BGM_TRACKS = [
  { id: 0, name: "黃楓雲海", dur: 24 },
  { id: 1, name: "虛天冰殿", dur: 20 },
  { id: 2, name: "墜魔古淵", dur: 20 },
  { id: 3, name: "血禁雷劫", dur: 20 },
];

const BOSS_INFO = {
  1: { zh: "血禁魔尊 · 墨蛟王", en: "Ink-Blood Dragon Sovereign" },
  2: { zh: "虛天冰尊 · 玄骨寒驪", en: "Xuan Gu Frost Sovereign" },
  3: { zh: "墜魔古魔 · 血焰魔君", en: "Ancient Devil Sovereign" },
  4: { zh: "九霄劍龍 · 太古雷蛟", en: "Primordial Thunder Dragon" },
};

function formatNotice(code, val) {
  switch (code) {
    case 1: {
      const r = REALMS[Math.min(val, REALMS.length - 1)];
      return `✦ 破境成功！踏入【${r.zh}】· ${r.en} ✦`;
    }
    case 2:
      return "⚡ 天威降世！閃避紫色雷環或開啟金光護體 [4] ⚡";
    case 3:
      return `🌿 採得千年靈草！修為 +${val}`;
    case 4:
      return `🏺 掌天瓶靈液催熟 ${val} 株千年靈草（雙倍修為）！`;
    case 5:
      return "🐉 血色禁地劇震！「墨蛟王」蘇醒！";
    case 6:
      return "⚔ 斬殺秘境魔尊！獲得太古妖丹！";
    case 7:
      return "✨ 九霄天光降臨！化神大圓滿 · 飛升靈界！ ✨";
    case 8:
      return "靈力或掌天瓶靈液不足 — 按 [C] 打坐吐納恢復";
    case 10:
      return "❂ 大庚劍陣 · 展開！";
    case 11:
      return "⚡ 辟邪神雷 · 誅邪！";
    case 12: {
      const zn = ZONES[Math.min(val, ZONES.length - 1)];
      return `⛩ 踏入秘境【${zn.zh}】· ${zn.en}！斬盡三波妖魔！`;
    }
    case 13:
      return val >= 3 ? "🔥 秘境最終首領降臨！迎戰太古魔尊！" : `⚔ 秘境試煉 · 第 ${val} / 3 波妖潮現身！`;
    case 14: {
      const zn = ZONES[Math.min(val, ZONES.length - 1)];
      return `✨ 【${zn.zh}】破境成功！天靈果現世，修為大進！ ✨`;
    }
    case 15:
      return "✦ 空間傳送完成 · 歸返黃楓谷 ✦";
    default:
      return "";
  }
}

class BloodAudioEngine {
  constructor(wasm) {
    this.wasm = wasm;
    this.ctx = null;
    this.muted = false;
    this.sfxBuffers = new Map();
    this.bgmBuffers = new Map();
    this.bgmMaster = null;
    this.activeTrack = -1;
    this.overrideTrack = -1;
    this.activeNode = null;
    this.activeGain = null;
    this.ready = false;
    this.sr = 22050;
  }

  _synthTrackBuffer(trackId) {
    if (this.bgmBuffers.has(trackId)) return this.bgmBuffers.get(trackId);
    const meta = BGM_TRACKS[trackId] || BGM_TRACKS[0];
    const len = this.sr * meta.dur;
    const ptr = this.wasm.blood_alloc(len * 4, 16) >>> 0;
    const fn = this.wasm.fanren_synth_bgm_track || ((_, sr, p, n) => this.wasm.fanren_synth_bgm(sr, p, n));
    const written = fn(trackId, this.sr, ptr, len) >>> 0;
    let buf = null;
    if (written > 0) {
      // Create lush subtle stereo width by offsetting R channel by 11ms (Haas concert-hall image!)
      buf = this.ctx.createBuffer(2, written, this.sr);
      const pcm = new Float32Array(this.wasm.memory.buffer, ptr, written);
      const chL = buf.getChannelData(0);
      const chR = buf.getChannelData(1);
      chL.set(pcm);
      const haas = Math.floor(this.sr * 0.011);
      for (let i = 0; i < written; i++) {
        const j = i >= haas ? i - haas : i + written - haas;
        chR[i] = pcm[i] * 0.72 + pcm[j] * 0.28;
      }
      this.bgmBuffers.set(trackId, buf);
    }
    this.wasm.blood_free(ptr, len * 4);
    return buf;
  }

  init() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    const sr = this.sr;

    // Synthesize all 13 SFX buffers directly inside Blood WASM!
    const sfxMax = Math.floor(sr * 1.9);
    const sfxPtr = this.wasm.blood_alloc(sfxMax * 4, 16) >>> 0;
    for (let id = 0; id < 13; id++) {
      const count = this.wasm.fanren_synth_sfx(id, sr, sfxPtr, sfxMax) >>> 0;
      if (count > 0) {
        const buf = this.ctx.createBuffer(1, count, sr);
        const pcm = new Float32Array(this.wasm.memory.buffer, sfxPtr, count);
        buf.getChannelData(0).set(pcm);
        this.sfxBuffers.set(id, buf);
      }
    }
    this.wasm.blood_free(sfxPtr, sfxMax * 4);

    // Master BGM bus with warm high-shelf softening & smooth crossfade support
    this.bgmMaster = this.ctx.createGain();
    this.bgmMaster.gain.value = this.muted ? 0 : 0.30;
    const tone = this.ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 6800;
    this.bgmMaster.connect(tone);
    tone.connect(this.ctx.destination);

    this.ready = true;
    this.setTrack(this.overrideTrack >= 0 ? this.overrideTrack : 0);
  }

  setTrack(trackId) {
    const target = this.overrideTrack >= 0 ? this.overrideTrack : trackId;
    if (!this.ready || target === this.activeTrack) return;
    const buf = this._synthTrackBuffer(target);
    if (!buf) return;
    const now = this.ctx.currentTime;

    // Fade out previous track smoothly over 1.35s
    if (this.activeNode && this.activeGain) {
      const oldNode = this.activeNode;
      const oldGain = this.activeGain;
      try {
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(oldGain.gain.value, now);
        oldGain.gain.linearRampToValueAtTime(0.0001, now + 1.35);
        oldNode.stop(now + 1.45);
      } catch {}
    }

    // Fade in new Blood-synthesized Xianxia track smoothly over 1.35s
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(1.0, now + 1.35);
    g.connect(this.bgmMaster);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(g);
    src.start(now);
    this.activeNode = src;
    this.activeGain = g;
    this.activeTrack = target;
  }

  setOverride(trackId) {
    this.overrideTrack = trackId;
    if (this.ready && trackId >= 0) this.setTrack(trackId);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.bgmMaster && this.ctx) {
      this.bgmMaster.gain.setTargetAtTime(this.muted ? 0 : 0.30, this.ctx.currentTime, 0.08);
    }
    return this.muted;
  }

  playMask(mask) {
    if (!this.ready || this.muted || mask === 0) return;
    const map = [
      [1, 0, 0.28],      // SFX_SWORD
      [2, 1, 0.36],      // SFX_ARRAY
      [4, 2, 0.42],      // SFX_THUNDER
      [8, 3, 0.36],      // SFX_BOTTLE
      [16, 4, 0.36],     // SFX_SHIELD
      [32, 5, 0.34],     // SFX_HERB
      [64, 6, 0.22],     // SFX_HIT
      [128, 7, 0.48],    // SFX_BREAKTHROUGH
      [256, 2, 0.46],    // SFX_TRIBULATION
      [512, 8, 0.32],    // SFX_HURT
      [1024, 9, 0.44],   // SFX_BOSS_ROAR
      [2048, 10, 0.26],  // SFX_FLIGHT
      [4096, 11, 0.42],  // SFX_PORTAL
      [8192, 12, 0.50],  // SFX_DUNGEON_CLEAR
    ];
    for (const [bit, id, vol] of map) {
      if ((mask & bit) !== 0) {
        const b = this.sfxBuffers.get(id);
        if (!b) continue;
        const src = this.ctx.createBufferSource();
        src.buffer = b;
        const g = this.ctx.createGain();
        g.gain.value = vol;
        src.connect(g);
        g.connect(this.ctx.destination);
        src.start();
      }
    }
  }
}

async function boot() {
  const canvas = document.getElementById("gl-canvas");
  const renderer = new XianxiaRenderer(canvas);
  // Kick off async loading of built-in CC0 VRoid anime models right away (zero blocking!)
  const vrmBoot = renderer.initDefaultVrms("./assets/models");

  // Load Blood-compiled WebAssembly 3D engine (works in both workspace /web/ & standalone static deploy!)
  const wasmCandidates = location.pathname.includes("/web/")
    ? ["../dist/fanren.wasm", "./fanren.wasm"]
    : ["./fanren.wasm", "../dist/fanren.wasm"];
  let resp = null;
  for (const wUrl of wasmCandidates) {
    const r = await fetch(wUrl);
    if (r.ok) { resp = r; break; }
  }
  if (!resp) throw new Error(`Failed to load fanren.wasm (${wasmCandidates.join(", ")})`);
  const bytes = await resp.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes);
  const wasm = instance.exports;
  if (wasm.__wasm_call_ctors) wasm.__wasm_call_ctors();

  // Allocate persistent Blood World & GPU transfer buffers in WASM linear memory
  const worldSize = wasm.fanren_world_bytes() >>> 0;
  const worldPtr = wasm.blood_alloc(worldSize, 16) >>> 0;
  wasm.fanren_init(worldPtr, (Date.now() & 0xffffffff) >>> 0, 0);

  // Build & upload all procedural 3D meshes straight from Blood WASM!
  const meshCount = wasm.fanren_mesh_count() >>> 0;
  // Same capacities as MESH_MAX_FLOATS / MESH_MAX_INDICES in src/mesh.blood (12 floats/vert with UV)
  const maxVertFloats = 720000;
  const maxIndices = 400000;
  const vertPtr = wasm.blood_alloc(maxVertFloats * 4, 16) >>> 0;
  const idxPtr = wasm.blood_alloc(maxIndices * 4, 16) >>> 0;
  const cntPtr = wasm.blood_alloc(8, 16) >>> 0;

  for (let mid = 0; mid < meshCount; mid++) {
    const ok = wasm.fanren_build_mesh(mid, vertPtr, maxVertFloats, idxPtr, maxIndices, cntPtr, 2) >>> 0;
    if (ok) {
      const counts = new Uint32Array(wasm.memory.buffer, cntPtr, 2);
      const vc = counts[0];
      const ic = counts[1];
      const vSlice = new Float32Array(wasm.memory.buffer, vertPtr, vc * 12);
      const iSlice = new Uint32Array(wasm.memory.buffer, idxPtr, ic);
      renderer.uploadMesh(mid, vSlice, iSlice);
    }
  }
  wasm.blood_free(vertPtr, maxVertFloats * 4);
  wasm.blood_free(idxPtr, maxIndices * 4);
  wasm.blood_free(cntPtr, 8);

  const HEADER_FLOATS = 64;
  const INST_FLOATS = 640 * 24;
  const PART_FLOATS = 220 * 12;
  const LIGHT_FLOATS = 8 * 8;
  const HUD_FLOATS = 160;

  const headerPtr = wasm.blood_alloc(HEADER_FLOATS * 4, 16) >>> 0;
  const instPtr = wasm.blood_alloc(INST_FLOATS * 4, 16) >>> 0;
  const partPtr = wasm.blood_alloc(PART_FLOATS * 4, 16) >>> 0;
  const lightPtr = wasm.blood_alloc(LIGHT_FLOATS * 4, 16) >>> 0;
  const hudPtr = wasm.blood_alloc(HUD_FLOATS * 4, 16) >>> 0;

  const audio = new BloodAudioEngine(wasm);

  // Input state
  const keys = new Set();
  let pulseMask = 0;
  let camDyaw = 0;
  let camDpitch = 0;
  let camDzoom = 0;
  let dragging = false;
  let dragMoved = 0;
  let dragButton = 0;
  let lastMx = 0;
  let lastMy = 0;

  window.addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
    if (e.code === "KeyH" || e.code === "Slash") {
      document.getElementById("help-modal").classList.toggle("hidden");
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("mousedown", (e) => {
    audio.init();
    dragging = true;
    dragMoved = 0;
    dragButton = e.button;
    lastMx = e.clientX;
    lastMy = e.clientY;
  });
  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastMx;
    const dy = e.clientY - lastMy;
    lastMx = e.clientX;
    lastMy = e.clientY;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    camDyaw -= dx * 0.0058;
    camDpitch += dy * 0.0046;
  });
  window.addEventListener("mouseup", () => {
    if (dragging && dragMoved < 8) {
      if (dragButton === 0) pulseMask |= IN_ATTACK;
      else if (dragButton === 2) pulseMask |= IN_SKILL_ARRAY;
    }
    dragging = false;
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    camDzoom += Math.sign(e.deltaY) * 1.1;
  }, { passive: false });

  // Mobile & Multi-Touch Input State (Virtual Joystick + Orbit + Pinch Zoom + Action Pad)
  const isTouchEnv = Boolean(
    (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
    (navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 1024)
  );
  if (isTouchEnv) document.body.classList.add("touch-mode");

  let joyX = 0;
  let joyY = 0;
  let joyTouchId = null;
  let touchJumpHeld = false;
  let touchDescendHeld = false;

  // Unlock WebAudio cleanly on first touch on iOS / Android
  window.addEventListener("touchstart", () => {
    document.body.classList.add("touch-mode");
    audio.init();
  }, { passive: true, once: true });

  // Virtual Analog Joystick (left thumb — simultaneous with right-side camera & skills!)
  const joyEl = document.getElementById("touch-joy");
  const joyKnob = document.getElementById("touch-joy-knob");
  const updateJoyFromPoint = (clientX, clientY) => {
    const rect = joyEl.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyX = dx / maxR;
    joyY = dy / maxR;
    joyKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };
  const resetJoy = () => {
    joyTouchId = null;
    joyX = 0;
    joyY = 0;
    joyKnob.style.transform = "translate3d(0, 0, 0)";
  };
  if (joyEl) {
    joyEl.addEventListener("touchstart", (e) => {
      e.preventDefault();
      audio.init();
      if (joyTouchId !== null) return;
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      updateJoyFromPoint(t.clientX, t.clientY);
    }, { passive: false });
    joyEl.addEventListener("touchmove", (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) updateJoyFromPoint(t.clientX, t.clientY);
      }
    }, { passive: false });
    const onJoyEnd = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) resetJoy();
      }
    };
    joyEl.addEventListener("touchend", onJoyEnd, { passive: true });
    joyEl.addEventListener("touchcancel", onJoyEnd, { passive: true });
  }

  // Canvas Multi-Touch Camera Orbit (1 finger), Tap-to-Attack, and Pinch-to-Zoom (2 fingers)!
  const camTouches = new Map();
  let camTapMoved = 0;
  let camTapTime = 0;
  let lastPinchDist = 0;
  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    audio.init();
    for (const t of e.changedTouches) {
      camTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
    }
    if (camTouches.size === 1) {
      camTapMoved = 0;
      camTapTime = performance.now();
      lastPinchDist = 0;
    } else if (camTouches.size >= 2) {
      const pts = Array.from(camTouches.values());
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      camTapMoved = 999; // never fire tap attack during pinch
    }
  }, { passive: false });
  canvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    if (camTouches.size === 1) {
      for (const t of e.changedTouches) {
        const prev = camTouches.get(t.identifier);
        if (!prev) continue;
        const dx = t.clientX - prev.x;
        const dy = t.clientY - prev.y;
        prev.x = t.clientX;
        prev.y = t.clientY;
        camTapMoved += Math.abs(dx) + Math.abs(dy);
        camDyaw -= dx * 0.0072;
        camDpitch += dy * 0.0056;
      }
    } else if (camTouches.size >= 2) {
      for (const t of e.changedTouches) {
        const prev = camTouches.get(t.identifier);
        if (prev) { prev.x = t.clientX; prev.y = t.clientY; }
      }
      const pts = Array.from(camTouches.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist > 1) {
        camDzoom -= (dist - lastPinchDist) * 0.025;
      }
      lastPinchDist = dist;
    }
  }, { passive: false });
  const onCamTouchEnd = (e) => {
    const wasSingle = camTouches.size === 1;
    for (const t of e.changedTouches) camTouches.delete(t.identifier);
    if (wasSingle && camTouches.size === 0 && camTapMoved < 10 && performance.now() - camTapTime < 260) {
      pulseMask |= IN_ATTACK;
    }
    if (camTouches.size < 2) lastPinchDist = 0;
  };
  canvas.addEventListener("touchend", onCamTouchEnd, { passive: true });
  canvas.addEventListener("touchcancel", onCamTouchEnd, { passive: true });

  // Mobile Action Pad: Jump/Ascend (holdable), Wind-Shadow Dash, Flight Descend (holdable)
  const bindHoldBtn = (id, onChange, onPulse = null) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    const down = (e) => {
      e.preventDefault();
      audio.init();
      btn.classList.add("pressed");
      if (onChange) onChange(true);
      if (onPulse) onPulse();
    };
    const up = (e) => {
      if (e) e.preventDefault();
      btn.classList.remove("pressed");
      if (onChange) onChange(false);
    };
    btn.addEventListener("touchstart", down, { passive: false });
    btn.addEventListener("touchend", up, { passive: false });
    btn.addEventListener("touchcancel", up, { passive: false });
    btn.addEventListener("mousedown", down);
    window.addEventListener("mouseup", () => { btn.classList.remove("pressed"); if (onChange) onChange(false); });
  };
  bindHoldBtn("btn-m-jump", (v) => { touchJumpHeld = v; }, () => { pulseMask |= IN_JUMP; });
  bindHoldBtn("btn-m-descend", (v) => { touchDescendHeld = v; });
  bindHoldBtn("btn-m-dash", null, () => { pulseMask |= IN_DASH; });

  // Modal close buttons
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.closeModal);
      if (target) target.classList.add("hidden");
    });
  });

  // DOM buttons
  document.getElementById("btn-start").addEventListener("click", () => {
    audio.init();
    pulseMask |= IN_START_GAME;
  });
  document.getElementById("btn-continue").addEventListener("click", () => {
    pulseMask |= IN_START_GAME;
  });
  document.getElementById("btn-restart").addEventListener("click", () => {
    audio.init();
    pulseMask |= IN_RESTART;
  });
  document.getElementById("btn-reset-top").addEventListener("click", () => {
    pulseMask |= IN_RESTART;
  });
  document.getElementById("btn-breakthrough").addEventListener("click", () => {
    pulseMask |= IN_BREAKTHROUGH;
  });
  const dungeonModal = document.getElementById("dungeon-modal");
  document.getElementById("btn-help").addEventListener("click", () => {
    document.getElementById("vrm-modal").classList.add("hidden");
    dungeonModal.classList.add("hidden");
    document.getElementById("help-modal").classList.toggle("hidden");
  });
  document.getElementById("btn-dungeons").addEventListener("click", () => {
    audio.init();
    document.getElementById("vrm-modal").classList.add("hidden");
    document.getElementById("help-modal").classList.add("hidden");
    dungeonModal.classList.toggle("hidden");
  });
  document.querySelectorAll("[data-enter-zone]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const z = Number(btn.dataset.enterZone);
      if (wasm.fanren_enter_zone) wasm.fanren_enter_zone(worldPtr, z);
      dungeonModal.classList.add("hidden");
    });
  });
  document.querySelectorAll("[data-bgm-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.init();
      const tid = Number(btn.dataset.bgmPick);
      audio.setOverride(tid);
      document.querySelectorAll("[data-bgm-pick]").forEach((c) => c.classList.toggle("active", c === btn));
    });
  });
  const vrmModal = document.getElementById("vrm-modal");
  const vrmStatus = document.getElementById("vrm-status");
  const vrmFileInput = document.getElementById("vrm-file-input");
  let vrmPickSlot = "han_li";
  const DEFAULT_VRM = {
    han_li: ["./assets/models/han_li.vrm", "han_li", "CC0 VRoid 韓立"],
    blood_cult: ["./assets/models/blood_cult.vrm", "blood_cult", "CC0 VRoid 妖修"],
    wraith: ["./assets/models/wraith.vrm", "wraith", "CC0 VRoid 水魅"],
  };
  document.getElementById("btn-vrm").addEventListener("click", () => {
    document.getElementById("help-modal").classList.add("hidden");
    dungeonModal.classList.add("hidden");
    vrmModal.classList.toggle("hidden");
  });
  const loadCustomVrmFile = async (slot, file) => {
    if (!file) return;
    vrmStatus.textContent = `載入中 ${file.name} ...`;
    try {
      const buf = await file.arrayBuffer();
      // Custom dropped VRM/GLB renders with its exact original textures untouched!
      const m = await renderer.vrm.loadSlotFromBuffer(slot, buf, null, file.name, true);
      const lbl = document.getElementById(`vrm-name-${slot}`);
      if (lbl) lbl.textContent = file.name;
      vrmStatus.textContent = `✦ 已載入自訂動漫角色：${m.title || file.name}`;
    } catch (err) {
      console.error(err);
      vrmStatus.textContent = `載入失敗：${err.message}`;
    }
  };
  document.querySelectorAll("[data-vrm-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      vrmPickSlot = btn.dataset.vrmPick;
      vrmFileInput.value = "";
      vrmFileInput.click();
    });
  });
  vrmFileInput.addEventListener("change", () => {
    const f = vrmFileInput.files?.[0];
    if (f) loadCustomVrmFile(vrmPickSlot, f);
  });
  document.querySelectorAll("[data-vrm-reset]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const slot = btn.dataset.vrmReset;
      const [url, preset, name] = DEFAULT_VRM[slot];
      vrmStatus.textContent = `還原中 ${name} ...`;
      try {
        await renderer.vrm.loadSlotFromUrl(slot, url, preset);
        const lbl = document.getElementById(`vrm-name-${slot}`);
        if (lbl) lbl.textContent = name;
        vrmStatus.textContent = `✦ 已還原預設：${name}`;
      } catch (err) {
        vrmStatus.textContent = `還原失敗：${err.message}`;
      }
    });
  });
  for (const slot of ["han_li", "blood_cult", "wraith"]) {
    const chk = document.getElementById(`vrm-acc-${slot}`);
    if (chk) chk.addEventListener("change", () => { renderer.vrm.accessoryEnabled[slot] = chk.checked; });
  }
  // Global drag-and-drop .vrm / .glb anywhere on window to immediately swap Han Li!
  const dropZone = document.getElementById("drop-zone");
  let dragDepth = 0;
  window.addEventListener("dragenter", (e) => {
    e.preventDefault();
    dragDepth++;
    dropZone.classList.remove("hidden");
  });
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropZone.classList.add("hidden");
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropZone.classList.add("hidden");
    const file = e.dataTransfer?.files?.[0];
    if (file && /\.(vrm|glb)$/i.test(file.name)) {
      vrmModal.classList.remove("hidden");
      loadCustomVrmFile("han_li", file);
    }
  });
  const audioBtn = document.getElementById("btn-audio");
  audioBtn.addEventListener("click", () => {
    audio.init();
    const muted = audio.toggleMute();
    audioBtn.textContent = muted ? "🔇 靜音" : "🔊 仙音";
  });

  document.querySelectorAll(".skill-slot").forEach((btn) => {
    let lastTouchTs = 0;
    const triggerSkill = () => {
      audio.init();
      const act = btn.dataset.action;
      if (act === "attack") pulseMask |= IN_ATTACK;
      else if (act === "array") pulseMask |= IN_SKILL_ARRAY;
      else if (act === "thunder") pulseMask |= IN_SKILL_THUNDER;
      else if (act === "bottle") pulseMask |= IN_SKILL_BOTTLE;
      else if (act === "shield") pulseMask |= IN_SKILL_SHIELD;
      else if (act === "flight") pulseMask |= IN_TOGGLE_FLIGHT;
      else if (act === "meditate") pulseMask |= IN_TOGGLE_MEDITATE;
    };
    btn.addEventListener("touchstart", (e) => {
      e.preventDefault();
      lastTouchTs = performance.now();
      triggerSkill();
    }, { passive: false });
    btn.addEventListener("click", () => {
      if (performance.now() - lastTouchTs < 400) return;
      triggerSkill();
    });
  });

  // Expose lightweight debug hook for automated playtesting/inspection
  window.__fanren = {
    sendPulse: (mask) => { pulseMask |= mask; },
    stepDemo: (frames, mask = 0) => {
      for (let i = 0; i < frames; i++) wasm.fanren_step(worldPtr, 1 / 60, mask, 0, 0, 0);
    },
    getHud: () => {
      wasm.fanren_pack_hud(worldPtr, hudPtr, HUD_FLOATS);
      return Array.from(new Float32Array(wasm.memory.buffer, hudPtr, HUD_FLOATS));
    },
    enterZone: (z) => {
      if (wasm.fanren_enter_zone) wasm.fanren_enter_zone(worldPtr, z >>> 0);
    },
    audioEngine: audio,
    vrmReady: () => vrmBoot.then(() => ({
      han_li: Boolean(renderer.vrm.slots.han_li),
      blood_cult: Boolean(renderer.vrm.slots.blood_cult),
      wraith: Boolean(renderer.vrm.slots.wraith),
    })),
    vrmEngine: renderer.vrm,
  };

  // DOM element cache
  const el = {
    titleOverlay: document.getElementById("title-overlay"),
    endOverlay: document.getElementById("end-overlay"),
    endSeal: document.getElementById("end-seal"),
    endTitle: document.getElementById("end-title"),
    endDesc: document.getElementById("end-desc"),
    endStats: document.getElementById("end-stats"),
    btnContinue: document.getElementById("btn-continue"),
    hud: document.getElementById("hud"),
    realmSeal: document.getElementById("realm-seal"),
    realmName: document.getElementById("realm-name"),
    realmEn: document.getElementById("realm-en"),
    swordCount: document.getElementById("sword-count"),
    hpText: document.getElementById("hp-text"),
    hpFill: document.getElementById("hp-fill"),
    qiText: document.getElementById("qi-text"),
    qiFill: document.getElementById("qi-fill"),
    xpText: document.getElementById("xp-text"),
    xpFill: document.getElementById("xp-fill"),
    bottleText: document.getElementById("bottle-text"),
    bottleFill: document.getElementById("bottle-fill"),
    stonesVal: document.getElementById("stones-val"),
    herbsVal: document.getElementById("herbs-val"),
    slainVal: document.getElementById("slain-val"),
    scoreVal: document.getElementById("score-val"),
    btnBreak: document.getElementById("btn-breakthrough"),
    altarPill: document.getElementById("altar-pill"),
    bossPanel: document.getElementById("boss-panel"),
    bossNameZh: document.getElementById("boss-name-zh"),
    bossNameEn: document.getElementById("boss-name-en"),
    bossFill: document.getElementById("boss-fill"),
    bossHpText: document.getElementById("boss-hp-text"),
    zonePill: document.getElementById("zone-pill"),
    zoneName: document.getElementById("zone-name"),
    zoneWave: document.getElementById("zone-wave"),
    zoneBgm: document.getElementById("zone-bgm"),
    dungeonProg: document.getElementById("dungeon-prog"),
    tribPanel: document.getElementById("trib-panel"),
    tribSub: document.getElementById("trib-sub"),
    noticeBanner: document.getElementById("notice-banner"),
    comboBadge: document.getElementById("combo-badge"),
    questZh: document.getElementById("quest-zh"),
    questEn: document.getElementById("quest-en"),
    cdArray: document.getElementById("cd-array"),
    cdThunder: document.getElementById("cd-thunder"),
    cdBottle: document.getElementById("cd-bottle"),
    cdShield: document.getElementById("cd-shield"),
    slotFlight: document.getElementById("slot-flight"),
    slotMeditate: document.getElementById("slot-meditate"),
    btnMDescend: document.getElementById("btn-m-descend"),
    lblMJump: document.getElementById("lbl-m-jump"),
    minimap: document.getElementById("minimap").getContext("2d"),
  };

  function setCd(node, sec) {
    if (sec > 0.08) {
      node.classList.add("on");
      node.textContent = sec.toFixed(1);
    } else {
      node.classList.remove("on");
    }
  }

  function drawMinimap(hud) {
    const ctx = el.minimap;
    const W = 144, H = 144, cx = 72, cy = 72;
    const zone = Math.round(hud[150] || 0);
    const scale = zone === 0 ? 0.88 : 1.72;
    ctx.clearRect(0, 0, W, H);

    // Compass rings
    ctx.strokeStyle = zone === 1 ? "rgba(86, 224, 248, 0.28)" : zone === 2 ? "rgba(230, 68, 122, 0.28)" : zone === 3 ? "rgba(248, 208, 86, 0.30)" : "rgba(240, 202, 107, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 58, 0, Math.PI * 2); ctx.stroke();

    const toMap = (x, z) => [cx + x * scale, cy + z * scale];

    if (zone === 0) {
      // Jade Pond
      const [px, pz] = toMap(24, 12);
      ctx.fillStyle = "rgba(48, 178, 186, 0.35)";
      ctx.beginPath(); ctx.arc(px, pz, 13, 0, Math.PI * 2); ctx.fill();

      // Blood Ridge
      const [bx, bz] = toMap(-34, -6);
      ctx.strokeStyle = "rgba(230, 65, 72, 0.65)";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(bx, bz, 11, 0, Math.PI * 2); ctx.stroke();

      // Pagoda
      const [gx, gz] = toMap(0, -36);
      ctx.fillStyle = "#f0ca6b";
      ctx.fillRect(gx - 3.5, gz - 3.5, 7, 7);

      // Taiji Altar
      ctx.fillStyle = "#3ce8b5";
      ctx.beginPath(); ctx.arc(cx, cy, 4.2, 0, Math.PI * 2); ctx.fill();
    } else {
      // Circular Dungeon Sanctuary perimeter
      ctx.strokeStyle = zone === 1 ? "rgba(80, 225, 255, 0.55)" : zone === 2 ? "rgba(235, 72, 118, 0.55)" : "rgba(255, 212, 88, 0.60)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 33 * scale, 0, Math.PI * 2); ctx.stroke();
    }

    // Blips from Blood HUD buffer
    const blips = Math.floor(hud[47]);
    for (let i = 0; i < blips; i++) {
      const o = 48 + i * 3;
      const [mx, mz] = toMap(hud[o], hud[o + 1]);
      const kind = Math.round(hud[o + 2]);
      if (kind === 3) {
        ctx.fillStyle = "#8bf970";
        ctx.beginPath(); ctx.arc(mx, mz, 2.3, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 1) {
        ctx.fillStyle = "#ff7654";
        ctx.beginPath(); ctx.arc(mx, mz, 2.6, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 2) {
        ctx.fillStyle = "#ff2042";
        ctx.beginPath();
        ctx.moveTo(mx, mz - 5.5);
        ctx.lineTo(mx + 5.5, mz);
        ctx.lineTo(mx, mz + 5.5);
        ctx.lineTo(mx - 5.5, mz);
        ctx.closePath();
        ctx.fill();
      } else if (kind >= 4 && kind <= 7) {
        // Spatial Rift Dungeon Portals (4=Frost Cyan, 5=Abyss Violet, 6=Sword Tomb Gold, 7=Return Emerald)
        ctx.strokeStyle = kind === 4 ? "#4ee8ff" : kind === 5 ? "#f452d6" : kind === 6 ? "#ffd954" : "#3ce8b5";
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(mx, mz, 4.4, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // Player arrow
    const [plx, plz] = toMap(hud[33], hud[34]);
    const camYaw = hud[35];
    ctx.save();
    ctx.translate(plx, plz);
    ctx.rotate(-camYaw);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4.5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function updateHud(hud) {
    const state = Math.round(hud[0]);
    const isTitle = state === 0;
    const isVictory = state === 2;
    const isDefeated = state === 3;

    el.titleOverlay.classList.toggle("visible", isTitle);
    el.endOverlay.classList.toggle("visible", isVictory || isDefeated);
    el.hud.classList.toggle("hidden", isTitle);

    if (isVictory || isDefeated) {
      el.endSeal.textContent = isVictory ? "飛升靈界 · IMMORTAL ASCENSION" : "道消身隕 · FALLEN";
      el.endTitle.textContent = isVictory ? "化神大圓滿" : "魂歸血色禁地";
      el.endDesc.textContent = isVictory
        ? "你已踏碎虛空、渡過九霄化神天劫，成就《凡人修仙傳》不朽劍尊之位！"
        : "血色禁地兇險萬分，韓立重傷撤離。調整法寶與金光護體，再踏仙途！";
      el.btnContinue.classList.toggle("hidden", isDefeated);
      el.endStats.innerHTML = `
        <div>道果積分<b>${Math.round(hud[20])}</b></div>
        <div>斬妖除魔<b>${Math.round(hud[22])}</b></div>
        <div>採得靈草<b>${Math.round(hud[21])}</b></div>
      `;
    }

    const realmIdx = Math.min(REALMS.length - 1, Math.max(0, Math.round(hud[7])));
    const rInfo = REALMS[realmIdx];
    el.realmSeal.textContent = rInfo.seal;
    el.realmName.textContent = rInfo.zh;
    el.realmEn.textContent = rInfo.en;
    el.swordCount.textContent = String(Math.round(hud[8]));

    const hp = Math.max(0, hud[1]), maxHp = Math.max(1, hud[2]);
    const qi = Math.max(0, hud[3]), maxQi = Math.max(1, hud[4]);
    const xp = Math.max(0, hud[5]), xpNeed = Math.max(1, hud[6]);
    const bottle = Math.max(0, Math.min(100, hud[10]));

    el.hpText.textContent = `${Math.round(hp)} / ${Math.round(maxHp)}`;
    el.hpFill.style.width = `${(hp / maxHp) * 100}%`;
    el.qiText.textContent = `${Math.round(qi)} / ${Math.round(maxQi)}`;
    el.qiFill.style.width = `${(qi / maxQi) * 100}%`;
    el.xpText.textContent = realmIdx >= 9 ? "大圓滿 MAX" : `${Math.round(xp)} / ${Math.round(xpNeed)}`;
    el.xpFill.style.width = realmIdx >= 9 ? "100%" : `${(xp / xpNeed) * 100}%`;
    el.bottleText.textContent = `${Math.round(bottle)}%`;
    el.bottleFill.style.width = `${bottle}%`;

    el.stonesVal.textContent = String(Math.round(hud[9]));
    el.herbsVal.textContent = String(Math.round(hud[21]));
    el.slainVal.textContent = String(Math.round(hud[22]));
    el.scoreVal.textContent = String(Math.round(hud[20]));

    el.btnBreak.classList.toggle("hidden", hud[24] < 0.5);
    el.altarPill.classList.toggle("hidden", hud[39] < 0.5);

    // Boss bar (supports Overworld Ink-Blood Dragon + all 3 Dungeon Sovereign Bosses!)
    const bossOn = hud[36] > 0.5;
    el.bossPanel.classList.toggle("hidden", !bossOn);
    if (bossOn) {
      const bKind = Math.round(hud[155] || 1);
      const bInfo = BOSS_INFO[bKind] || BOSS_INFO[1];
      if (el.bossNameZh) el.bossNameZh.textContent = bInfo.zh;
      if (el.bossNameEn) el.bossNameEn.textContent = bInfo.en;
      const bhp = Math.max(0, hud[37]), bmax = Math.max(1, hud[38]);
      el.bossFill.style.width = `${(bhp / bmax) * 100}%`;
      el.bossHpText.textContent = `${Math.round(bhp)} / ${Math.round(bmax)}`;
    }

    // Secret-Realm Dungeon Wave Pill, Clear Badges & Adaptive BGM Track Crossfade!
    const curZone = Math.round(hud[150] || 0);
    const curWave = Math.round(hud[151] || 0);
    const remEnemies = Math.round(hud[152] || 0);
    const clearedMask = Math.round(hud[153] || 0);
    const desiredTrack = Math.round(hud[154] || 0);
    if (audio.ready) audio.setTrack(desiredTrack);

    const clearedCount = ((clearedMask & 1) ? 1 : 0) + ((clearedMask & 2) ? 1 : 0) + ((clearedMask & 4) ? 1 : 0);
    if (el.dungeonProg) el.dungeonProg.textContent = `${clearedCount}/3`;
    if (el.zonePill) {
      el.zonePill.classList.toggle("hidden", curZone === 0);
      if (curZone > 0) {
        const zInfo = ZONES[Math.min(curZone, ZONES.length - 1)];
        const tInfo = BGM_TRACKS[audio.activeTrack >= 0 ? audio.activeTrack : desiredTrack] || BGM_TRACKS[0];
        el.zoneName.textContent = zInfo.zh;
        el.zoneWave.textContent = curWave >= 4 ? "✦ 秘境已破 · 南門歸返" : `第 ${curWave}/3 波 · 餘 ${remEnemies} 妖`;
        el.zoneBgm.textContent = `♪ ${tInfo.name}`;
      }
    }
    const defaultTags = { 1: "煉氣後期", 2: "築基~結丹", 3: "結丹~元嬰" };
    for (let z = 0; z < 4; z++) {
      const row = document.querySelector(`[data-zone-card="${z}"]`);
      if (row) row.classList.toggle("active-zone", z === curZone);
      if (z >= 1) {
        const tag = document.getElementById(`d-tag-${z}`);
        const isClr = (clearedMask & (1 << (z - 1))) !== 0;
        if (tag) {
          tag.classList.toggle("cleared", isClr);
          tag.textContent = isClr ? "✓ 已破境" : defaultTags[z];
        }
      }
    }

    // Heavenly Tribulation bar
    const tribOn = hud[25] > 0.5;
    el.tribPanel.classList.toggle("hidden", !tribOn);
    if (tribOn) {
      const left = Math.max(0, Math.round(hud[27] - hud[26]));
      el.tribSub.textContent = `閃避紫色雷環或開啟金光護體 [4] · 剩餘天雷 ${left} 道`;
    }

    // Calligraphic Notice Banner
    const noticeCode = Math.round(hud[30]);
    const noticeVal = Math.round(hud[31]);
    if (noticeCode > 0 && hud[32] > 0.05) {
      el.noticeBanner.textContent = formatNotice(noticeCode, noticeVal);
      el.noticeBanner.classList.remove("hidden");
    } else {
      el.noticeBanner.classList.add("hidden");
    }

    // Combo
    const combo = Math.round(hud[19]);
    if (combo >= 2) {
      el.comboBadge.textContent = `${combo} 連劍訣 · COMBO`;
      el.comboBadge.classList.remove("hidden");
    } else {
      el.comboBadge.classList.add("hidden");
    }

    // Quest scroll
    const qIdx = Math.min(QUESTS.length - 1, Math.max(0, Math.round(hud[28])));
    el.questZh.textContent = QUESTS[qIdx].zh;
    el.questEn.textContent = QUESTS[qIdx].en;

    // Cooldowns & toggles
    setCd(el.cdArray, hud[14]);
    setCd(el.cdThunder, hud[15]);
    setCd(el.cdBottle, hud[16]);
    setCd(el.cdShield, hud[17]);
    const isFlying = hud[11] > 0.5;
    el.slotFlight.classList.toggle("active-toggle", isFlying);
    el.slotMeditate.classList.toggle("active-toggle", hud[12] > 0.5);
    if (el.btnMDescend) el.btnMDescend.classList.toggle("hidden", !isFlying);
    if (el.lblMJump) el.lblMJump.textContent = isFlying ? "上升" : "跳躍";

    drawMinimap(hud);
  }

  let lastTime = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    // Collect keyboard + mouse + mobile touch buttons
    let buttons = pulseMask;
    pulseMask = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp") || joyY < -0.22) buttons |= IN_FORWARD;
    if (keys.has("KeyS") || keys.has("ArrowDown") || joyY > 0.22) buttons |= IN_BACK;
    if (keys.has("KeyA") || keys.has("ArrowLeft") || joyX < -0.22) buttons |= IN_LEFT;
    if (keys.has("KeyD") || keys.has("ArrowRight") || joyX > 0.22) buttons |= IN_RIGHT;
    if (keys.has("Space") || touchJumpHeld) buttons |= IN_JUMP;
    if (keys.has("KeyX") || keys.has("ControlLeft") || keys.has("ControlRight") || touchDescendHeld) buttons |= IN_DESCEND;
    if (keys.has("ShiftLeft") || keys.has("ShiftRight")) buttons |= IN_DASH;
    if (keys.has("KeyJ")) buttons |= IN_ATTACK;
    if (keys.has("Digit1") || keys.has("KeyK")) buttons |= IN_SKILL_ARRAY;
    if (keys.has("Digit2") || keys.has("KeyL")) buttons |= IN_SKILL_THUNDER;
    if (keys.has("Digit3") || keys.has("KeyU")) buttons |= IN_SKILL_BOTTLE;
    if (keys.has("Digit4") || keys.has("KeyI")) buttons |= IN_SKILL_SHIELD;
    if (keys.has("KeyF")) buttons |= IN_TOGGLE_FLIGHT;
    if (keys.has("KeyC")) buttons |= IN_TOGGLE_MEDITATE;
    if (keys.has("KeyB")) buttons |= IN_BREAKTHROUGH;
    if (keys.has("KeyR")) buttons |= IN_RESTART;
    if (keys.has("Enter")) buttons |= IN_START_GAME;

    if (keys.has("KeyQ")) camDyaw += 2.2 * dt;
    if (keys.has("KeyE")) camDyaw -= 2.2 * dt;

    const aspect = renderer.resize();
    wasm.fanren_step(worldPtr, dt, buttons, camDyaw, camDpitch, camDzoom);
    camDyaw = 0;
    camDpitch = 0;
    camDzoom = 0;

    wasm.fanren_pack_render(
      worldPtr, aspect,
      headerPtr, HEADER_FLOATS,
      instPtr, INST_FLOATS,
      partPtr, PART_FLOATS,
      lightPtr, LIGHT_FLOATS,
    );
    wasm.fanren_pack_hud(worldPtr, hudPtr, HUD_FLOATS);

    const mem = wasm.memory.buffer;
    const header = new Float32Array(mem, headerPtr, HEADER_FLOATS);
    const instances = new Float32Array(mem, instPtr, INST_FLOATS);
    const particles = new Float32Array(mem, partPtr, PART_FLOATS);
    const lights = new Float32Array(mem, lightPtr, LIGHT_FLOATS);
    const hud = new Float32Array(mem, hudPtr, HUD_FLOATS);

    audio.playMask(Math.round(hud[29]));
    renderer.render(header, instances, particles, lights, {
      flying: hud[11] > 0.5,
      meditating: hud[12] > 0.5,
      casting: hud[40],
      hitFlash: hud[41],
      arrayActive: hud[42] > 0.5,
      dashing: hud[43] > 0.02,
    });
    updateHud(hud);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

boot().catch((err) => {
  console.error(err);
  document.body.innerHTML = `<div style="color:#ff9090;padding:32px;font-family:monospace">Failed to launch 《凡人修仙傳》 Blood 3D Engine:<br>${err.message}</div>`;
});

// AAA Spatial 3D Audio Engine (Blood WASM DSP + Studio 44.1kHz OGG + HRTF 3D Panner + Canyon Reverb + Mixer Buses)

const BGM_VOLUME = 0.42;
const BGM_MAX_SECONDS = 70;

const BGM_WORKER_SRC = `
let wasm, sr, len, ptr;
onmessage = ({ data }) => {
  if (data.module) {
    wasm = new WebAssembly.Instance(data.module).exports;
    if (wasm.__wasm_call_ctors) wasm.__wasm_call_ctors();
    sr = data.sr;
    len = sr * data.seconds * 4;
    ptr = wasm.blood_alloc(len * 4, 16) >>> 0;
    return;
  }
  const frames = wasm.fanren_synth_bgm_track(data, sr, ptr, len) >>> 0;
  if (!frames) throw new Error("track " + data + " did not fit its buffer");
  const pcm = new Float32Array(wasm.memory.buffer, ptr, frames * 2).slice();
  postMessage({ trackId: data, pcm }, [pcm.buffer]);
};`;

const STUDIO_HERO_SFX = [
  [0, "sfx_sword"],
  [2, "sfx_thunder"],
  [7, "sfx_breakthrough"],
  [16, "sfx_chest"],
];

const AAA_SFX2_MAP = [
  [1, "sfx_parry", 0.56, "self", true, true],
  [2, "sfx_stagger", 0.58, "threat", true, true],
  [4, "sfx_execute", 0.62, "threat", true, true],
  [8, "sfx_heavy", 0.52, "threat", false, true],
  [16, "sfx_boss_intro", 0.60, "boss", true, true],
  [32, "sfx_rank_up", 0.44, "self", false, true],
  [64, "sfx_parry_guard", 0.34, "self", false, true],
  [128, "sfx_forge_hammer", 0.58, "self", false, true],
  [256, "sfx_cauldron_slam", 0.64, "threat", true, true],
  [512, "sfx_stele", 0.44, "self", false, false],
  [1024, "sfx_shrine", 0.50, "self", false, false],
  [2048, "sfx_seal_shatter", 0.58, "threat", true, false],
  [4096, "sfx_wind_ring", 0.42, "self", false, false],
  [8192, "sfx_fast_travel", 0.48, "self", false, false],
];

const SFX1_MAP = [
  [1, 0, 0.28, "self"],       // SFX_SWORD
  [2, 1, 0.36, "self"],       // SFX_ARRAY
  [4, 2, 0.42, "threat"],     // SFX_THUNDER
  [8, 3, 0.36, "self"],       // SFX_BOTTLE
  [16, 4, 0.36, "self"],      // SFX_SHIELD
  [32, 5, 0.34, "self"],      // SFX_HERB
  [64, 6, 0.24, "threat"],    // SFX_HIT
  [128, 7, 0.48, "self"],     // SFX_BREAKTHROUGH
  [256, 2, 0.46, "threat"],   // SFX_TRIBULATION
  [512, 8, 0.32, "self"],     // SFX_HURT
  [1024, 9, 0.48, "boss"],    // SFX_BOSS_ROAR
  [2048, 10, 0.26, "self"],   // SFX_FLIGHT
  [4096, 11, 0.42, "self"],   // SFX_PORTAL
  [8192, 12, 0.50, "self"],   // SFX_DUNGEON_CLEAR
  [16384, 13, 0.36, "threat"],// SFX_CRIT
  [32768, 14, 0.48, "self"],  // SFX_PERFECT_DODGE
  [65536, 15, 0.44, "self"],  // SFX_ALCHEMY
  [131072, 16, 0.48, "self"], // SFX_CHEST
  [262144, 17, 0.36, "self"], // SFX_NPC
];

function createCanyonImpulse(ctx, seconds = 1.35, decay = 2.6) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let seed = (ch === 0 ? 1337 : 7331) >>> 0;
    for (let i = 0; i < len; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = ((seed & 0xffff) / 32768.0) - 1.0;
      const env = Math.pow(1.0 - i / len, decay);
      data[i] = white * env * 0.45;
    }
  }
  return buf;
}

export class SpatialAudioEngine {
  constructor(wasm, module, settingsManager = null) {
    this.wasm = wasm;
    this.module = module;
    this.settings = settingsManager;

    this.ctx = null;
    this.ready = false;
    this.sr = 22050;

    // Mixer levels (synced from SettingsManager)
    const initAudio = settingsManager?.get("audio") || {};
    this.muted = Boolean(initAudio.muted);
    this.masterVol = initAudio.master ?? 0.85;
    this.bgmVol = initAudio.bgm ?? 0.65;
    this.sfxVol = initAudio.sfx ?? 0.90;
    this.ambVol = initAudio.ambience ?? 0.55;
    this.spatial3d = initAudio.spatial3d !== false;

    this.ducked = false;
    this.combatHeat = 0.0;
    this.ambTarget = 0.24;
    this.starryAmbTarget = 0.0001;

    // Audio graph nodes
    this.masterGain = null;
    this.compressor = null;
    this.sfxBus = null;
    this.reverbSend = null;
    this.bgmMaster = null;
    this.bgmDuckGain = null;
    this.bgmTone = null;
    this.ambGain = null;
    this.ambNode = null;
    this.starryAmbGain = null;
    this.starryAmbNode = null;

    // Buffer caches
    this.sfxBuffers = new Map();
    this.studioSfxBuffers = new Map();
    this.aaaSfxBuffers = new Map();
    this.ambBuffer = null;
    this.starryAmbBuffer = null;
    this.bgmBuffers = new Map();
    this.studioBgmBuffers = new Map();
    this.studioBgmPending = new Set();

    this.activeTrack = -1;
    this.activeIsStudio = false;
    this.overrideTrack = -1;
    this.activeNode = null;
    this.activeGain = null;
    this.bgmWorker = null;
  }

  _targetMasterGain() {
    return this.muted ? 0.0001 : Math.max(0.0001, this.masterVol);
  }

  _targetBgmGain() {
    if (this.muted) return 0.0001;
    const base = (this.ducked ? BGM_VOLUME * 0.16 : BGM_VOLUME) * (this.bgmVol / 0.65);
    return Math.max(0.0001, base * (1.0 + this.combatHeat * 0.24));
  }

  _targetAmbGain() {
    if (this.muted || this.ducked) return 0.0001;
    return Math.max(0.0001, this.ambTarget * (this.ambVol / 0.55));
  }

  _targetStarryAmbGain() {
    if (this.muted || this.ducked) return 0.0001;
    return Math.max(0.0001, this.starryAmbTarget * (this.ambVol / 0.55));
  }

  applyAudioSettings(cfg = {}) {
    if (typeof cfg.muted === "boolean") this.muted = cfg.muted;
    if (typeof cfg.master === "number") this.masterVol = Math.max(0, Math.min(1.5, cfg.master));
    if (typeof cfg.bgm === "number") this.bgmVol = Math.max(0, Math.min(1.5, cfg.bgm));
    if (typeof cfg.sfx === "number") this.sfxVol = Math.max(0, Math.min(1.5, cfg.sfx));
    if (typeof cfg.ambience === "number") this.ambVol = Math.max(0, Math.min(1.5, cfg.ambience));
    if (typeof cfg.spatial3d === "boolean") this.spatial3d = cfg.spatial3d;

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(this._targetMasterGain(), now, 0.06);
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(Math.max(0.0001, this.sfxVol), now, 0.06);
    if (this.bgmMaster) this.bgmMaster.gain.setTargetAtTime(this._targetBgmGain(), now, 0.12);
    if (this.ambGain) this.ambGain.gain.setTargetAtTime(this._targetAmbGain(), now, 0.16);
    if (this.starryAmbGain) this.starryAmbGain.gain.setTargetAtTime(this._targetStarryAmbGain(), now, 0.16);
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

    // Synthesize all 18 SFX buffers directly inside Blood WASM (instant offline fallback)
    const sfxMax = Math.floor(sr * 1.9);
    const sfxPtr = this.wasm.blood_alloc(sfxMax * 4, 16) >>> 0;
    for (let id = 0; id < 18; id++) {
      const count = this.wasm.fanren_synth_sfx(id, sr, sfxPtr, sfxMax) >>> 0;
      if (count > 0) {
        const buf = this.ctx.createBuffer(1, count, sr);
        const pcm = new Float32Array(this.wasm.memory.buffer, sfxPtr, count);
        buf.getChannelData(0).set(pcm);
        this.sfxBuffers.set(id, buf);
      }
    }
    this.wasm.blood_free(sfxPtr, sfxMax * 4);

    // Master Limiter + Mixer Graph
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -10;
    this.compressor.knee.value = 14;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.18;
    this.compressor.connect(this.ctx.destination);

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this._targetMasterGain();
    this.masterGain.connect(this.compressor);

    // SFX Bus + Subtle Procedural Xianxia Valley Reverb Send
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = Math.max(0.0001, this.sfxVol);
    this.sfxBus.connect(this.masterGain);

    try {
      const conv = this.ctx.createConvolver();
      conv.buffer = createCanyonImpulse(this.ctx);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.15;
      this.reverbSend.connect(conv);
      conv.connect(this.masterGain);
    } catch {
      this.reverbSend = null;
    }

    // BGM Bus with Adaptive Tone Filter + Transient Ducking Node
    this.bgmMaster = this.ctx.createGain();
    this.bgmMaster.gain.value = this._targetBgmGain();
    this.bgmTone = this.ctx.createBiquadFilter();
    this.bgmTone.type = "lowpass";
    this.bgmTone.frequency.value = 18500;
    this.bgmDuckGain = this.ctx.createGain();
    this.bgmDuckGain.gain.value = 1.0;
    this.bgmMaster.connect(this.bgmTone);
    this.bgmTone.connect(this.bgmDuckGain);
    this.bgmDuckGain.connect(this.masterGain);

    this._synthV4ProceduralAudio();
    this._startBgmWorker();
    this._prefetchStudioSfx();
    this.ready = true;
    this.setTrack(this.overrideTrack >= 0 ? this.overrideTrack : 0);
  }

  /** Synthesizes 5 dedicated v4 interaction SFX cues + seamless stereo Starry Sea ocean/chime ambience offline. */
  _synthV4ProceduralAudio() {
    if (!this.ctx) return;
    const sr = this.sr;
    const makeMono = (sec, fn) => {
      const len = Math.floor(sr * sec);
      const buf = this.ctx.createBuffer(1, len, sr);
      const out = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        out[i] = Math.max(-0.98, Math.min(0.98, fn(i / sr, i, len)));
      }
      return buf;
    };

    // 1. Ancient Lore Stele chime (resonant jade-stone bell)
    this.aaaSfxBuffers.set("sfx_stele", makeMono(0.95, (t) => {
      const env = Math.min(1, t * 90) * Math.exp(-t * 3.4);
      const s = Math.sin(6.2832 * 523.25 * t) * 0.45
              + Math.sin(6.2832 * 783.99 * t) * 0.30 * Math.exp(-t * 2.2)
              + Math.sin(6.2832 * 1567.98 * t) * 0.16 * Math.exp(-t * 6.0);
      return s * env * 0.72;
    }));

    // 2. Spirit Shrine blessing (ascending pentatonic harp chord + warm shimmer)
    const shrineNotes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    this.aaaSfxBuffers.set("sfx_shrine", makeMono(1.35, (t) => {
      let v = 0;
      for (let k = 0; k < shrineNotes.length; k++) {
        const dt = t - k * 0.085;
        if (dt > 0) {
          const e = Math.min(1, dt * 80) * Math.exp(-dt * 2.8);
          v += (Math.sin(6.2832 * shrineNotes[k] * dt) * 0.7 + Math.sin(6.2832 * shrineNotes[k] * 2 * dt) * 0.22) * e;
        }
      }
      return v * 0.26;
    }));

    // 3. Dungeon Spirit Seal shatter (crystalline fracture + sub-bass boom)
    let seedS = 41923 >>> 0;
    this.aaaSfxBuffers.set("sfx_seal_shatter", makeMono(1.10, (t) => {
      seedS = (Math.imul(seedS, 1664525) + 1013904223) >>> 0;
      const noise = ((seedS & 0xffff) / 32768.0) - 1.0;
      const boom = Math.sin(6.2832 * (92 * Math.exp(-t * 4.5) + 34) * t) * Math.exp(-t * 4.2) * 0.65;
      const glass = noise * Math.exp(-t * 14.0) * 0.35
                  + Math.sin(6.2832 * 2217 * t) * Math.exp(-t * 7.5) * 0.26
                  + Math.sin(6.2832 * 1661 * t) * Math.exp(-t * 5.8) * 0.22;
      return (boom + glass) * 0.78;
    }));

    // 4. Sky Wind Ring boost (airy slipstream sweep + golden chime ping)
    let seedW = 88211 >>> 0;
    let lpW = 0;
    this.aaaSfxBuffers.set("sfx_wind_ring", makeMono(0.75, (t) => {
      seedW = (Math.imul(seedW, 1664525) + 1013904223) >>> 0;
      const noise = ((seedW & 0xffff) / 32768.0) - 1.0;
      const alpha = Math.min(0.45, 0.04 + t * 0.55);
      lpW += (noise - lpW) * alpha;
      const env = Math.sin(Math.min(1, t / 0.75) * Math.PI);
      const ping = Math.sin(6.2832 * (880 + t * 440) * t) * Math.exp(-t * 5.5) * 0.38;
      return (lpW * env * 0.45 + ping) * 0.85;
    }));

    // 5. Waypoint Stele Fast-Travel (celestial spatial warp sweep + jade resolve)
    this.aaaSfxBuffers.set("sfx_fast_travel", makeMono(1.15, (t) => {
      const f = 190 + Math.pow(Math.min(1, t / 0.72), 1.6) * 860;
      const sweep = (Math.sin(6.2832 * f * t) + 0.45 * Math.sin(6.2832 * f * 1.5 * t)) * Math.sin(Math.min(1, t / 0.8) * Math.PI) * 0.32;
      const dt2 = t - 0.52;
      const resolve = dt2 > 0
        ? (Math.sin(6.2832 * 587.33 * dt2) * 0.42 + Math.sin(6.2832 * 880.0 * dt2) * 0.30) * Math.exp(-dt2 * 4.0)
        : 0;
      return (sweep + resolve) * 0.75;
    }));

    // 6. Seamless 8-second stereo Starry Sea ocean waves + delicate starlight wind-chimes
    const ambSec = 8.0;
    const ambLen = Math.floor(sr * ambSec);
    const ambBuf = this.ctx.createBuffer(2, ambLen, sr);
    const chimeTimes = [0.6, 2.3, 4.1, 5.9, 7.1];
    const chimeFreqs = [1174.66, 1318.51, 1567.98, 1760.0, 1479.98];
    for (let ch = 0; ch < 2; ch++) {
      const data = ambBuf.getChannelData(ch);
      let s = (ch === 0 ? 55123 : 99317) >>> 0;
      let lp1 = 0, lp2 = 0;
      for (let i = 0; i < ambLen; i++) {
        const t = i / sr;
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        const w = ((s & 0xffff) / 32768.0) - 1.0;
        // Soft ocean swell LFO (seamless periodic at 8.0s!)
        const swell = 0.55 + 0.45 * Math.sin(6.2832 * (t / ambSec) * 2.0 + ch * 0.75);
        const surf = 0.5 + 0.5 * Math.sin(6.2832 * (t / ambSec) * 1.0 + ch * 1.4);
        const cut = 0.014 + 0.028 * swell;
        lp1 += (w - lp1) * cut;
        lp2 += (lp1 - lp2) * (cut * 1.3);
        let v = lp2 * (0.68 + 0.42 * surf) * 1.95;
        // Distant starlight wind-chime glints
        for (let c = 0; c < chimeTimes.length; c++) {
          let dtc = t - chimeTimes[c];
          if (dtc < 0) dtc += ambSec;
          if (dtc < 1.8) {
            const pan = (c % 2 === ch) ? 1.0 : 0.45;
            v += Math.sin(6.2832 * chimeFreqs[c] * dtc) * Math.exp(-dtc * 3.2) * 0.032 * pan;
          }
        }
        data[i] = Math.max(-0.9, Math.min(0.9, v));
      }
    }
    this.starryAmbBuffer = ambBuf;
    this._startStarryAmbienceLoop();
  }

  _startStarryAmbienceLoop() {
    if (!this.ctx || !this.starryAmbBuffer || this.starryAmbNode) return;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    g.connect(this.masterGain || this.ctx.destination);
    const src = this.ctx.createBufferSource();
    src.buffer = this.starryAmbBuffer;
    src.loop = true;
    src.connect(g);
    src.start(this.ctx.currentTime);
    this.starryAmbGain = g;
    this.starryAmbNode = src;
  }

  /** Syncs the Web Audio 3D listener to the live WebGL2 camera position & orientation every frame. */
  updateListener(camPos, viewMat) {
    if (!this.ready || !this.ctx || !this.spatial3d) return;
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;
    const fx = -viewMat[2], fy = -viewMat[6], fz = -viewMat[10];
    const ux = viewMat[1], uy = viewMat[5], uz = viewMat[9];
    try {
      if (listener.positionX) {
        listener.positionX.setTargetAtTime(camPos[0], now, 0.02);
        listener.positionY.setTargetAtTime(camPos[1], now, 0.02);
        listener.positionZ.setTargetAtTime(camPos[2], now, 0.02);
        listener.forwardX.setTargetAtTime(fx, now, 0.02);
        listener.forwardY.setTargetAtTime(fy, now, 0.02);
        listener.forwardZ.setTargetAtTime(fz, now, 0.02);
        listener.upX.setTargetAtTime(ux, now, 0.02);
        listener.upY.setTargetAtTime(uy, now, 0.02);
        listener.upZ.setTargetAtTime(uz, now, 0.02);
      } else if (listener.setPosition) {
        listener.setPosition(camPos[0], camPos[1], camPos[2]);
        listener.setOrientation(fx, fy, fz, ux, uy, uz);
      }
    } catch {}
  }

  /** Briefly ducks BGM during heroic impacts (Parry, Execution, Boss Intro, Breakthrough). */
  pulseImpactDuck(targetGain = 0.48, holdSec = 0.38) {
    if (!this.ready || !this.bgmDuckGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.bgmDuckGain.gain.cancelScheduledValues(now);
      this.bgmDuckGain.gain.setTargetAtTime(targetGain, now, 0.02);
      this.bgmDuckGain.gain.setTargetAtTime(1.0, now + holdSec, 0.22);
    } catch {}
  }

  _playBuffer(buf, vol, worldPos = null, useReverb = false) {
    if (!this.ready || this.muted || !buf || !this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);

    if (this.spatial3d && worldPos && this.ctx.createPanner) {
      const panner = this.ctx.createPanner();
      panner.panningModel = "HRTF";
      panner.distanceModel = "inverse";
      panner.refDistance = 7.5;
      panner.maxDistance = 85.0;
      panner.rolloffFactor = 1.15;
      try {
        panner.positionX.value = worldPos[0];
        panner.positionY.value = worldPos[1];
        panner.positionZ.value = worldPos[2];
      } catch {
        if (panner.setPosition) panner.setPosition(worldPos[0], worldPos[1], worldPos[2]);
      }
      g.connect(panner);
      panner.connect(this.sfxBus);
      if (useReverb && this.reverbSend) panner.connect(this.reverbSend);
    } else {
      g.connect(this.sfxBus);
      if (useReverb && this.reverbSend) g.connect(this.reverbSend);
    }
    src.start();
  }

  _resolveSpatialPos(channel, hints) {
    if (!hints || channel === "self") return null;
    if (channel === "boss" && hints.bossPos) return hints.bossPos;
    if (channel === "threat" && hints.threatPos) return hints.threatPos;
    return null;
  }

  playMask(mask, hints = null) {
    if (!this.ready || this.muted || mask === 0) return;
    if ((mask & (128 | 1024 | 8192)) !== 0) this.pulseImpactDuck(0.55, 0.42);
    for (const [bit, id, vol, chan] of SFX1_MAP) {
      if ((mask & bit) !== 0) {
        const b = this.studioSfxBuffers.get(id) || this.sfxBuffers.get(id);
        const pos = this._resolveSpatialPos(chan, hints);
        const reverb = chan !== "self" || id === 2 || id === 7 || id === 9;
        this._playBuffer(b, vol, pos, reverb);
      }
    }
  }

  playMask2(mask2, hints = null) {
    if (!this.ready || this.muted || !mask2) return;
    for (const [bit, name, vol, chan, duck] of AAA_SFX2_MAP) {
      if ((mask2 & bit) !== 0) {
        if (duck) this.pulseImpactDuck(0.42, 0.45);
        const b = this.aaaSfxBuffers.get(name);
        const pos = this._resolveSpatialPos(chan, hints);
        this._playBuffer(b, vol, pos, true);
      }
    }
  }

  _requestStudioBgm(trackId) {
    if (trackId > 5) return; // Track 6 (BGM_STARRY) is synthesized directly in Blood WASM!
    if (!this.ctx || this.studioBgmBuffers.has(trackId) || this.studioBgmPending.has(trackId)) return;
    this.studioBgmPending.add(trackId);
    fetch(`./assets/audio/bgm_${trackId}.ogg`)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
      .then((buf) => {
        if (!buf) return;
        this.studioBgmBuffers.set(trackId, buf);
        const wanted = this.overrideTrack >= 0 ? this.overrideTrack : this.activeTrack;
        if (this.ready && trackId === wanted && !this.activeIsStudio) {
          this._startBuffer(trackId, buf, true, 0.85);
        }
      })
      .catch(() => {});
  }

  _prefetchStudioSfx() {
    if (!this.ctx) return;
    for (const [id, name] of STUDIO_HERO_SFX) {
      if (this.studioSfxBuffers.has(id)) continue;
      fetch(`./assets/audio/${name}.ogg`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
        .then((buf) => { if (buf) this.studioSfxBuffers.set(id, buf); })
        .catch(() => {});
    }
    for (const [, name, , , , hasOgg] of AAA_SFX2_MAP) {
      if (!hasOgg || this.aaaSfxBuffers.has(name)) continue;
      fetch(`./assets/audio/${name}.ogg`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
        .then((buf) => { if (buf) this.aaaSfxBuffers.set(name, buf); })
        .catch(() => {});
    }
    if (!this.ambBuffer) {
      fetch("./assets/audio/amb_valley.ogg")
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
        .then((buf) => {
          if (!buf || !this.ctx) return;
          this.ambBuffer = buf;
          this._startAmbienceLoop();
        })
        .catch(() => {});
    }
  }

  _startAmbienceLoop() {
    if (!this.ctx || !this.ambBuffer || this.ambNode) return;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    g.gain.linearRampToValueAtTime(this._targetAmbGain(), this.ctx.currentTime + 1.4);
    g.connect(this.masterGain || this.ctx.destination);
    const src = this.ctx.createBufferSource();
    src.buffer = this.ambBuffer;
    src.loop = true;
    src.connect(g);
    src.start(this.ctx.currentTime);
    this.ambGain = g;
    this.ambNode = src;
  }

  setCombatHeat(heat, bossPhase = 1) {
    const h = Math.max(0, Math.min(1, Number(heat) || 0));
    const phaseBoost = bossPhase >= 2 ? 0.18 : 0.0;
    const eff = Math.min(1.2, h + phaseBoost);
    if (Math.abs(eff - this.combatHeat) < 0.02) return;
    this.combatHeat = eff;
    if (this.bgmMaster && this.ctx) {
      this.bgmMaster.gain.setTargetAtTime(this._targetBgmGain(), this.ctx.currentTime, 0.25);
    }
    // Dynamically open lowpass brightness during intense combat / Phase 2 Sovereign battles!
    if (this.bgmTone && this.ctx) {
      const baseHz = this.activeIsStudio ? 13500 : 7200;
      const openHz = this.activeIsStudio ? 19500 : 10500;
      const targetHz = baseHz + (openHz - baseHz) * Math.min(1, eff);
      this.bgmTone.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.35);
    }
  }

  setAmbience(zoneOrOverworld, heat = 0, isTitle = false) {
    const zone = typeof zoneOrOverworld === "boolean" ? (zoneOrOverworld ? 0 : 1) : (zoneOrOverworld | 0);
    const wantValley = zone === 0 ? (isTitle ? 0.26 : Math.max(0.10, 0.22 - heat * 0.10)) : (zone === 5 ? 0.0001 : 0.04);
    const wantStarry = zone === 5 ? Math.max(0.12, 0.26 - heat * 0.10) : 0.0001;
    if (Math.abs(wantValley - this.ambTarget) >= 0.015) {
      this.ambTarget = wantValley;
      if (this.ambGain && this.ctx) {
        this.ambGain.gain.setTargetAtTime(this._targetAmbGain(), this.ctx.currentTime, 0.45);
      }
    }
    if (Math.abs(wantStarry - this.starryAmbTarget) >= 0.015) {
      this.starryAmbTarget = wantStarry;
      if (this.starryAmbGain && this.ctx) {
        this.starryAmbGain.gain.setTargetAtTime(this._targetStarryAmbGain(), this.ctx.currentTime, 0.45);
      }
    }
  }

  _trackBuffer(trackId) {
    this._requestStudioBgm(trackId);
    const studio = this.studioBgmBuffers.get(trackId);
    if (studio) return { buf: studio, isStudio: true };
    if (!this.bgmBuffers.has(trackId)) {
      this.bgmBuffers.set(trackId, null);
      this.bgmWorker.postMessage(trackId);
    }
    const fallback = this.bgmBuffers.get(trackId);
    return fallback ? { buf: fallback, isStudio: false } : null;
  }

  _startBgmWorker() {
    const url = URL.createObjectURL(new Blob([BGM_WORKER_SRC], { type: "text/javascript" }));
    this.bgmWorker = new Worker(url);
    this.bgmWorker.onmessage = ({ data: { trackId, pcm } }) => {
      const frames = pcm.length / 2;
      const buf = this.ctx.createBuffer(2, frames, this.sr);
      buf.copyToChannel(pcm.subarray(0, frames), 0);
      buf.copyToChannel(pcm.subarray(frames), 1);
      this.bgmBuffers.set(trackId, buf);
    };
    this.bgmWorker.onerror = (e) => console.error("BGM worker failed:", e.message);
    this.bgmWorker.postMessage({ module: this.module, sr: this.sr, seconds: BGM_MAX_SECONDS });
  }

  _startBuffer(target, buf, isStudio, fadeSec = 1.35) {
    const now = this.ctx.currentTime;
    if (this.bgmTone) {
      this.bgmTone.frequency.setTargetAtTime(isStudio ? 18500 : 9000, now, 0.2);
    }
    if (this.activeNode && this.activeGain) {
      const oldNode = this.activeNode;
      const oldGain = this.activeGain;
      try {
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(oldGain.gain.value, now);
        oldGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
        oldNode.stop(now + fadeSec + 0.1);
      } catch {}
    }

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(1.0, now + fadeSec);
    g.connect(this.bgmMaster);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(g);
    src.start(now);
    this.activeNode = src;
    this.activeGain = g;
    this.activeTrack = target;
    this.activeIsStudio = isStudio;
  }

  setTrack(trackId) {
    const target = this.overrideTrack >= 0 ? this.overrideTrack : trackId;
    if (!this.ready) return;
    if (target === this.activeTrack && this.activeIsStudio) return;
    const picked = this._trackBuffer(target);
    if (!picked) return;
    if (target === this.activeTrack && !picked.isStudio) return;
    this._startBuffer(target, picked.buf, picked.isStudio, target === this.activeTrack ? 0.85 : 1.35);
  }

  setOverride(trackId) {
    this.overrideTrack = trackId;
    if (this.ready && trackId >= 0) this.setTrack(trackId);
  }

  setDuck(ducked) {
    this.ducked = Boolean(ducked);
    if (this.bgmMaster && this.ctx) {
      this.bgmMaster.gain.setTargetAtTime(this._targetBgmGain(), this.ctx.currentTime, 0.14);
    }
    if (this.ambGain && this.ctx) {
      this.ambGain.gain.setTargetAtTime(this._targetAmbGain(), this.ctx.currentTime, 0.18);
    }
    if (this.starryAmbGain && this.ctx) {
      this.starryAmbGain.gain.setTargetAtTime(this._targetStarryAmbGain(), this.ctx.currentTime, 0.18);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.applyAudioSettings({ muted: this.muted });
    if (this.settings) this.settings.update("audio", { muted: this.muted });
    return this.muted;
  }

  getStudioStatus() {
    return {
      ready: this.ready,
      spatial3d: this.spatial3d,
      activeTrack: this.activeTrack,
      activeIsStudio: this.activeIsStudio,
      studioBgmLoaded: Array.from(this.studioBgmBuffers.keys()).sort((a, b) => a - b),
      studioSfxLoaded: Array.from(this.studioSfxBuffers.keys()).sort((a, b) => a - b),
      aaaSfxLoaded: Array.from(this.aaaSfxBuffers.keys()).sort(),
      ambienceLoaded: Boolean(this.ambBuffer),
      starryAmbLoaded: Boolean(this.starryAmbBuffer),
    };
  }
}

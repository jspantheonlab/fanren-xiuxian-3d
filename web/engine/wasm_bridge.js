// Versioned Blood WASM Engine Bridge with Startup ABI Handshake & Typed Linear Memory Views

import {
  ABI_VERSION,
  HEADER_FLOATS,
  INST_FLOATS,
  MAX_INSTANCES,
  PARTICLE_FLOATS,
  MAX_PARTICLES,
  LIGHT_FLOATS,
  MAX_LIGHTS,
  HUD_FLOATS,
  ENEMY_HUD_FLOATS,
  EVENT_FLOATS,
  SAVE_FLOATS,
} from "./abi_layout.js";

const MESH_MAX_FLOATS = 720000;
const MESH_MAX_INDICES = 400000;

export class WasmEngineBridge {
  constructor() {
    this.wasm = null;
    this.module = null;
    this.memory = null;
    this.worldPtr = 0;
    this.abiVersion = 0;
    this.meshCount = 0;
    this.ptrs = {};
  }

  async load(wasmUrl = null) {
    const isDevWeb = typeof location !== "undefined" && location.pathname.includes("/web/");
    const candidates = wasmUrl
      ? [wasmUrl, "../dist/fanren.wasm", "./fanren.wasm"]
      : (isDevWeb ? ["../dist/fanren.wasm", "./fanren.wasm"] : ["./fanren.wasm", "../dist/fanren.wasm"]);

    let bytes = null;
    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          bytes = await res.arrayBuffer();
          break;
        }
      } catch {}
    }
    if (!bytes) throw new Error(`[WasmBridge] Unable to load fanren.wasm (${candidates.join(", ")})`);

    const { instance, module } = await WebAssembly.instantiate(bytes);
    const wasm = instance.exports;
    if (wasm.__wasm_call_ctors) wasm.__wasm_call_ctors();
    this.wasm = wasm;
    this.module = module;
    this.memory = wasm.memory;

    // Strict ABI v2 handshake verification
    const abiVer = wasm.fanren_abi_version ? (wasm.fanren_abi_version() >>> 0) : 1;
    this.abiVersion = abiVer;
    if (abiVer !== ABI_VERSION) {
      throw new Error(`[WasmBridge] ABI version mismatch: WASM=${abiVer}, JS=${ABI_VERSION}. Rebuild dist/fanren.wasm.`);
    }
    if (wasm.fanren_hud_floats && (wasm.fanren_hud_floats() >>> 0) !== HUD_FLOATS) {
      throw new Error(`[WasmBridge] HUD_FLOATS mismatch: WASM=${wasm.fanren_hud_floats()}, JS=${HUD_FLOATS}`);
    }
    if (wasm.fanren_inst_floats && (wasm.fanren_inst_floats() >>> 0) !== INST_FLOATS) {
      throw new Error(`[WasmBridge] INST_FLOATS mismatch: WASM=${wasm.fanren_inst_floats()}, JS=${INST_FLOATS}`);
    }
    if (wasm.fanren_save_floats && (wasm.fanren_save_floats() >>> 0) !== SAVE_FLOATS) {
      throw new Error(`[WasmBridge] SAVE_FLOATS mismatch: WASM=${wasm.fanren_save_floats()}, JS=${SAVE_FLOATS}`);
    }

    // Allocate persistent Blood World & GPU transfer buffers via Blood's native allocator
    const alloc = (byteLen) => wasm.blood_alloc(byteLen >>> 0, 16) >>> 0;
    const worldBytes = wasm.fanren_world_bytes() >>> 0;
    this.worldPtr = alloc(worldBytes);

    this.ptrs = {
      header: alloc(HEADER_FLOATS * 4),
      instances: alloc(MAX_INSTANCES * INST_FLOATS * 4),
      particles: alloc(MAX_PARTICLES * PARTICLE_FLOATS * 4),
      lights: alloc(MAX_LIGHTS * LIGHT_FLOATS * 4),
      hud: alloc(HUD_FLOATS * 4),
      enemyHud: alloc(ENEMY_HUD_FLOATS * 4),
      events: alloc(EVENT_FLOATS * 4),
      remoteIn: alloc(25 * 4),
      pvpOut: alloc(6 * 4),
      saveBuf: alloc(SAVE_FLOATS * 4),
    };

    this._bindViews();
    this.meshCount = wasm.fanren_mesh_count() >>> 0;
    return this;
  }

  _bindViews() {
    const buf = this.memory.buffer;
    const p = this.ptrs;
    this.header = new Float32Array(buf, p.header, HEADER_FLOATS);
    this.instances = new Float32Array(buf, p.instances, MAX_INSTANCES * INST_FLOATS);
    this.particles = new Float32Array(buf, p.particles, MAX_PARTICLES * PARTICLE_FLOATS);
    this.lights = new Float32Array(buf, p.lights, MAX_LIGHTS * LIGHT_FLOATS);
    this.hud = new Float32Array(buf, p.hud, HUD_FLOATS);
    this.enemyHud = new Float32Array(buf, p.enemyHud, ENEMY_HUD_FLOATS);
    this.events = new Float32Array(buf, p.events, EVENT_FLOATS);
    this.remoteIn = new Float32Array(buf, p.remoteIn, 25);
    this.pvpOut = new Float32Array(buf, p.pvpOut, 6);
    this.saveBuf = new Float32Array(buf, p.saveBuf, SAVE_FLOATS);
  }

  ensureViews() {
    if (this.header.buffer !== this.memory.buffer) this._bindViews();
  }

  init(seed = (Date.now() & 0xffffffff) >>> 0, startPlaying = false) {
    this.wasm.fanren_init(this.worldPtr, seed >>> 0, startPlaying ? 1 : 0);
  }

  step(dt, buttons, camDyaw = 0, camDpitch = 0, camDzoom = 0) {
    this.wasm.fanren_step(this.worldPtr, dt, buttons >>> 0, camDyaw, camDpitch, camDzoom);
  }

  packRender(aspect) {
    this.ensureViews();
    const n = this.wasm.fanren_pack_render(
      this.worldPtr, aspect,
      this.ptrs.header, HEADER_FLOATS,
      this.ptrs.instances, MAX_INSTANCES * INST_FLOATS,
      this.ptrs.particles, MAX_PARTICLES * PARTICLE_FLOATS,
      this.ptrs.lights, MAX_LIGHTS * LIGHT_FLOATS,
    ) >>> 0;
    this.ensureViews();
    return n;
  }

  packHud() {
    this.ensureViews();
    const n = this.wasm.fanren_pack_hud(this.worldPtr, this.ptrs.hud, HUD_FLOATS) >>> 0;
    this.ensureViews();
    return n;
  }

  packEnemies() {
    this.ensureViews();
    const n = this.wasm.fanren_pack_enemies
      ? (this.wasm.fanren_pack_enemies(this.worldPtr, this.ptrs.enemyHud, ENEMY_HUD_FLOATS) >>> 0)
      : 0;
    this.ensureViews();
    return n;
  }

  consumeEvents() {
    this.ensureViews();
    const n = this.wasm.fanren_consume_events
      ? (this.wasm.fanren_consume_events(this.worldPtr, this.ptrs.events, EVENT_FLOATS) >>> 0)
      : 0;
    this.ensureViews();
    return n;
  }

  buildAllMeshes(uploadFn) {
    const vertPtr = this.wasm.blood_alloc(MESH_MAX_FLOATS * 4, 16) >>> 0;
    const idxPtr = this.wasm.blood_alloc(MESH_MAX_INDICES * 4, 16) >>> 0;
    const cntPtr = this.wasm.blood_alloc(8, 16) >>> 0;

    try {
      for (let mid = 0; mid < this.meshCount; mid++) {
        const ok = this.wasm.fanren_build_mesh(
          mid,
          vertPtr, MESH_MAX_FLOATS,
          idxPtr, MESH_MAX_INDICES,
          cntPtr, 2,
        ) >>> 0;
        if (ok) {
          const buf = this.memory.buffer;
          const counts = new Uint32Array(buf, cntPtr, 2);
          const vc = counts[0];
          const ic = counts[1];
          if (vc > 0 && ic > 0) {
            const vSlice = new Float32Array(buf, vertPtr, vc * 12);
            const iSlice = new Uint32Array(buf, idxPtr, ic);
            uploadFn(mid, vSlice, iSlice);
          }
        }
      }
    } finally {
      this.wasm.blood_free(vertPtr, MESH_MAX_FLOATS * 4);
      this.wasm.blood_free(idxPtr, MESH_MAX_INDICES * 4);
      this.wasm.blood_free(cntPtr, 8);
      this.ensureViews();
    }
  }

  exportSaveArray() {
    this.ensureViews();
    if (!this.wasm.fanren_export_save) return null;
    const n = this.wasm.fanren_export_save(this.worldPtr, this.ptrs.saveBuf, SAVE_FLOATS) >>> 0;
    this.ensureViews();
    if (n < 24) return null;
    return Array.from(this.saveBuf.subarray(0, n)).map((v) => Math.round(v * 100) / 100);
  }

  importSaveArray(arr) {
    this.ensureViews();
    if (!this.wasm.fanren_import_save || !Array.isArray(arr) || arr.length < 24) return false;
    const n = Math.min(arr.length, SAVE_FLOATS);
    this.saveBuf.fill(0);
    for (let i = 0; i < n; i++) this.saveBuf[i] = Number(arr[i]) || 0;
    return (this.wasm.fanren_import_save(this.worldPtr, this.ptrs.saveBuf, n) >>> 0) === 1;
  }

  enterZone(zoneId) { if (this.wasm.fanren_enter_zone) this.wasm.fanren_enter_zone(this.worldPtr, zoneId >>> 0); }
  fastTravel(zoneId, x, z) { return this.wasm.fanren_fast_travel ? (this.wasm.fanren_fast_travel(this.worldPtr, zoneId >>> 0, Number(x || 0), Number(z || 0)) >>> 0) : 0; }
  setStoryPerks(perkMask) { return this.wasm.fanren_set_story_perks ? (this.wasm.fanren_set_story_perks(this.worldPtr, perkMask >>> 0) >>> 0) : 0; }
  spawnRival(rivalId) { return this.wasm.fanren_spawn_rival ? (this.wasm.fanren_spawn_rival(this.worldPtr, rivalId >>> 0) >>> 0) : 0; }
  craftPill(pid) { return this.wasm.fanren_craft_pill ? (this.wasm.fanren_craft_pill(this.worldPtr, pid >>> 0) >>> 0) : 0; }
  usePill(pid) { return this.wasm.fanren_use_pill ? (this.wasm.fanren_use_pill(this.worldPtr, pid >>> 0) >>> 0) : 0; }
  upgradeArtifact(slot) { return this.wasm.fanren_upgrade_artifact ? (this.wasm.fanren_upgrade_artifact(this.worldPtr, slot >>> 0) >>> 0) : 0; }
  engraveRune(rid) { return this.wasm.fanren_engrave_rune ? (this.wasm.fanren_engrave_rune(this.worldPtr, rid >>> 0) >>> 0) : 0; }
  refineMaterial(rec) { return this.wasm.fanren_refine_material ? (this.wasm.fanren_refine_material(this.worldPtr, rec >>> 0) >>> 0) : 0; }
  interact() { return this.wasm.fanren_interact ? (this.wasm.fanren_interact(this.worldPtr) >>> 0) : 0; }
  claimNangong() { return this.wasm.fanren_claim_nangong ? (this.wasm.fanren_claim_nangong(this.worldPtr) >>> 0) : 0; }
  setSkyPreset(p) { return this.wasm.fanren_set_sky_preset ? (this.wasm.fanren_set_sky_preset(this.worldPtr, p >>> 0) >>> 0) : 0; }
  setAuraStyle(a) { return this.wasm.fanren_set_aura_style ? (this.wasm.fanren_set_aura_style(this.worldPtr, a >>> 0) >>> 0) : 0; }
  setSchool(s) { return this.wasm.fanren_set_school ? (this.wasm.fanren_set_school(this.worldPtr, s >>> 0) >>> 0) : 0; }
  startBossRush() { return this.wasm.fanren_start_boss_rush ? (this.wasm.fanren_start_boss_rush(this.worldPtr) >>> 0) : 0; }
  startNgPlus() { return this.wasm.fanren_start_ng_plus ? (this.wasm.fanren_start_ng_plus(this.worldPtr) >>> 0) : 0; }
  skipCinematic() { if (this.wasm.fanren_skip_cinematic) this.wasm.fanren_skip_cinematic(this.worldPtr); }
  grantStoryReward(stones, herbs, xp, pillHeal, pillBreak, pillFury, flags) {
    if (!this.wasm.fanren_grant_story_reward) return 0;
    return this.wasm.fanren_grant_story_reward(
      this.worldPtr, stones >>> 0, herbs >>> 0, Number(xp || 0),
      pillHeal >>> 0, pillBreak >>> 0, pillFury >>> 0, flags >>> 0,
    ) >>> 0;
  }

  // P2P Multiplayer helpers
  pvpStartRound(isHost, isPvp) { if (this.wasm.fanren_pvp_start_round) this.wasm.fanren_pvp_start_round(this.worldPtr, isHost ? 1 : 0, isPvp ? 1 : 0); }
  pvpApplyHit(dmg, fxKind, fxX, fxZ) { return this.wasm.fanren_pvp_apply_hit ? this.wasm.fanren_pvp_apply_hit(this.worldPtr, dmg, fxKind >>> 0, fxX, fxZ) : 0; }
  pvpLocalWin() { if (this.wasm.fanren_pvp_local_win) this.wasm.fanren_pvp_local_win(this.worldPtr); }
  coopApplyEnemyDmg(idx, dmg) { if (this.wasm.fanren_coop_apply_enemy_dmg) this.wasm.fanren_coop_apply_enemy_dmg(this.worldPtr, idx | 0, dmg); }
  netSetRemote(arr) {
    this.ensureViews();
    if (!this.wasm.fanren_net_set_remote) return;
    if (arr) {
      for (let i = 0; i < 25; i++) this.remoteIn[i] = arr[i] || 0;
    } else {
      this.remoteIn.fill(0);
    }
    this.wasm.fanren_net_set_remote(this.worldPtr, this.ptrs.remoteIn, 25);
  }
  pvpConsumeOut() {
    this.ensureViews();
    if (!this.wasm.fanren_pvp_consume_out) return null;
    const has = this.wasm.fanren_pvp_consume_out(this.worldPtr, this.ptrs.pvpOut, 6) >>> 0;
    this.ensureViews();
    return has ? this.pvpOut : null;
  }
}

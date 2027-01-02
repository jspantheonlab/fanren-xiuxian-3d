// Dynamic Adaptive Combat Music Director
// Tracks Title -> Exploration -> Combat Skirmish -> Boss Phase 1 -> Boss Phase 2 -> Tribulation
// and smoothly crossfades tracks, ambience, filter openness & combat energy!

import { HUD } from "../engine/abi_layout.js";

export class AdaptiveMusicDirector {
  constructor(audioEngine, bus = null) {
    this.audio = audioEngine;
    this.bus = bus;
    this.state = "title";
    this._lastState = "";
  }

  update(hud, header) {
    if (!this.audio) return;
    const isTitle = Math.round(hud[HUD.STATE]) === 0;
    const zone = Math.round(hud[HUD.ZONE] || 0);
    const bossActive = hud[HUD.BOSS_ACTIVE] > 0.5;
    const bossPhase = Math.round(hud[HUD.BOSS_PHASE] || 1);
    const tribActive = hud[HUD.TRIB_ACTIVE] > 0.5;
    const heat = hud[HUD.COMBAT_HEAT] || 0;
    const bgmTrack = Math.round(hud[HUD.BGM_TRACK] || 0);

    // Sync 3D AudioListener to live WebGL2 camera
    if (header && header.length >= 35) {
      this.audio.updateListener(header.subarray(32, 35), header.subarray(16, 32));
    }

    // Determine adaptive musical state
    let nextState = "explore";
    if (isTitle) nextState = "title";
    else if (tribActive) nextState = "tribulation";
    else if (bossActive && bossPhase >= 2) nextState = "boss_p2";
    else if (bossActive) nextState = "boss_p1";
    else if (heat > 0.35) nextState = "skirmish";

    if (nextState !== this._lastState) {
      this._lastState = nextState;
      this.state = nextState;
      if (this.bus) this.bus.emit("audio:musicState", { state: nextState, zone, bossPhase });
    }

    // Dispatch BGM track, dynamic combat energy & realm-aware ambience (Valley Wind / Starry Sea Tides)
    this.audio.setTrack(bgmTrack);
    this.audio.setCombatHeat(heat, bossActive ? bossPhase : 1);
    this.audio.setAmbience(zone, heat, isTitle);

    // Dispatch 3D spatialized SFX from Blood WASM event masks
    const sfxMask = Math.round(hud[HUD.SFX_MASK]) >>> 0;
    const sfxMask2 = Math.round(hud[HUD.SFX_MASK2]) >>> 0;
    if (sfxMask !== 0 || sfxMask2 !== 0) {
      const hints = {
        bossPos: bossActive ? [hud[HUD.BOSS_X], hud[HUD.BOSS_Y], hud[HUD.BOSS_Z]] : null,
        threatPos: [hud[HUD.THREAT_X], hud[HUD.THREAT_Y], hud[HUD.THREAT_Z]],
      };
      if (sfxMask !== 0) this.audio.playMask(sfxMask, hints);
      if (sfxMask2 !== 0) this.audio.playMask2(sfxMask2, hints);
    }
  }
}

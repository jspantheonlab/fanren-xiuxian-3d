// Unified Rebindable Input Manager (Keyboard + Mouse + Standard HTML5 Gamepad + Mobile Touch)

import { IN } from "../engine/abi_layout.js";

const ACTION_TO_BIT = {
  forward: IN.FORWARD,
  back: IN.BACK,
  left: IN.LEFT,
  right: IN.RIGHT,
  jump: IN.JUMP,
  descend: IN.DESCEND,
  dash: IN.DASH,
  heavy: IN.HEAVY_ATTACK,
  parry: IN.PARRY,
  execute: IN.EXECUTE,
  lockToggle: IN.LOCK_TOGGLE,
  lockNext: IN.LOCK_NEXT,
  skillArray: IN.SKILL_ARRAY,
  skillThunder: IN.SKILL_THUNDER,
  skillBottle: IN.SKILL_BOTTLE,
  skillShield: IN.SKILL_SHIELD,
  pillHeal: IN.PILL_HEAL,
  pillBreak: IN.PILL_BREAK,
  pillFury: IN.PILL_FURY,
  skillCauldron: IN.SKILL_CAULDRON,
  skillMagnet: IN.SKILL_MAGNET,
  flight: IN.TOGGLE_FLIGHT,
  wings: IN.TOGGLE_WINGS,
  meditate: IN.TOGGLE_MEDITATE,
  breakthrough: IN.BREAKTHROUGH,
  interact: IN.INTERACT,
};

export class InputManager {
  constructor(settingsManager, bus = null) {
    this.settings = settingsManager;
    this.bus = bus;
    this.keys = new Set();
    this.pendingPulseBits = 0;
    this.mouseAttackHeld = false;
    this.touchAttackHeld = false;
    this.touchMoveVec = { x: 0, y: 0 };
    this.touchHoldBits = 0;
    this.camDelta = { yaw: 0, pitch: 0, zoom: 0 };
    this._prevGpButtons = [];
    this._captureCallback = null;
    this.gamepadConnected = false;
    this.gamepadName = "";

    this._codeToAction = new Map();
    this.rebuildKeyMap();

    if (this.bus) {
      this.bus.on("settings:changed", ({ section }) => {
        if (section === "controls" || section === "all") this.rebuildKeyMap();
      });
    }
  }

  rebuildKeyMap() {
    this._codeToAction.clear();
    const binds = this.settings.get("controls").keybinds;
    for (const [action, code] of Object.entries(binds)) {
      if (code) this._codeToAction.set(code, action);
    }
  }

  getActionForCode(code) {
    return this._codeToAction.get(code) || null;
  }

  getCodeForAction(action) {
    return this.settings.get("controls").keybinds[action] || "";
  }

  startKeyCapture(onCaptured) {
    this._captureCallback = onCaptured;
  }

  cancelKeyCapture() {
    this._captureCallback = null;
  }

  isCapturing() {
    return Boolean(this._captureCallback);
  }

  handleKeyDown(e) {
    if (this._captureCallback) {
      e.preventDefault();
      e.stopPropagation();
      const cb = this._captureCallback;
      this._captureCallback = null;
      if (e.code !== "Escape") cb(e.code);
      else cb(null);
      return true;
    }
    this.keys.add(e.code);
    return false;
  }

  handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  clearAll() {
    this.keys.clear();
    this.mouseAttackHeld = false;
    this.touchAttackHeld = false;
    this.touchHoldBits = 0;
    this.touchMoveVec.x = 0;
    this.touchMoveVec.y = 0;
  }

  pulseBit(bit) {
    this.pendingPulseBits |= bit;
  }

  addCameraDelta(dyaw, dpitch, dzoom = 0) {
    const ctrl = this.settings.get("controls");
    const inv = ctrl.invertY ? -1 : 1;
    this.camDelta.yaw += dyaw;
    this.camDelta.pitch += dpitch * inv;
    this.camDelta.zoom += dzoom;
  }

  /** Polls Standard HTML5 Gamepad (Xbox / DualSense / Switch Pro) and synthesizes WASM input + camera orbit. */
  _pollGamepad(dt) {
    let gpBits = 0;
    if (!this.settings.get("controls").gamepadEnabled || typeof navigator === "undefined" || !navigator.getGamepads) {
      this.gamepadConnected = false;
      return 0;
    }
    const pads = navigator.getGamepads();
    let pad = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
    }
    if (!pad) {
      this.gamepadConnected = false;
      return 0;
    }
    this.gamepadConnected = true;
    this.gamepadName = pad.id || "Gamepad";

    const ax0 = pad.axes[0] || 0;
    const ax1 = pad.axes[1] || 0;
    const ax2 = pad.axes[2] || 0;
    const ax3 = pad.axes[3] || 0;
    const dz = 0.22;
    if (ax1 < -dz) gpBits |= IN.FORWARD;
    if (ax1 > dz) gpBits |= IN.BACK;
    if (ax0 < -dz) gpBits |= IN.LEFT;
    if (ax0 > dz) gpBits |= IN.RIGHT;

    // Right stick camera orbit
    const sens = (this.settings.get("controls").mouseSensitivity || 1.0) * 2.6;
    if (Math.abs(ax2) > 0.16 || Math.abs(ax3) > 0.16) {
      this.addCameraDelta(-ax2 * sens * dt, ax3 * sens * 0.72 * dt, 0);
    }

    const pressed = (idx) => Boolean(pad.buttons[idx]?.pressed);
    const edge = (idx) => pressed(idx) && !this._prevGpButtons[idx];

    // Standard Gamepad Mapping:
    // 0=A/Cross(Jump), 1=B/Circle(Dash), 2=X/Square(Attack), 3=Y/Triangle(Heavy)
    // 4=LB(Parry), 5=RB(Execute), 6=LT(Array), 7=RT(Thunder)
    // 10=L3(Flight), 11=R3(Lock-On), 12=Up(Bottle), 13=Down(Shield), 14=Left(Cauldron), 15=Right(Magnet)
    // 9=Start(Settings)
    if (pressed(0)) gpBits |= IN.JUMP;
    if (edge(1)) gpBits |= IN.DASH;
    if (pressed(2)) gpBits |= IN.ATTACK;
    if (edge(3)) gpBits |= IN.HEAVY_ATTACK;
    if (edge(4)) gpBits |= IN.PARRY;
    if (edge(5)) gpBits |= IN.EXECUTE;
    if (edge(6)) gpBits |= IN.SKILL_ARRAY;
    if (edge(7)) gpBits |= IN.SKILL_THUNDER;
    if (edge(10)) gpBits |= IN.TOGGLE_FLIGHT;
    if (edge(11)) gpBits |= IN.LOCK_TOGGLE;
    if (edge(12)) gpBits |= IN.SKILL_BOTTLE;
    if (edge(13)) gpBits |= IN.SKILL_SHIELD;
    if (edge(14)) gpBits |= IN.SKILL_CAULDRON;
    if (edge(15)) gpBits |= IN.SKILL_MAGNET;
    if (edge(9) && this.bus) this.bus.emit("ui:toggleSettings");

    this._prevGpButtons = pad.buttons.map((b) => Boolean(b?.pressed));
    return gpBits;
  }

  /** Synthesizes the complete frame input packet `(buttons, camDyaw, camDpitch, camDzoom)` and resets deltas. */
  sampleFrame(dt, blocked = false) {
    let buttons = 0;
    if (!blocked) {
      const binds = this.settings.get("controls").keybinds;
      for (const [action, bit] of Object.entries(ACTION_TO_BIT)) {
        const code = binds[action];
        if (code && this.keys.has(code)) buttons |= bit;
      }
      // Standard secondary keyboard aliases matching Operation Guide
      if (this.keys.has("ArrowUp")) buttons |= IN.FORWARD;
      if (this.keys.has("ArrowDown")) buttons |= IN.BACK;
      if (this.keys.has("ArrowLeft")) this.camDelta.yaw += 2.2 * dt;
      if (this.keys.has("ArrowRight")) this.camDelta.yaw -= 2.2 * dt;
      if (this.keys.has("ControlLeft") || this.keys.has("ControlRight")) buttons |= IN.DESCEND;
      if (this.keys.has("ShiftRight")) buttons |= IN.DASH;
      if (this.keys.has("KeyJ")) buttons |= IN.ATTACK;
      if (this.keys.has("KeyK")) buttons |= IN.SKILL_ARRAY;
      if (this.keys.has("KeyL")) buttons |= IN.SKILL_THUNDER;
      if (this.keys.has("KeyU")) buttons |= IN.SKILL_BOTTLE;
      if (this.keys.has("KeyI")) buttons |= IN.SKILL_SHIELD;
      if (this.keys.has("KeyY")) buttons |= IN.SKILL_MAGNET;
      if (this.keys.has("KeyR")) buttons |= IN.RESTART;
      if (this.keys.has("Enter")) buttons |= IN.START_GAME;

      if (this.mouseAttackHeld || this.touchAttackHeld) buttons |= IN.ATTACK;
      if (this.touchMoveVec.y < -0.22) buttons |= IN.FORWARD;
      if (this.touchMoveVec.y > 0.22) buttons |= IN.BACK;
      if (this.touchMoveVec.x < -0.22) buttons |= IN.LEFT;
      if (this.touchMoveVec.x > 0.22) buttons |= IN.RIGHT;
      buttons |= this.touchHoldBits;
      buttons |= this.pendingPulseBits;
      buttons |= this._pollGamepad(dt);
    }
    this.pendingPulseBits = 0;

    const dyaw = blocked ? 0 : this.camDelta.yaw;
    const dpitch = blocked ? 0 : this.camDelta.pitch;
    const dzoom = blocked ? 0 : this.camDelta.zoom;
    this.camDelta.yaw = 0;
    this.camDelta.pitch = 0;
    this.camDelta.zoom = 0;
    return { buttons, camDyaw: dyaw, camDpitch: dpitch, camDzoom: dzoom };
  }
}

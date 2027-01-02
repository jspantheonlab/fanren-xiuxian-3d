// Landscape Mobile Touch Controls (Left Floating Movement Stick + Right Attack/Skills/Flight Pad)

import { IN } from "../engine/abi_layout.js";

export class MobileControlsController {
  constructor({ canvas, input, settings, audio, onTouchActivate }) {
    this.canvas = canvas;
    this.input = input;
    this.settings = settings;
    this.audio = audio;
    this.onTouchActivate = onTouchActivate;

    this.joyEl = document.getElementById("touch-joy");
    this.joyKnob = document.getElementById("touch-joy-knob");
    this.joyTouchId = null;
    this.joyOriginX = 0;
    this.joyOriginY = 0;
    this.joyFloating = false;

    this.camTouches = new Map();
    this.camTapMoved = 0;
    this.camTapTime = 0;
    this.lastPinchDist = 0;

    this._bindAll();
  }

  _beginJoyAt(touch, floating) {
    if (!this.joyEl) return;
    this.joyTouchId = touch.identifier;
    this.joyFloating = floating;
    if (floating) {
      const w = this.joyEl.offsetWidth || 88;
      const h = this.joyEl.offsetHeight || 88;
      const cx = Math.max(w * 0.55, Math.min(window.innerWidth * 0.44, touch.clientX));
      const cy = Math.max(h * 0.55 + 48, Math.min(window.innerHeight - h * 0.55 - 8, touch.clientY));
      this.joyOriginX = cx;
      this.joyOriginY = cy;
      this.joyEl.style.left = `${(cx - w * 0.5).toFixed(1)}px`;
      this.joyEl.style.top = `${(cy - h * 0.5).toFixed(1)}px`;
      this.joyEl.style.bottom = "auto";
      this.joyEl.classList.add("active-float");
    } else {
      const rect = this.joyEl.getBoundingClientRect();
      this.joyOriginX = rect.left + rect.width * 0.5;
      this.joyOriginY = rect.top + rect.height * 0.5;
      this.joyEl.classList.add("active-float");
    }
    this._updateJoyFromPoint(touch.clientX, touch.clientY);
  }

  _updateJoyFromPoint(clientX, clientY) {
    if (!this.joyEl || !this.joyKnob) return;
    const maxR = (this.joyEl.offsetWidth || 96) * 0.38;
    let dx = clientX - this.joyOriginX;
    let dy = clientY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    this.input.touchMoveVec.x = dx / maxR;
    this.input.touchMoveVec.y = dy / maxR;
    this.joyKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  }

  resetJoy() {
    this.joyTouchId = null;
    this.input.touchMoveVec.x = 0;
    this.input.touchMoveVec.y = 0;
    if (this.joyKnob) this.joyKnob.style.transform = "translate3d(0, 0, 0)";
    if (this.joyEl) {
      this.joyEl.classList.remove("active-float");
      if (this.joyFloating) {
        this.joyEl.style.left = "";
        this.joyEl.style.top = "";
        this.joyEl.style.bottom = "";
      }
    }
    this.joyFloating = false;
  }

  _bindHoldBtn(id, holdBit = 0, pulseBit = 0, isAttack = false) {
    const btn = document.getElementById(id);
    if (!btn) return;
    const down = (e) => {
      e.preventDefault();
      this.audio?.init();
      btn.classList.add("pressed");
      if (isAttack) this.input.touchAttackHeld = true;
      if (holdBit) this.input.touchHoldBits |= holdBit;
      if (pulseBit) this.input.pulseBit(pulseBit);
    };
    const up = (e) => {
      if (e) e.preventDefault();
      btn.classList.remove("pressed");
      if (isAttack) this.input.touchAttackHeld = false;
      if (holdBit) this.input.touchHoldBits &= ~holdBit;
    };
    btn.addEventListener("touchstart", down, { passive: false });
    btn.addEventListener("touchend", up, { passive: false });
    btn.addEventListener("touchcancel", up, { passive: false });
    btn.addEventListener("mousedown", down);
    window.addEventListener("mouseup", () => {
      btn.classList.remove("pressed");
      if (isAttack) this.input.touchAttackHeld = false;
      if (holdBit) this.input.touchHoldBits &= ~holdBit;
    });
  }

  _bindAll() {
    window.addEventListener("touchstart", () => {
      document.body.classList.add("touch-mode");
      this.audio?.init();
      this.onTouchActivate?.();
    }, { passive: true, once: true });

    if (this.joyEl) {
      this.joyEl.addEventListener("touchstart", (e) => {
        e.preventDefault();
        this.audio?.init();
        if (this.joyTouchId !== null) return;
        this._beginJoyAt(e.changedTouches[0], false);
      }, { passive: false });
      this.joyEl.addEventListener("touchmove", (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === this.joyTouchId) this._updateJoyFromPoint(t.clientX, t.clientY);
        }
      }, { passive: false });
      const onJoyEnd = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.joyTouchId) this.resetJoy();
        }
      };
      this.joyEl.addEventListener("touchend", onJoyEnd, { passive: true });
      this.joyEl.addEventListener("touchcancel", onJoyEnd, { passive: true });
    }

    if (this.canvas) {
      this.canvas.addEventListener("touchstart", (e) => {
        e.preventDefault();
        this.audio?.init();
        const splitX = window.innerWidth * 0.48;
        for (const t of e.changedTouches) {
          if (t.clientX < splitX && this.joyTouchId === null) {
            this._beginJoyAt(t, true);
          } else {
            this.camTouches.set(t.identifier, { x: t.clientX, y: t.clientY, startX: t.clientX });
            if (this.camTouches.size === 1) {
              this.camTapMoved = 0;
              this.camTapTime = performance.now();
              this.lastPinchDist = 0;
            } else if (this.camTouches.size >= 2) {
              const pts = Array.from(this.camTouches.values());
              this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
              this.camTapMoved = 999;
            }
          }
        }
      }, { passive: false });

      this.canvas.addEventListener("touchmove", (e) => {
        e.preventDefault();
        const sens = this.settings?.get("controls")?.touchSensitivity || 1.0;
        for (const t of e.changedTouches) {
          if (t.identifier === this.joyTouchId) {
            this._updateJoyFromPoint(t.clientX, t.clientY);
            continue;
          }
          const prev = this.camTouches.get(t.identifier);
          if (!prev) continue;
          if (this.camTouches.size === 1) {
            const dx = t.clientX - prev.x;
            const dy = t.clientY - prev.y;
            prev.x = t.clientX;
            prev.y = t.clientY;
            this.camTapMoved += Math.abs(dx) + Math.abs(dy);
            this.input.addCameraDelta(-dx * 0.0072 * sens, dy * 0.0056 * sens, 0);
          } else {
            prev.x = t.clientX;
            prev.y = t.clientY;
          }
        }
        if (this.camTouches.size >= 2) {
          const pts = Array.from(this.camTouches.values());
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (this.lastPinchDist > 1) {
            this.input.addCameraDelta(0, 0, -(dist - this.lastPinchDist) * 0.025);
          }
          this.lastPinchDist = dist;
        }
      }, { passive: false });

      const onCamTouchEnd = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.joyTouchId) {
            this.resetJoy();
            continue;
          }
          const wasSingle = this.camTouches.size === 1 && this.camTouches.has(t.identifier);
          const info = this.camTouches.get(t.identifier);
          this.camTouches.delete(t.identifier);
          if (wasSingle && this.camTouches.size === 0 && info && info.startX >= window.innerWidth * 0.48 && this.camTapMoved < 14) {
            const heldMs = performance.now() - this.camTapTime;
            this.input.pulseBit(heldMs >= 420 ? IN.HEAVY_ATTACK : IN.ATTACK);
          }
        }
        if (this.camTouches.size < 2) this.lastPinchDist = 0;
      };
      this.canvas.addEventListener("touchend", onCamTouchEnd, { passive: true });
      this.canvas.addEventListener("touchcancel", onCamTouchEnd, { passive: true });
    }

    this._bindHoldBtn("btn-m-attack", 0, IN.ATTACK, true);
    this._bindHoldBtn("btn-m-jump", IN.JUMP, IN.JUMP);
    this._bindHoldBtn("btn-m-descend", IN.DESCEND, 0);
    this._bindHoldBtn("btn-m-dash", 0, IN.DASH);
    this._bindHoldBtn("btn-m-parry", 0, IN.PARRY);
    this._bindHoldBtn("btn-m-exec", 0, IN.EXECUTE);
    this._bindHoldBtn("btn-m-lock", 0, IN.LOCK_TOGGLE);
  }
}

// Deterministic Clamped-dt Game Loop Coordinator with Frame Timing Telemetry

export class GameLoop {
  constructor(tickFn) {
    this.tickFn = tickFn;
    this.running = false;
    this.rafId = 0;
    this.lastTime = 0;
    this._boundFrame = this._frame.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._boundFrame);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  _frame(now) {
    if (!this.running) return;
    const rawDtMs = Math.max(0.5, now - this.lastTime);
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));
    try {
      this.tickFn({ now, rawDtMs, dt });
    } catch (err) {
      console.error("[GameLoop] Frame error:", err);
    }
    this.rafId = requestAnimationFrame(this._boundFrame);
  }
}

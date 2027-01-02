// 《凡人修仙傳 · 黃楓血禁》 — Modular AAA Entry Bootstrap
// Pure Zero-Bundler Native ES Modules powered by Blood WASM ABI v2 + Instanced WebGL2 RenderGraph

import { GameApp } from "./app/game_app.js";

const app = new GameApp();

app.boot().catch((err) => {
  console.error("[Fanren] Engine boot failed:", err);
  document.body.innerHTML = `<div style="color:#ff9090;padding:32px;font-family:monospace">Failed to launch 《凡人修仙傳》 Blood 3D Engine:<br>${err.message}</div>`;
});

#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

OUT_DIR="${1:-deploy-site}"
rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR/assets/models"

cp web/index.html web/style.css web/main.js web/renderer.js web/vrm_engine.js web/char_textures.js web/p2p_net.js "$OUT_DIR/"
cp dist/fanren.wasm "$OUT_DIR/fanren.wasm"
cp web/assets/models/*.vrm web/assets/models/CREDITS.md "$OUT_DIR/assets/models/"

du -sh "$OUT_DIR"
ls -lh "$OUT_DIR" "$OUT_DIR/assets/models"

#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

OUT_DIR="${1:-deploy-site}"
rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR/locales" "$OUT_DIR/assets/models" "$OUT_DIR/assets/textures" "$OUT_DIR/assets/skies" "$OUT_DIR/assets/audio" "$OUT_DIR/assets/cinema" "$OUT_DIR/assets/portraits"

cp web/index.html web/style.css web/i18n.js web/main.js web/renderer.js web/aaa_fx.js web/vrm_engine.js web/char_textures.js web/p2p_net.js web/studio_assets.js web/story_data.js web/story_ui.js "$OUT_DIR/"
cp web/locales/*.js "$OUT_DIR/locales/"
cp dist/fanren.wasm "$OUT_DIR/fanren.wasm"
cp web/assets/models/*.vrm web/assets/models/*.glb web/assets/models/CREDITS.md "$OUT_DIR/assets/models/"
cp web/assets/textures/*.webp "$OUT_DIR/assets/textures/"
cp web/assets/skies/*.webp "$OUT_DIR/assets/skies/"
if ls web/assets/portraits/*.webp >/dev/null 2>&1; then
  cp web/assets/portraits/*.webp "$OUT_DIR/assets/portraits/"
fi
if ls web/assets/audio/*.ogg >/dev/null 2>&1; then
  cp web/assets/audio/*.ogg "$OUT_DIR/assets/audio/"
fi
if ls web/assets/cinema/*.webm >/dev/null 2>&1; then
  cp web/assets/cinema/*.webm "$OUT_DIR/assets/cinema/"
fi

du -sh "$OUT_DIR"
ls -lh "$OUT_DIR" "$OUT_DIR/assets/models" "$OUT_DIR/assets/textures" "$OUT_DIR/assets/skies" "$OUT_DIR/assets/portraits" "$OUT_DIR/assets/audio" "$OUT_DIR/assets/cinema"

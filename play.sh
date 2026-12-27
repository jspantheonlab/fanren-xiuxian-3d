#!/usr/bin/env bash
set -euo pipefail

PORT="${1:-8765}"
HOST="${2:-0.0.0.0}"

if [ ! -f dist/fanren.wasm ]; then
    ./build.sh
fi

echo "==> Serving 《凡人修仙傳 · 血色禁地》 on ${HOST}:${PORT}"
echo "    Local:     http://127.0.0.1:${PORT}/web/"
if command -v tailscale >/dev/null 2>&1; then
    TS_IP="$(tailscale ip -4 2>/dev/null | head -n 1 || true)"
    if [ -n "$TS_IP" ]; then
        echo "    Tailscale: http://${TS_IP}:${PORT}/web/"
    fi
fi

exec python3 -m http.server "$PORT" --bind "$HOST"

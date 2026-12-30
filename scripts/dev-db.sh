#!/usr/bin/env bash
# Chạy MongoDB local cho dev. Ưu tiên `mongod` trong PATH, nếu không có thì dùng binary
# 6.0.14 do mongodb-memory-server tải về (chạy được trên macOS 12; chạy `npm test -w @livelearn/api` một lần để tải).
set -euo pipefail
cd "$(dirname "$0")/.."
BIN="$(command -v mongod || true)"
[ -z "$BIN" ] && BIN="$HOME/.cache/mongodb-binaries/mongod-x64-darwin-6.0.14"
[ -x "$BIN" ] || { echo "Không tìm thấy mongod. Cài MongoDB hoặc chạy test một lần để tải binary." >&2; exit 1; }
mkdir -p .data/mongo
exec "$BIN" --dbpath .data/mongo --bind_ip 127.0.0.1 --port 27017

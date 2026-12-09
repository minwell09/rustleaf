#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN_DIR="$SCRIPT_DIR/bin"
BIN_PATH="$BIN_DIR/rustleaf-linux-x64"
REPO="minwell09/rustleaf"
DOWNLOAD_URL="https://github.com/$REPO/releases/latest/download/rustleaf-linux-x64"

if [[ "${1:-}" == "--dev" ]]; then
  echo ">>> Chạy RustLeaf từ mã nguồn (dev mode)..."
  cd "$SCRIPT_DIR"
  [[ -d node_modules ]] || npm install
  exec npm run tauri dev
fi

if [[ "${1:-}" == "--update" ]]; then
  rm -f "$BIN_PATH"
fi

if [[ ! -x "$BIN_PATH" ]]; then
  mkdir -p "$BIN_DIR"
  echo ">>> Đang tải bản portable RustLeaf cho Linux (chỉ tải 1 lần, không cần cài .deb hay biên dịch)..."
  if command -v curl >/dev/null 2>&1; then
    curl -fL --progress-bar "$DOWNLOAD_URL" -o "$BIN_PATH"
  elif command -v wget >/dev/null 2>&1; then
    wget -q --show-progress "$DOWNLOAD_URL" -O "$BIN_PATH"
  else
    echo "Lỗi: Cần curl hoặc wget để tải binary." >&2
    exit 1
  fi
  chmod +x "$BIN_PATH"
  echo ">>> Tải xong! Đang khởi chạy RustLeaf..."
fi

exec "$BIN_PATH" "$@"

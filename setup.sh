#!/usr/bin/env bash
set -euo pipefail

# Idempotent one-command setup for Reel Studio (100% free & local, ₹0 video/image APIs).
# Usage:
#   ./setup.sh          # installs venv, Playwright Chromium, and Kokoro fp16 (~177 MB + 28 MB voices)
#   ./setup.sh --fp32   # same, but downloads full Kokoro fp32 (~325 MB + 28 MB voices)

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STUDIO_DIR="$ROOT_DIR/studio"
VENV_DIR="$STUDIO_DIR/.venv"
KOKORO_DIR="$STUDIO_DIR/assets/kokoro"
USE_FP32=0
if [[ "${1:-}" == "--fp32" ]]; then USE_FP32=1; fi

echo "==> Checking system tools"
for cmd in node python3 ffmpeg ffprobe curl; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "ERROR: Missing required tool '$cmd'. Please install it first." >&2
    exit 1
  fi
done
echo "    node:   $(node -v)"
echo "    python: $(python3 --version)"
echo "    ffmpeg: $(ffmpeg -version | head -n 1)"

echo "==> Setting up Python venv at studio/.venv"
if [[ ! -x "$VENV_DIR/bin/python" ]]; then
  python3 -m venv "$VENV_DIR"
fi
"$VENV_DIR/bin/pip" install --upgrade pip >/dev/null
"$VENV_DIR/bin/pip" install -r "$STUDIO_DIR/requirements.txt"

echo "==> Installing Playwright Chromium (used for 1080x1920 Canvas2D frame capture)"
"$VENV_DIR/bin/python" -m playwright install chromium

echo "==> Ensuring Kokoro local TTS weights in studio/assets/kokoro/"
mkdir -p "$KOKORO_DIR"
BASE_URL="https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"
if [[ "$USE_FP32" -eq 1 ]]; then
  MODEL_ASSET="kokoro-v1.0.onnx"
else
  MODEL_ASSET="kokoro-v1.0.fp16.onnx"
fi

if [[ ! -s "$KOKORO_DIR/kokoro-v1.0.onnx" ]]; then
  echo "    Downloading $MODEL_ASSET -> studio/assets/kokoro/kokoro-v1.0.onnx ..."
  curl -fL --retry 3 -o "$KOKORO_DIR/kokoro-v1.0.onnx.tmp" "$BASE_URL/$MODEL_ASSET"
  mv "$KOKORO_DIR/kokoro-v1.0.onnx.tmp" "$KOKORO_DIR/kokoro-v1.0.onnx"
else
  echo "    kokoro-v1.0.onnx already present."
fi

if [[ ! -s "$KOKORO_DIR/voices-v1.0.bin" ]]; then
  echo "    Downloading voices-v1.0.bin -> studio/assets/kokoro/voices-v1.0.bin ..."
  curl -fL --retry 3 -o "$KOKORO_DIR/voices-v1.0.bin.tmp" "$BASE_URL/voices-v1.0.bin"
  mv "$KOKORO_DIR/voices-v1.0.bin.tmp" "$KOKORO_DIR/voices-v1.0.bin"
else
  echo "    voices-v1.0.bin already present."
fi

mkdir -p "$STUDIO_DIR/outputs"
touch "$STUDIO_DIR/outputs/.gitkeep"

echo ""
echo "Setup complete! Start Reel Studio with:"
echo "  cd studio && npm start"
echo "Then open http://127.0.0.1:4173"

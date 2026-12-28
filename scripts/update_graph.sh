#!/usr/bin/env bash
set -euo pipefail

# Refresh the offline Tree-sitter AST knowledge graph (0 LLM tokens).
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

GRAPHIFY_BIN=""
if command -v graphify >/dev/null 2>&1; then
  GRAPHIFY_BIN="$(command -v graphify)"
elif [[ -x "/tmp/graphify-venv/bin/graphify" ]]; then
  GRAPHIFY_BIN="/tmp/graphify-venv/bin/graphify"
elif [[ -x "$ROOT_DIR/studio/.venv/bin/graphify" ]]; then
  GRAPHIFY_BIN="$ROOT_DIR/studio/.venv/bin/graphify"
fi

if [[ -z "$GRAPHIFY_BIN" ]]; then
  echo "graphify CLI not found. Install once with: pip install graphifyy"
  exit 0
fi

"$GRAPHIFY_BIN" update . --force

# Keep report header aligned with repo folder name
if [[ -f "$ROOT_DIR/graphify-out/GRAPH_REPORT.md" ]]; then
  REPO_NAME="$(basename "$ROOT_DIR")"
  sed -i "1s/^# Graph Report - .*/# Graph Report - ${REPO_NAME}  ($(date +%Y-%m-%d))/" "$ROOT_DIR/graphify-out/GRAPH_REPORT.md"
fi

echo "Updated graphify-out/ (GRAPH_REPORT.md, graph.json, graph.html)"

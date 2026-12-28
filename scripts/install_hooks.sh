#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
chmod +x "$ROOT_DIR/setup.sh" "$ROOT_DIR/scripts/update_graph.sh" "$ROOT_DIR/scripts/pre-commit" "$ROOT_DIR/scripts/install_hooks.sh"

if [[ -d "$ROOT_DIR/.git" ]]; then
  cp "$ROOT_DIR/scripts/pre-commit" "$ROOT_DIR/.git/hooks/pre-commit"
  chmod +x "$ROOT_DIR/.git/hooks/pre-commit"
  echo "Installed git pre-commit hook -> .git/hooks/pre-commit"
else
  echo "No .git directory yet. Run 'git init' first, then re-run bash scripts/install_hooks.sh"
fi

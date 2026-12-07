#!/usr/bin/env bash
# Builds the real app for the web into frontend/public/app-preview, where the
# superadmin "Mobile app" editor shows it as the live phone preview.
# Usage: tool/build_preview.sh [api-url]   (default https://api.scorenow.in)
set -euo pipefail
cd "$(dirname "$0")/.."
out=../frontend/public/app-preview
flutter build web -t lib/main_preview.dart --base-href /app-preview/ \
  --no-web-resources-cdn --no-wasm-dry-run \
  --dart-define=EXPO_PUBLIC_API_URL="${1:-https://api.scorenow.in}" -o "$out"
# Keep only the CanvasKit renderers the JS build loads; drop debug symbols.
find "$out/canvaskit" -name '*.symbols' -delete
rm -rf "$out/canvaskit/experimental_webparagraph" "$out"/canvaskit/skwasm* "$out"/canvaskit/wimp*
du -sh "$out"

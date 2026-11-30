#!/usr/bin/env bash
# Convertit art/out/<ID>.png en public/art/<ID>.jpg au format des autres décors (2400×1014, recadrage centré sur la largeur).
# Utilise sips (macOS) ; ffmpeg si disponible.
set -euo pipefail
cd "$(dirname "$0")/.."
for f in art/out/*.png; do
  id="$(basename "$f" .png)"
  if command -v ffmpeg >/dev/null; then
    ffmpeg -loglevel error -y -i "$f" -vf "scale=2400:1014:force_original_aspect_ratio=increase:flags=lanczos,crop=2400:1014" -q:v 3 "public/art/$id.jpg"
  else
    w=$(sips -g pixelWidth "$f" | awk '/pixelWidth/{print $2}'); h=$(sips -g pixelHeight "$f" | awk '/pixelHeight/{print $2}')
    ch=$(( w * 1014 / 2400 )); [[ $ch -gt $h ]] && ch=$h
    sips -s format jpeg -s formatOptions 85 --cropToHeightWidth "$ch" "$w" "$f" --out "public/art/$id.jpg" >/dev/null
    sips --resampleHeightWidth 1014 2400 "public/art/$id.jpg" >/dev/null
  fi
  echo "✓ $id"
done

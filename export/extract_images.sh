#!/usr/bin/env bash
# Copies each unit's public folder and built scripts out of its web image (arguments: phase, DSD image, DHS image),
# and lists the scripts so the crawled pages can be checked against them.
set -euo pipefail
[ "$1" = packs ] || exit 0   # only the packs phase needs them
mkdir -p /workspace/out
for pair in "dsd $2" "dhs $3"; do
  set -- $pair
  unit=$1; image=$2
  docker create --name "web-$unit" "$image" > /dev/null
  docker cp "web-$unit:/app/public" "/workspace/public-$unit"
  docker cp "web-$unit:/app/.next/static" "/workspace/static-$unit"
  (cd "/workspace/static-$unit" && find . -type f | sed 's|^\./||' | sort) > "/workspace/out/static-$unit.txt"
  docker inspect --format '{{index .RepoDigests 0}}' "$image" >> /workspace/out/web-images.txt
  # Wording the Ask page draws from its scripts, for a spot check against the previous image.
  grep -rhoE '.{0,50}"Recommend[^"]{0,40}".{0,30}' "/workspace/static-$unit" | sort | uniq -c | head -50 > "/workspace/out/recommend-$unit.txt" || true
done

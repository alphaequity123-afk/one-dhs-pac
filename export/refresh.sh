#!/usr/bin/env bash
# Refreshes the saved pages ("site packs") from the published applications. Run inside Google Cloud Build
# (see cloudbuild-refresh.yaml), where the published addresses can be reached. Three phases, one build each:
#   refresh.sh crawl1  every page of both units' web applications (seeded with the previous site index)
#   refresh.sh crawl2  the division program's pages ("zone"), its page data, every Ask link, its scripts
#   refresh.sh packs   site/packs and the per-unit index, search and search-page files, built from the crawl
set -uo pipefail
W=${WORKSPACE:-/workspace}
export CRAWL_DIR=$W/crawl SITE_OUT=$W/site PUBLIC_DSD=$W/public-dsd PUBLIC_DHS=$W/public-dhs PYTHONUNBUFFERED=1
mkdir -p "$CRAWL_DIR" "$W/out/logs"
L=$W/out/logs
case "$1" in
crawl1)
  ( SEEDS=$W/seeds/seeds-dsd.txt python3 "$W/export/crawl.py" dsd 2>&1 | tee "$L/crawl-dsd.log" ) &
  ( SEEDS=$W/seeds/seeds-dhs.txt python3 "$W/export/crawl.py" dhs 2>&1 | tee "$L/crawl-dhs.log" ) &
  wait
  grep -q FINISHED "$L/crawl-dsd.log" && grep -q FINISHED "$L/crawl-dhs.log" || { echo "crawl failed"; exit 1; }
  ;;
crawl2)
  python3 "$W/export/crawl2.py" 2>&1 | tee "$L/crawl2.log"; grep -q FINISHED "$L/crawl2.log" || exit 1
  python3 "$W/export/crawl3.py" 2>&1 | tee "$L/crawl3.log" &
  python3 "$W/export/crawl4.py" dsd 2>&1 | tee "$L/crawl4-dsd.log" &
  python3 "$W/export/crawl4.py" dhs 2>&1 | tee "$L/crawl4-dhs.log" &
  wait
  for f in crawl3 crawl4-dsd crawl4-dhs; do grep -q FINISHED "$L/$f.log" || { echo "$f failed"; exit 1; }; done
  python3 "$W/export/chunks.py" 2>&1 | tee "$L/chunks.log"
  ;;
packs)
  python3 "$W/export/build_packs.py" 2>&1 | tee "$L/build_packs.log" || exit 1
  python3 "$W/export/search_page.py" 2>&1 | tee "$L/search_page.log"
  ;;
*)
  echo "unknown phase $1"; exit 2
  ;;
esac

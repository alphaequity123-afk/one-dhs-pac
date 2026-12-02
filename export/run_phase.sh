#!/usr/bin/env bash
# Cloud Build: runs one phase and packs its results into /workspace/out (argument: phase).
set -uo pipefail
phase=$1
pip -q install requests zstandard > /dev/null 2>&1
bash /workspace/export/refresh.sh "$phase"
status=$?
echo "$status" > /workspace/out/status
cd /workspace
if [ "$phase" = packs ]; then
  [ "$status" = 0 ] && tar czf out/site.tgz site && cp crawl/zone-binary-keys.json out/ 2>/dev/null
else
  tar czf out/crawl.tgz crawl
fi
exit "$status"

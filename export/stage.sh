#!/usr/bin/env bash
# Cloud Build: brings in the seed lists and the previous phase's crawl (arguments: phase, bucket).
set -euo pipefail
phase=$1; bucket=$2
mkdir -p /workspace/seeds /workspace/out
gsutil -q cp "$bucket/seeds/*" /workspace/seeds/
case "$phase" in
crawl2) gsutil -q cp "$bucket/run/crawl1/crawl.tgz" /workspace/prev.tgz ;;
packs) gsutil -q cp "$bucket/run/crawl2/crawl.tgz" /workspace/prev.tgz ;;
esac
if [ -f /workspace/prev.tgz ]; then tar xzf /workspace/prev.tgz -C /workspace; fi

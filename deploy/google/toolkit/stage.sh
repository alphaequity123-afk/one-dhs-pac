#!/usr/bin/env bash
# Run in a clean staging directory with the unit's verified, currently-serving image
# reference in dsd.base / dhs.base, and revision name in dsd.before / dhs.before.
# Never send production traffic during build and validation.
set -euo pipefail
unit=${1:?unit}
[[ $unit == dsd || $unit == dhs ]]
service="one-$unit-pac-rust"
region=us-central1
prod=$(cat "$unit.before")
base=$(cat "$unit.base")
[[ "$base" == us-central1-docker.pkg.dev/*/pac/one-"$unit"-pac-web@sha256:* ]]
[[ "$prod" == "$service"-* ]]
src=${2:?toolkit checkout}
commit=$(git -C "$src" rev-parse --short=10 HEAD)
[[ "$commit" =~ ^[0-9a-f]{10}$ ]]
tag=equity-$commit
image="${base%@*}:$tag"
out=$(mktemp -d "./$unit.XXXXXX")
cp -r "$src/public/equity-analysis" "$out/"
cp "$src/deploy/google/toolkit/toolkit.cjs" "$out/"
echo "$unit" > "$out/unit"
test "$(find "$out/equity-analysis/media/cases" -name '*.mp3' | wc -l)" = 20
test "$(find "$out/equity-analysis/media" -name 'lesson-*-narration.mp3' | wc -l)" = 14
node --check "$out/toolkit.cjs"
{
  echo "FROM $base"
  echo 'COPY --link . /pac-toolkit/'
  if [[ "$unit" == dsd ]]; then
    echo 'CMD ["node","--require","/dsd-range.cjs","--require","/dsd-toolkit-link.cjs","--require","/pac-toolkit/toolkit.cjs","live-relay.cjs"]'
  else
    echo 'CMD ["node","--require","/pac-toolkit/toolkit.cjs","live-relay.cjs"]'
  fi
} > "$out.Dockerfile"
docker buildx build --provenance=false --push -f "$out.Dockerfile" -t "$image" "$out"
current=$(gcloud run services describe "$service" --region "$region" --format=json)
jq -e --arg prod "$prod" '([.status.traffic[] | select(.percent==100 and .revisionName==$prod)]|length)==1 and (.spec.template.spec.containers|length)==1 and (.spec.template.spec.containers[0].command==null) and (.spec.template.spec.containers[0].args==null)' <<<"$current" >/dev/null
gcloud run services update "$service" --region "$region" --image "$image" --no-traffic --tag "$tag" --revision-suffix "$tag" --quiet
gcloud run services describe "$service" --region "$region" --format=json | jq -er --arg tag "$tag" '.status.traffic[]|select(.tag==$tag)|.url' >"$unit.candidate"
cat "$unit.candidate"

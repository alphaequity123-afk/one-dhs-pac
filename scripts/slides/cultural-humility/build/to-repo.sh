#!/bin/bash
# Copies the records and the scripts that made the Cultural Humility slide course from the scratch folder into the repo,
# so the work can be picked up again if the scratch folder is cleared.
S=/tmp/claude-0/s/497655249612/scratchpad/ch-slides; R=/home/user/ch-slides
D=$R/docs/slide-courses/cultural-humility; T=$R/scripts/slides/cultural-humility
mkdir -p $D $T/build $T/audio $T/photos
cp $S/STORYBOARD.md $S/COVERAGE.md $S/NARRATION-QC.md $D/ 2>/dev/null
cp $S/build/{common.py,gen.py,build_docs.py,coverage.py,storyboard.py,check.mjs,fitwalk.mjs,walk.mjs,walk-all.sh,narration-check.mjs,export.mjs,builder-check.mjs,shots.mjs,to-repo.sh,photos.json,shot-ids.json} $T/build/
cp $S/audio/{plan.py,gen_clips.py,verify_clips.py,words.py,equiv.json,align_live.py,cut_live.py,assemble.py,supervise.sh,progress.py,live-align.json,host-check.json,cut.json,cut-remake.json,assembled.json} $T/audio/ 2>/dev/null
cp $S/photos/{choose.py,build_photos.py,ledger.md} $T/photos/
cp $S/docs/manifest.json $T/build/documents-manifest.json

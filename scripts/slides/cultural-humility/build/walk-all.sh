#!/bin/bash
# Runs the mouse or reading walk over the whole course in parts of 20 slides, taking a part up again if the browser is stopped.
# Usage: walk-all.sh mouse | reading <width>
cd /tmp/claude-0/s/497655249612/scratchpad/ch-slides
mode=$1; width=$2; log=out/walk-$mode${width:+-$width}.log; : > $log
for from in $(seq 1 20 201); do
  to=$((from + 19)); done_ok=0
  for try in 1 2 3 4 5; do
    out=$(FROM=$from TO=$to node build/walk.mjs out/web build/course.slides.json $mode $width 2>&1)
    if echo "$out" | grep -q "^RESULT "; then echo "$out" | grep -E "^(RESULT|PROBLEM)" >> $log; done_ok=1; break; fi
    echo "RETRY slides $from-$to (try $try): $(echo "$out" | grep -m1 -E "crashed|Error|closed" | cut -c1-120)" >> $log; sleep 20
  done
  [ $done_ok = 1 ] || echo "FAILED slides $from-$to" >> $log
done
python3 - "$log" <<'PY' >> $log
import json, sys
rows = [json.loads(l[7:]) for l in open(sys.argv[1]) if l.startswith('RESULT ')]
tot = {k: sum(r[k] for r in rows) for k in ('slides', 'clicked', 'panels', 'branches', 'closes', 'errors', 'problems')}
print('TOTAL', json.dumps(tot), 'end page:', [r['end'] for r in rows if r['end']])
PY
